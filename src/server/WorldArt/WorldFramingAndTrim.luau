--!strict
--[[
    WorldFramingAndTrim.luau
    Server procedural world framing, architectural trim, ceiling beams, focal landmarks,
    and TweenService atmospheric motion for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.WorldArt.WorldFramingAndTrim)

    Fixes unframed baseplate & boxy room shells without blocking spawns, doors, or AI paths:
    - Appalachian pine treeline & rocky ridge perimeter around Lobby and Act 1 Estate
    - Architectural wainscot trim, pilasters, and ceiling timber beams
    - Warm/cool focal landmark pools:
        * Estate porch lantern cluster (warm tungsten)
        * Crypt ritual rune circle with pulsing cool PointLight
        * Mine shaft timber knee-brace arches with warm miner lanterns
    - TweenService swaying chains & pulsing ritual runes
    - Clean Destroy() teardown and Players.PlayerRemoving cleanup
]]

local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")

local WorldFramingAndTrim = {}

local ROOT_FOLDER_NAME = "WorldFramingAndTrim_Details"

local isInitialized = false
local rootFolder: Folder? = nil
local activeTweens: { Tween } = {}
local connections: { RBXScriptConnection } = {}

local function makeDecorPart(
    name: string,
    size: Vector3,
    cframe: CFrame,
    color: Color3,
    material: Enum.Material,
    parent: Instance,
    transparency: number?,
    castShadow: boolean?
): Part
    local part = Instance.new("Part")
    part.Name = name
    part.Size = size
    part.CFrame = cframe
    part.Color = color
    part.Material = material
    part.Transparency = transparency or 0
    part.Anchored = true
    part.CanCollide = false
    part.CanTouch = false
    part.CanQuery = false
    part.CastShadow = if castShadow ~= nil then castShadow else false
    part.TopSurface = Enum.SurfaceType.Smooth
    part.BottomSurface = Enum.SurfaceType.Smooth
    part.Parent = parent
    return part
end

local function trackTween(instance: Instance, tweenInfo: TweenInfo, properties: { [string]: any }): Tween
    local tween = TweenService:Create(instance, tweenInfo, properties)
    table.insert(activeTweens, tween)
    tween:Play()
    return tween
end

local function cancelAllTweens()
    for _, tween in ipairs(activeTweens) do
        tween:Cancel()
    end
    table.clear(activeTweens)
end

-- ==================== 1. APPALACHIAN TREELINE & ROCKY RIDGE ====================

local function createPineTree(name: string, basePos: Vector3, scale: number, yaw: number, parent: Instance)
    local tree = Instance.new("Model")
    tree.Name = name

    local trunkHeight = 14 * scale
    local trunkRadius = 1.4 * scale
    makeDecorPart(
        "Trunk",
        Vector3.new(trunkRadius, trunkHeight, trunkRadius),
        CFrame.new(basePos + Vector3.new(0, trunkHeight * 0.5, 0)) * CFrame.Angles(0, yaw, 0),
        Color3.fromRGB(46, 32, 22),
        Enum.Material.Wood,
        tree,
        0,
        true
    )

    -- 3-tiered dark Appalachian spruce/pine boughs
    local tiers = {
        { y = 0.52, w = 9.5, h = 6.5, color = Color3.fromRGB(20, 36, 24) },
        { y = 0.78, w = 7.2, h = 5.5, color = Color3.fromRGB(24, 42, 28) },
        { y = 1.02, w = 4.5, h = 4.8, color = Color3.fromRGB(28, 48, 32) },
    }
    for i, tier in ipairs(tiers) do
        makeDecorPart(
            "Bough_" .. tostring(i),
            Vector3.new(tier.w * scale, tier.h * scale, tier.w * scale),
            CFrame.new(basePos + Vector3.new(0, trunkHeight * tier.y, 0)) * CFrame.Angles(0, yaw + i * 0.45, 0),
            tier.color,
            Enum.Material.Grass,
            tree,
            0,
            true
        )
    end

    tree.Parent = parent
end

local function createRockyOutcrop(name: string, basePos: Vector3, size: Vector3, yaw: number, tilt: number, parent: Instance)
    local model = Instance.new("Model")
    model.Name = name

    makeDecorPart(
        "RidgeRock",
        size,
        CFrame.new(basePos + Vector3.new(0, size.Y * 0.4, 0)) * CFrame.Angles(tilt, yaw, tilt * 0.5),
        Color3.fromRGB(42, 44, 48),
        Enum.Material.Slate,
        model,
        0,
        true
    )
    makeDecorPart(
        "MossCap",
        Vector3.new(size.X * 0.85, size.Y * 0.22, size.Z * 0.85),
        CFrame.new(basePos + Vector3.new(0, size.Y * 0.78, 0)) * CFrame.Angles(tilt * 0.5, yaw + 0.3, 0),
        Color3.fromRGB(34, 46, 30),
        Enum.Material.Moss,
        model
    )

    model.Parent = parent
end

local function buildPerimeterTreelineAndRidge(
    prefix: string,
    center: Vector3,
    minRadiusX: number,
    maxRadiusX: number,
    minRadiusZ: number,
    maxRadiusZ: number,
    treeCount: number,
    rockCount: number,
    excludeFrontCorridor: boolean,
    seed: number,
    parent: Instance
)
    local rng = Random.new(seed)
    local perimeterFolder = Instance.new("Folder")
    perimeterFolder.Name = prefix .. "_Perimeter"
    perimeterFolder.Parent = parent

    for i = 1, treeCount do
        local angle = (i / treeCount) * math.pi * 2 + rng:NextNumber(-0.08, 0.08)
        local rx = rng:NextNumber(minRadiusX, maxRadiusX)
        local rz = rng:NextNumber(minRadiusZ, maxRadiusZ)
        local pos = center + Vector3.new(math.cos(angle) * rx, 0, math.sin(angle) * rz)

        -- Keep front porch approach clear for Act 1 Estate
        if excludeFrontCorridor and pos.Z < center.Z - 35 and math.abs(pos.X - center.X) < 22 then
            continue
        end

        local scale = rng:NextNumber(0.85, 1.45)
        local yaw = rng:NextNumber(0, math.pi * 2)
        createPineTree(prefix .. "_Pine_" .. tostring(i), pos, scale, yaw, perimeterFolder)
    end

    for i = 1, rockCount do
        local angle = (i / rockCount) * math.pi * 2 + rng:NextNumber(-0.12, 0.12)
        local rx = rng:NextNumber(minRadiusX - 4, maxRadiusX + 6)
        local rz = rng:NextNumber(minRadiusZ - 4, maxRadiusZ + 6)
        local pos = center + Vector3.new(math.cos(angle) * rx, 0, math.sin(angle) * rz)

        if excludeFrontCorridor and pos.Z < center.Z - 35 and math.abs(pos.X - center.X) < 22 then
            continue
        end

        local rockSize = Vector3.new(
            rng:NextNumber(8, 16),
            rng:NextNumber(5, 13),
            rng:NextNumber(8, 15)
        )
        createRockyOutcrop(
            prefix .. "_Rock_" .. tostring(i),
            pos,
            rockSize,
            rng:NextNumber(0, math.pi * 2),
            rng:NextNumber(-0.18, 0.18),
            perimeterFolder
        )
    end
end

-- ==================== 2. ARCHITECTURAL WAINSCOT TRIM & BEAMS ====================

local function addWainscotRun(
    name: string,
    startPos: Vector3,
    endPos: Vector3,
    floorTopY: number,
    inwardNormal: Vector3,
    woodColor: Color3,
    railColor: Color3,
    parent: Instance
)
    local delta = endPos - startPos
    local length = Vector3.new(delta.X, 0, delta.Z).Magnitude
    if length < 1 then
        return
    end

    local mid = (startPos + endPos) * 0.5
    local look = CFrame.lookAt(mid, mid + Vector3.new(delta.X, 0, delta.Z))
    local offset = inwardNormal * 0.18

    -- Lower wainscot paneling
    makeDecorPart(
        name .. "_Panel",
        Vector3.new(0.24, 3.6, length),
        CFrame.new(mid.X + offset.X, floorTopY + 1.8, mid.Z + offset.Z) * look.Rotation,
        woodColor,
        Enum.Material.WoodPlanks,
        parent
    )
    -- Baseboard & chair rail molding
    makeDecorPart(
        name .. "_Baseboard",
        Vector3.new(0.32, 0.45, length),
        CFrame.new(mid.X + offset.X, floorTopY + 0.22, mid.Z + offset.Z) * look.Rotation,
        railColor,
        Enum.Material.Wood,
        parent
    )
    makeDecorPart(
        name .. "_ChairRail",
        Vector3.new(0.36, 0.3, length),
        CFrame.new(mid.X + offset.X, floorTopY + 3.7, mid.Z + offset.Z) * look.Rotation,
        railColor,
        Enum.Material.Wood,
        parent
    )
end

local function createSwayingChain(
    name: string,
    anchorPos: Vector3,
    dropLength: number,
    swayAngleDeg: number,
    duration: number,
    parent: Instance
)
    local model = Instance.new("Model")
    model.Name = name

    local linkCount = math.max(3, math.floor(dropLength / 0.85))
    local ironColor = Color3.fromRGB(38, 38, 42)
    local links: { { Part: Part, OffsetY: number, Yaw: number } } = {}

    for i = 1, linkCount do
        local offsetY = -0.45 - (i - 1) * 0.8
        local yaw = if i % 2 == 0 then math.rad(90) else 0
        local linkPart = makeDecorPart(
            "Link_" .. tostring(i),
            Vector3.new(0.24, 0.9, 0.12),
            CFrame.new(anchorPos + Vector3.new(0, offsetY, 0)) * CFrame.Angles(0, yaw, 0),
            ironColor,
            Enum.Material.CorrodedMetal,
            model
        )
        table.insert(links, { Part = linkPart, OffsetY = offsetY, Yaw = yaw })
    end

    -- Iron hook / weight at bottom
    local hookOffsetY = -0.45 - linkCount * 0.8
    local hookPart = makeDecorPart(
        "ChainHook",
        Vector3.new(0.45, 0.55, 0.45),
        CFrame.new(anchorPos + Vector3.new(0, hookOffsetY, 0)),
        Color3.fromRGB(48, 46, 50),
        Enum.Material.CorrodedMetal,
        model
    )
    table.insert(links, { Part = hookPart, OffsetY = hookOffsetY, Yaw = 0 })

    local swayRad = math.rad(swayAngleDeg)
    local tweenInfo = TweenInfo.new(duration, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true)
    for _, entry in ipairs(links) do
        local pivot = CFrame.new(anchorPos)
        local startCF = pivot * CFrame.Angles(0, 0, -swayRad) * CFrame.new(0, entry.OffsetY, 0) * CFrame.Angles(0, entry.Yaw, 0)
        local endCF = pivot * CFrame.Angles(0, 0, swayRad) * CFrame.new(0, entry.OffsetY, 0) * CFrame.Angles(0, entry.Yaw, 0)
        entry.Part.CFrame = startCF
        trackTween(entry.Part, tweenInfo, { CFrame = endCF })
    end

    model.Parent = parent
end

-- ==================== 3. LOBBY FRAMING & TRIM ====================

local function buildLobbyFraming(parent: Instance)
    if not Workspace:FindFirstChild("SafeHouseLobby") then
        return
    end

    local folder = Instance.new("Folder")
    folder.Name = "Lobby_FramingAndTrim"
    folder.Parent = parent

    -- Perimeter Appalachian pine treeline & rocky ridge outside bunker walls
    buildPerimeterTreelineAndRidge("Lobby", Vector3.new(0, 0, 0), 44, 70, 44, 70, 28, 16, false, 197401, folder)

    -- Interior wainscot trim along all 4 walls (Floor top Y = 1)
    local woodColor = Color3.fromRGB(42, 28, 18)
    local railColor = Color3.fromRGB(30, 20, 14)
    addWainscotRun("LobbyWainscotN", Vector3.new(-28, 0, -28.8), Vector3.new(28, 0, -28.8), 1.0, Vector3.new(0, 0, 1), woodColor, railColor, folder)
    addWainscotRun("LobbyWainscotS", Vector3.new(-28, 0, 28.8), Vector3.new(28, 0, 28.8), 1.0, Vector3.new(0, 0, -1), woodColor, railColor, folder)
    addWainscotRun("LobbyWainscotW", Vector3.new(-28.8, 0, -28), Vector3.new(-28.8, 0, 28), 1.0, Vector3.new(1, 0, 0), woodColor, railColor, folder)
    addWainscotRun("LobbyWainscotE", Vector3.new(28.8, 0, -28), Vector3.new(28.8, 0, 28), 1.0, Vector3.new(-1, 0, 0), woodColor, railColor, folder)

    -- Ceiling timber cross-beams at Y = 15.5
    for _, z in ipairs({ -18, 0, 18 }) do
        makeDecorPart("LobbyCeilingBeam_" .. tostring(z), Vector3.new(58, 1.1, 1.4), CFrame.new(0, 15.5, z), Color3.fromRGB(34, 22, 14), Enum.Material.Wood, folder)
    end
    for _, x in ipairs({ -18, 18 }) do
        makeDecorPart("LobbyCeilingPurlin_" .. tostring(x), Vector3.new(1.1, 0.85, 58), CFrame.new(x, 15.4, 0), Color3.fromRGB(32, 20, 13), Enum.Material.Wood, folder)
    end

    -- Swaying chains from ceiling beams
    createSwayingChain("LobbySwayChain_NW", Vector3.new(-18, 15.0, -18), 4.0, 3.5, 3.1, folder)
    createSwayingChain("LobbySwayChain_NE", Vector3.new(18, 15.0, -18), 4.0, 3.5, 3.5, folder)
end

-- ==================== 4. ACT 1 ESTATE FRAMING, TRIM & PORCH LANTERN CLUSTER ====================

local function createPorchLanternUnit(name: string, pos: Vector3, brightness: number, range: number, parent: Instance)
    local unit = Instance.new("Model")
    unit.Name = name

    local ironColor = Color3.fromRGB(28, 26, 28)
    makeDecorPart("Bracket", Vector3.new(0.25, 0.25, 1.4), CFrame.new(pos + Vector3.new(0, 0.7, 0)), ironColor, Enum.Material.Metal, unit)
    makeDecorPart("HousingTop", Vector3.new(0.9, 0.2, 0.9), CFrame.new(pos + Vector3.new(0, 0.45, 0)), ironColor, Enum.Material.Metal, unit)
    makeDecorPart("Glass", Vector3.new(0.65, 0.95, 0.65), CFrame.new(pos), Color3.fromRGB(245, 205, 145), Enum.Material.Glass, unit, 0.35)
    makeDecorPart("HousingBase", Vector3.new(0.8, 0.18, 0.8), CFrame.new(pos + Vector3.new(0, -0.5, 0)), ironColor, Enum.Material.Metal, unit)

    local core = makeDecorPart("FlameCore", Vector3.new(0.32, 0.45, 0.32), CFrame.new(pos), Color3.fromRGB(255, 175, 70), Enum.Material.Neon, unit)
    local light = Instance.new("PointLight")
    light.Color = Color3.fromRGB(255, 178, 82)
    light.Brightness = brightness
    light.Range = range
    light.Shadows = true
    light.Parent = core

    local pulseInfo = TweenInfo.new(1.8, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true)
    trackTween(light, pulseInfo, { Brightness = brightness * 1.18, Range = range + 2 })

    unit.Parent = parent
end

local function buildAct1Framing(parent: Instance)
    if not Workspace:FindFirstChild("Act1_AppalachianEstate") then
        return
    end

    local folder = Instance.new("Folder")
    folder.Name = "Act1_FramingAndTrim"
    folder.Parent = parent

    local origin = Vector3.new(0, 0, 200)

    -- Dense Appalachian pine treeline & rocky ridge framing the ForestFloor perimeter
    buildPerimeterTreelineAndRidge("Act1", origin, 48, 76, 48, 76, 40, 22, true, 197402, folder)

    -- Architectural wainscot trim inside Estate (Floor top Y = 1.5)
    local woodColor = Color3.fromRGB(46, 33, 22)
    local railColor = Color3.fromRGB(32, 22, 15)
    addWainscotRun("EstateWainscotBack", origin + Vector3.new(-28.5, 0, 33.8), origin + Vector3.new(28.5, 0, 33.8), 1.5, Vector3.new(0, 0, -1), woodColor, railColor, folder)
    addWainscotRun("EstateWainscotLeft", origin + Vector3.new(-28.8, 0, -33.5), origin + Vector3.new(-28.8, 0, 33.5), 1.5, Vector3.new(1, 0, 0), woodColor, railColor, folder)
    addWainscotRun("EstateWainscotRight", origin + Vector3.new(28.8, 0, -33.5), origin + Vector3.new(28.8, 0, 33.5), 1.5, Vector3.new(-1, 0, 0), woodColor, railColor, folder)
    -- Front wall split around front door (X: -3.5..3.5)
    addWainscotRun("EstateWainscotFrontL", origin + Vector3.new(-28.5, 0, -33.8), origin + Vector3.new(-4.5, 0, -33.8), 1.5, Vector3.new(0, 0, 1), woodColor, railColor, folder)
    addWainscotRun("EstateWainscotFrontR", origin + Vector3.new(4.5, 0, -33.8), origin + Vector3.new(28.5, 0, -33.8), 1.5, Vector3.new(0, 0, 1), woodColor, railColor, folder)

    -- Grand Hallway & Foyer pilasters
    local pilasterPositions = {
        Vector3.new(-8.8, 8.25, -19.2),
        Vector3.new(8.8, 8.25, -19.2),
        Vector3.new(-8.8, 8.25, -5.5),
        Vector3.new(-8.8, 8.25, 2.5),
        Vector3.new(8.8, 8.25, -5.5),
        Vector3.new(8.8, 8.25, 10.5),
    }
    for i, pos in ipairs(pilasterPositions) do
        makeDecorPart("EstatePilaster_" .. tostring(i), Vector3.new(0.8, 13.5, 0.8), CFrame.new(origin + pos), railColor, Enum.Material.Wood, folder)
    end

    -- Ceiling timber beams across Estate (Ceiling bottom at Y = 15)
    for z = -28, 28, 14 do
        makeDecorPart("EstateCeilingBeam_" .. tostring(z), Vector3.new(58, 1.0, 1.2), CFrame.new(origin + Vector3.new(0, 14.5, z)), Color3.fromRGB(34, 24, 16), Enum.Material.Wood, folder)
    end

    -- Focal Landmark Pool 1: Estate Porch Lantern Cluster (warm tungsten welcome beacon)
    createPorchLanternUnit("PorchCluster_WestPillar", origin + Vector3.new(-13, 11.2, -50.4), 1.6, 24, folder)
    createPorchLanternUnit("PorchCluster_EastPillar", origin + Vector3.new(13, 11.2, -50.4), 1.6, 24, folder)
    createPorchLanternUnit("PorchCluster_CenterDrop", origin + Vector3.new(0, 12.2, -45), 2.1, 30, folder)

    -- Swaying porch & interior chains
    createSwayingChain("EstatePorchChain_W", origin + Vector3.new(-9, 13.5, -45), 3.2, 4.0, 2.9, folder)
    createSwayingChain("EstatePorchChain_E", origin + Vector3.new(9, 13.5, -45), 3.2, 4.0, 3.3, folder)
end

-- ==================== 5. ACT 2 CRYPT TRIM & RITUAL RUNE CIRCLE ====================

local function buildAct2Framing(parent: Instance)
    if not Workspace:FindFirstChild("Act2_GothicCrypt") then
        return
    end

    local folder = Instance.new("Folder")
    folder.Name = "Act2_FramingAndTrim"
    folder.Parent = parent

    local origin = Vector3.new(0, -50, 450)

    -- Crypt stone plinths & gothic wall pilasters (Floor top Y = 1)
    local stonePlinthColor = Color3.fromRGB(36, 36, 44)
    local ribColor = Color3.fromRGB(48, 48, 58)
    addWainscotRun("CryptPlinthL", origin + Vector3.new(-23.8, 0, -68), origin + Vector3.new(-23.8, 0, 68), 1.0, Vector3.new(1, 0, 0), stonePlinthColor, ribColor, folder)
    addWainscotRun("CryptPlinthR", origin + Vector3.new(23.8, 0, -68), origin + Vector3.new(23.8, 0, 68), 1.0, Vector3.new(-1, 0, 0), stonePlinthColor, ribColor, folder)

    -- Ceiling gothic cross-ribs at Y = 18.2
    for z = -37.5, 37.5, 25 do
        makeDecorPart("CryptCeilingRib_" .. tostring(z), Vector3.new(46, 0.9, 1.1), CFrame.new(origin + Vector3.new(0, 18.4, z)), ribColor, Enum.Material.Slate, folder)
    end

    -- Focal Landmark Pool 2: Crypt Ritual Rune Circle with glowing cool PointLight
    local runeCenter = origin + Vector3.new(0, 1.04, 0)
    local runeModel = Instance.new("Model")
    runeModel.Name = "CryptRitualRuneCircle"

    local runeColor = Color3.fromRGB(105, 165, 255)
    local runeParts: { Part } = {}

    -- Concentric octagonal ring segments (non-colliding, flush on floor)
    local rings = {
        { radius = 9.5, width = 0.45, thickness = 0.08, segments = 16 },
        { radius = 5.6, width = 0.35, thickness = 0.08, segments = 12 },
    }
    for rIdx, ring in ipairs(rings) do
        local segLen = (2 * math.pi * ring.radius) / ring.segments * 0.86
        for s = 1, ring.segments do
            local angle = (s / ring.segments) * math.pi * 2
            local pos = runeCenter + Vector3.new(math.cos(angle) * ring.radius, 0, math.sin(angle) * ring.radius)
            local seg = makeDecorPart(
                "RuneRing_" .. tostring(rIdx) .. "_" .. tostring(s),
                Vector3.new(ring.width, ring.thickness, segLen),
                CFrame.new(pos) * CFrame.Angles(0, -angle, 0),
                runeColor,
                Enum.Material.Neon,
                runeModel,
                0.22
            )
            table.insert(runeParts, seg)
        end
    end

    -- 8 radial sigil spokes
    for s = 1, 8 do
        local angle = (s / 8) * math.pi * 2
        local spokePos = runeCenter + Vector3.new(math.cos(angle) * 7.55, 0, math.sin(angle) * 7.55)
        local spoke = makeDecorPart(
            "RuneSpoke_" .. tostring(s),
            Vector3.new(3.6, 0.08, 0.28),
            CFrame.new(spokePos) * CFrame.Angles(0, -angle, 0),
            Color3.fromRGB(135, 185, 255),
            Enum.Material.Neon,
            runeModel,
            0.25
        )
        table.insert(runeParts, spoke)
    end

    -- Central arcane core & cool PointLight
    local runeCore = makeDecorPart(
        "RuneCore",
        Vector3.new(2.2, 0.09, 2.2),
        CFrame.new(runeCenter) * CFrame.Angles(0, math.rad(45), 0),
        Color3.fromRGB(145, 200, 255),
        Enum.Material.Neon,
        runeModel,
        0.18
    )
    table.insert(runeParts, runeCore)

    local runeLight = Instance.new("PointLight")
    runeLight.Name = "RitualRuneLight"
    runeLight.Color = Color3.fromRGB(110, 170, 255)
    runeLight.Brightness = 2.1
    runeLight.Range = 32
    runeLight.Shadows = true
    runeLight.Parent = runeCore

    local runePulseInfo = TweenInfo.new(2.2, Enum.EasingStyle.Sine, Enum.EasingDirection.InOut, -1, true)
    trackTween(runeLight, runePulseInfo, { Brightness = 3.2, Range = 38 })
    for _, part in ipairs(runeParts) do
        trackTween(part, runePulseInfo, { Transparency = 0.52 })
    end

    runeModel.Parent = folder

    -- Swaying chains from Crypt vaulted arches
    createSwayingChain("CryptSwayChain_N", origin + Vector3.new(-12, 17.5, -25), 5.0, 3.0, 3.4, folder)
    createSwayingChain("CryptSwayChain_S", origin + Vector3.new(12, 17.5, 25), 5.0, 3.0, 3.8, folder)
end

-- ==================== 6. ACT 3 MINE SHAFT TIMBER ARCHES ====================

local function buildAct3Framing(parent: Instance)
    if not Workspace:FindFirstChild("Act3_AbyssalMine") then
        return
    end

    local folder = Instance.new("Folder")
    folder.Name = "Act3_FramingAndTrim"
    folder.Parent = parent

    local origin = Vector3.new(0, -100, 750)
    local timberColor = Color3.fromRGB(52, 36, 23)
    local braceColor = Color3.fromRGB(44, 30, 19)

    -- Focal Landmark Pool 3: Mine shaft timber knee-brace arches + warm miner lanterns
    for _, z in ipairs({ -55, -33, -11, 11, 33, 55 }) do
        -- Angled knee-braces framing each timber bent into an arch
        makeDecorPart(
            "MineKneeBraceL_" .. tostring(z),
            Vector3.new(1.6, 6.5, 1.6),
            CFrame.new(origin + Vector3.new(-21.2, 13.8, z)) * CFrame.Angles(0, 0, math.rad(-42)),
            braceColor,
            Enum.Material.Wood,
            folder
        )
        makeDecorPart(
            "MineKneeBraceR_" .. tostring(z),
            Vector3.new(1.6, 6.5, 1.6),
            CFrame.new(origin + Vector3.new(21.2, 13.8, z)) * CFrame.Angles(0, 0, math.rad(42)),
            braceColor,
            Enum.Material.Wood,
            folder
        )
        -- Secondary header cap
        makeDecorPart(
            "MineHeaderCap_" .. tostring(z),
            Vector3.new(44, 1.1, 1.8),
            CFrame.new(origin + Vector3.new(0, 15.2, z)),
            timberColor,
            Enum.Material.Wood,
            folder
        )
    end

    -- Warm miner's focal lantern pool near central shaft
    createPorchLanternUnit("MineArchLantern_N", origin + Vector3.new(0, 14.3, -11), 1.8, 28, folder)
    createPorchLanternUnit("MineArchLantern_S", origin + Vector3.new(0, 14.3, 33), 1.8, 28, folder)

    -- Swaying mine chains
    createSwayingChain("MineSwayChain_W", origin + Vector3.new(-16, 15.0, -33), 4.2, 3.8, 3.0, folder)
    createSwayingChain("MineSwayChain_E", origin + Vector3.new(16, 15.0, 11), 4.2, 3.8, 3.5, folder)
end

-- ==================== 5. WALL-SCUFF & ENVIRONMENTAL STORYTELLING ====================

local function addWallScuffDetails(prefix: string, origin: Vector3, halfWidth: number, wallHeight: number, parent: Instance)
    local scuffFolder = Instance.new("Folder")
    scuffFolder.Name = prefix .. "_WallScuffs"
    scuffFolder.Parent = parent

    -- Darkened baseboard scuff/scrape marks along lower walls
    local scuffColor = Color3.fromRGB(22, 19, 17)
    local stainColor = Color3.fromRGB(28, 34, 24)
    local scratchColor = Color3.fromRGB(48, 42, 36)

    local offsets = {
        { x = -halfWidth + 0.12, z = -14, rotY = 0, len = 6.5, h = 1.4 },
        { x = halfWidth - 0.12, z = 8, rotY = 0, len = 5.2, h = 1.1 },
        { x = -halfWidth + 0.12, z = 22, rotY = 0, len = 4.4, h = 1.6 },
        { x = halfWidth - 0.12, z = -26, rotY = 0, len = 7.0, h = 1.2 },
    }

    for i, entry in ipairs(offsets) do
        makeDecorPart(
            string.format("%s_Scuff_%d", prefix, i),
            Vector3.new(0.08, entry.h, entry.len),
            CFrame.new(origin + Vector3.new(entry.x, entry.h * 0.5 + 0.25, entry.z)) * CFrame.Angles(0, entry.rotY, 0),
            scuffColor,
            Enum.Material.Slate,
            scuffFolder,
            0.35
        )
    end

    -- Damp water-stain streaks descending from upper wall/ceiling seam
    for i = 1, 3 do
        local side = if i % 2 == 0 then 1 else -1
        local zPos = -20 + i * 16
        local streakH = 3.2 + (i % 2) * 1.4
        makeDecorPart(
            string.format("%s_DampStreak_%d", prefix, i),
            Vector3.new(0.06, streakH, 1.3),
            CFrame.new(origin + Vector3.new(side * (halfWidth - 0.1), wallHeight - streakH * 0.5 - 0.6, zPos)),
            stainColor,
            Enum.Material.Slate,
            scuffFolder,
            0.48
        )
    end

    -- Faint claw/scrape marks near doorway height
    for i = 1, 3 do
        local yOff = 4.2 + i * 0.28
        makeDecorPart(
            string.format("%s_Scrape_%d", prefix, i),
            Vector3.new(0.05, 0.08, 1.8),
            CFrame.new(origin + Vector3.new(-halfWidth + 0.14, yOff, -4 + i * 0.15)) * CFrame.Angles(0.18, 0, 0),
            scratchColor,
            Enum.Material.Wood,
            scuffFolder,
            0.25
        )
    end
end

-- ==================== PUBLIC API ====================

function WorldFramingAndTrim.BuildFraming()
    cancelAllTweens()

    local existing = Workspace:FindFirstChild(ROOT_FOLDER_NAME)
    if existing then
        existing:Destroy()
    end

    local folder = Instance.new("Folder")
    folder.Name = ROOT_FOLDER_NAME
    folder.Parent = Workspace
    rootFolder = folder

    buildLobbyFraming(folder)
    buildAct1Framing(folder)
    buildAct2Framing(folder)
    buildAct3Framing(folder)

    addWallScuffDetails("Act1", Vector3.new(0, 0, 0), 22, 14, folder)
    addWallScuffDetails("Act2", Vector3.new(0, 0, 160), 20, 14, folder)
    addWallScuffDetails("Act3", Vector3.new(0, 0, 320), 18, 15, folder)
end

function WorldFramingAndTrim.Init()
    if isInitialized then
        return
    end
    isInitialized = true

    WorldFramingAndTrim.BuildFraming()

    local removingConn = Players.PlayerRemoving:Connect(function()
        if #Players:GetPlayers() <= 1 then
            WorldFramingAndTrim.Destroy()
        end
    end)
    table.insert(connections, removingConn)
end

function WorldFramingAndTrim.Destroy()
    isInitialized = false
    cancelAllTweens()

    for _, conn in ipairs(connections) do
        if conn.Connected then
            conn:Disconnect()
        end
    end
    table.clear(connections)

    if rootFolder then
        rootFolder:Destroy()
        rootFolder = nil
    else
        local existing = Workspace:FindFirstChild(ROOT_FOLDER_NAME)
        if existing then
            existing:Destroy()
        end
    end
end

return WorldFramingAndTrim
