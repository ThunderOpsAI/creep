--!strict
--[[
    Types.luau
    Central strict type definitions for CRAWLSPACE: Appalachian Gothic Horror.
    Covers Game State, Player Stats, Solo Challenges, Stalker AI FSM, Network Packets,
    and Puzzle / Greybox Object Tags.
]]

export type LevelAct = "Lobby" | "Act1_Appalachian" | "Act2_Gothic"

export type ItemType = 
    | "Flashlight"
    | "Battery"
    | "Fuse"
    | "BasementKey"
    | "LoreNote"
    | "Flare"
    | "OccultWard"
    | "GateKey"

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
    IsHiding: boolean,
    HidingSpotId: string?,
    IsDowned: boolean,
    DownedTimer: number,
    Inventory: { InventoryItem },
    EquippedSlot: number,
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
    SightConeAngle: number,
    SightRange: number,
    IsStunned: boolean,
    StunTimeRemaining: number,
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

export type GameSession = {
    SessionId: string,
    Act: LevelAct,
    Players: { [number]: PlayerStats },
    PlayerCount: number,
    IsSolo: boolean,
    StartTime: number,
    ElapsedTime: number,
    FusesCollected: number,
    FusesRequired: number,
    IsGeneratorRestored: boolean,
    PadlockCode: string,
    IsPadlockUnlocked: boolean,
    SealsBroken: number,
    SealsRequired: number,
    IsGateUnlocked: boolean,
    SoloChallenges: { [LoneSurvivorChallengeId]: LoneSurvivorChallenge },
    Stats: {
        TotalDamageTaken: number,
        TotalHidingCount: number,
        BatteryConsumed: number,
        ChasesSurvived: number,
        StunsLanded: number,
    },
}

export type NoiseEvent = {
    SourcePosition: Vector3,
    LoudnessRadius: number,
    SourcePlayer: Player?,
    Reason: "Sprint" | "PuzzleFailed" | "BreakerToggle" | "FlareDrop" | "WardrobeExit",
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

export type InteractionPayload = {
    TargetInstance: Instance,
    InteractionType: InteractionType,
    ExtraData: { [string]: any }?,
}

return {}
