--!strict
--[[
    NoiseTypes.luau
    Strict Luau types and pure helpers for multi-floor acoustic attenuation
    and the Act I fuse/seal/ritual objective DAG.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Core.NoiseTypes)
]]

export type Vec3Like = {
    X: number,
    Y: number,
    Z: number,
}

export type NoiseReason =
    | "Sprint"
    | "Walk"
    | "PuzzleFailed"
    | "BreakerToggle"
    | "FlareDrop"
    | "WardrobeExit"
    | "GlassHazard"
    | "ChainHazard"
    | "SoundDecoy"
    | "VentKick"
    | "DynamoCrank"
    | "BottleShatter"
    | "BoneChime"
    | "HeadBang"
    | "RadioStatic"
    | "CameraFlash"
    | "DoorToggle"

export type NoiseEmission = {
    SourcePos: Vec3Like,
    BaseDb: number,
    FloorIndex: number,
    SourceUserId: number?,
    Reason: NoiseReason,
    Timestamp: number,
}

export type AttenuationConfig = {
    FloorHeightStuds: number,
    FloorAttenuationFactor: number,
    DistanceFalloffPerStud: number,
    MinAudibleDb: number,
}

export type ObjectiveCategory = "Key" | "Fuse" | "Breaker" | "Seal" | "Ritual" | "Lore"

export type ObjectiveNode = {
    Id: string,
    Title: string,
    Category: ObjectiveCategory,
    Prerequisites: { string },
    Optional: boolean,
    FloorIndex: number,
}

export type ScaledRequirements = {
    IsSolo: boolean,
    FusesRequired: number,
    SealsRequired: number,
    RitualsRequired: number,
}

export type ObjectiveSnapshot = {
    PlayerCount: number,
    IsSolo: boolean,
    FusesRequired: number,
    FusesCompleted: number,
    SealsRequired: number,
    SealsCompleted: number,
    RitualsRequired: number,
    RitualsCompleted: number,
    CompletedIds: { [string]: boolean },
    UnlockedIds: { string },
    IsMainEscapeReady: boolean,
}

local NoiseTypes = {}

NoiseTypes.MIN_BASE_DB = 0
NoiseTypes.MAX_BASE_DB = 120

NoiseTypes.DEFAULT_ATTENUATION = {
    FloorHeightStuds = 14,
    FloorAttenuationFactor = 0.45,
    DistanceFalloffPerStud = 0.65,
    MinAudibleDb = 5,
} :: AttenuationConfig

local VALID_NOISE_REASONS: { [string]: boolean } = {
    Sprint = true,
    Walk = true,
    PuzzleFailed = true,
    BreakerToggle = true,
    FlareDrop = true,
    WardrobeExit = true,
    GlassHazard = true,
    ChainHazard = true,
    SoundDecoy = true,
    VentKick = true,
    DynamoCrank = true,
    BottleShatter = true,
    BoneChime = true,
    HeadBang = true,
    RadioStatic = true,
    CameraFlash = true,
    DoorToggle = true,
}

NoiseTypes.OBJECTIVE_DAG = {
    {
        Id = "key_servants",
        Title = "Find Servants' Key",
        Category = "Key",
        Prerequisites = {},
        Optional = false,
        FloorIndex = 0,
    },
    {
        Id = "fuse_1",
        Title = "Collect Cellar Fuse",
        Category = "Fuse",
        Prerequisites = { "key_servants" },
        Optional = false,
        FloorIndex = -1,
    },
    {
        Id = "fuse_2",
        Title = "Collect Parlor Fuse",
        Category = "Fuse",
        Prerequisites = { "key_servants" },
        Optional = false,
        FloorIndex = 1,
    },
    {
        Id = "fuse_3",
        Title = "Collect Attic Fuse",
        Category = "Fuse",
        Prerequisites = { "key_servants" },
        Optional = false,
        FloorIndex = 2,
    },
    {
        Id = "breaker_main",
        Title = "Restore Boiler Breaker",
        Category = "Breaker",
        Prerequisites = { "fuse_1", "fuse_2" },
        Optional = false,
        FloorIndex = -1,
    },
    {
        Id = "seal_1",
        Title = "Break North Crypt Seal",
        Category = "Seal",
        Prerequisites = { "breaker_main" },
        Optional = false,
        FloorIndex = -1,
    },
    {
        Id = "seal_2",
        Title = "Break South Crypt Seal",
        Category = "Seal",
        Prerequisites = { "breaker_main" },
        Optional = false,
        FloorIndex = -1,
    },
    {
        Id = "seal_3",
        Title = "Break West Gallery Seal",
        Category = "Seal",
        Prerequisites = { "breaker_main" },
        Optional = false,
        FloorIndex = 1,
    },
    {
        Id = "seal_4",
        Title = "Break Belfry Seal",
        Category = "Seal",
        Prerequisites = { "breaker_main" },
        Optional = false,
        FloorIndex = 3,
    },
    {
        Id = "ritual_altar",
        Title = "Complete Escape Ritual",
        Category = "Ritual",
        Prerequisites = { "seal_1", "seal_2" },
        Optional = false,
        FloorIndex = 0,
    },
    {
        Id = "lore_wine_cellar",
        Title = "Read Blackwood Ledger",
        Category = "Lore",
        Prerequisites = {},
        Optional = true,
        FloorIndex = -1,
    },
} :: { ObjectiveNode }

local OBJECTIVE_BY_ID: { [string]: ObjectiveNode } = {}
for _, node in ipairs(NoiseTypes.OBJECTIVE_DAG) do
    OBJECTIVE_BY_ID[node.Id] = node
end

function NoiseTypes.IsFiniteNumber(value: any): boolean
    return type(value) == "number" and value == value and value ~= math.huge and value ~= -math.huge
end

function NoiseTypes.IsValidVec3Like(value: any): boolean
    local valueType = typeof(value)
    if valueType ~= "Vector3" and valueType ~= "table" then
        return false
    end
    local v = value :: any
    return NoiseTypes.IsFiniteNumber(v.X)
        and NoiseTypes.IsFiniteNumber(v.Y)
        and NoiseTypes.IsFiniteNumber(v.Z)
end

function NoiseTypes.CloneVec3(v: Vec3Like): Vec3Like
    return { X = v.X, Y = v.Y, Z = v.Z }
end

function NoiseTypes.GetFloorIndex(y: number, floorHeightStuds: number?): number
    local step = floorHeightStuds or NoiseTypes.DEFAULT_ATTENUATION.FloorHeightStuds
    if not NoiseTypes.IsFiniteNumber(y) or not NoiseTypes.IsFiniteNumber(step) or step <= 0 then
        return 0
    end
    return math.floor((y + step * 0.5) / step)
end

function NoiseTypes.ComputeAttenuatedNoise(
    sourcePos: Vec3Like,
    listenerPos: Vec3Like,
    baseDb: number,
    config: AttenuationConfig?
): number
    if not NoiseTypes.IsFiniteNumber(baseDb) or baseDb <= 0 then
        return 0
    end
    if not NoiseTypes.IsValidVec3Like(sourcePos) or not NoiseTypes.IsValidVec3Like(listenerPos) then
        return 0
    end

    local cfg = config or NoiseTypes.DEFAULT_ATTENUATION
    local clampedDb = math.clamp(baseDb, NoiseTypes.MIN_BASE_DB, NoiseTypes.MAX_BASE_DB)

    local dx = sourcePos.X - listenerPos.X
    local dy = sourcePos.Y - listenerPos.Y
    local dz = sourcePos.Z - listenerPos.Z
    local dist = math.sqrt(dx * dx + dy * dy + dz * dz)

    local sourceFloor = NoiseTypes.GetFloorIndex(sourcePos.Y, cfg.FloorHeightStuds)
    local listenerFloor = NoiseTypes.GetFloorIndex(listenerPos.Y, cfg.FloorHeightStuds)
    local floorDiff = math.abs(sourceFloor - listenerFloor)

    local floorFactor = cfg.FloorAttenuationFactor ^ floorDiff
    local attenuated = (clampedDb * floorFactor) - (dist * cfg.DistanceFalloffPerStud)
    if attenuated <= 0 then
        return 0
    end
    return attenuated
end

function NoiseTypes.IsNoiseAudible(
    sourcePos: Vec3Like,
    listenerPos: Vec3Like,
    baseDb: number,
    config: AttenuationConfig?
): boolean
    local cfg = config or NoiseTypes.DEFAULT_ATTENUATION
    local effectiveDb = NoiseTypes.ComputeAttenuatedNoise(sourcePos, listenerPos, baseDb, cfg)
    return effectiveDb >= cfg.MinAudibleDb
end

function NoiseTypes.IsValidNoiseReason(reason: any): boolean
    return type(reason) == "string" and VALID_NOISE_REASONS[reason] == true
end

function NoiseTypes.IsValidObjectiveId(objectiveId: any): boolean
    return type(objectiveId) == "string" and OBJECTIVE_BY_ID[objectiveId] ~= nil
end

function NoiseTypes.GetObjectiveNode(objectiveId: string): ObjectiveNode?
    return OBJECTIVE_BY_ID[objectiveId]
end

function NoiseTypes.GetScaledRequirements(playerCount: number): ScaledRequirements
    local clamped = if NoiseTypes.IsFiniteNumber(playerCount)
        then math.clamp(math.floor(playerCount), 1, 4)
        else 1

    if clamped == 1 then
        return {
            IsSolo = true,
            FusesRequired = 2,
            SealsRequired = 2,
            RitualsRequired = 1,
        }
    end

    return {
        IsSolo = false,
        FusesRequired = 3,
        SealsRequired = 4,
        RitualsRequired = 1,
    }
end

return NoiseTypes
