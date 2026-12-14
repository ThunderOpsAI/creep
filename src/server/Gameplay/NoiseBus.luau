--!strict
--[[
    NoiseBus.luau
    Server-authoritative acoustic bus for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.Gameplay.NoiseBus)

    Provides:
    - Init() with Players.PlayerRemoving cleanup and rate-limited NoiseEmitted RemoteEvent validation
    - EmitNoise(sourcePos, baseDb, sourcePlayer?, reason?)
    - GetRecentLoudestEvent(listenerPos?, maxAgeSeconds?) with multi-floor attenuation ranking
]]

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

export type NoiseListener = (emission: NoiseTypes.NoiseEmission) -> ()

export type NoiseBusOptions = {
    EventTTLSeconds: number?,
    RateLimitSeconds: number?,
    MaxClientDb: number?,
    MaxClientDistanceStuds: number?,
    Clock: (() -> number)?,
    AttenuationConfig: NoiseTypes.AttenuationConfig?,
    NoiseRemoteEvent: RemoteEvent?,
    PlayersService: any?,
}

local DEFAULT_EVENT_TTL = 8.0
local DEFAULT_RATE_LIMIT = 0.25
local DEFAULT_MAX_CLIENT_DB = 85.0
local DEFAULT_MAX_CLIENT_DIST = 48.0
local MAX_HISTORY_SIZE = 64

local NoiseBus = {}

local isInitialized = false
local eventTTL = DEFAULT_EVENT_TTL
local rateLimitSeconds = DEFAULT_RATE_LIMIT
local maxClientDb = DEFAULT_MAX_CLIENT_DB
local maxClientDistance = DEFAULT_MAX_CLIENT_DIST
local clockFn: () -> number = os.clock
local attenuationConfig: NoiseTypes.AttenuationConfig = NoiseTypes.DEFAULT_ATTENUATION

local history: { NoiseTypes.NoiseEmission } = {}
local lastEmitByUserId: { [number]: number } = {}
local lastDecoyByUserId: { [number]: number } = {}
local listeners: { NoiseListener } = {}
local connections: { RBXScriptConnection } = {}

local function disconnectAll()
    for _, conn in ipairs(connections) do
        conn:Disconnect()
    end
    table.clear(connections)
end

local function pruneExpired(now: number)
    local writeIdx = 1
    for i = 1, #history do
        local ev = history[i]
        if (now - ev.Timestamp) <= eventTTL then
            if writeIdx ~= i then
                history[writeIdx] = ev
            end
            writeIdx += 1
        end
    end
    for i = writeIdx, #history do
        history[i] = nil
    end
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

local function validateClientDistance(player: any, sourcePos: NoiseTypes.Vec3Like): boolean
    if typeof(player) ~= "Instance" and type(player) ~= "table" then
        return false
    end
    local character = (player :: any).Character
    if not character then
        return true
    end
    local rootPart = if typeof(character) == "Instance"
        then character:FindFirstChild("HumanoidRootPart")
        else (character :: any).HumanoidRootPart
    if not rootPart then
        return true
    end
    local pos = (rootPart :: any).Position
    if not NoiseTypes.IsValidVec3Like(pos) then
        return true
    end
    local dx = pos.X - sourcePos.X
    local dy = pos.Y - sourcePos.Y
    local dz = pos.Z - sourcePos.Z
    return math.sqrt(dx * dx + dy * dy + dz * dz) <= maxClientDistance
end

local function resolveNoiseRemote(overrideRemote: RemoteEvent?): RemoteEvent?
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
            local okEvent, remote = pcall((net :: any).ServerGetEvent, "NoiseEmitted")
            if okEvent and remote then
                return remote :: RemoteEvent
            end
        end
    end
    return nil
end

local function handleClientNoiseEvent(player: Player, sourcePos: any, baseDb: any, reason: any)
    local userId = extractUserId(player)
    if not userId then
        return
    end

    local now = clockFn()
    local lastTime = lastEmitByUserId[userId]
    if lastTime and (now - lastTime) < rateLimitSeconds then
        return
    end

    if not NoiseTypes.IsValidVec3Like(sourcePos) then
        return
    end
    if not NoiseTypes.IsFiniteNumber(baseDb) or baseDb <= 0 then
        return
    end
    if reason ~= nil and not NoiseTypes.IsValidNoiseReason(reason) then
        return
    end
    if not validateClientDistance(player, sourcePos :: NoiseTypes.Vec3Like) then
        return
    end

    lastEmitByUserId[userId] = now
    local clampedDb = math.min(baseDb :: number, maxClientDb)
    local resolvedReason: NoiseTypes.NoiseReason = if reason ~= nil
        then (reason :: NoiseTypes.NoiseReason)
        else "Sprint"

    NoiseBus.EmitNoise(sourcePos :: NoiseTypes.Vec3Like, clampedDb, player, resolvedReason)
end

function NoiseBus.Init(options: NoiseBusOptions?)
    disconnectAll()
    table.clear(history)
    table.clear(lastEmitByUserId)

    local opts = options or ({} :: NoiseBusOptions)
    eventTTL = opts.EventTTLSeconds or DEFAULT_EVENT_TTL
    rateLimitSeconds = opts.RateLimitSeconds or DEFAULT_RATE_LIMIT
    maxClientDb = opts.MaxClientDb or DEFAULT_MAX_CLIENT_DB
    maxClientDistance = opts.MaxClientDistanceStuds or DEFAULT_MAX_CLIENT_DIST
    clockFn = opts.Clock or os.clock
    attenuationConfig = opts.AttenuationConfig or NoiseTypes.DEFAULT_ATTENUATION

    local playersSvc = opts.PlayersService or Players
    if playersSvc and playersSvc.PlayerRemoving then
        local removingConn = playersSvc.PlayerRemoving:Connect(function(player: Player)
            NoiseBus.CleanupPlayer(player)
        end)
        table.insert(connections, removingConn)
    end

    local noiseRemote = resolveNoiseRemote(opts.NoiseRemoteEvent)
    if noiseRemote then
        local remoteConn = noiseRemote.OnServerEvent:Connect(handleClientNoiseEvent)
        table.insert(connections, remoteConn)
    end

    isInitialized = true
end

function NoiseBus.Reset()
    disconnectAll()
    table.clear(history)
    table.clear(lastEmitByUserId)
    table.clear(lastDecoyByUserId)
    table.clear(listeners)
    isInitialized = false
end

function NoiseBus.CleanupPlayer(player: any)
    local userId = extractUserId(player)
    if userId then
        lastEmitByUserId[userId] = nil
        lastDecoyByUserId[userId] = nil
    end
end

function NoiseBus.Subscribe(listener: NoiseListener): () -> ()
    table.insert(listeners, listener)
    return function()
        for i, fn in ipairs(listeners) do
            if fn == listener then
                table.remove(listeners, i)
                break
            end
        end
    end
end

function NoiseBus.EmitNoise(
    sourcePos: NoiseTypes.Vec3Like,
    baseDb: number,
    sourcePlayer: any?,
    reason: NoiseTypes.NoiseReason?
): NoiseTypes.NoiseEmission?
    if not NoiseTypes.IsValidVec3Like(sourcePos) then
        return nil
    end
    if not NoiseTypes.IsFiniteNumber(baseDb) or baseDb <= 0 then
        return nil
    end
    if reason ~= nil and not NoiseTypes.IsValidNoiseReason(reason) then
        return nil
    end

    local now = clockFn()
    pruneExpired(now)

    local clampedDb = math.clamp(baseDb, NoiseTypes.MIN_BASE_DB, NoiseTypes.MAX_BASE_DB)
    local floorIndex = NoiseTypes.GetFloorIndex(sourcePos.Y, attenuationConfig.FloorHeightStuds)
    local emission: NoiseTypes.NoiseEmission = {
        SourcePos = NoiseTypes.CloneVec3(sourcePos),
        BaseDb = clampedDb,
        FloorIndex = floorIndex,
        SourceUserId = extractUserId(sourcePlayer),
        Reason = (reason or "Sprint") :: NoiseTypes.NoiseReason,
        Timestamp = now,
    }

    if #history >= MAX_HISTORY_SIZE then
        table.remove(history, 1)
    end
    table.insert(history, emission)

    for _, listener in ipairs(listeners) do
        listener(emission)
    end

    return emission
end

function NoiseBus.GetRecentLoudestEvent(
    listenerPos: NoiseTypes.Vec3Like?,
    maxAgeSeconds: number?
): (NoiseTypes.NoiseEmission?, number)
    local now = clockFn()
    pruneExpired(now)

    local ageLimit = if maxAgeSeconds ~= nil and NoiseTypes.IsFiniteNumber(maxAgeSeconds) and maxAgeSeconds > 0
        then maxAgeSeconds
        else eventTTL

    local bestEvent: NoiseTypes.NoiseEmission? = nil
    local bestDb = 0

    local hasValidListener = listenerPos ~= nil and NoiseTypes.IsValidVec3Like(listenerPos)

    for _, ev in ipairs(history) do
        if (now - ev.Timestamp) <= ageLimit then
            local scoreDb = if hasValidListener
                then NoiseTypes.ComputeAttenuatedNoise(
                    ev.SourcePos,
                    listenerPos :: NoiseTypes.Vec3Like,
                    ev.BaseDb,
                    attenuationConfig
                )
                else ev.BaseDb

            if scoreDb > bestDb or (scoreDb == bestDb and bestEvent ~= nil and ev.Timestamp >= bestEvent.Timestamp) then
                bestDb = scoreDb
                bestEvent = ev
            end
        end
    end

    return bestEvent, bestDb
end

function NoiseBus.ValidateAndEmitDecoy(player: any, targetPos: any): PacingConfig.DecoyValidationResult
    local userId = extractUserId(player)
    if not userId then
        return {
            Allowed = false,
            ReasonCode = "InvalidPlayer",
            Position = nil,
            EffectiveDb = nil,
        }
    end

    if not NoiseTypes.IsValidVec3Like(targetPos) then
        return {
            Allowed = false,
            ReasonCode = "InvalidPosition",
            Position = nil,
            EffectiveDb = nil,
        }
    end

    local posVec: NoiseTypes.Vec3Like = {
        X = (targetPos :: NoiseTypes.Vec3Like).X,
        Y = (targetPos :: NoiseTypes.Vec3Like).Y,
        Z = (targetPos :: NoiseTypes.Vec3Like).Z,
    }

    local character = if typeof(player) == "Instance" or type(player) == "table" then (player :: any).Character else nil
    if character then
        local rootPart = if typeof(character) == "Instance"
            then character:FindFirstChild("HumanoidRootPart")
            else (character :: any).HumanoidRootPart
        if rootPart and NoiseTypes.IsValidVec3Like((rootPart :: any).Position) then
            local pPos = (rootPart :: any).Position :: NoiseTypes.Vec3Like
            local dx = pPos.X - posVec.X
            local dy = pPos.Y - posVec.Y
            local dz = pPos.Z - posVec.Z
            local dist = math.sqrt(dx * dx + dy * dy + dz * dz)
            if dist > PacingConfig.DECOY.MaxDistanceStuds then
                return {
                    Allowed = false,
                    ReasonCode = "OutOfRange",
                    Position = posVec,
                    EffectiveDb = nil,
                }
            end
        end
    end

    local now = clockFn()
    local lastDecoy = lastDecoyByUserId[userId]
    if lastDecoy and (now - lastDecoy) < PacingConfig.DECOY.CooldownSeconds then
        return {
            Allowed = false,
            ReasonCode = "Cooldown",
            Position = posVec,
            EffectiveDb = nil,
        }
    end

    lastDecoyByUserId[userId] = now
    local emission = NoiseBus.EmitNoise(posVec, PacingConfig.DECOY.NoiseDb, player, "Decoy")
    return {
        Allowed = true,
        ReasonCode = "DecoyEmitted",
        Position = posVec,
        EffectiveDb = if emission then emission.BaseDb else PacingConfig.DECOY.NoiseDb,
    }
end

function NoiseBus.IsInitialized(): boolean
    return isInitialized
end

return NoiseBus
