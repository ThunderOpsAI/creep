--!strict
--[[
    HorrorPropKit.luau
    Server procedural Appalachian Gothic prop & environmental detail builder
    for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.WorldArt.HorrorPropKit)

    Layers cleanly over ProceduralGreyboxBuilder without breaking spawns or navigation:
    - Flickering oil lanterns with PointLights
    - Creaking floorboard detail strips / decals (non-colliding)
    - Volumetric ground-mist / fog emitter parts (non-colliding)
    - Hanging wrought-iron chains & melted wax candles
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local HorrorPropKit = {}

type FlickerEntry = {
    Light: PointLight,
    FlamePart: BasePart,
    BaseBrightness: number,
    BaseRange: number,
    Phase: number,
    Speed: number,
}

type FogEmitterEntry = {
    Emitter: ParticleEmitter,
    BaseRate: number,
}

local ROOT_FOLDER_NAME = "HorrorPropKit_Details"

local isInitialized = false
local rootFolder: Folder? = nil
local flickerEntries: { FlickerEntry } = {}
local fogEmitters: { FogEmitterEntry } = {}
local sparkEmitters: { ParticleEmitter } = {}
local connections: { RBXScriptConnection } = {}
local flickerElapsed = 0
local currentHuntIntensity = 0

local function makePropPart(
    name: string,
    size: Vector3,
    cframe: CFrame,
    color: Color3,
    material: Enum.Material,
    parent: Instance,
    transparency: number?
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
    part.CastShadow = false
    part.TopSurface = Enum.SurfaceType.Smooth
    part.BottomSurface = Enum.SurfaceType.Smooth
    part.Parent = parent
    return part
end

local function createOilLantern(name: string, position: Vector3, parent: Instance, brightness: number?, range: number?): Model
    local model = Instance.new("Model")
    model.Name = name

    local ironColor = Color3.fromRGB(32, 30, 32)
    makePropPart("Base", Vector3.new(0.8, 0.25, 0.8), CFrame.new(position), ironColor, Enum.Material.Metal, model)
    makePropPart("Cap", Vector3.new(0.75, 0.2, 0.75), CFrame.new(position + Vector3.new(0, 1.35, 0)), ironColor, Enum.Material.Metal, model)
    makePropPart("Glass", Vector3.new(0.55, 0.95, 0.55), CFrame.new(position + Vector3.new(0, 0.7, 0)), Color3.fromRGB(220, 195, 150), Enum.Material.Glass, model, 0.45)

    local flame = makePropPart(
        "Flame",
        Vector3.new(0.24, 0.38, 0.24),
        CFrame.new(position + Vector3.new(0, 0.62, 0)),
        Color3.fromRGB(255, 165, 65),
        Enum.Material.Neon,
        model
    )

    local light = Instance.new("PointLight")
    light.Color = Color3.fromRGB(255, 172, 82)
    light.Brightness = brightness or 1.4
    light.Range = range or 20
    light.Shadows = true
    light.Parent = flame

    table.insert(flickerEntries, {
        Light = light,
        FlamePart = flame,
        BaseBrightness = light.Brightness,
        BaseRange = light.Range,
        Phase = math.random() * math.pi * 2,
        Speed = 6.5 + math.random() * 4.5,
    })

    local sparks = Instance.new("ParticleEmitter")
    sparks.Name = "LanternSparks"
    sparks.Enabled = false
    sparks.Rate = 0
    sparks.Color = ColorSequence.new(Color3.fromRGB(255, 165, 85))
    sparks.Size = NumberSequence.new({
        NumberSequenceKeypoint.new(0, 0.06),
        NumberSequenceKeypoint.new(1, 0.01),
    })
    sparks.Transparency = NumberSequence.new({
        NumberSequenceKeypoint.new(0, 0.15),
        NumberSequenceKeypoint.new(1, 1),
    })
    sparks.Lifetime = NumberRange.new(0.5, 1.2)
    sparks.Speed = NumberRange.new(1.5, 4.0)
    sparks.SpreadAngle = Vector2.new(45, 45)
    sparks.EmissionDirection = Enum.NormalId.Top
    sparks.LightEmission = 0.85
    sparks.Parent = flame
    table.insert(sparkEmitters, sparks)

    model.Parent = parent
    return model
end

local function createCreakingFloorboards(name: string, centerPos: Vector3, width: number, length: number, parent: Instance)
    local group = Instance.new("Model")
    group.Name = name

    local plankCount = 4
    local spacing = width / plankCount
    for i = 1, plankCount do
        local xOffset = -width * 0.5 + spacing * (i - 0.5)
        local jitterYaw = math.rad((math.random() - 0.5) * 2.2)
        local plank = makePropPart(
            "CreakPlank_" .. tostring(i),
            Vector3.new(spacing * 0.86, 0.04, length),
            CFrame.new(centerPos + Vector3.new(xOffset, 0.03, 0)) * CFrame.Angles(0, jitterYaw, 0),
            Color3.fromRGB(36, 25, 17),
            Enum.Material.WoodPlanks,
            group
        )
        local grimeDecal = Instance.new("Decal")
        grimeDecal.Name = "WeatheredGrain"
        grimeDecal.Face = Enum.NormalId.Top
        grimeDecal.Color3 = Color3.fromRGB(24, 18, 14)
        grimeDecal.Transparency = 0.55
        grimeDecal.Parent = plank
    end

    group.Parent = parent
end

local function createVolumetricFogEmitter(name: string, position: Vector3, size: Vector3, fogColor: Color3, rate: number, parent: Instance)
    local emitterPart = makePropPart(name, size, CFrame.new(position), fogColor, Enum.Material.SmoothPlastic, parent, 1)

    local mist = Instance.new("ParticleEmitter")
    mist.Name = "VolumetricMist"
    mist.Texture = "rbxassetid://241650934"
    mist.Color = ColorSequence.new(fogColor)
    mist.Rate = rate
    mist.Lifetime = NumberRange.new(5, 8)
    mist.Speed = NumberRange.new(0.25, 0.65)
    mist.SpreadAngle = Vector2.new(25, 25)
    mist.EmissionDirection = Enum.NormalId.Top
    mist.Size = NumberSequence.new({
        NumberSequenceKeypoint.new(0, 2.2),
        NumberSequenceKeypoint.new(0.5, 4.0),
        NumberSequenceKeypoint.new(1, 5.2),
    })
    mist.Transparency = NumberSequence.new({
        NumberSequenceKeypoint.new(0, 1),
        NumberSequenceKeypoint.new(0.3, 0.86),
        NumberSequenceKeypoint.new(0.75, 0.88),
        NumberSequenceKeypoint.new(1, 1),
    })
    mist.RotSpeed = NumberRange.new(-8, 8)
    mist.Rotation = NumberRange.new(0, 360)
    mist.LightInfluence = 0.9
    mist.LockedToPart = false
    mist.Parent = emitterPart

    table.insert(fogEmitters, {
        Emitter = mist,
        BaseRate = rate,
    })
end

local function createHangingChainWithCandle(name: string, ceilingPos: Vector3, dropLength: number, includeCandle: boolean, parent: Instance)
    local model = Instance.new("Model")
    model.Name = name

    local linkCount = math.max(2, math.floor(dropLength / 0.8))
    local ironColor = Color3.fromRGB(42, 42, 46)

    for i = 1, linkCount do
        local yOffset = -0.4 - (i - 1) * 0.75
        local yaw = if i % 2 == 0 then math.rad(90) else 0
        makePropPart(
            "ChainLink_" .. tostring(i),
            Vector3.new(0.24, 0.85, 0.12),
            CFrame.new(ceilingPos + Vector3.new(0, yOffset, 0)) * CFrame.Angles(0, yaw, 0),
            ironColor,
            Enum.Material.CorrodedMetal,
            model
        )
    end

    if includeCandle then
        local panPos = ceilingPos + Vector3.new(0, -dropLength - 0.15, 0)
        makePropPart("CandlePan", Vector3.new(1.1, 0.15, 1.1), CFrame.new(panPos), ironColor, Enum.Material.Metal, model)
        makePropPart("WaxBody", Vector3.new(0.32, 0.8, 0.32), CFrame.new(panPos + Vector3.new(0, 0.45, 0)), Color3.fromRGB(228, 214, 186), Enum.Material.SmoothPlastic, model)

        local flame = makePropPart(
            "CandleFlame",
            Vector3.new(0.16, 0.28, 0.16),
            CFrame.new(panPos + Vector3.new(0, 0.96, 0)),
            Color3.fromRGB(255, 180, 85),
            Enum.Material.Neon,
            model
        )

        local candleLight = Instance.new("PointLight")
        candleLight.Color = Color3.fromRGB(255, 175, 90)
        candleLight.Brightness = 0.9
        candleLight.Range = 14
        candleLight.Shadows = false
        candleLight.Parent = flame

        table.insert(flickerEntries, {
            Light = candleLight,
            FlamePart = flame,
            BaseBrightness = candleLight.Brightness,
            BaseRange = candleLight.Range,
            Phase = math.random() * math.pi * 2,
            Speed = 8.0 + math.random() * 5.0,
        })
    end

    model.Parent = parent
end

local function decorateLobby(parent: Instance)
    if not Workspace:FindFirstChild("SafeHouseLobby") then
        return
    end
    createOilLantern("LobbyOilLantern_NW", Vector3.new(-22, 3.2, -22), parent, 1.5, 22)
    createOilLantern("LobbyOilLantern_NE", Vector3.new(22, 3.2, -22), parent, 1.5, 22)
    createCreakingFloorboards("LobbyCreak_Center", Vector3.new(0, 1.0, 4), 5, 8, parent)
    createHangingChainWithCandle("LobbyChain_W", Vector3.new(-20, 16, 10), 4.5, true, parent)
    createHangingChainWithCandle("LobbyChain_E", Vector3.new(20, 16, 10), 4.5, true, parent)
end

local function decorateAct1(parent: Instance)
    if not Workspace:FindFirstChild("Act1_AppalachianEstate") then
        return
    end
    local origin = Vector3.new(0, 0, 200)

    -- Porch & Foyer lanterns
    createOilLantern("Act1_PorchLanternL", origin + Vector3.new(-10, 3.2, -48), parent, 1.3, 18)
    createOilLantern("Act1_PorchLanternR", origin + Vector3.new(10, 3.2, -48), parent, 1.3, 18)
    createOilLantern("Act1_HallLantern", origin + Vector3.new(-12, 4.0, 0), parent, 1.2, 18)
    createOilLantern("Act1_BasementLantern", origin + Vector3.new(18, 4.0, 22), parent, 1.1, 16)

    -- Creaking floorboards inside rooms (away from spawns/doors)
    createCreakingFloorboards("Act1_Creak_Foyer", origin + Vector3.new(0, 1.5, -24), 5, 7, parent)
    createCreakingFloorboards("Act1_Creak_Hall", origin + Vector3.new(0, 1.5, 6), 4.5, 9, parent)
    createCreakingFloorboards("Act1_Creak_Dining", origin + Vector3.new(-18, 1.5, -8), 4.5, 7, parent)

    -- Hanging chains & ground mist
    createHangingChainWithCandle("Act1_Chain_Kitchen", origin + Vector3.new(18, 15, -12), 4.0, true, parent)
    createHangingChainWithCandle("Act1_Chain_Study", origin + Vector3.new(-18, 15, 18), 4.0, false, parent)
    createVolumetricFogEmitter("Act1_ForestMist_W", origin + Vector3.new(-38, 1.2, -45), Vector3.new(18, 2, 18), Color3.fromRGB(120, 130, 145), 6, parent)
    createVolumetricFogEmitter("Act1_ForestMist_E", origin + Vector3.new(38, 1.2, -45), Vector3.new(18, 2, 18), Color3.fromRGB(120, 130, 145), 6, parent)
end

local function decorateAct2(parent: Instance)
    if not Workspace:FindFirstChild("Act2_GothicCrypt") then
        return
    end
    local origin = Vector3.new(0, -50, 450)

    for _, z in ipairs({ -40, 0, 32 }) do
        createOilLantern("Act2_CryptLantern_L_" .. tostring(z), origin + Vector3.new(-21, 3.5, z), parent, 1.2, 20)
        createOilLantern("Act2_CryptLantern_R_" .. tostring(z), origin + Vector3.new(21, 3.5, z), parent, 1.2, 20)
    end

    createHangingChainWithCandle("Act2_Chandelier_N", origin + Vector3.new(0, 19, -25), 5.5, true, parent)
    createHangingChainWithCandle("Act2_Chandelier_S", origin + Vector3.new(0, 19, 25), 5.5, true, parent)
    createVolumetricFogEmitter("Act2_CryptMist_N", origin + Vector3.new(0, 1.6, -20), Vector3.new(24, 2, 24), Color3.fromRGB(95, 105, 135), 8, parent)
    createVolumetricFogEmitter("Act2_CryptMist_S", origin + Vector3.new(0, 1.6, 20), Vector3.new(24, 2, 24), Color3.fromRGB(95, 105, 135), 8, parent)
end

local function decorateAct3(parent: Instance)
    if not Workspace:FindFirstChild("Act3_AbyssalMine") then
        return
    end
    local origin = Vector3.new(0, -100, 750)

    for _, z in ipairs({ -44, 0, 44 }) do
        createOilLantern("Act3_MineLantern_L_" .. tostring(z), origin + Vector3.new(-22, 5.0, z), parent, 1.3, 22)
        createOilLantern("Act3_MineLantern_R_" .. tostring(z), origin + Vector3.new(22, 5.0, z), parent, 1.3, 22)
    end

    createHangingChainWithCandle("Act3_MineChain_1", origin + Vector3.new(-12, 17, -22), 4.5, false, parent)
    createHangingChainWithCandle("Act3_MineChain_2", origin + Vector3.new(12, 17, 22), 4.5, false, parent)
    createVolumetricFogEmitter("Act3_MineDust_N", origin + Vector3.new(0, 1.6, -25), Vector3.new(26, 2, 26), Color3.fromRGB(130, 105, 95), 8, parent)
    createVolumetricFogEmitter("Act3_MineDust_S", origin + Vector3.new(0, 1.6, 25), Vector3.new(26, 2, 26), Color3.fromRGB(130, 105, 95), 8, parent)
end

function HorrorPropKit.DecorateWorkspace()
    local existing = Workspace:FindFirstChild(ROOT_FOLDER_NAME)
    if existing then
        existing:Destroy()
    end
    table.clear(flickerEntries)
    table.clear(fogEmitters)
    table.clear(sparkEmitters)

    local folder = Instance.new("Folder")
    folder.Name = ROOT_FOLDER_NAME
    folder.Parent = Workspace
    rootFolder = folder

    decorateLobby(folder)
    decorateAct1(folder)
    decorateAct2(folder)
    decorateAct3(folder)
end

function HorrorPropKit.SetHuntIntensity(intensity: number)
    currentHuntIntensity = math.clamp(intensity, 0, 1)

    for _, fogEntry in ipairs(fogEmitters) do
        if fogEntry.Emitter.Parent then
            fogEntry.Emitter.Rate = fogEntry.BaseRate * (1 + currentHuntIntensity * 1.5)
        end
    end

    local sparksEnabled = currentHuntIntensity >= 0.25
    local sparkRate = if sparksEnabled then math.floor(6 + currentHuntIntensity * 24) else 0
    for _, sparks in ipairs(sparkEmitters) do
        if sparks.Parent then
            sparks.Enabled = sparksEnabled
            sparks.Rate = sparkRate
        end
    end
end

function HorrorPropKit.Init()
    if isInitialized then
        return
    end
    isInitialized = true

    local heartbeatConn = RunService.Heartbeat:Connect(function(dt: number)
        local speedScale = 1 + currentHuntIntensity * 2.2
        flickerElapsed += dt * speedScale
        local ampScale = 1 + currentHuntIntensity * 1.8
        local surgePulse = if currentHuntIntensity > 0.2 and math.sin(flickerElapsed * 3.7) > 0.92
            then currentHuntIntensity * 0.65
            else 0

        for _, entry in ipairs(flickerEntries) do
            if entry.Light.Parent and entry.FlamePart.Parent then
                local wave = math.sin(flickerElapsed * entry.Speed + entry.Phase) * 0.14 * ampScale
                local micro = math.sin(flickerElapsed * (entry.Speed * 2.3) + entry.Phase) * 0.06 * ampScale
                local factor = math.clamp(1.0 + wave + micro + surgePulse, 0.25, 1.85)
                entry.Light.Brightness = entry.BaseBrightness * factor
                entry.Light.Range = entry.BaseRange * (0.9 + 0.1 * factor)
            end
        end
    end)
    table.insert(connections, heartbeatConn)

    local removingConn = Players.PlayerRemoving:Connect(function()
        if #Players:GetPlayers() <= 1 then
            HorrorPropKit.Destroy()
        end
    end)
    table.insert(connections, removingConn)
end

function HorrorPropKit.Destroy()
    isInitialized = false
    currentHuntIntensity = 0
    for _, conn in ipairs(connections) do
        if conn.Connected then
            conn:Disconnect()
        end
    end
    table.clear(connections)
    table.clear(flickerEntries)
    table.clear(fogEmitters)
    table.clear(sparkEmitters)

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

return HorrorPropKit
