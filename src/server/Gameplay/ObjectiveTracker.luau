--!strict
--[[
    ObjectiveTracker.luau
    Server-authoritative fuse/seal/ritual DAG tracker for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.Gameplay.ObjectiveTracker)

    Provides:
    - Init(playerCount) with Solo vs Co-op objective scaling
    - CompleteObjective(player, objectiveId) with strict payload & DAG prerequisite validation
    - GetSnapshot() returning an immutable-safe ObjectiveSnapshot
    - Players.PlayerRemoving cleanup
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

export type ObjectiveTrackerOptions = {
    PlayersService: any?,
    Clock: (() -> number)?,
}

local ObjectiveTracker = {}

local isInitialized = false
local currentPlayerCount = 1
local requirements: NoiseTypes.ScaledRequirements = NoiseTypes.GetScaledRequirements(1)

local completedIds: { [string]: boolean } = {}
local completedByUserId: { [number]: { string } } = {}
local fusesCompleted = 0
local sealsCompleted = 0
local ritualsCompleted = 0
local isFuseBoxOverloaded = false
local lastFuseInstallTime = -math.huge
local overloadCount = 0
local lastResetAttemptByUserId: { [number]: number } = {}
local clockFn: () -> number = os.clock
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

local function isNodeUnlocked(node: NoiseTypes.ObjectiveNode): boolean
    if completedIds[node.Id] then
        return false
    end

    for _, prereqId in ipairs(node.Prerequisites) do
        if not completedIds[prereqId] then
            return false
        end
    end

    if node.Id == "breaker_main" and fusesCompleted < requirements.FusesRequired then
        return false
    end

    if node.Id == "ritual_altar" and sealsCompleted < requirements.SealsRequired then
        return false
    end

    return true
end

function ObjectiveTracker.Init(playerCount: number, options: ObjectiveTrackerOptions?)
    disconnectAll()
    table.clear(completedIds)
    table.clear(completedByUserId)

    local normalizedCount = if NoiseTypes.IsFiniteNumber(playerCount)
        then math.clamp(math.floor(playerCount), 1, 4)
        else 1

    currentPlayerCount = normalizedCount
    requirements = NoiseTypes.GetScaledRequirements(normalizedCount)
    fusesCompleted = 0
    sealsCompleted = 0
    ritualsCompleted = 0
    isFuseBoxOverloaded = false
    lastFuseInstallTime = -math.huge
    overloadCount = 0
    table.clear(lastResetAttemptByUserId)
    clockFn = if options and options.Clock then options.Clock else os.clock

    local playersSvc = if options and options.PlayersService then options.PlayersService else Players
    if playersSvc and playersSvc.PlayerRemoving then
        local removingConn = playersSvc.PlayerRemoving:Connect(function(player: Player)
            ObjectiveTracker.CleanupPlayer(player)
        end)
        table.insert(connections, removingConn)
    end

    isInitialized = true
end

function ObjectiveTracker.Reset()
    disconnectAll()
    table.clear(completedIds)
    table.clear(completedByUserId)
    currentPlayerCount = 1
    requirements = NoiseTypes.GetScaledRequirements(1)
    fusesCompleted = 0
    sealsCompleted = 0
    ritualsCompleted = 0
    isFuseBoxOverloaded = false
    lastFuseInstallTime = -math.huge
    overloadCount = 0
    table.clear(lastResetAttemptByUserId)
    clockFn = os.clock
    isInitialized = false
end

function ObjectiveTracker.CleanupPlayer(player: any)
    local userId = extractUserId(player)
    if userId then
        completedByUserId[userId] = nil
        lastResetAttemptByUserId[userId] = nil
    end
end

function ObjectiveTracker.CompleteObjective(player: any, objectiveId: any): (boolean, string)
    local userId = extractUserId(player)
    if not userId then
        return false, "INVALID_PLAYER"
    end

    if not NoiseTypes.IsValidObjectiveId(objectiveId) then
        return false, "INVALID_OBJECTIVE_ID"
    end

    local id = objectiveId :: string
    if completedIds[id] then
        return false, "ALREADY_COMPLETED"
    end

    local node = NoiseTypes.GetObjectiveNode(id)
    if not node then
        return false, "INVALID_OBJECTIVE_ID"
    end

    for _, prereqId in ipairs(node.Prerequisites) do
        if not completedIds[prereqId] then
            return false, "PREREQUISITES_NOT_MET"
        end
    end

    if id == "breaker_main" and fusesCompleted < requirements.FusesRequired then
        return false, "FUSES_INCOMPLETE"
    end

    if (node.Category == "Fuse" or id == "breaker_main") and isFuseBoxOverloaded then
        return false, "FUSE_BOX_OVERLOADED"
    end

    if id == "ritual_altar" and sealsCompleted < requirements.SealsRequired then
        return false, "SEALS_INCOMPLETE"
    end

    completedIds[id] = true

    local playerList = completedByUserId[userId]
    if not playerList then
        playerList = {}
        completedByUserId[userId] = playerList
    end
    table.insert(playerList, id)

    if node.Category == "Fuse" then
        fusesCompleted += 1
        local now = clockFn()
        local overloadCfg = PacingConfig.FUSE_BOX_OVERLOAD
        if currentPlayerCount >= overloadCfg.CoopMinPlayers then
            if (now - lastFuseInstallTime) <= overloadCfg.RapidInstallWindowSeconds then
                isFuseBoxOverloaded = true
                overloadCount += 1
            end
        end
        lastFuseInstallTime = now
    elseif node.Category == "Seal" then
        sealsCompleted += 1
    elseif node.Category == "Ritual" then
        ritualsCompleted += 1
    end

    return true, "COMPLETED"
end

function ObjectiveTracker.GetSnapshot(): NoiseTypes.ObjectiveSnapshot
    local completedCopy: { [string]: boolean } = {}
    for id, done in pairs(completedIds) do
        completedCopy[id] = done
    end

    local unlockedIds: { string } = {}
    for _, node in ipairs(NoiseTypes.OBJECTIVE_DAG) do
        if isNodeUnlocked(node) then
            table.insert(unlockedIds, node.Id)
        end
    end

    return {
        PlayerCount = currentPlayerCount,
        IsSolo = requirements.IsSolo,
        FusesRequired = requirements.FusesRequired,
        FusesCompleted = fusesCompleted,
        SealsRequired = requirements.SealsRequired,
        SealsCompleted = sealsCompleted,
        RitualsRequired = requirements.RitualsRequired,
        RitualsCompleted = ritualsCompleted,
        CompletedIds = completedCopy,
        UnlockedIds = unlockedIds,
        IsMainEscapeReady = ritualsCompleted >= requirements.RitualsRequired,
    }
end

function ObjectiveTracker.IsInitialized(): boolean
    return isInitialized
end

function ObjectiveTracker.IsFuseBoxOverloaded(): boolean
    return isFuseBoxOverloaded
end

function ObjectiveTracker.GetOverloadCount(): number
    return overloadCount
end

function ObjectiveTracker.ResetCircuitBreaker(player: any): (boolean, string)
    local userId = extractUserId(player)
    if not userId then
        return false, "INVALID_PLAYER"
    end

    if not isFuseBoxOverloaded then
        return false, "NOT_OVERLOADED"
    end

    local now = clockFn()
    local lastAttempt = lastResetAttemptByUserId[userId]
    if lastAttempt and (now - lastAttempt) < PacingConfig.FUSE_BOX_OVERLOAD.ResetCooldownSeconds then
        return false, "COOLDOWN_ACTIVE"
    end

    lastResetAttemptByUserId[userId] = now
    isFuseBoxOverloaded = false
    lastFuseInstallTime = -math.huge
    return true, "BREAKER_RESET"
end

return ObjectiveTracker
