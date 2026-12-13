--!strict
--[[
    Types.luau
    Central strict type definitions for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Types)

    Covers:
    - LevelAct & PlayerMode ("Solo" vs "Coop")
    - PlayerStats & Inventory (Stamina, Sanity, Battery, Hiding, Downed state)
    - Dynamic DifficultyScalingConfig & Scaled GameState accounting for player count
    - LoneSurvivorChallenges (Solo run modifiers & point multipliers)
    - MonsterState FSM & Sensory perception structures
    - Network payloads and CollectionService interaction tags
]]

export type LevelAct = "Lobby" | "Act1_Appalachian" | "Act2_Gothic" | "Act3_AbyssalMine" | "Victory"

export type PlayerMode = "Solo" | "Coop"

export type ItemType =
    | "Flashlight"
    | "Battery"
    | "Fuse"
    | "BasementKey"
    | "LoreNote"
    | "Flare"
    | "OccultWard"
    | "GateKey"
    | "ShedKey"
    | "EstateKey"
    | "BoltCutters"
    | "PolaroidCamera"
    | "GlassBottle"
    | "Laudanum"
    | "Bandage"
    | "VHSTape"
    | "PlankBarricade"
    | "EstateBlueprint"
    | "Chalk"
    | "KitchenTimer"
    | "AdrenalineSyringe"
    | "VinylRecord"

export type CoopPingLabel = "Stalker Here" | "Fuse Found" | "Need Help" | "Regroup"

export type SurvivalPerk =
    | "None"
    | "TunnelRat"
    | "GreasedHinges"
    | "Eveready"
    | "IronNerves"
    | "SilentSoles"
    | "SteadyHands"
    | "Hoarder"
    | "Bloodhound"

export type DirectorMutator =
    | "ZippoOnly"
    | "Monochrome1974"
    | "RelentlessStalker"
    | "FragileSanity"
    | "DoppelgangerPhantom"

export type InventoryItem = {
    Id: string,
    Name: string,
    Type: ItemType,
    Icon: string,
    Quantity: number,
    Data: { [string]: any }?,
}

export type PlayerStats = {
    UserId: number,
    Health: number,
    MaxHealth: number,
    Stamina: number,
    MaxStamina: number,
    Sanity: number,
    MaxSanity: number,
    Battery: number,
    MaxBattery: number,
    IsFlashlightOn: boolean,
    IsSprinting: boolean,
    IsCrouching: boolean,
    IsHiding: boolean,
    HidingSpotId: string?,
    IsDowned: boolean,
    DownedTimer: number,
    Inventory: { InventoryItem },
    EquippedSlot: number,
    AdrenalineChargesRemaining: number, -- Solo second wind escape charges
    EquippedPerk: SurvivalPerk?,
    IsWounded: boolean?,
    IsHoldingBreath: boolean?,
    Oxygen: number?,
}

export type MonsterState =
    | "Idle"
    | "Patrol"
    | "InvestigateNoise"
    | "Stalk"
    | "Chase"
    | "SearchLastKnown"
    | "Stunned"
    | "Attack"

export type StalkerSensoryData = {
    Position: Vector3,
    State: MonsterState,
    TargetPlayer: Player?,
    LastKnownPosition: Vector3?,
    AlertLevel: number, -- 0 to 100
    HearingSensitivity: number,
    SightConeAngle: number, -- Degrees
    SightRange: number, -- Studs
    IsStunned: boolean,
    StunTimeRemaining: number,
}

-- Difficulty Scaling representation dynamically calculated per player count
export type DifficultyScalingConfig = {
    PlayerCount: number,
    IsSolo: boolean,
    FusesRequired: number,
    SealsRequired: number,
    MonsterHearingSensitivity: number, -- Multiplier on noise detection radius
    MonsterPatrolSpeed: number,
    MonsterChaseSpeed: number,
    MonsterSearchDuration: number,
    MonsterSightRange: number,
    MonsterSightConeAngle: number,
    DownedBleedoutTime: number, -- Bleedout duration in Co-op before elimination
    ReviveChannelTime: number,
    AdrenalineReviveCount: number, -- 1 in Solo mode, 0 in Co-op
    StunItemDurationBonus: number, -- Bonus seconds added to flare stun in Solo
    SanityDrainRateMultiplier: number,
}

export type LoneSurvivorChallengeId =
    | "IronLungs"      -- Complete without entering hiding wardrobe
    | "Blackout"       -- Complete using less than 30% battery
    | "Ghost"          -- Complete without triggering a direct Chase
    | "SpeedDemon"     -- Complete Act I in under 4 minutes

export type LoneSurvivorChallenge = {
    Id: LoneSurvivorChallengeId,
    Title: string,
    Description: string,
    RewardTitle: string,
    ScoreMultiplier: number,
    IsFailed: boolean,
    IsCompleted: boolean,
}

-- Central authoritative GameState / GameSession accounting for Solo vs. Co-op
export type GameState = {
    SessionId: string,
    Act: LevelAct,
    PlayerMode: PlayerMode,
    PlayerCount: number, -- 1 to 4 players
    IsSolo: boolean,
    StartTime: number,
    ElapsedTime: number,
    Difficulty: DifficultyScalingConfig,
    Players: { [number]: PlayerStats },
    DownedPlayerCount: number,
    FusesCollected: number,
    FusesRequired: number,
    IsGeneratorRestored: boolean,
    PadlockCode: string,
    IsPadlockUnlocked: boolean,
    SealsBroken: number,
    SealsRequired: number,
    IsGateUnlocked: boolean,
    MineGeneratorsCharged: number?,
    MineGeneratorsRequired: number?,
    SoloChallenges: { [LoneSurvivorChallengeId]: LoneSurvivorChallenge },
    Stats: {
        TotalDamageTaken: number,
        TotalHidingCount: number,
        BatteryConsumed: number,
        ChasesSurvived: number,
        StunsLanded: number,
        DownedEventsCount: number,
        SuccessfulRevivesCount: number,
    },
}

export type NoiseEvent = {
    SourcePosition: Vector3,
    LoudnessRadius: number,
    SourcePlayer: Player?,
    Reason: "Sprint" | "PuzzleFailed" | "BreakerToggle" | "FlareDrop" | "WardrobeExit" | "GlassHazard" | "ChainHazard" | "SoundDecoy" | "VentKick" | "DynamoCrank" | "BottleShatter" | "BoneChime" | "HeadBang" | "RadioStatic" | "CameraFlash",
}

export type InteractionType =
    | "Door"
    | "HidingSpot"
    | "Fusebox"
    | "Padlock"
    | "ItemPickup"
    | "LoreNote"
    | "RitualSeal"
    | "RevivePlayer"
    | "SoundDecoy"
    | "ShortcutLatch"
    | "RotaryPhone"
    | "VentGrate"
    | "SteamValve"
    | "DropChute"
    | "Dumbwaiter"
    | "OccultBook"
    | "StormShutter"
    | "Drawer"
    | "BoneChime"
    | "PerkWorkbench"
    | "VHSTapeDeck"
    | "HeavyGateLever"
    | "EscapeAltar"
    | "MineGenerator"
    | "Gramophone"
    | "BreakableWall"
    | "GrandfatherClock"
    | "SumpPump"
    | "MineCoalCart"
    | "LockedMedicineCabinet"

export type InteractionPayload = {
    TargetInstance: Instance,
    InteractionType: InteractionType,
    ExtraData: { [string]: any }?,
}

return {}
