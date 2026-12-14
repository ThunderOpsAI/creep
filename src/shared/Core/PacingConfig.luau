--!strict
--[[
    PacingConfig.luau
    Pure Luau pacing rules, stage escalation thresholds, noise classification,
    and vent-kick validation constants for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Core.PacingConfig)
]]

local NoiseTypes = if script ~= nil
    then require(script.Parent.NoiseTypes)
    else require("./NoiseTypes")

export type HuntStage = number
export type StageName = "Haunting" | "ActiveHunt"
export type StalkerBehaviorMode = "Patrol" | "Stalk" | "InvestigateNoise" | "Chase"
export type EscalationReason =
    | "Initial"
    | "FuseCollected"
    | "StageTimerExpired"
    | "CriticalNoise"
    | "ManualOverride"

export type StageRule = {
    Stage: HuntStage,
    Name: StageName,
    MinNoiseDbToInvestigate: number,
    MinNoiseDbToChase: number,
    SpeedMultiplier: number,
    HearingMultiplier: number,
    AllowLethalChase: boolean,
}

export type VentKickRules = {
    MaxDistanceStuds: number,
    CooldownSeconds: number,
    NoiseDb: number,
    RequiredTagOrAttribute: string,
    AllowedNameSubstring: string,
}

export type VentCrawlRules = {
    MaxEntryDistanceStuds: number,
    CooldownSeconds: number,
    NoiseDb: number,
    MaxCrawlSpeedStudsPerSec: number,
}

export type DecoyRules = {
    MaxDistanceStuds: number,
    CooldownSeconds: number,
    NoiseDb: number,
}

export type FuseBoxOverloadRules = {
    CoopMinPlayers: number,
    RapidInstallWindowSeconds: number,
    ResetCooldownSeconds: number,
    OverloadNoiseDb: number,
    ResetNoiseDb: number,
}

export type AggressionConfig = {
    BaseStage1: number,
    BaseStage2: number,
    PerFuseBonus: number,
    PerSealBonus: number,
    PerCriticalNoiseBonus: number,
    MaxLevel: number,
    SpeedBonusMax: number,
    HearingBonusMax: number,
}

export type DirectorSnapshot = {
    Stage: HuntStage,
    StageName: StageName,
    EscalationReason: EscalationReason,
    ElapsedSeconds: number,
    StageElapsedSeconds: number,
    ObjectivesCompleted: number,
    FusesCompleted: number,
    FusesRequired: number,
    SealsCompleted: number,
    SealsRequired: number,
    IsMainEscapeReady: boolean,
    ActiveNoiseDb: number,
    RecommendedMode: StalkerBehaviorMode,
    AggressionLevel: number,
}

export type TargetEvaluation = {
    Mode: StalkerBehaviorMode,
    TargetPos: NoiseTypes.Vec3Like?,
    EffectiveDb: number,
    Reason: NoiseTypes.NoiseReason?,
    SourceUserId: number?,
    Stage: HuntStage,
    ShouldEngage: boolean,
}

export type VentKickValidationResult = {
    Allowed: boolean,
    ReasonCode: string,
    Position: NoiseTypes.Vec3Like?,
}

export type VentCrawlValidationResult = {
    Allowed: boolean,
    ReasonCode: string,
    Position: NoiseTypes.Vec3Like?,
}

export type DecoyValidationResult = {
    Allowed: boolean,
    ReasonCode: string,
    Position: NoiseTypes.Vec3Like?,
    EffectiveDb: number?,
}

local PacingConfig = {}

PacingConfig.STAGE_1_HAUNTING_MAX_SECONDS = 45.0
PacingConfig.STAGE_1_FUSE_ESCALATION_THRESHOLD = 1
PacingConfig.STAGE_1_CRITICAL_NOISE_DB = 95.0

PacingConfig.STAGES = {
    [1] = {
        Stage = 1,
        Name = "Haunting",
        MinNoiseDbToInvestigate = 22.0,
        MinNoiseDbToChase = 75.0,
        SpeedMultiplier = 0.85,
        HearingMultiplier = 0.85,
        AllowLethalChase = false,
    },
    [2] = {
        Stage = 2,
        Name = "ActiveHunt",
        MinNoiseDbToInvestigate = 15.0,
        MinNoiseDbToChase = 45.0,
        SpeedMultiplier = 1.0,
        HearingMultiplier = 1.15,
        AllowLethalChase = true,
    },
} :: { [HuntStage]: StageRule }

PacingConfig.VENT_KICK = {
    MaxDistanceStuds = 14.0,
    CooldownSeconds = 1.5,
    NoiseDb = 65.0,
    RequiredTagOrAttribute = "CrawlspaceVent",
    AllowedNameSubstring = "vent",
} :: VentKickRules

PacingConfig.VENT_CRAWL = {
    MaxEntryDistanceStuds = 12.0,
    CooldownSeconds = 1.0,
    NoiseDb = 34.0,
    MaxCrawlSpeedStudsPerSec = 14.0,
} :: VentCrawlRules

PacingConfig.DECOY = {
    MaxDistanceStuds = 28.0,
    CooldownSeconds = 6.0,
    NoiseDb = 72.0,
} :: DecoyRules

PacingConfig.FUSE_BOX_OVERLOAD = {
    CoopMinPlayers = 2,
    RapidInstallWindowSeconds = 3.0,
    ResetCooldownSeconds = 1.5,
    OverloadNoiseDb = 78.0,
    ResetNoiseDb = 42.0,
} :: FuseBoxOverloadRules

PacingConfig.AGGRESSION = {
    BaseStage1 = 0.20,
    BaseStage2 = 0.55,
    PerFuseBonus = 0.12,
    PerSealBonus = 0.08,
    PerCriticalNoiseBonus = 0.10,
    MaxLevel = 1.0,
    SpeedBonusMax = 0.25,
    HearingBonusMax = 0.30,
} :: AggressionConfig

function PacingConfig.GetStageRule(stage: HuntStage): StageRule
    if stage == 2 then
        return PacingConfig.STAGES[2]
    end
    return PacingConfig.STAGES[1]
end

function PacingConfig.GetStageName(stage: HuntStage): StageName
    return PacingConfig.GetStageRule(stage).Name
end

function PacingConfig.ShouldEscalateToStage2(
    currentStage: HuntStage,
    fusesCompleted: number,
    elapsedSeconds: number,
    loudestNoiseDb: number?
): (boolean, EscalationReason)
    if currentStage >= 2 then
        return false, "Initial"
    end

    if NoiseTypes.IsFiniteNumber(fusesCompleted) and fusesCompleted >= PacingConfig.STAGE_1_FUSE_ESCALATION_THRESHOLD then
        return true, "FuseCollected"
    end

    if NoiseTypes.IsFiniteNumber(elapsedSeconds) and elapsedSeconds >= PacingConfig.STAGE_1_HAUNTING_MAX_SECONDS then
        return true, "StageTimerExpired"
    end

    if loudestNoiseDb ~= nil and NoiseTypes.IsFiniteNumber(loudestNoiseDb) and loudestNoiseDb >= PacingConfig.STAGE_1_CRITICAL_NOISE_DB then
        return true, "CriticalNoise"
    end

    return false, "Initial"
end

function PacingConfig.ClassifyNoiseBehavior(stage: HuntStage, effectiveDb: number): StalkerBehaviorMode
    if not NoiseTypes.IsFiniteNumber(effectiveDb) or effectiveDb <= 0 then
        return "Patrol"
    end

    local rule = PacingConfig.GetStageRule(stage)
    if effectiveDb < rule.MinNoiseDbToInvestigate then
        return "Patrol"
    end

    if effectiveDb >= rule.MinNoiseDbToChase then
        if rule.AllowLethalChase then
            return "Chase"
        end
        return "Stalk"
    end

    return "InvestigateNoise"
end

function PacingConfig.ComputeAggressionLevel(
    stage: HuntStage,
    fusesCompleted: number,
    sealsCompleted: number,
    criticalNoiseCount: number
): number
    local cfg = PacingConfig.AGGRESSION
    local base = if stage >= 2 then cfg.BaseStage2 else cfg.BaseStage1
    local fuses = if NoiseTypes.IsFiniteNumber(fusesCompleted) and fusesCompleted > 0 then fusesCompleted else 0
    local seals = if NoiseTypes.IsFiniteNumber(sealsCompleted) and sealsCompleted > 0 then sealsCompleted else 0
    local crits = if NoiseTypes.IsFiniteNumber(criticalNoiseCount) and criticalNoiseCount > 0 then criticalNoiseCount else 0

    local raw = base
        + (fuses * cfg.PerFuseBonus)
        + (seals * cfg.PerSealBonus)
        + (crits * cfg.PerCriticalNoiseBonus)

    return math.clamp(raw, 0, cfg.MaxLevel)
end

function PacingConfig.GetAggressionMultipliers(aggressionLevel: number): (number, number)
    local clamped = if NoiseTypes.IsFiniteNumber(aggressionLevel)
        then math.clamp(aggressionLevel, 0, PacingConfig.AGGRESSION.MaxLevel)
        else 0
    local speedBonus = clamped * PacingConfig.AGGRESSION.SpeedBonusMax
    local hearingBonus = clamped * PacingConfig.AGGRESSION.HearingBonusMax
    return 1.0 + speedBonus, 1.0 + hearingBonus
end

return PacingConfig
