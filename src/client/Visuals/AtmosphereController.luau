--!strict
--[[
    AtmosphereController.luau
    Client-side lighting, atmosphere, post-FX, and subtle dust motes controller
    for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.Visuals.AtmosphereController)
]]

local Lighting = game:GetService("Lighting")
local Players = game:GetService("Players")
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")
local TweenService = game:GetService("TweenService")
local Workspace = game:GetService("Workspace")

local AtmospherePresets = require(
    ReplicatedStorage:WaitForChild("Shared"):WaitForChild("Art"):WaitForChild("AtmospherePresets") :: ModuleScript
)

type AtmospherePresetBundle = AtmospherePresets.AtmospherePresetBundle

local AtmosphereController = {}

local TRANSITION_INFO = TweenInfo.new(1.5, Enum.EasingStyle.Sine, Enum.EasingDirection.Out)

local isInitialized = false
local currentActName: string = "Lobby"
local currentSanityRatio: number = 1.0

local atmosphereInstance: Atmosphere? = nil
local colorCorrectionInstance: ColorCorrectionEffect? = nil
local depthOfFieldInstance: DepthOfFieldEffect? = nil
local dustAnchorPart: Part? = nil
local dustEmitter: ParticleEmitter? = nil

local activeTweens: { Tween } = {}
local connections: { RBXScriptConnection } = {}

local function cancelActiveTweens()
    for _, tween in ipairs(activeTweens) do
        tween:Cancel()
    end
    table.clear(activeTweens)
end

local function trackTween(instance: Instance, properties: { [string]: any })
    local tween = TweenService:Create(instance, TRANSITION_INFO, properties)
    table.insert(activeTweens, tween)
    tween:Play()
end

local function ensureLightingEffects()
    local existingAtmo = Lighting:FindFirstChild("CrawlspaceAtmosphere")
    if existingAtmo and existingAtmo:IsA("Atmosphere") then
        atmosphereInstance = existingAtmo
    else
        local atmo = Instance.new("Atmosphere")
        atmo.Name = "CrawlspaceAtmosphere"
        atmo.Parent = Lighting
        atmosphereInstance = atmo
    end

    local existingCC = Lighting:FindFirstChild("CrawlspaceColorCorrection")
    if existingCC and existingCC:IsA("ColorCorrectionEffect") then
        colorCorrectionInstance = existingCC
    else
        local cc = Instance.new("ColorCorrectionEffect")
        cc.Name = "CrawlspaceColorCorrection"
        cc.Enabled = true
        cc.Parent = Lighting
        colorCorrectionInstance = cc
    end

    local existingDOF = Lighting:FindFirstChild("CrawlspaceDepthOfField")
    if existingDOF and existingDOF:IsA("DepthOfFieldEffect") then
        depthOfFieldInstance = existingDOF
    else
        local dof = Instance.new("DepthOfFieldEffect")
        dof.Name = "CrawlspaceDepthOfField"
        dof.Enabled = true
        dof.Parent = Lighting
        depthOfFieldInstance = dof
    end
end

local function ensureDustMotes()
    if dustAnchorPart and dustAnchorPart.Parent then
        return
    end

    local anchor = Instance.new("Part")
    anchor.Name = "ClientDustMotesAnchor"
    anchor.Size = Vector3.new(18, 10, 18)
    anchor.Transparency = 1
    anchor.Anchored = true
    anchor.CanCollide = false
    anchor.CanTouch = false
    anchor.CanQuery = false
    anchor.CastShadow = false
    anchor.Parent = Workspace

    local emitter = Instance.new("ParticleEmitter")
    emitter.Name = "DustMotes"
    emitter.Texture = "rbxassetid://241650934"
    emitter.Rate = 12
    emitter.Lifetime = NumberRange.new(4, 7)
    emitter.Speed = NumberRange.new(0.2, 0.5)
    emitter.SpreadAngle = Vector2.new(180, 180)
    emitter.RotSpeed = NumberRange.new(-15, 15)
    emitter.Rotation = NumberRange.new(0, 360)
    emitter.LightEmission = 0.15
    emitter.LightInfluence = 0.85
    emitter.LockedToPart = false
    emitter.Parent = anchor

    dustAnchorPart = anchor
    dustEmitter = emitter
end

local function applySanityModifiers(preset: AtmospherePresetBundle)
    local insanity = math.clamp(1.0 - currentSanityRatio, 0, 1)

    if colorCorrectionInstance then
        local baseCC = preset.ColorCorrection
        colorCorrectionInstance.Brightness = baseCC.Brightness - (0.08 * insanity)
        colorCorrectionInstance.Contrast = baseCC.Contrast + (0.28 * insanity)
        colorCorrectionInstance.Saturation = math.clamp(baseCC.Saturation - (0.45 * insanity), -1, 1)
        colorCorrectionInstance.TintColor = baseCC.TintColor:Lerp(Color3.fromRGB(185, 165, 190), insanity * 0.45)
    end

    if depthOfFieldInstance then
        local baseDOF = preset.DepthOfField
        depthOfFieldInstance.Enabled = baseDOF.Enabled or insanity > 0.25
        depthOfFieldInstance.FarIntensity = math.clamp(baseDOF.FarIntensity + (0.25 * insanity), 0, 0.6)
        depthOfFieldInstance.NearIntensity = math.clamp(baseDOF.NearIntensity + (0.18 * insanity), 0, 0.35)
        depthOfFieldInstance.FocusDistance = math.max(8, baseDOF.FocusDistance - (6 * insanity))
        depthOfFieldInstance.InFocusRadius = math.max(6, baseDOF.InFocusRadius - (8 * insanity))
    end

    Lighting.FogEnd = math.max(18, preset.Lighting.FogEnd * (1.0 - 0.35 * insanity))
    Lighting.FogStart = math.max(1, preset.Lighting.FogStart * (1.0 - 0.4 * insanity))
end

function AtmosphereController.Init()
    if isInitialized then
        return
    end
    isInitialized = true

    ensureLightingEffects()
    ensureDustMotes()

    local renderConn = RunService.RenderStepped:Connect(function()
        local camera = Workspace.CurrentCamera
        if camera and dustAnchorPart then
            dustAnchorPart.CFrame = camera.CFrame * CFrame.new(0, 0, -10)
        end
    end)
    table.insert(connections, renderConn)

    local localPlayer = Players.LocalPlayer
    local removingConn = Players.PlayerRemoving:Connect(function(leavingPlayer: Player)
        if leavingPlayer == localPlayer then
            AtmosphereController.Destroy()
        end
    end)
    table.insert(connections, removingConn)

    AtmosphereController.SetAct(currentActName)
end

function AtmosphereController.SetAct(actName: string)
    currentActName = actName
    if not isInitialized then
        return
    end

    ensureLightingEffects()
    ensureDustMotes()
    cancelActiveTweens()

    local preset = AtmospherePresets.Get(actName)
    local l = preset.Lighting

    trackTween(Lighting, {
        ClockTime = l.ClockTime,
        Brightness = l.Brightness,
        Ambient = l.Ambient,
        OutdoorAmbient = l.OutdoorAmbient,
        ColorShift_Top = l.ColorShift_Top,
        ColorShift_Bottom = l.ColorShift_Bottom,
        FogColor = l.FogColor,
        FogStart = l.FogStart,
        FogEnd = l.FogEnd,
        EnvironmentDiffuseScale = l.EnvironmentDiffuseScale,
        EnvironmentSpecularScale = l.EnvironmentSpecularScale,
        ExposureCompensation = l.ExposureCompensation,
    })

    if atmosphereInstance then
        local a = preset.Atmosphere
        trackTween(atmosphereInstance, {
            Density = a.Density,
            Offset = a.Offset,
            Color = a.Color,
            Decay = a.Decay,
            Glare = a.Glare,
            Haze = a.Haze,
        })
    end

    if dustEmitter then
        local d = preset.DustMotes
        dustEmitter.Enabled = d.Enabled
        dustEmitter.Rate = d.Rate
        dustEmitter.Color = ColorSequence.new(d.Color)
        dustEmitter.Size = NumberSequence.new({
            NumberSequenceKeypoint.new(0, d.Size * 0.4),
            NumberSequenceKeypoint.new(0.5, d.Size),
            NumberSequenceKeypoint.new(1, d.Size * 0.2),
        })
        dustEmitter.Transparency = NumberSequence.new({
            NumberSequenceKeypoint.new(0, 1),
            NumberSequenceKeypoint.new(0.25, d.Transparency),
            NumberSequenceKeypoint.new(0.75, d.Transparency),
            NumberSequenceKeypoint.new(1, 1),
        })
        dustEmitter.Speed = NumberRange.new(d.Speed * 0.5, d.Speed * 1.2)
    end

    applySanityModifiers(preset)
end

function AtmosphereController.SetSanityVisuals(sanityRatio: number)
    currentSanityRatio = math.clamp(sanityRatio, 0, 1)
    if not isInitialized then
        return
    end

    local preset = AtmospherePresets.Get(currentActName)
    applySanityModifiers(preset)
end

function AtmosphereController.Destroy()
    isInitialized = false
    cancelActiveTweens()

    for _, conn in ipairs(connections) do
        if conn.Connected then
            conn:Disconnect()
        end
    end
    table.clear(connections)

    if dustAnchorPart then
        dustAnchorPart:Destroy()
        dustAnchorPart = nil
        dustEmitter = nil
    end

    if atmosphereInstance then
        atmosphereInstance:Destroy()
        atmosphereInstance = nil
    end

    if colorCorrectionInstance then
        colorCorrectionInstance:Destroy()
        colorCorrectionInstance = nil
    end

    if depthOfFieldInstance then
        depthOfFieldInstance:Destroy()
        depthOfFieldInstance = nil
    end
end

return AtmosphereController
