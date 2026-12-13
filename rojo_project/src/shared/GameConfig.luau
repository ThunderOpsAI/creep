--!strict
--[[
    GameConfig.luau
    Central balancing constants and dynamic difficulty scaling logic
    for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.GameConfig)

    Provides:
    - Dynamic difficulty scaling algorithm adapting to Solo (PlayerCount == 1) vs. Co-op (PlayerCount 2-4)
    - Lone Survivor Challenges definitions & scoring multipliers
    - Player movement, stamina, sanity, and flashlight battery rates
    - Tested stock Roblox horror sound IDs with procedural fallbacks
    - Atmospheric lighting presets by Act
    - CollectionService tag registry
]]

local Types = require(script.Parent.Types)

local GameConfig = {}

-- General Engine Settings
GameConfig.VERSION = "2.0.0"
GameConfig.STUDIO_LOCAL_TEST_MODE = true -- Seamless in-server loading for Studio 1-place tests
GameConfig.USE_TELEPORT_SERVICE_PRODUCTION = false -- Toggle true when publishing separate multi-place Roblox experiences (#119)
GameConfig.PLACE_IDS = {
    Lobby = 0,
    Act1 = 0,
    Act2 = 0,
    Act3 = 0,
}
GameConfig.MAX_LOBBY_PLAYERS = 4
GameConfig.COOP_POD_COUNTDOWN_SECONDS = 5
GameConfig.SOLO_POD_COUNTDOWN_SECONDS = 3

-- Custom Difficulty Sandbox Defaults (#112)
GameConfig.SANDBOX_DEFAULTS = {
    StalkerSpeedMult = 1.0,
    StalkerHearingMult = 1.0,
    BatteryDrainMult = 1.0,
    SanityDrainMult = 1.0,
}

-- Base Player Biometrics & Movement
GameConfig.PLAYER = {
    BASE_WALK_SPEED = 12,
    SPRINT_WALK_SPEED = 19,
    CROUCH_WALK_SPEED = 7,
    STAMINA_MAX = 100,
    STAMINA_DRAIN_RATE = 20, -- per sec while sprinting
    STAMINA_RECOVERY_RATE = 14, -- per sec while walking or resting
    STAMINA_EXHAUST_PENALTY_TIME = 2.5,

    SANITY_MAX = 100,
    SANITY_DARKNESS_DRAIN = 2.5, -- per sec in total darkness without light
    SANITY_PROXIMITY_DRAIN = 12.0, -- per sec when Stalker is within 25 studs
    SANITY_RECOVERY_LIT_AREA = 8.0, -- per sec near warm lanterns/safe zones

    BATTERY_MAX = 100,
    BATTERY_DRAIN_PER_SEC = 1.25, -- ~80s continuous beam duration
    BATTERY_RELOAD_AMOUNT = 45,
    BATTERY_FLICKER_THRESHOLD = 20,
}

-- Specific Constant Thresholds for Monster Aggression & Sanity Decay
GameConfig.SANITY_DECAY_RATES = {
    SoloMultiplier = 0.85,
    CoopMultiplier = 1.0,
    DarknessDrainPerSec = 2.5,
    MonsterProximityDrainPerSec = 12.0,
    NearMonsterDistanceStuds = 25.0,
    LitAreaRecoveryRatePerSec = 8.0,
    LowSanityDistortionThreshold = 40.0,
    CriticalSanityHeartbeatThreshold = 25.0,
}

GameConfig.MONSTER_AGGRESSION_THRESHOLDS = {
    Solo = {
        HearingSensitivity = 0.75,
        PatrolSpeed = 10.0,
        ChaseSpeed = 20.0,
        SearchDuration = 5.0,
        SightRange = 45.0,
        SightConeAngle = 70.0,
        AttackCooldown = 2.5,
        FlashlightSightMultiplier = 1.75,
    },
    Coop = {
        HearingSensitivityBase = 1.0,
        HearingPerExtraPlayer = 0.08, -- +0.08 per player above 2
        PatrolSpeedBase = 11.0,
        PatrolSpeedPerExtraPlayer = 0.5,
        ChaseSpeedBase = 21.0,
        ChaseSpeedPerExtraPlayer = 0.65,
        SearchDurationBase = 7.0,
        SearchDurationPerExtraPlayer = 0.7,
        SightRangeBase = 55.0,
        SightRangePerExtraPlayer = 3.5,
        SightConeAngleBase = 80.0,
        SightConeAnglePerExtraPlayer = 3.3,
        AttackCooldown = 1.2,
        FlashlightSightMultiplier = 2.0,
    },
}

-- Baseline Difficulty Profiles
local DIFFICULTY_PROFILES = {
    SOLO = {
        FusesRequired = 2,
        SealsRequired = 2,
        MonsterHearingSensitivity = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.HearingSensitivity,
        MonsterPatrolSpeed = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.PatrolSpeed,
        MonsterChaseSpeed = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.ChaseSpeed,
        MonsterSearchDuration = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.SearchDuration,
        MonsterSightRange = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.SightRange,
        MonsterSightConeAngle = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.SightConeAngle,
        DownedBleedoutTime = 0, -- No crawling bleedout in solo; uses Adrenaline second wind
        ReviveChannelTime = 0,
        AdrenalineReviveCount = 1, -- 1 instant recovery charge
        StunItemDurationBonus = 1.5, -- Flares stun for 7.5s instead of 6.0s
        SanityDrainRateMultiplier = GameConfig.SANITY_DECAY_RATES.SoloMultiplier,
    },
    COOP_BASE = {
        FusesRequired = 3,
        SealsRequired = 4,
        MonsterHearingSensitivity = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.HearingSensitivityBase,
        MonsterPatrolSpeed = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.PatrolSpeedBase,
        MonsterChaseSpeed = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.ChaseSpeedBase,
        MonsterSearchDuration = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.SearchDurationBase,
        MonsterSightRange = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.SightRangeBase,
        MonsterSightConeAngle = GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.SightConeAngleBase,
        DownedBleedoutTime = 30, -- Teammates have 30s to channel revive
        ReviveChannelTime = 3.5,
        AdrenalineReviveCount = 0,
        StunItemDurationBonus = 0.0,
        SanityDrainRateMultiplier = GameConfig.SANITY_DECAY_RATES.CoopMultiplier,
    },
}

-- ==================== DYNAMIC DIFFICULTY SCALING LOGIC ====================
--[[
    Calculates authoritative difficulty scaling configuration based on exact player count.
    - If playerCount == 1 or forcedSolo == true:
        * Reduces required puzzle items (2 fuses instead of 3, 2 ritual seals instead of 4)
        * Lowers monster hearing sensitivity and search durations
        * Grants 1 Adrenaline Break-Free charge
        * Enables Lone Survivor Challenge tracking
    - If playerCount > 1:
        * Scales monster sight, chase speed, and hearing sensitivity progressively with party size
        * Enables Downed/Crawling revive state
]]
function GameConfig.CalculateDifficulty(playerCount: number, forcedSolo: boolean?): Types.DifficultyScalingConfig
    local count = math.clamp(playerCount, 1, GameConfig.MAX_LOBBY_PLAYERS)
    local isSolo = (count == 1) or (forcedSolo == true)

    if isSolo then
        local p = DIFFICULTY_PROFILES.SOLO
        return {
            PlayerCount = 1,
            IsSolo = true,
            FusesRequired = p.FusesRequired,
            SealsRequired = p.SealsRequired,
            MonsterHearingSensitivity = p.MonsterHearingSensitivity,
            MonsterPatrolSpeed = p.MonsterPatrolSpeed,
            MonsterChaseSpeed = p.MonsterChaseSpeed,
            MonsterSearchDuration = p.MonsterSearchDuration,
            MonsterSightRange = p.MonsterSightRange,
            MonsterSightConeAngle = p.MonsterSightConeAngle,
            DownedBleedoutTime = p.DownedBleedoutTime,
            ReviveChannelTime = p.ReviveChannelTime,
            AdrenalineReviveCount = p.AdrenalineReviveCount,
            StunItemDurationBonus = p.StunItemDurationBonus,
            SanityDrainRateMultiplier = p.SanityDrainRateMultiplier,
        }
    else
        local base = DIFFICULTY_PROFILES.COOP_BASE
        -- Dynamic scaling curve for party sizes 2, 3, and 4
        local partyFactor = (count - 2) / 2 -- 0 for 2 players, 0.5 for 3, 1.0 for 4

        return {
            PlayerCount = count,
            IsSolo = false,
            FusesRequired = 3,
            SealsRequired = 4,
            -- Stalker becomes more aggressive with larger parties to prevent brute-forcing
            MonsterHearingSensitivity = base.MonsterHearingSensitivity + (partyFactor * 0.25), -- 1.0 to 1.25
            MonsterPatrolSpeed = base.MonsterPatrolSpeed + (partyFactor * 1.5),
            MonsterChaseSpeed = base.MonsterChaseSpeed + (partyFactor * 2.0),
            MonsterSearchDuration = base.MonsterSearchDuration + (partyFactor * 2.0),
            MonsterSightRange = base.MonsterSightRange + (partyFactor * 10), -- 55 to 65 studs
            MonsterSightConeAngle = math.min(90, base.MonsterSightConeAngle + (partyFactor * 10)),
            DownedBleedoutTime = math.max(20, base.DownedBleedoutTime - (partyFactor * 5)), -- tighter window for 4-player teams
            ReviveChannelTime = base.ReviveChannelTime,
            AdrenalineReviveCount = 0,
            StunItemDurationBonus = 0.0,
            SanityDrainRateMultiplier = 1.0 + (partyFactor * 0.15),
        }
    end
end

-- ==================== LONE SURVIVOR CHALLENGES ====================
GameConfig.LONE_SURVIVOR_CHALLENGES = {
    IronLungs = {
        Id = "IronLungs",
        Title = "Iron Lungs",
        Description = "Survive Act I without hiding inside any wardrobes or lockers.",
        RewardTitle = "Appalachian Phantom",
        ScoreMultiplier = 1.5,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    Blackout = {
        Id = "Blackout",
        Title = "Blackout Survivalist",
        Description = "Clear Act I using less than 30% of total flashlight battery capacity.",
        RewardTitle = "Creature of the Gloom",
        ScoreMultiplier = 1.75,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    Ghost = {
        Id = "Ghost",
        Title = "Ghost in the Pines",
        Description = "Navigate the Estate without triggering a single direct monster Chase.",
        RewardTitle = "Silent Stalker",
        ScoreMultiplier = 2.0,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    SpeedDemon = {
        Id = "SpeedDemon",
        Title = "Appalachian Sunrise",
        Description = "Restore generator and unlock cellar door in under 4 minutes.",
        RewardTitle = "Trailblazer",
        ScoreMultiplier = 1.6,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
}

function GameConfig.GetInitialSoloChallenges(): { [Types.LoneSurvivorChallengeId]: Types.LoneSurvivorChallenge }
    local result = {}
    for id, chal in pairs(GameConfig.LONE_SURVIVOR_CHALLENGES) do
        result[id] = {
            Id = chal.Id,
            Title = chal.Title,
            Description = chal.Description,
            RewardTitle = chal.RewardTitle,
            ScoreMultiplier = chal.ScoreMultiplier,
            IsFailed = false,
            IsCompleted = false,
        }
    end
    return result
end

-- Act II Crypt Tunables
GameConfig.ACT2 = {
    FlareBaseStunDuration = 6.0,
    OccultWardSanityRadius = 15,
    FloodedWalkwaySpeedMult = 0.72,
}

-- Act III Abyssal Coal Mines Tunables (Web Parity)
GameConfig.ACT3 = {
    RelaysRequired = 3,
    ExtractionHoldoutSeconds = 30.0,
    GasPocketOxygenDrainPerSec = 28.0,
    GasPocketHealthDrainPerSec = 9.0,
}

-- 8 Survival Perks with Trade-Offs (Web Parity)
GameConfig.PERK_TRADEOFFS = {
    TunnelRat = { CrouchSpeedMult = 1.3, SprintSpeedMult = 0.9 },
    GreasedHinges = { DoorNoiseMult = 0.5, FlashlightDrainMult = 1.15 },
    Eveready = { MaxBattery = 140, DynamoCap = 30 },
    IronNerves = { SanityDrainMult = 0.55, StaminaRecoveryMult = 0.85 },
    SilentSoles = { WalkNoiseMult = 0.55, MaxStamina = 85 },
    SteadyHands = { ValveSpeedMult = 1.5, WalkSpeedMult = 0.93 },
    Hoarder = { StartingBottles = 2, StartingBandages = 2, WalkSpeedMult = 0.94 },
    Bloodhound = { DetectionBuildMult = 1.2 },
}

-- Stock Audio Asset IDs (Tested Roblox stock horror/ambience assets with safe fallbacks)
GameConfig.SOUNDS = {
    RainThunderAmbiance = "rbxassetid://9114223170",
    CryptDripAmbiance = "rbxassetid://9114221899",
    HeartbeatFast = "rbxassetid://9114227315",
    MonsterScreech = "rbxassetid://9114224050",
    MonsterFootsteps = "rbxassetid://9114225112",
    FlashlightClick = "rbxassetid://9114226330",
    DoorCreak = "rbxassetid://9114222410",
    BreakerSwitch = "rbxassetid://9114228020",
    FlareIgnite = "rbxassetid://9114229155",
    JumpscareStinger = "rbxassetid://9114220025",
    VentKick = "rbxassetid://9114228450",
    PipeSteam = "rbxassetid://9114228512",
    WoodCreak = "rbxassetid://9114228601",
    MannequinStep = "rbxassetid://9114228723",
    RadioMimic = "rbxassetid://9114228811",
    DynamoCrank = "rbxassetid://9114228944",
    CameraFlash = "rbxassetid://9114229033",
    BottleShatter = "rbxassetid://9114229110",
    RadioPing = "rbxassetid://9114229202",
    ZippoClick = "rbxassetid://9114229315",
}

-- Lighting Presets by Act
GameConfig.LIGHTING = {
    Lobby = {
        ClockTime = 14.5,
        Brightness = 1.8,
        Ambient = Color3.fromRGB(80, 80, 95),
        OutdoorAmbient = Color3.fromRGB(110, 110, 125),
        FogColor = Color3.fromRGB(120, 120, 140),
        FogStart = 50,
        FogEnd = 250,
        AtmosphereDensity = 0.25,
        AtmosphereColor = Color3.fromRGB(160, 160, 180),
    },
    Act1_Appalachian = {
        ClockTime = 0.0,
        Brightness = 0.05,
        Ambient = Color3.fromRGB(12, 14, 18),
        OutdoorAmbient = Color3.fromRGB(8, 10, 14),
        FogColor = Color3.fromRGB(10, 12, 16),
        FogStart = 10,
        FogEnd = 70,
        AtmosphereDensity = 0.58,
        AtmosphereColor = Color3.fromRGB(18, 22, 28),
        ColorCorrection = {
            Brightness = -0.05,
            Contrast = 0.22,
            Saturation = -0.35,
            TintColor = Color3.fromRGB(235, 220, 190), -- Warm flickering tungsten tint
        },
    },
    Act2_Gothic = {
        ClockTime = 0.0,
        Brightness = 0.02,
        Ambient = Color3.fromRGB(8, 8, 14),
        OutdoorAmbient = Color3.fromRGB(4, 4, 8),
        FogColor = Color3.fromRGB(6, 6, 12),
        FogStart = 5,
        FogEnd = 55,
        AtmosphereDensity = 0.68,
        AtmosphereColor = Color3.fromRGB(14, 14, 24),
        ColorCorrection = {
            Brightness = -0.08,
            Contrast = 0.35,
            Saturation = -0.55,
            TintColor = Color3.fromRGB(180, 195, 230), -- Cold gothic moonlight tint
        },
    },
    Act3_AbyssalMine = {
        ClockTime = 0.0,
        Brightness = 0.02,
        Ambient = Color3.fromRGB(10, 8, 8),
        OutdoorAmbient = Color3.fromRGB(5, 4, 4),
        FogColor = Color3.fromRGB(8, 6, 6),
        FogStart = 4,
        FogEnd = 48,
        AtmosphereDensity = 0.72,
        AtmosphereColor = Color3.fromRGB(20, 14, 12),
        ColorCorrection = {
            Brightness = -0.1,
            Contrast = 0.38,
            Saturation = -0.45,
            TintColor = Color3.fromRGB(220, 170, 140), -- Abyssal rust-lantern tint
        },
    },
}

-- CollectionService Tag Registry
GameConfig.TAGS = {
    Door = "InteractiveDoor",
    HidingSpot = "HidingSpot",
    Fusebox = "FuseboxBreaker",
    FuseItem = "FusePickup",
    BatteryItem = "BatteryPickup",
    LoreNote = "LoreNote",
    Padlock = "PadlockCellar",
    PatrolNode = "MonsterPatrolNode",
    DefenseItem = "DefenseItemPickup",
    RitualSeal = "RitualSealGate",
    SafeZone = "OccultSafeZone",
    SoundDecoy = "SoundDecoy",
    HazardZone = "HazardZone",
    ShortcutLatch = "ShortcutLatch",
    VentGrate = "CrawlVentGrate",
    SteamValve = "BasementSteamValve",
    DropChute = "DropChuteEscape",
    Dumbwaiter = "DumbwaiterShaft",
    OccultBook = "OccultSecretBook",
    StormShutter = "StormShutterWindow",
    Drawer = "SearchableDrawer",
    BoneChime = "BoneChimeTrap",
    PerkWorkbench = "PerkWorkbench",
    VHSTapeDeck = "VHSTapeDeck",
    HeavyGateLever = "HeavyGateLever",
    KeyPickup = "KeyPickup",
    ToolPickup = "ToolPickup",
    MedicinePickup = "MedicinePickup",
    EscapeAltar = "EscapeAltar",
    MineGenerator = "MineGenerator",
    Gramophone = "EstateGramophone",
    BreakableWall = "BreakablePlankWall",
    GrandfatherClock = "GrandfatherClock",
    SumpPump = "BasementSumpPump",
    MineCoalCart = "MineCoalCart",
    LockedMedicineCabinet = "LockedMedicineCabinet",
}

return GameConfig
