--!strict
--[[
    HuntDirector.luau
    Server-authoritative pacing & encounter director for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.Gameplay.HuntDirector)

    Bridges NoiseBus + ObjectiveTracker + PacingConfig:
    - Stage 1 (Haunting) -> Stage 2 (ActiveHunt) escalation via objectives, timer, or critical noise
    - EvaluateStalkerTarget(stalkerPos) driven by NoiseBus multi-floor attenuation
    - OnObjectiveCompleted(player, objectiveId) bridging ObjectiveTracker with escalation checks
    - ValidateVentKick(player, ventTarget) with strict server authority & rate-limiting
    - Players.PlayerRemoving cleanup
]]

local CollectionService: any = if game ~= nil then game:GetService("CollectionService") else nil
local Players: any = if game ~= nil then game:GetService("Players") else nil
local ReplicatedStorage: any = if game ~= nil then game:GetService("ReplicatedStorage") else nil

local SharedFolder: any = if ReplicatedStorage ~= nil then ReplicatedStorage:WaitForChild("Shared") else nil
local CoreFolder: any = if SharedFolder ~= nil then SharedFolder:WaitForChild("Core") else nil

local NoiseTypes = if CoreFolder ~= nil
    then require(CoreFolder:WaitForChild("NoiseTypes"))
    else require("../../shared/Core/NoiseTypes")

local PacingConfig = if CoreFolder ~= nil
    then require(CoreFolder:WaitForChild("PacingConfig"))
    else require("../../shared/Core/PacingConfig")

local NoiseBus = if script ~= nil
    then require(script.Parent.NoiseBus)
    else require("./NoiseBus")

local ObjectiveTracker = if script ~= nil
    then require(script.Parent.ObjectiveTracker)
    else require("./ObjectiveTracker")

export type HuntDirectorOptions = {
    PlayerCount: number?,
    Clock: (() -> number)?,
    MaxNoiseAgeSeconds: number?,
    VentMaxDistanceStuds: number?,
    VentCooldownSeconds: number?,
    PlayersService: any?,
    VentKickRemoteEvent: RemoteEvent?,
    NoiseBusOptions: NoiseBus.NoiseBusOptions?,
}

local VALID_VENT_CLASSES: { [string]: boolean } = {
    BasePart = true,
    Part = true,
    MeshPart = true,
    UnionOperation = true,
    WedgePart = true,
    CornerWedgePart = true,
    Model = true,
}

local HuntDirector = {}

local isInitialized = false
local clockFn: () -> number = os.clock
local startTime = 0
local stageChangedTime = 0
local currentStage: PacingConfig.HuntStage = 1
local escalationReason: PacingConfig.EscalationReason = "Initial"
local maxNoiseAgeSeconds: number? = nil
local ventMaxDistanceStuds = PacingConfig.VENT_KICK.MaxDistanceStuds
local ventCooldownSeconds = PacingConfig.VENT_KICK.CooldownSeconds
local lastEvaluatedMode: PacingConfig.StalkerBehaviorMode = "Patrol"
local lastEvaluatedDb = 0
local criticalNoiseCount = 0

local lastVentKickByUserId: { [number]: number } = {}
local lastVentCrawlByUserId: { [number]: number } = {}
local connections: { RBXScriptConnection } = {}

local function disconnectAll()
    for _, conn in ipairs(connections) do
        conn:Disconnect()
    end
    table.clear(connections)
end

local function extractUserId(player: any): number?
    if type(player) == "table" or typeof(player) == "Instance" then
        local uid = (player :: any).UserId
        if NoiseTypes.IsFiniteNumber(uid) and uid >= 0 then
            return uid
        end
    end
    return nil
end

local function countCompletedObjectives(completedIds: { [string]: boolean }): number
    local count = 0
    for _, done in pairs(completedIds) do
        if done then
            count += 1
        end
    end
    return count
end

local function tryEscalate(fusesCompleted: number, elapsedSeconds: number, loudestNoiseDb: number?)
    if currentStage >= 2 then
        return
    end
    local shouldEscalate, reason = PacingConfig.ShouldEscalateToStage2(
        currentStage,
        fusesCompleted,
        elapsedSeconds,
        loudestNoiseDb
    )
    if shouldEscalate then
        currentStage = 2
        escalationReason = reason
        stageChangedTime = clockFn()
    end
end

local function resolveVentKickRemote(overrideRemote: RemoteEvent?): RemoteEvent?
    if overrideRemote then
        return overrideRemote
    end
    if not SharedFolder then
        return nil
    end
    local netModule = SharedFolder:FindFirstChild("Net")
    if netModule and netModule:IsA("ModuleScript") then
        local ok, net = pcall(require, netModule)
        if ok and type(net) == "table" and type((net :: any).ServerGetEvent) == "function" then
            local okEvent, remote = pcall((net :: any).ServerGetEvent, "CrawlspaceVentKick")
            if okEvent and remote then
                return remote :: RemoteEvent
            end
        end
    end
    return nil
end

local function isValidVentInstance(target: any): boolean
    local targetType = typeof(target)
    if targetType == "Instance" then
        local inst = target :: Instance
        return inst:IsA("BasePart") or inst:IsA("Model")
    end

    if type(target) == "table" then
        local tbl = target :: any
        if type(tbl.IsA) == "function" then
            return tbl:IsA("BasePart") or tbl:IsA("Model")
        end
        if type(tbl.ClassName) == "string" then
            return VALID_VENT_CLASSES[tbl.ClassName] == true
        end
    end

    return false
end

local function hasCrawlspaceVentIdentity(target: any): boolean
    local requiredKey = PacingConfig.VENT_KICK.RequiredTagOrAttribute

    if typeof(target) == "Instance" or (type(target) == "table" and type((target :: any).GetAttribute) == "function") then
        if (target :: any):GetAttribute(requiredKey) == true then
            return true
        end
    end

    if type(target) == "table" and type((target :: any).Attributes) == "table" then
        if (target :: any).Attributes[requiredKey] == true then
            return true
        end
    end

    if CollectionService ~= nil and typeof(target) == "Instance" then
        if CollectionService:HasTag(target, requiredKey) then
            return true
        end
    elseif type(target) == "table" then
        local tbl = target :: any
        if type(tbl.HasTag) == "function" and tbl:HasTag(requiredKey) then
            return true
        end
        if type(tbl.Tags) == "table" and tbl.Tags[requiredKey] == true then
            return true
        end
    end

    local name = (target :: any).Name
    if type(name) == "string" then
        if string.find(string.lower(name), PacingConfig.VENT_KICK.AllowedNameSubstring, 1, true) ~= nil then
            return true
        end
    end

    return false
end

local function isVentAlreadyOpen(target: any): boolean
    if typeof(target) == "Instance" or (type(target) == "table" and type((target :: any).GetAttribute) == "function") then
        if (target :: any):GetAttribute("IsOpen") == true then
            return true
        end
    end

    if type(target) == "table" then
        local tbl = target :: any
        if type(tbl.Attributes) == "table" and tbl.Attributes.IsOpen == true then
            return true
        end
        if tbl.IsOpen == true then
            return true
        end
    end

    return false
end

local function extractVentPosition(target: any): NoiseTypes.Vec3Like?
    if typeof(target) == "Instance" then
        local inst = target :: Instance
        if inst:IsA("BasePart") then
            return inst.Position
        elseif inst:IsA("Model") then
            return inst:GetPivot().Position
        end
        return nil
    end

    if type(target) == "table" then
        local tbl = target :: any
        if NoiseTypes.IsValidVec3Like(tbl.Position) then
            return tbl.Position
        end
        if type(tbl.GetPivot) == "function" then
            local pivot = tbl:GetPivot()
            if pivot ~= nil and NoiseTypes.IsValidVec3Like((pivot :: any).Position) then
                return (pivot :: any).Position
            end
        end
    end

    return nil
end

local function extractPlayerPosition(player: any): NoiseTypes.Vec3Like?
    if typeof(player) ~= "Instance" and type(player) ~= "table" then
        return nil
    end
    local character = (player :: any).Character
    if not character then
        return nil
    end
    local rootPart = if typeof(character) == "Instance"
        then character:FindFirstChild("HumanoidRootPart")
        else (character :: any).HumanoidRootPart
    if not rootPart then
        return nil
    end
    local pos = (rootPart :: any).Position
    if NoiseTypes.IsValidVec3Like(pos) then
        return pos
    end
    return nil
end

function HuntDirector.Init(options: HuntDirectorOptions?)
    disconnectAll()
    table.clear(lastVentKickByUserId)

    local opts = options or ({} :: HuntDirectorOptions)
    clockFn = opts.Clock or os.clock
    startTime = clockFn()
    stageChangedTime = startTime
    currentStage = 1
    escalationReason = "Initial"
    maxNoiseAgeSeconds = opts.MaxNoiseAgeSeconds
    ventMaxDistanceStuds = opts.VentMaxDistanceStuds or PacingConfig.VENT_KICK.MaxDistanceStuds
    ventCooldownSeconds = opts.VentCooldownSeconds or PacingConfig.VENT_KICK.CooldownSeconds
    lastEvaluatedMode = "Patrol"
    lastEvaluatedDb = 0

    local playersSvc = opts.PlayersService or Players
    if opts.PlayerCount ~= nil or not ObjectiveTracker.IsInitialized() then
        ObjectiveTracker.Init(opts.PlayerCount or 1, {
            PlayersService = playersSvc,
        })
    end

    if opts.NoiseBusOptions ~= nil or not NoiseBus.IsInitialized() then
        local busOpts = opts.NoiseBusOptions or ({} :: NoiseBus.NoiseBusOptions)
        if busOpts.Clock == nil then
            busOpts.Clock = clockFn
        end
        if busOpts.PlayersService == nil then
            busOpts.PlayersService = playersSvc
        end
        NoiseBus.Init(busOpts)
    end

    if playersSvc and playersSvc.PlayerRemoving then
        local removingConn = playersSvc.PlayerRemoving:Connect(function(player: Player)
            HuntDirector.CleanupPlayer(player)
        end)
        table.insert(connections, removingConn)
    end

    local ventRemote = resolveVentKickRemote(opts.VentKickRemoteEvent)
    if ventRemote then
        local ventConn = ventRemote.OnServerEvent:Connect(function(player: Player, ventTarget: any)
            HuntDirector.HandleVentKickRequest(player, ventTarget)
        end)
        table.insert(connections, ventConn)
    end

    isInitialized = true
end

function HuntDirector.Reset()
    disconnectAll()
    table.clear(lastVentKickByUserId)
    table.clear(lastVentCrawlByUserId)
    clockFn = os.clock
    startTime = 0
    stageChangedTime = 0
    currentStage = 1
    escalationReason = "Initial"
    maxNoiseAgeSeconds = nil
    ventMaxDistanceStuds = PacingConfig.VENT_KICK.MaxDistanceStuds
    ventCooldownSeconds = PacingConfig.VENT_KICK.CooldownSeconds
    lastEvaluatedMode = "Patrol"
    lastEvaluatedDb = 0
    criticalNoiseCount = 0
    isInitialized = false
end

function HuntDirector.CleanupPlayer(player: any)
    local userId = extractUserId(player)
    if userId then
        lastVentKickByUserId[userId] = nil
        lastVentCrawlByUserId[userId] = nil
    end
end

function HuntDirector.GetAggressionLevel(): number
    local objSnap = ObjectiveTracker.GetSnapshot()
    return PacingConfig.ComputeAggressionLevel(
        currentStage,
        objSnap.FusesCompleted,
        objSnap.SealsCompleted,
        criticalNoiseCount
    )
end

function HuntDirector.GetDirectorSnapshot(): PacingConfig.DirectorSnapshot
    local now = clockFn()
    local elapsed = math.max(0, now - startTime)
    local objSnap = ObjectiveTracker.GetSnapshot()
    tryEscalate(objSnap.FusesCompleted, elapsed, nil)

    return {
        Stage = currentStage,
        StageName = PacingConfig.GetStageName(currentStage),
        EscalationReason = escalationReason,
        ElapsedSeconds = elapsed,
        StageElapsedSeconds = math.max(0, now - stageChangedTime),
        ObjectivesCompleted = countCompletedObjectives(objSnap.CompletedIds),
        FusesCompleted = objSnap.FusesCompleted,
        FusesRequired = objSnap.FusesRequired,
        SealsCompleted = objSnap.SealsCompleted,
        SealsRequired = objSnap.SealsRequired,
        IsMainEscapeReady = objSnap.IsMainEscapeReady,
        ActiveNoiseDb = lastEvaluatedDb,
        RecommendedMode = lastEvaluatedMode,
        AggressionLevel = HuntDirector.GetAggressionLevel(),
    }
end

function HuntDirector.OnObjectiveCompleted(
    player: any,
    objectiveId: any
): (boolean, string, PacingConfig.DirectorSnapshot)
    local ok, code = ObjectiveTracker.CompleteObjective(player, objectiveId)
    if ok then
        local elapsed = math.max(0, clockFn() - startTime)
        local objSnap = ObjectiveTracker.GetSnapshot()
        tryEscalate(objSnap.FusesCompleted, elapsed, nil)
    end
    return ok, code, HuntDirector.GetDirectorSnapshot()
end

function HuntDirector.EvaluateStalkerTarget(
    stalkerPos: NoiseTypes.Vec3Like?
): PacingConfig.TargetEvaluation
    local now = clockFn()
    local elapsed = math.max(0, now - startTime)
    local objSnap = ObjectiveTracker.GetSnapshot()
    local loudestEvent, effectiveDb = NoiseBus.GetRecentLoudestEvent(stalkerPos, maxNoiseAgeSeconds)

    tryEscalate(objSnap.FusesCompleted, elapsed, effectiveDb)
    if effectiveDb >= PacingConfig.STAGE_1_CRITICAL_NOISE_DB then
        criticalNoiseCount += 1
    end

    local mode = PacingConfig.ClassifyNoiseBehavior(currentStage, effectiveDb)
    lastEvaluatedMode = mode
    lastEvaluatedDb = effectiveDb

    if loudestEvent ~= nil and mode ~= "Patrol" then
        return {
            Mode = mode,
            TargetPos = NoiseTypes.CloneVec3(loudestEvent.SourcePos),
            EffectiveDb = effectiveDb,
            Reason = loudestEvent.Reason,
            SourceUserId = loudestEvent.SourceUserId,
            Stage = currentStage,
            ShouldEngage = true,
        }
    end

    return {
        Mode = "Patrol",
        TargetPos = nil,
        EffectiveDb = 0,
        Reason = nil,
        SourceUserId = nil,
        Stage = currentStage,
        ShouldEngage = false,
    }
end

function HuntDirector.ValidateVentKick(
    player: any,
    ventTarget: any
): PacingConfig.VentKickValidationResult
    local userId = extractUserId(player)
    if not userId then
        return {
            Allowed = false,
            ReasonCode = "INVALID_PLAYER",
            Position = nil,
        }
    end

    if not isValidVentInstance(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "INVALID_TARGET_TYPE",
            Position = nil,
        }
    end

    if not hasCrawlspaceVentIdentity(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "NOT_A_VENT",
            Position = nil,
        }
    end

    if isVentAlreadyOpen(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "ALREADY_OPEN",
            Position = nil,
        }
    end

    local ventPos = extractVentPosition(ventTarget)
    if not ventPos then
        return {
            Allowed = false,
            ReasonCode = "INVALID_VENT_POSITION",
            Position = nil,
        }
    end

    local playerPos = extractPlayerPosition(player)
    if not playerPos then
        return {
            Allowed = false,
            ReasonCode = "MISSING_CHARACTER",
            Position = nil,
        }
    end

    local dx = playerPos.X - ventPos.X
    local dy = playerPos.Y - ventPos.Y
    local dz = playerPos.Z - ventPos.Z
    local dist = math.sqrt(dx * dx + dy * dy + dz * dz)
    if dist > ventMaxDistanceStuds then
        return {
            Allowed = false,
            ReasonCode = "TOO_FAR",
            Position = nil,
        }
    end

    local now = clockFn()
    local lastKick = lastVentKickByUserId[userId]
    if lastKick ~= nil and (now - lastKick) < ventCooldownSeconds then
        return {
            Allowed = false,
            ReasonCode = "RATE_LIMITED",
            Position = nil,
        }
    end

    lastVentKickByUserId[userId] = now
    return {
        Allowed = true,
        ReasonCode = "ALLOWED",
        Position = NoiseTypes.CloneVec3(ventPos),
    }
end

function HuntDirector.HandleVentKickRequest(
    player: any,
    ventTarget: any
): PacingConfig.VentKickValidationResult
    local result = HuntDirector.ValidateVentKick(player, ventTarget)
    if not result.Allowed or not result.Position then
        return result
    end

    if typeof(ventTarget) == "Instance" then
        local inst = ventTarget :: Instance
        inst:SetAttribute("IsOpen", true)
        if inst:IsA("BasePart") then
            inst.CanCollide = false
            inst.Transparency = 0.8
        end
    elseif type(ventTarget) == "table" then
        local tbl = ventTarget :: any
        if type(tbl.SetAttribute) == "function" then
            tbl:SetAttribute("IsOpen", true)
        elseif type(tbl.Attributes) == "table" then
            tbl.Attributes.IsOpen = true
        else
            tbl.IsOpen = true
        end
    end

    NoiseBus.EmitNoise(result.Position, PacingConfig.VENT_KICK.NoiseDb, player, "VentKick")
    return result
end

function HuntDirector.ValidateVentCrawl(
    player: any,
    ventTarget: any,
    isEntering: boolean?
): PacingConfig.VentCrawlValidationResult
    local userId = extractUserId(player)
    if not userId then
        return {
            Allowed = false,
            ReasonCode = "InvalidPlayer",
            Position = nil,
        }
    end

    if not isValidVentInstance(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "InvalidTarget",
            Position = nil,
        }
    end

    if not hasCrawlspaceVentIdentity(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "NotAVent",
            Position = nil,
        }
    end

    local entering = if isEntering == nil then true else isEntering
    if entering and not isVentAlreadyOpen(ventTarget) then
        return {
            Allowed = false,
            ReasonCode = "VentClosed",
            Position = nil,
        }
    end

    local ventPos = extractVentPosition(ventTarget)
    if not ventPos then
        return {
            Allowed = false,
            ReasonCode = "InvalidVentPosition",
            Position = nil,
        }
    end

    local playerPos = extractPlayerPosition(player)
    if playerPos then
        local dx = playerPos.X - ventPos.X
        local dy = playerPos.Y - ventPos.Y
        local dz = playerPos.Z - ventPos.Z
        local dist = math.sqrt(dx * dx + dy * dy + dz * dz)
        if dist > PacingConfig.VENT_CRAWL.MaxEntryDistanceStuds then
            return {
                Allowed = false,
                ReasonCode = "OutOfRange",
                Position = ventPos,
            }
        end
    end

    local now = clockFn()
    local lastCrawl = lastVentCrawlByUserId[userId]
    if lastCrawl and (now - lastCrawl) < PacingConfig.VENT_CRAWL.CooldownSeconds then
        return {
            Allowed = false,
            ReasonCode = "Cooldown",
            Position = ventPos,
        }
    end

    lastVentCrawlByUserId[userId] = now
    return {
        Allowed = true,
        ReasonCode = "VentCrawlAllowed",
        Position = ventPos,
    }
end

function HuntDirector.HandleVentCrawlRequest(
    player: any,
    ventTarget: any,
    isEntering: any
): PacingConfig.VentCrawlValidationResult
    if isEntering ~= nil and type(isEntering) ~= "boolean" then
        return {
            Allowed = false,
            ReasonCode = "InvalidPayload",
            Position = nil,
        }
    end

    local result = HuntDirector.ValidateVentCrawl(player, ventTarget, isEntering :: boolean?)
    if not result.Allowed or not result.Position then
        return result
    end

    NoiseBus.EmitNoise(result.Position, PacingConfig.VENT_CRAWL.NoiseDb, player, "VentCrawl")
    return result
end

function HuntDirector.IsInitialized(): boolean
    return isInitialized
end

return HuntDirector
