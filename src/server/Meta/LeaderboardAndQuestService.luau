--!strict
--[[
    LeaderboardAndQuestService.luau
    OrderedDataStore survival/speedrun leaderboards (with Studio mock fallback),
    daily survival quest tracker, achievement badge awarder, and server-validated
    MarketplaceService cosmetic/pass ownership & ProcessReceipt handler.

    Architecture: Rojo Server Module (ServerScriptService.Server.Meta.LeaderboardAndQuestService)
]]

local BadgeService = game:GetService("BadgeService")
local DataStoreService = game:GetService("DataStoreService")
local MarketplaceService = game:GetService("MarketplaceService")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local MetaConfig = require(
    ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Meta"):WaitForChild("MetaConfig") :: ModuleScript
)
local PlayerDataService = require(script.Parent.PlayerDataService)

export type LeaderboardBoard = "Escapes" | "Speedrun"

export type LeaderboardEntry = {
    UserId: number,
    Value: number,
    Rank: number,
}

type ReceiptInfo = {
    PlayerId: number,
    PlaceIdWherePurchased: number,
    PurchaseId: string,
    ProductId: number,
    CurrencySpent: number,
}

local LeaderboardAndQuestService = {}

local MAX_RETRIES = 3
local BASE_RETRY_DELAY = 0.5
local RATE_LIMIT_SECONDS = 0.5
local MIN_VALID_ESCAPE_SECONDS = MetaConfig.MIN_VALID_ESCAPE_SECONDS
local MAX_VALID_ESCAPE_SECONDS = MetaConfig.MAX_VALID_ESCAPE_SECONDS
local META_REMOTES_FOLDER = "MetaRemotes"

local escapesBoard: OrderedDataStore? = nil
local speedrunBoard: OrderedDataStore? = nil
local useMockBoards = false

local mockEscapesScores: { [number]: number } = {}
local mockSpeedrunScores: { [number]: number } = {}

local gamePassCache: { [number]: { [string]: boolean } } = {}
local rateLimitTimestamps: { [number]: { [string]: number } } = {}
local connections: { RBXScriptConnection } = {}
local initialized = false

local metaStateSyncEvent: RemoteEvent? = nil

local function isRateLimited(player: Player, action: string): boolean
    local now = os.clock()
    local perPlayer = rateLimitTimestamps[player.UserId]
    if not perPlayer then
        perPlayer = {}
        rateLimitTimestamps[player.UserId] = perPlayer
    end

    local lastTime = perPlayer[action] or 0
    if (now - lastTime) < RATE_LIMIT_SECONDS then
        return true
    end
    perPlayer[action] = now
    return false
end

local function retryCall<T>(label: string, fn: () -> T): (boolean, T?)
    local lastErr: any = nil
    for attempt = 1, MAX_RETRIES do
        local ok, result = pcall(fn)
        if ok then
            return true, result
        end
        lastErr = result
        if attempt < MAX_RETRIES then
            task.wait(BASE_RETRY_DELAY * (2 ^ (attempt - 1)))
        end
    end
    warn(string.format("[LeaderboardAndQuestService] %s failed: %s", label, tostring(lastErr)))
    return false, nil
end

local function initOrderedDataStores()
    if RunService:IsStudio() then
        local ok, esc, spd = pcall(function()
            local e = DataStoreService:GetOrderedDataStore(MetaConfig.LEADERBOARD_ESCAPES_NAME)
            local s = DataStoreService:GetOrderedDataStore(MetaConfig.LEADERBOARD_SPEEDRUN_NAME)
            e:GetSortedAsync(false, 1)
            return e, s
        end)
        if ok and esc and spd then
            escapesBoard = esc :: OrderedDataStore
            speedrunBoard = spd :: OrderedDataStore
            useMockBoards = false
        else
            useMockBoards = true
            warn("[LeaderboardAndQuestService] Studio OrderedDataStore unavailable; using mock leaderboards.")
        end
        return
    end

    local ok, esc, spd = pcall(function()
        return DataStoreService:GetOrderedDataStore(MetaConfig.LEADERBOARD_ESCAPES_NAME),
            DataStoreService:GetOrderedDataStore(MetaConfig.LEADERBOARD_SPEEDRUN_NAME)
    end)
    if ok and esc and spd then
        escapesBoard = esc :: OrderedDataStore
        speedrunBoard = spd :: OrderedDataStore
        useMockBoards = false
    else
        useMockBoards = true
        warn("[LeaderboardAndQuestService] OrderedDataStore init failed; using mock leaderboards.")
    end
end

local function getOrCreateMetaRemotes(): Folder
    local existing = ReplicatedStorage:FindFirstChild(META_REMOTES_FOLDER)
    if existing and existing:IsA("Folder") then
        return existing
    end
    local folder = Instance.new("Folder")
    folder.Name = META_REMOTES_FOLDER
    folder.Parent = ReplicatedStorage
    return folder
end

local function getOrCreateRemoteEvent(folder: Folder, name: string): RemoteEvent
    local found = folder:FindFirstChild(name)
    if found and found:IsA("RemoteEvent") then
        return found
    end
    local ev = Instance.new("RemoteEvent")
    ev.Name = name
    ev.Parent = folder
    return ev
end

local function getOrCreateRemoteFunction(folder: Folder, name: string): RemoteFunction
    local found = folder:FindFirstChild(name)
    if found and found:IsA("RemoteFunction") then
        return found
    end
    local fn = Instance.new("RemoteFunction")
    fn.Name = name
    fn.Parent = folder
    return fn
end

local function syncPlayerMeta(player: Player)
    if not metaStateSyncEvent then
        return
    end
    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return
    end
    metaStateSyncEvent:FireClient(player, {
        ScrapTokens = profile.ScrapTokens,
        ReviveTokens = profile.ReviveTokens,
        UnlockedCosmetics = profile.UnlockedCosmetics,
        EquippedCosmetics = profile.EquippedCosmetics,
        UnlockedBadges = profile.UnlockedBadges,
        Stats = profile.Stats,
        DailyQuests = profile.DailyQuests,
    })
end

function LeaderboardAndQuestService.IsUsingMockLeaderboards(): boolean
    return useMockBoards
end

function LeaderboardAndQuestService.HasGamePass(player: Player, passKey: string): boolean
    local passDef = MetaConfig.GAME_PASSES[passKey]
    if not passDef then
        return false
    end

    local userId = player.UserId
    local cache = gamePassCache[userId]
    if cache and cache[passKey] ~= nil then
        return cache[passKey]
    end

    -- Placeholder ID (0) cannot be owned via MarketplaceService
    if passDef.PassId <= 0 then
        return false
    end

    local ok, owns = pcall(function()
        return MarketplaceService:UserOwnsGamePassAsync(userId, passDef.PassId)
    end)

    local verified = if ok and owns == true then true else false
    if not gamePassCache[userId] then
        gamePassCache[userId] = {}
    end
    gamePassCache[userId][passKey] = verified

    -- Sync bonus cosmetics if pass is verified server-side
    if verified then
        PlayerDataService.MutateProfile(player, function(profile)
            local changed = false
            for _, cosmeticId in ipairs(passDef.BonusCosmetics) do
                if not profile.UnlockedCosmetics[cosmeticId] then
                    profile.UnlockedCosmetics[cosmeticId] = true
                    changed = true
                end
            end
            return changed
        end)
    end

    return verified
end

function LeaderboardAndQuestService.RefreshDailyQuests(player: Player)
    local todayKey = MetaConfig.GetUtcDayKey()
    local updated = PlayerDataService.MutateProfile(player, function(profile)
        if profile.DailyQuests.DayKey == todayKey then
            return false
        end

        -- Check consecutive day streak
        local yesterdayKey = MetaConfig.GetUtcDayKey(os.time() - 86400)
        if profile.Stats.LastDailyDayKey == yesterdayKey then
            profile.Stats.DailyStreak += 1
        else
            profile.Stats.DailyStreak = 1
        end
        profile.Stats.LastDailyDayKey = todayKey

        profile.DailyQuests = {
            DayKey = todayKey,
            Quests = MetaConfig.CreateDailyQuestMap(todayKey),
        }
        return true
    end)

    if updated then
        syncPlayerMeta(player)
    end
end

local function evaluateBadges(player: Player)
    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return
    end

    local statsTable = profile.Stats :: { [string]: any }
    local awardedAny = false

    for _, badgeDef in ipairs(MetaConfig.ACHIEVEMENT_BADGES) do
        if not profile.UnlockedBadges[badgeDef.Id] then
            local statValue = statsTable[badgeDef.StatKey]
            if typeof(statValue) == "number" and statValue >= badgeDef.Threshold then
                PlayerDataService.MutateProfile(player, function(p)
                    if p.UnlockedBadges[badgeDef.Id] then
                        return false
                    end
                    p.UnlockedBadges[badgeDef.Id] = os.time()
                    p.ScrapTokens += badgeDef.RewardScrap
                    return true
                end)
                awardedAny = true

                if badgeDef.RobloxBadgeId > 0 then
                    task.spawn(function()
                        pcall(function()
                            BadgeService:AwardBadge(player.UserId, badgeDef.RobloxBadgeId)
                        end)
                    end)
                end
            end
        end
    end

    if awardedAny then
        syncPlayerMeta(player)
    end
end

function LeaderboardAndQuestService.IncrementQuestProgress(
    player: Player,
    eventType: MetaConfig.QuestEventType,
    amount: number?
)
    local delta = amount or 1
    if typeof(delta) ~= "number" or delta ~= delta or delta <= 0 then
        return
    end
    local cleanDelta = math.floor(delta)
    if cleanDelta <= 0 then
        return
    end

    LeaderboardAndQuestService.RefreshDailyQuests(player)

    local questDefsById: { [string]: MetaConfig.DailyQuestDef } = {}
    for _, def in ipairs(MetaConfig.DAILY_QUESTS) do
        questDefsById[def.Id] = def
    end

    local changed = PlayerDataService.MutateProfile(player, function(profile)
        local anyChange = false
        for questId, progress in pairs(profile.DailyQuests.Quests) do
            local def = questDefsById[questId]
            if def and def.EventType == eventType and not progress.Completed then
                progress.Progress = math.min(progress.Target, progress.Progress + cleanDelta)
                anyChange = true
                if progress.Progress >= progress.Target then
                    progress.Completed = true
                    if not progress.RewardClaimed then
                        progress.RewardClaimed = true
                        profile.ScrapTokens += def.RewardScrap
                    end
                end
            end
        end
        return anyChange
    end)

    if changed then
        syncPlayerMeta(player)
    end
end

function LeaderboardAndQuestService.RecordEscapeRun(player: Player, durationSeconds: number, isSolo: boolean)
    if typeof(durationSeconds) ~= "number" or durationSeconds ~= durationSeconds then
        return
    end
    if durationSeconds < MIN_VALID_ESCAPE_SECONDS or durationSeconds > MAX_VALID_ESCAPE_SECONDS then
        warn(
            string.format(
                "[LeaderboardAndQuestService] Rejected out-of-bounds escape duration (%.2fs) for %s",
                durationSeconds,
                player.Name
            )
        )
        return
    end

    local durationMs = math.floor(durationSeconds * 1000)
    local totalEscapes = 0

    PlayerDataService.MutateProfile(player, function(profile)
        profile.Stats.TotalRuns += 1
        profile.Stats.TotalEscapes += 1
        if isSolo then
            profile.Stats.SoloEscapes += 1
        else
            profile.Stats.CoopEscapes += 1
        end

        local best = profile.Stats.BestSpeedrunSeconds
        if not best or durationSeconds < best then
            profile.Stats.BestSpeedrunSeconds = durationSeconds
        end

        totalEscapes = profile.Stats.TotalEscapes
        return true
    end)

    -- Update OrderedDataStores (or mock boards)
    local userId = player.UserId
    local key = tostring(userId)

    if useMockBoards or not escapesBoard or not speedrunBoard then
        mockEscapesScores[userId] = totalEscapes
        local prevMs = mockSpeedrunScores[userId]
        if not prevMs or durationMs < prevMs then
            mockSpeedrunScores[userId] = durationMs
        end
    else
        local eBoard = escapesBoard :: OrderedDataStore
        local sBoard = speedrunBoard :: OrderedDataStore
        task.spawn(function()
            retryCall("SetEscapes(" .. key .. ")", function()
                eBoard:SetAsync(key, totalEscapes)
                return true
            end)
            retryCall("UpdateSpeedrun(" .. key .. ")", function()
                sBoard:UpdateAsync(key, function(existing: any)
                    if typeof(existing) == "number" and existing > 0 and existing <= durationMs then
                        return existing
                    end
                    return durationMs
                end)
                return true
            end)
        end)
    end

    LeaderboardAndQuestService.IncrementQuestProgress(player, "EscapeRun", 1)
    if isSolo then
        LeaderboardAndQuestService.IncrementQuestProgress(player, "SoloEscape", 1)
    end
    evaluateBadges(player)
    syncPlayerMeta(player)
end

function LeaderboardAndQuestService.RecordStatEvent(
    player: Player,
    eventType: MetaConfig.QuestEventType,
    amount: number?
)
    local delta = math.floor(amount or 1)
    if delta <= 0 then
        return
    end

    PlayerDataService.MutateProfile(player, function(profile)
        if eventType == "InstallFuse" then
            profile.Stats.TotalFusesInstalled += delta
        elseif eventType == "FindLoreNote" then
            profile.Stats.TotalLoreNotesFound += delta
        elseif eventType == "SurviveHide" then
            profile.Stats.TotalHidesSurvived += delta
        elseif eventType == "ReviveAlly" then
            profile.Stats.TotalAlliesRevived += delta
        else
            return false
        end
        return true
    end)

    LeaderboardAndQuestService.IncrementQuestProgress(player, eventType, delta)
    evaluateBadges(player)
end

function LeaderboardAndQuestService.RecordDeath(player: Player)
    local updated = PlayerDataService.MutateProfile(player, function(profile)
        profile.Stats.TotalRuns += 1
        profile.Stats.TotalDeaths += 1
        return true
    end)
    if updated then
        syncPlayerMeta(player)
    end
end

function LeaderboardAndQuestService.GetPlayerEscapeRecord(player: Player): {
    BestSpeedrunSeconds: number?,
    TotalEscapes: number,
    UsingMockBoards: boolean,
}
    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return {
            BestSpeedrunSeconds = nil,
            TotalEscapes = 0,
            UsingMockBoards = useMockBoards,
        }
    end
    return {
        BestSpeedrunSeconds = profile.Stats.BestSpeedrunSeconds,
        TotalEscapes = profile.Stats.TotalEscapes,
        UsingMockBoards = useMockBoards,
    }
end

function LeaderboardAndQuestService.GetTopLeaderboard(board: LeaderboardBoard, limit: number?): { LeaderboardEntry }
    local count = math.clamp(math.floor(limit or 10), 1, 50)
    local isAscending = board == "Speedrun"

    if useMockBoards or not escapesBoard or not speedrunBoard then
        local source = if board == "Speedrun" then mockSpeedrunScores else mockEscapesScores
        local list: { LeaderboardEntry } = {}
        for userId, value in pairs(source) do
            table.insert(list, { UserId = userId, Value = value, Rank = 0 })
        end
        table.sort(list, function(a, b)
            if isAscending then
                return a.Value < b.Value
            end
            return a.Value > b.Value
        end)

        local trimmed: { LeaderboardEntry } = {}
        for i = 1, math.min(count, #list) do
            local entry = list[i]
            entry.Rank = i
            table.insert(trimmed, entry)
        end
        return trimmed
    end

    local targetStore = (if board == "Speedrun" then speedrunBoard else escapesBoard) :: OrderedDataStore
    local ok, pages = retryCall("GetSortedAsync(" .. board .. ")", function()
        return targetStore:GetSortedAsync(isAscending, count)
    end)

    if not ok or not pages then
        return {}
    end

    local entries: { LeaderboardEntry } = {}
    local currentPage = (pages :: DataStorePages):GetCurrentPage()
    for rank, item in ipairs(currentPage) do
        local uid = tonumber(item.key)
        if uid and typeof(item.value) == "number" then
            table.insert(entries, {
                UserId = uid,
                Value = item.value,
                Rank = rank,
            })
        end
    end
    return entries
end

function LeaderboardAndQuestService.PurchaseCosmeticWithScrap(player: Player, cosmeticId: string): (boolean, string)
    if typeof(cosmeticId) ~= "string" then
        return false, "Invalid cosmetic id"
    end

    local def = MetaConfig.COSMETICS[cosmeticId]
    if not def then
        return false, "Unknown cosmetic"
    end

    if def.RequiredGamePassKey then
        if LeaderboardAndQuestService.HasGamePass(player, def.RequiredGamePassKey) then
            return true, "Already unlocked via GamePass"
        end
        return false, "Requires GamePass"
    end

    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return false, "Profile not loaded"
    end

    if profile.UnlockedCosmetics[cosmeticId] then
        return true, "Already owned"
    end

    if profile.ScrapTokens < def.ScrapCost then
        return false, "Insufficient ScrapTokens"
    end

    local ok = PlayerDataService.MutateProfile(player, function(p)
        if p.UnlockedCosmetics[cosmeticId] or p.ScrapTokens < def.ScrapCost then
            return false
        end
        p.ScrapTokens -= def.ScrapCost
        p.UnlockedCosmetics[cosmeticId] = true
        return true
    end)

    if ok then
        syncPlayerMeta(player)
        return true, "Purchased"
    end
    return false, "Purchase failed"
end

function LeaderboardAndQuestService.EquipCosmetic(player: Player, slot: string, cosmeticId: string): (boolean, string)
    if typeof(slot) ~= "string" or typeof(cosmeticId) ~= "string" then
        return false, "Invalid arguments"
    end

    local def = MetaConfig.COSMETICS[cosmeticId]
    if not def or def.Slot ~= slot then
        return false, "Cosmetic does not match slot"
    end

    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return false, "Profile not loaded"
    end

    local owns = profile.UnlockedCosmetics[cosmeticId] == true
    if not owns and def.RequiredGamePassKey then
        owns = LeaderboardAndQuestService.HasGamePass(player, def.RequiredGamePassKey)
    end

    if not owns then
        return false, "Cosmetic not owned"
    end

    local ok = PlayerDataService.MutateProfile(player, function(p)
        if slot == "FlashlightSkin" then
            p.EquippedCosmetics.FlashlightSkin = cosmeticId
        elseif slot == "LobbyTitle" then
            p.EquippedCosmetics.LobbyTitle = cosmeticId
        elseif slot == "Charm" then
            p.EquippedCosmetics.Charm = cosmeticId
        else
            return false
        end
        return true
    end)

    if ok then
        syncPlayerMeta(player)
        return true, "Equipped"
    end
    return false, "Equip failed"
end

function LeaderboardAndQuestService.HandleProcessReceipt(receiptInfo: ReceiptInfo): Enum.ProductPurchaseDecision
    local player = Players:GetPlayerByUserId(receiptInfo.PlayerId)
    if not player then
        return Enum.ProductPurchaseDecision.NotProcessedYet
    end

    local profile = PlayerDataService.GetProfile(player)
    if not profile then
        return Enum.ProductPurchaseDecision.NotProcessedYet
    end

    if profile.ProcessedReceipts[receiptInfo.PurchaseId] then
        return Enum.ProductPurchaseDecision.PurchaseGranted
    end

    -- Match server-configured Developer Product (skip placeholder ID 0)
    local matchedProduct: MetaConfig.DeveloperProductDef? = nil
    for _, productDef in pairs(MetaConfig.DEVELOPER_PRODUCTS) do
        if productDef.ProductId > 0 and productDef.ProductId == receiptInfo.ProductId then
            matchedProduct = productDef
            break
        end
    end

    if not matchedProduct then
        warn("[LeaderboardAndQuestService] Unrecognized ProductId in ProcessReceipt: " .. tostring(receiptInfo.ProductId))
        return Enum.ProductPurchaseDecision.NotProcessedYet
    end

    local grantTokens = matchedProduct.GrantReviveTokens
    local purchaseId = receiptInfo.PurchaseId

    PlayerDataService.MutateProfile(player, function(p)
        p.ReviveTokens += grantTokens
        p.ProcessedReceipts[purchaseId] = true

        -- Bound ProcessedReceipts size to prevent unbounded growth
        local count = 0
        for _ in pairs(p.ProcessedReceipts) do
            count += 1
        end
        if count > MetaConfig.MAX_PROCESSED_RECEIPTS then
            for k in pairs(p.ProcessedReceipts) do
                if k ~= purchaseId then
                    p.ProcessedReceipts[k] = nil
                    break
                end
            end
        end
        return true
    end)

    local saved = PlayerDataService.SaveProfile(player)
    if not saved then
        return Enum.ProductPurchaseDecision.NotProcessedYet
    end

    syncPlayerMeta(player)
    return Enum.ProductPurchaseDecision.PurchaseGranted
end

local function onPlayerRemoving(player: Player)
    gamePassCache[player.UserId] = nil
    rateLimitTimestamps[player.UserId] = nil
end

function LeaderboardAndQuestService.Init()
    if initialized then
        return
    end
    initialized = true

    PlayerDataService.Init()
    initOrderedDataStores()

    local folder = getOrCreateMetaRemotes()
    metaStateSyncEvent = getOrCreateRemoteEvent(folder, "MetaStateSync")
    local equipCosmeticEvent = getOrCreateRemoteEvent(folder, "EquipCosmeticRequest")
    local purchaseCosmeticEvent = getOrCreateRemoteEvent(folder, "PurchaseCosmeticRequest")
    local getMetaStateFn = getOrCreateRemoteFunction(folder, "GetMetaState")
    local getLeaderboardFn = getOrCreateRemoteFunction(folder, "GetLeaderboard")

    -- Server-validated client remotes (never accept currency/unlocks from client)
    table.insert(
        connections,
        equipCosmeticEvent.OnServerEvent:Connect(function(player: Player, slot: unknown, cosmeticId: unknown)
            if isRateLimited(player, "EquipCosmetic") then
                return
            end
            if typeof(slot) ~= "string" or typeof(cosmeticId) ~= "string" then
                return
            end
            LeaderboardAndQuestService.EquipCosmetic(player, slot, cosmeticId)
        end)
    )

    table.insert(
        connections,
        purchaseCosmeticEvent.OnServerEvent:Connect(function(player: Player, cosmeticId: unknown)
            if isRateLimited(player, "PurchaseCosmetic") then
                return
            end
            if typeof(cosmeticId) ~= "string" then
                return
            end
            LeaderboardAndQuestService.PurchaseCosmeticWithScrap(player, cosmeticId)
        end)
    )

    getMetaStateFn.OnServerInvoke = function(player: Player)
        if isRateLimited(player, "GetMetaState") then
            return nil
        end
        local profile = PlayerDataService.GetProfile(player) or PlayerDataService.LoadProfile(player)
        if not profile then
            return nil
        end
        LeaderboardAndQuestService.RefreshDailyQuests(player)
        return {
            ScrapTokens = profile.ScrapTokens,
            ReviveTokens = profile.ReviveTokens,
            UnlockedCosmetics = profile.UnlockedCosmetics,
            EquippedCosmetics = profile.EquippedCosmetics,
            UnlockedBadges = profile.UnlockedBadges,
            Stats = profile.Stats,
            DailyQuests = profile.DailyQuests,
        }
    end

    getLeaderboardFn.OnServerInvoke = function(player: Player, board: unknown, limit: unknown)
        if isRateLimited(player, "GetLeaderboard") then
            return {}
        end
        if board ~= "Escapes" and board ~= "Speedrun" then
            return {}
        end
        local safeLimit = if typeof(limit) == "number" then limit else 10
        return LeaderboardAndQuestService.GetTopLeaderboard(board :: LeaderboardBoard, safeLimit)
    end

    table.insert(
        connections,
        Players.PlayerAdded:Connect(function(player: Player)
            task.spawn(function()
                local profile = PlayerDataService.LoadProfile(player)
                if profile and player:IsDescendantOf(Players) then
                    LeaderboardAndQuestService.RefreshDailyQuests(player)
                    for passKey in pairs(MetaConfig.GAME_PASSES) do
                        LeaderboardAndQuestService.HasGamePass(player, passKey)
                    end
                    syncPlayerMeta(player)
                end
            end)
        end)
    )

    table.insert(connections, Players.PlayerRemoving:Connect(onPlayerRemoving))

    MarketplaceService.ProcessReceipt = LeaderboardAndQuestService.HandleProcessReceipt
end

function LeaderboardAndQuestService.Destroy()
    for _, conn in ipairs(connections) do
        conn:Disconnect()
    end
    table.clear(connections)
    table.clear(gamePassCache)
    table.clear(rateLimitTimestamps)
    initialized = false
end

return LeaderboardAndQuestService
