--!strict
--[[
    GameConfig.luau
    Tunable constants for CRAWLSPACE: Appalachian Gothic Horror.
    Includes difficulty scalers, sound asset IDs, lighting definitions,
    and Lone Survivor challenge goals.
]]

local Types = require(script.Parent.Types)

local GameConfig = {
    -- General Settings
    VERSION = "1.0.0",
    STUDIO_LOCAL_TEST_MODE = true, -- Seamlessly unloads lobby & loads Act I in single-place Studio tests
    MAX_LOBBY_PLAYERS = 4,
    POD_COUNTDOWN_SECONDS = 5,
    SOLO_POD_COUNTDOWN_SECONDS = 3,

    -- Player Mechanics
    PLAYER = {
        BASE_WALK_SPEED = 12,
        SPRINT_WALK_SPEED = 19,
        CROUCH_WALK_SPEED = 7,
        STAMINA_MAX = 100,
        STAMINA_DRAIN_RATE = 20, -- per sec when sprinting
        STAMINA_RECOVERY_RATE = 14, -- per sec when resting
        STAMINA_EXHAUST_PENALTY_TIME = 2.5,

        SANITY_MAX = 100,
        SANITY_DARKNESS_DRAIN = 2.5, -- per sec in total dark without light
        SANITY_PROXIMITY_DRAIN = 12.0, -- per sec when Stalker is within 25 studs
        SANITY_RECOVERY_LIT_AREA = 8.0, -- per sec near safe warm light sources

        BATTERY_MAX = 100,
        BATTERY_DRAIN_PER_SEC = 1.25, -- ~80s full duration
        BATTERY_RELOAD_AMOUNT = 45,
        BATTERY_FLICKER_THRESHOLD = 20,
    },

    -- Solo vs. Co-op Scaling Multipliers
    DIFFICULTY_SCALING = {
        SOLO = {
            FusesRequired = 2,
            MonsterHearingSensitivity = 0.75,
            MonsterPatrolSpeed = 10,
            MonsterChaseSpeed = 20,
            MonsterSearchDuration = 5.0,
            MonsterSightRange = 45,
            MonsterSightCone = 70, -- degrees
            AdrenalineReviveCount = 1, -- Solo players get 1 second-wind revive
            StunItemDurationBonus = 1.5, -- Seconds added to flare stun
        },
        COOP = {
            FusesRequired = 3,
            MonsterHearingSensitivity = 1.15,
            MonsterPatrolSpeed = 12,
            MonsterChaseSpeed = 22,
            MonsterSearchDuration = 8.0,
            MonsterSightRange = 60,
            MonsterSightCone = 85,
            DownedBleedoutTime = 30, -- Seconds teammates have to revive
            ReviveInteractionTime = 3.5, -- Seconds to channel revive
        },
    },

    -- Lone Survivor Challenge Definitions (Solo Mode Only)
    LONE_SURVIVOR_CHALLENGES = {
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
            Title = " Appalachian Sunrise",
            Description = "Restore generator and unlock cellar door in under 4 minutes.",
            RewardTitle = "Trailblazer",
            ScoreMultiplier = 1.6,
            IsFailed = false,
            IsCompleted = false,
        } :: Types.LoneSurvivorChallenge,
    },

    -- Act II Gothic Crypt Tunables
    ACT2 = {
        SealsRequiredSolo = 2,
        SealsRequiredCoop = 4,
        FlareStunDuration = 6.0, -- Seconds monster is blinded & disoriented
        OccultWardSanityRadius = 15, -- Studs of safe sanctuary zone
    },

    -- Stock Audio Asset IDs (Tested Roblox stock audio with safe silent fallbacks)
    SOUNDS = {
        RainThunderAmbiance = "rbxassetid://9114223170", -- Rain with soft thunder
        CryptDripAmbiance = "rbxassetid://9114221899",   -- Deep damp cavern drone
        HeartbeatFast = "rbxassetid://9114227315",       -- Heavy panic pulse
        MonsterScreech = "rbxassetid://9114224050",      -- Low guttural shriek
        MonsterFootsteps = "rbxassetid://9114225112",    -- Heavy dragging step
        FlashlightClick = "rbxassetid://9114226330",     -- Metallic toggle switch
        DoorCreak = "rbxassetid://9114222410",           -- Heavy wooden hinge
        BreakerSwitch = "rbxassetid://9114228020",       -- Electrical arc clunk
        FlareIgnite = "rbxassetid://9114229155",         -- Phosphor hiss
        JumpscareStinger = "rbxassetid://9114220025",    -- Discordant brass hit
    },

    -- Lighting Presets by Act
    LIGHTING = {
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
                TintColor = Color3.fromRGB(235, 220, 190), -- warm tungsten tint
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
                TintColor = Color3.fromRGB(180, 195, 230), -- cold crypt moonlight tint
            },
        },
    },

    -- CollectionService Tags
    TAGS = {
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
    },
}

return GameConfig
