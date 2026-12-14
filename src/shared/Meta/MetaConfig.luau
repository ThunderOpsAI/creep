--!strict
--[[
    MetaConfig.luau
    Strict Luau types & definitions for CRAWLSPACE: Appalachian Gothic Horror
    meta-progression, persistence schema, daily survival quests, achievement
    badges, and ethical cosmetic / revive pass IDs.

    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Meta.MetaConfig)
]]

export type CosmeticSlot = "FlashlightSkin" | "LobbyTitle" | "Charm"

export type QuestEventType =
    | "EscapeRun"
    | "SoloEscape"
    | "InstallFuse"
    | "FindLoreNote"
    | "SurviveHide"
    | "ReviveAlly"

export type QuestProgress = {
    Id: string,
    Progress: number,
    Target: number,
    Completed: boolean,
    RewardClaimed: boolean,
}

export type ProfileStats = {
    TotalRuns: number,
    TotalEscapes: number,
    TotalDeaths: number,
    SoloEscapes: number,
    CoopEscapes: number,
    BestSpeedrunSeconds: number?,
    TotalFusesInstalled: number,
    TotalLoreNotesFound: number,
    TotalHidesSurvived: number,
    TotalAlliesRevived: number,
    DailyStreak: number,
    LastDailyDayKey: string,
}

export type EquippedCosmetics = {
    FlashlightSkin: string,
    LobbyTitle: string,
    Charm: string?,
}

export type PlayerProfile = {
    SchemaVersion: number,
    UserId: number,
    CreatedAt: number,
    UpdatedAt: number,
    ScrapTokens: number,
    ReviveTokens: number,
    UnlockedCosmetics: { [string]: boolean },
    EquippedCosmetics: EquippedCosmetics,
    UnlockedBadges: { [string]: number },
    Stats: ProfileStats,
    DailyQuests: {
        DayKey: string,
        Quests: { [string]: QuestProgress },
    },
    ProcessedReceipts: { [string]: boolean },
}

export type DailyQuestDef = {
    Id: string,
    Title: string,
    Description: string,
    EventType: QuestEventType,
    TargetCount: number,
    RewardScrap: number,
}

export type AchievementBadgeDef = {
    Id: string,
    -- PLACEHOLDER_BADGE_ID: Replace 0 with published Roblox BadgeId before release
    RobloxBadgeId: number,
    Name: string,
    Description: string,
    StatKey: string,
    Threshold: number,
    RewardScrap: number,
}

export type CosmeticDef = {
    Id: string,
    Name: string,
    Description: string,
    Slot: CosmeticSlot,
    ScrapCost: number,
    RequiredGamePassKey: string?,
}

export type GamePassDef = {
    Key: string,
    -- PLACEHOLDER_GAMEPASS_ID: Replace 0 with published Roblox GamePassId before release
    PassId: number,
    Name: string,
    Description: string,
    BonusCosmetics: { string },
}

export type DeveloperProductDef = {
    Key: string,
    -- PLACEHOLDER_PRODUCT_ID: Replace 0 with published Roblox Developer ProductId before release
    ProductId: number,
    Name: string,
    Description: string,
    GrantReviveTokens: number,
}

local MetaConfig = {}

MetaConfig.SCHEMA_VERSION = 1
MetaConfig.DATASTORE_NAME = "Crawlspace_PlayerProfiles_v1"
MetaConfig.LEADERBOARD_ESCAPES_NAME = "Crawlspace_MostEscapes_v1"
MetaConfig.LEADERBOARD_SPEEDRUN_NAME = "Crawlspace_FastestEscapeMs_v1"
MetaConfig.MAX_DAILY_QUESTS_PER_DAY = 3
MetaConfig.MAX_PROCESSED_RECEIPTS = 100
MetaConfig.MIN_VALID_ESCAPE_SECONDS = 10
MetaConfig.MAX_VALID_ESCAPE_SECONDS = 86400
MetaConfig.STREAK_BONUS_SCRAP_PER_DAY = 10
MetaConfig.MAX_STREAK_BONUS_SCRAP = 50

MetaConfig.DEFAULT_COSMETICS = {
    FlashlightSkin = "StandardCarbide",
    LobbyTitle = "Drifter",
}

MetaConfig.DAILY_QUESTS = {
    {
        Id = "dq_escape_hollow",
        Title = "Out of the Hollow",
        Description = "Complete 1 successful escape from Blackwood Hollow.",
        EventType = "EscapeRun",
        TargetCount = 1,
        RewardScrap = 75,
    },
    {
        Id = "dq_restore_breakers",
        Title = "Dead Wire",
        Description = "Install 4 fuses across any runs.",
        EventType = "InstallFuse",
        TargetCount = 4,
        RewardScrap = 50,
    },
    {
        Id = "dq_whispers_in_ink",
        Title = "Whispers in Ink",
        Description = "Recover 3 lore notes from the estate or mine.",
        EventType = "FindLoreNote",
        TargetCount = 3,
        RewardScrap = 45,
    },
    {
        Id = "dq_breath_in_dark",
        Title = "Hold Your Breath",
        Description = "Survive 3 Stalker searches while hiding.",
        EventType = "SurviveHide",
        TargetCount = 3,
        RewardScrap = 55,
    },
    {
        Id = "dq_brothers_keeper",
        Title = "Brother's Keeper",
        Description = "Revive a downed teammate in Co-op.",
        EventType = "ReviveAlly",
        TargetCount = 1,
        RewardScrap = 60,
    },
    {
        Id = "dq_lone_lantern",
        Title = "Lone Lantern",
        Description = "Escape Blackwood Hollow in Solo mode.",
        EventType = "SoloEscape",
        TargetCount = 1,
        RewardScrap = 100,
    },
} :: { DailyQuestDef }

MetaConfig.ACHIEVEMENT_BADGES = {
    {
        Id = "badge_first_escape",
        RobloxBadgeId = 0, -- PLACEHOLDER_BADGE_ID
        Name = "First Light",
        Description = "Escape Blackwood Hollow for the first time.",
        StatKey = "TotalEscapes",
        Threshold = 1,
        RewardScrap = 100,
    },
    {
        Id = "badge_solo_survivor",
        RobloxBadgeId = 0, -- PLACEHOLDER_BADGE_ID
        Name = "No One Coming",
        Description = "Complete a Solo escape.",
        StatKey = "SoloEscapes",
        Threshold = 1,
        RewardScrap = 150,
    },
    {
        Id = "badge_archivist",
        RobloxBadgeId = 0, -- PLACEHOLDER_BADGE_ID
        Name = "Blackwood Archivist",
        Description = "Collect 15 lore notes across your runs.",
        StatKey = "TotalLoreNotesFound",
        Threshold = 15,
        RewardScrap = 120,
    },
    {
        Id = "badge_veteran_miner",
        RobloxBadgeId = 0, -- PLACEHOLDER_BADGE_ID
        Name = "Ten Shifts Down",
        Description = "Complete 10 total escapes.",
        StatKey = "TotalEscapes",
        Threshold = 10,
        RewardScrap = 250,
    },
} :: { AchievementBadgeDef }

MetaConfig.COSMETICS = {
    StandardCarbide = {
        Id = "StandardCarbide",
        Name = "Standard Carbide Lamp",
        Description = "Issued to every Blackwood Hollow trespasser.",
        Slot = "FlashlightSkin",
        ScrapCost = 0,
        RequiredGamePassKey = nil,
    },
    BrassMinerLantern = {
        Id = "BrassMinerLantern",
        Name = "Brass Miner's Lantern",
        Description = "Weathered 1920s coal-seam brass casing (cosmetic only).",
        Slot = "FlashlightSkin",
        ScrapCost = 150,
        RequiredGamePassKey = nil,
    },
    CopperRailroad = {
        Id = "CopperRailroad",
        Name = "Copper Railroad Signal",
        Description = "Salvaged L&N rail-yard hand lantern (cosmetic only).",
        Slot = "FlashlightSkin",
        ScrapCost = 250,
        RequiredGamePassKey = nil,
    },
    HollowWick = {
        Id = "HollowWick",
        Name = "Hollow Wick",
        Description = "Supporter lantern etched with Appalachian ward sigils (cosmetic only).",
        Slot = "FlashlightSkin",
        ScrapCost = 0,
        RequiredGamePassKey = "AppalachianSupporter",
    },
    Drifter = {
        Id = "Drifter",
        Name = "Drifter",
        Description = "Default lobby title.",
        Slot = "LobbyTitle",
        ScrapCost = 0,
        RequiredGamePassKey = nil,
    },
    HollowWalker = {
        Id = "HollowWalker",
        Name = "Hollow Walker",
        Description = "Earned by those who know the cellar stairs.",
        Slot = "LobbyTitle",
        ScrapCost = 120,
        RequiredGamePassKey = nil,
    },
    MineSurvivor = {
        Id = "MineSurvivor",
        Name = "Abyssal Survivor",
        Description = "Lobby title for veterans of Act III.",
        Slot = "LobbyTitle",
        ScrapCost = 300,
        RequiredGamePassKey = nil,
    },
    CoalCanaryCharm = {
        Id = "CoalCanaryCharm",
        Name = "Tin Canary Charm",
        Description = "A silent tin charm clipped to your pack (cosmetic only).",
        Slot = "Charm",
        ScrapCost = 200,
        RequiredGamePassKey = nil,
    },
} :: { [string]: CosmeticDef }

-- Ethical monetization: cosmetic supporter pack + fair non-P2W revive token pass/products
MetaConfig.GAME_PASSES = {
    AppalachianSupporter = {
        Key = "AppalachianSupporter",
        PassId = 0, -- PLACEHOLDER_GAMEPASS_ID
        Name = "Appalachian Supporter",
        Description = "Unlocks the Hollow Wick cosmetic lantern skin and Supporter badge.",
        BonusCosmetics = { "HollowWick" },
    },
} :: { [string]: GamePassDef }

MetaConfig.DEVELOPER_PRODUCTS = {
    ReviveTokenSingle = {
        Key = "ReviveTokenSingle",
        ProductId = 0, -- PLACEHOLDER_PRODUCT_ID
        Name = "Second Wind Token (x1)",
        Description = "Grants 1 ethical Second Wind revive token for Co-op/Solo runs.",
        GrantReviveTokens = 1,
    },
    ReviveTokenPack = {
        Key = "ReviveTokenPack",
        ProductId = 0, -- PLACEHOLDER_PRODUCT_ID
        Name = "Second Wind Pack (x3)",
        Description = "Grants 3 ethical Second Wind revive tokens.",
        GrantReviveTokens = 3,
    },
} :: { [string]: DeveloperProductDef }

function MetaConfig.GetUtcDayKey(timestamp: number?): string
    local ts = timestamp or os.time()
    local utc = os.date("!*t", ts) :: { year: number, month: number, day: number }
    return string.format("%04d-%02d-%02d", utc.year, utc.month, utc.day)
end

function MetaConfig.GetActiveDailyQuests(dayKey: string): { DailyQuestDef }
    local pool = MetaConfig.DAILY_QUESTS
    local total = #pool
    if total <= MetaConfig.MAX_DAILY_QUESTS_PER_DAY then
        return table.clone(pool)
    end

    -- Deterministic daily selection from YYYY-MM-DD seed
    local seed = 0
    for i = 1, #dayKey do
        seed = (seed * 31 + string.byte(dayKey, i)) % 1000003
    end

    local indices: { number } = {}
    for i = 1, total do
        table.insert(indices, i)
    end

    local selected: { DailyQuestDef } = {}
    for _ = 1, MetaConfig.MAX_DAILY_QUESTS_PER_DAY do
        seed = (seed * 1103515245 + 12345) % 2147483648
        local pickIndex = (seed % #indices) + 1
        local poolIdx = table.remove(indices, pickIndex) :: number
        table.insert(selected, pool[poolIdx])
    end

    return selected
end

function MetaConfig.CreateDailyQuestMap(dayKey: string): { [string]: QuestProgress }
    local map: { [string]: QuestProgress } = {}
    for _, def in ipairs(MetaConfig.GetActiveDailyQuests(dayKey)) do
        map[def.Id] = {
            Id = def.Id,
            Progress = 0,
            Target = def.TargetCount,
            Completed = false,
            RewardClaimed = false,
        }
    end
    return map
end

function MetaConfig.CreateDefaultProfile(userId: number, now: number?): PlayerProfile
    local ts = now or os.time()
    local dayKey = MetaConfig.GetUtcDayKey(ts)
    return {
        SchemaVersion = MetaConfig.SCHEMA_VERSION,
        UserId = userId,
        CreatedAt = ts,
        UpdatedAt = ts,
        ScrapTokens = 0,
        ReviveTokens = 1, -- 1 complimentary starter revive token
        UnlockedCosmetics = {
            [MetaConfig.DEFAULT_COSMETICS.FlashlightSkin] = true,
            [MetaConfig.DEFAULT_COSMETICS.LobbyTitle] = true,
        },
        EquippedCosmetics = {
            FlashlightSkin = MetaConfig.DEFAULT_COSMETICS.FlashlightSkin,
            LobbyTitle = MetaConfig.DEFAULT_COSMETICS.LobbyTitle,
            Charm = nil,
        },
        UnlockedBadges = {},
        Stats = {
            TotalRuns = 0,
            TotalEscapes = 0,
            TotalDeaths = 0,
            SoloEscapes = 0,
            CoopEscapes = 0,
            BestSpeedrunSeconds = nil,
            TotalFusesInstalled = 0,
            TotalLoreNotesFound = 0,
            TotalHidesSurvived = 0,
            TotalAlliesRevived = 0,
            DailyStreak = 0,
            LastDailyDayKey = dayKey,
        },
        DailyQuests = {
            DayKey = dayKey,
            Quests = MetaConfig.CreateDailyQuestMap(dayKey),
        },
        ProcessedReceipts = {},
    }
end

function MetaConfig.IsValidCosmeticId(cosmeticId: string, slot: CosmeticSlot?): boolean
    if typeof(cosmeticId) ~= "string" or cosmeticId == "" then
        return false
    end
    local def = MetaConfig.COSMETICS[cosmeticId]
    if not def then
        return false
    end
    if slot ~= nil and def.Slot ~= slot then
        return false
    end
    return true
end

function MetaConfig.IsValidFlashlightSkin(skinId: string): boolean
    return MetaConfig.IsValidCosmeticId(skinId, "FlashlightSkin")
end

function MetaConfig.IsValidBadgeId(badgeId: string): boolean
    if typeof(badgeId) ~= "string" or badgeId == "" then
        return false
    end
    return MetaConfig.ACHIEVEMENT_BADGES[badgeId] ~= nil
end

function MetaConfig.FormatEscapeTime(seconds: number): string
    if typeof(seconds) ~= "number" or seconds ~= seconds or seconds < 0 then
        return "--:--"
    end
    local totalSeconds = math.floor(seconds)
    local mins = math.floor(totalSeconds / 60)
    local secs = totalSeconds % 60
    return string.format("%02d:%02d", mins, secs)
end

return MetaConfig
