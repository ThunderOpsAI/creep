--!strict
--[[
    PlayerDataService.luau
    Safe DataStoreService persistence with automatic in-memory mock fallback
    for Studio / offline environments, retry-protected GetAsync/UpdateAsync,
    schema reconciliation, BindToClose flush, and PlayerRemoving cleanup.

    Architecture: Rojo Server Module (ServerScriptService.Server.Meta.PlayerDataService)
]]

local DataStoreService = game:GetService("DataStoreService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local MetaConfig = require(
    ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Meta"):WaitForChild("MetaConfig") :: ModuleScript
)

export type PlayerProfile = MetaConfig.PlayerProfile

local PlayerDataService = {}

local MAX_RETRIES = 4
local BASE_RETRY_DELAY = 0.6
local BIND_TO_CLOSE_TIMEOUT = 8.0

local dataStore: DataStore? = nil
local useMockStore = false
local mockMemoryStore: { [string]: PlayerProfile } = {}

local activeProfiles: { [number]: PlayerProfile } = {}
local dirtyFlags: { [number]: boolean } = {}
local loadingLocks: { [number]: boolean } = {}
local connections: { RBXScriptConnection } = {}
local initialized = false
local isShuttingDown = false

local function getProfileKey(userId: number): string
    return "player_" .. tostring(userId)
end

local function deepCopy(value: any): any
    if typeof(value) ~= "table" then
        return value
    end
    local copy: { [any]: any } = {}
    for k, v in pairs(value :: { [any]: any }) do
        copy[k] = deepCopy(v)
    end
    return copy
end

local function reconcileTable(target: { [any]: any }, template: { [any]: any })
    for key, defaultVal in pairs(template) do
        if target[key] == nil then
            target[key] = deepCopy(defaultVal)
        elseif typeof(defaultVal) == "table" and typeof(target[key]) == "table" then
            reconcileTable(target[key] :: { [any]: any }, defaultVal :: { [any]: any })
        end
    end
end

local function reconcileProfile(userId: number, rawData: any): PlayerProfile
    local template = MetaConfig.CreateDefaultProfile(userId)
    if typeof(rawData) ~= "table" then
        return template
    end

    local profile = deepCopy(rawData) :: { [any]: any }
    reconcileTable(profile, template :: { [any]: any })

    profile.UserId = userId
    profile.SchemaVersion = MetaConfig.SCHEMA_VERSION

    -- Ensure default cosmetics remain unlocked
    local unlocked = profile.UnlockedCosmetics :: { [string]: boolean }
    unlocked[MetaConfig.DEFAULT_COSMETICS.FlashlightSkin] = true
    unlocked[MetaConfig.DEFAULT_COSMETICS.LobbyTitle] = true

    return profile :: PlayerProfile
end

local function initDataStore()
    if RunService:IsStudio() then
        -- Probe DataStore availability; if Studio API access is disabled or offline, fall back cleanly
        local ok, storeOrErr = pcall(function()
            local ds = DataStoreService:GetDataStore(MetaConfig.DATASTORE_NAME)
            ds:GetAsync("__studio_probe__")
            return ds
        end)
        if ok and storeOrErr then
            dataStore = storeOrErr :: DataStore
            useMockStore = false
        else
            useMockStore = true
            warn("[PlayerDataService] Studio DataStore unavailable; using in-memory mock store.")
        end
        return
    end

    local ok, storeOrErr = pcall(function()
        return DataStoreService:GetDataStore(MetaConfig.DATASTORE_NAME)
    end)
    if ok and storeOrErr then
        dataStore = storeOrErr :: DataStore
        useMockStore = false
    else
        useMockStore = true
        warn("[PlayerDataService] Failed to acquire DataStore (" .. tostring(storeOrErr) .. "); using mock store.")
    end
end

local function retryDataStoreCall<T>(label: string, fn: () -> T): (boolean, T?)
    local lastErr: any = nil
    for attempt = 1, MAX_RETRIES do
        local ok, result = pcall(fn)
        if ok then
            return true, result
        end
        lastErr = result
        if attempt < MAX_RETRIES then
            local backoff = BASE_RETRY_DELAY * (2 ^ (attempt - 1))
            task.wait(backoff)
        end
    end
    warn(string.format("[PlayerDataService] %s failed after %d attempts: %s", label, MAX_RETRIES, tostring(lastErr)))
    return false, nil
end

local function readFromStore(userId: number): (boolean, any)
    local key = getProfileKey(userId)
    if useMockStore or not dataStore then
        local cached = mockMemoryStore[key]
        return true, if cached then deepCopy(cached) else nil
    end

    local ds = dataStore :: DataStore
    return retryDataStoreCall("GetAsync(" .. key .. ")", function()
        return ds:GetAsync(key)
    end)
end

local function writeToStore(userId: number, profile: PlayerProfile): boolean
    local key = getProfileKey(userId)
    profile.UpdatedAt = os.time()

    if useMockStore or not dataStore then
        mockMemoryStore[key] = deepCopy(profile) :: PlayerProfile
        return true
    end

    local ds = dataStore :: DataStore
    local snapshot = deepCopy(profile) :: PlayerProfile

    local ok, _ = retryDataStoreCall("UpdateAsync(" .. key .. ")", function()
        return ds:UpdateAsync(key, function(_existing: any)
            return snapshot
        end)
    end)

    return ok
end

function PlayerDataService.IsUsingMockStore(): boolean
    return useMockStore
end

function PlayerDataService.GetActiveProfileCount(): number
    local count = 0
    for _ in pairs(activeProfiles) do
        count += 1
    end
    return count
end

function PlayerDataService.ClearMockStore()
    if RunService:IsStudio() then
        table.clear(mockMemoryStore)
    end
end

function PlayerDataService.LoadProfile(player: Player): PlayerProfile?
    local userId = player.UserId
    if activeProfiles[userId] then
        return activeProfiles[userId]
    end

    if loadingLocks[userId] then
        while loadingLocks[userId] and player:IsDescendantOf(Players) do
            task.wait(0.05)
        end
        return activeProfiles[userId]
    end

    loadingLocks[userId] = true
    local ok, rawData = readFromStore(userId)
    loadingLocks[userId] = nil

    if not player:IsDescendantOf(Players) then
        return nil
    end

    if not ok then
        -- Fall back to in-memory default profile without overwriting remote data
        local fallback = MetaConfig.CreateDefaultProfile(userId)
        activeProfiles[userId] = fallback
        dirtyFlags[userId] = false
        warn("[PlayerDataService] Using transient fallback profile for " .. player.Name)
        return fallback
    end

    local profile = reconcileProfile(userId, rawData)
    activeProfiles[userId] = profile
    dirtyFlags[userId] = rawData == nil

    return profile
end

function PlayerDataService.GetProfile(player: Player): PlayerProfile?
    return activeProfiles[player.UserId]
end

function PlayerDataService.MutateProfile(player: Player, mutator: (profile: PlayerProfile) -> boolean): boolean
    local profile = activeProfiles[player.UserId]
    if not profile then
        return false
    end

    local changed = mutator(profile)
    if changed then
        profile.UpdatedAt = os.time()
        dirtyFlags[player.UserId] = true
    end
    return changed
end

function PlayerDataService.SaveProfile(player: Player): boolean
    local userId = player.UserId
    local profile = activeProfiles[userId]
    if not profile then
        return false
    end

    local ok = writeToStore(userId, profile)
    if ok then
        dirtyFlags[userId] = false
    end
    return ok
end

local function onPlayerRemoving(player: Player)
    local userId = player.UserId
    local profile = activeProfiles[userId]
    if profile and dirtyFlags[userId] and not isShuttingDown then
        writeToStore(userId, profile)
    end
    activeProfiles[userId] = nil
    dirtyFlags[userId] = nil
    loadingLocks[userId] = nil
end

local function onBindToClose()
    isShuttingDown = true
    local pendingSaves = 0

    for userId, profile in pairs(activeProfiles) do
        if dirtyFlags[userId] then
            pendingSaves += 1
            task.spawn(function()
                writeToStore(userId, profile)
                dirtyFlags[userId] = false
                pendingSaves -= 1
            end)
        end
    end

    local elapsed = 0
    while pendingSaves > 0 and elapsed < BIND_TO_CLOSE_TIMEOUT do
        task.wait(0.1)
        elapsed += 0.1
    end
end

function PlayerDataService.Init()
    if initialized then
        return
    end
    initialized = true

    initDataStore()

    table.insert(
        connections,
        Players.PlayerAdded:Connect(function(player: Player)
            task.spawn(function()
                PlayerDataService.LoadProfile(player)
            end)
        end)
    )

    table.insert(connections, Players.PlayerRemoving:Connect(onPlayerRemoving))

    -- Load any players already present before Init() ran
    for _, player in ipairs(Players:GetPlayers()) do
        task.spawn(function()
            PlayerDataService.LoadProfile(player)
        end)
    end

    game:BindToClose(onBindToClose)
end

function PlayerDataService.ValidateFlashlightSkinUnlock(player: Player, skinId: string): (boolean, string?)
    if typeof(player) ~= "Instance" or not player:IsA("Player") then
        return false, "InvalidPlayer"
    end
    if not MetaConfig.IsValidFlashlightSkin(skinId) then
        return false, "InvalidFlashlightSkin"
    end

    local profile = activeProfiles[player.UserId]
    if not profile then
        if RunService:IsStudio() and useMockStore then
            return skinId == MetaConfig.DEFAULT_COSMETICS.FlashlightSkin, "StudioMockProfileUnavailable"
        end
        return false, "ProfileNotLoaded"
    end

    if profile.UnlockedCosmetics[skinId] == true then
        return true, nil
    end

    return false, "SkinNotUnlocked"
end

function PlayerDataService.ValidateBadgeUnlock(player: Player, badgeId: string): (boolean, string?)
    if typeof(player) ~= "Instance" or not player:IsA("Player") then
        return false, "InvalidPlayer"
    end
    if not MetaConfig.IsValidBadgeId(badgeId) then
        return false, "InvalidBadgeId"
    end

    local profile = activeProfiles[player.UserId]
    if not profile then
        if RunService:IsStudio() and useMockStore then
            return false, "StudioMockProfileUnavailable"
        end
        return false, "ProfileNotLoaded"
    end

    if profile.UnlockedBadges[badgeId] ~= nil then
        return true, nil
    end

    return false, "BadgeNotUnlocked"
end

function PlayerDataService.Destroy()
    for _, conn in ipairs(connections) do
        conn:Disconnect()
    end
    table.clear(connections)
    table.clear(activeProfiles)
    table.clear(dirtyFlags)
    table.clear(loadingLocks)
    initialized = false
end

return PlayerDataService
