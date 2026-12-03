--!strict
--[[
    AtmosphereController.luau
    Client-side lighting, atmosphere, post-FX (Bloom, ColorCorrection, DepthOfField, Vignette),
    and subtle dust motes controller for CRAWLSPACE: Appalachian Gothic Horror.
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

local ACT_TRANSITION_INFO = TweenInfo.new(1.5, Enum.EasingStyle.Sine, Enum.EasingDirection.Out)
local CHASE_TRANSITION_INFO = TweenInfo.new(0.45, Enum.EasingStyle.Quad, Enum.EasingDirection.Out)
local SANITY_TRANSITION_INFO = TweenInfo.new(0.35, Enum.EasingStyle.Sine, Enum.EasingDirection.Out)

local isInitialized = false
local currentActName: string = "Lobby"
local currentSanityRatio: number = 1.0
local currentChaseAlpha: number = 0.0

local atmosphereInstance: Atmosphere? = nil
local colorCorrectionInstance: ColorCorrectionEffect? = nil
local depthOfFieldInstance: DepthOfFieldEffect? = nil
local bloomInstance: BloomEffect? = nil
local vignetteGui: ScreenGui? = nil
local vignetteFrames: { Frame } = {}
local dustAnchorPart: Part? = nil
local dustEmitter: ParticleEmitter? = nil

local activeTweens: { Tween } = {}
local connections: { RBXScriptConnection } = {}

local function lerpNumber(a: number, b: number, alpha: number): number
    return a + (b - a) * alpha
end

local function cancelActiveTweens()
    for _, tween in ipairs(activeTweens) do
        tween:Cancel()
    end
    table.clear(activeTweens)
end

local function trackTween(instance: Instance, tweenInfo: TweenInfo, properties: { [string]: any })
    local tween = TweenService:Create(instance, tweenInfo, properties)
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

    local existingBloom = Lighting:FindFirstChild("CrawlspaceBloom")
    if existingBloom and existingBloom:IsA("BloomEffect") then
        bloomInstance = existingBloom
    else
        local bloom = Instance.new("BloomEffect")
        bloom.Name = "CrawlspaceBloom"
        bloom.Enabled = true
        bloom.Intensity = 0.55
        bloom.Size = 22
        bloom.Threshold = 1.05
        bloom.Parent = Lighting
        bloomInstance = bloom
    end
end

local function ensureVignetteGui()
    if vignetteGui and vignetteGui.Parent then
        return
    end

    local localPlayer = Players.LocalPlayer
    if not localPlayer then
        return
    end

    local playerGui = localPlayer:FindFirstChildOfClass("PlayerGui")
    if not playerGui then
        return
    end

    local existing = playerGui:FindFirstChild("CrawlspaceHorrorVignette")
    if existing and existing:IsA("ScreenGui") then
        vignetteGui = existing
        table.clear(vignetteFrames)
        for _, child in ipairs(existing:GetChildren()) do
            if child:IsA("Frame") then
                table.insert(vignetteFrames, child)
            end
        end
        return
    end

    local gui = Instance.new("ScreenGui")
    gui.Name = "CrawlspaceHorrorVignette"
    gui.IgnoreGuiInset = true
    gui.ResetOnSpawn = false
    gui.DisplayOrder = 1
    gui.ZIndexBehavior = Enum.ZIndexBehavior.Sibling

    table.clear(vignetteFrames)

    local edgeConfigs = {
        {
            Name = "TopEdge",
            Size = UDim2.new(1, 0, 0.24, 0),
            Position = UDim2.new(0, 0, 0, 0),
            Rotation = 90,
        },
        {
            Name = "BottomEdge",
            Size = UDim2.new(1, 0, 0.26, 0),
            Position = UDim2.new(0, 0, 0.74, 0),
            Rotation = -90,
        },
        {
            Name = "LeftEdge",
            Size = UDim2.new(0.18, 0, 1, 0),
            Position = UDim2.new(0, 0, 0, 0),
            Rotation = 0,
        },
        {
            Name = "RightEdge",
            Size = UDim2.new(0.18, 0, 1, 0),
            Position = UDim2.new(0.82, 0, 0, 0),
            Rotation = 180,
        },
    }

    for _, cfg in ipairs(edgeConfigs) do
        local frame = Instance.new("Frame")
        frame.Name = cfg.Name
        frame.Size = cfg.Size
        frame.Position = cfg.Position
        frame.BorderSizePixel = 0
        frame.BackgroundColor3 = Color3.fromRGB(6, 4, 6)
        frame.BackgroundTransparency = 0.7
        frame.Active = false

        local gradient = Instance.new("UIGradient")
        gradient.Rotation = cfg.Rotation
        gradient.Transparency = NumberSequence.new({
            NumberSequenceKeypoint.new(0, 0),
            NumberSequenceKeypoint.new(0.65, 0.65),
            NumberSequenceKeypoint.new(1, 1),
        })
        gradient.Parent = frame

        frame.Parent = gui
        table.insert(vignetteFrames, frame)
    end

    gui.Parent = playerGui
    vignetteGui = gui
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

local function applyCompositeVisuals(tweenInfo: TweenInfo)
    local basePreset = AtmospherePresets.Get(currentActName)
    local chasePreset = AtmospherePresets.Presets.Chase
    local alpha = math.clamp(currentChaseAlpha, 0, 1)
    local insanity = math.clamp(1.0 - currentSanityRatio, 0, 1)

    cancelActiveTweens()

    -- Lighting (Act blended with Chase, then modulated by Sanity)
    local lBase = basePreset.Lighting
    local lChase = chasePreset.Lighting
    local targetFogEnd = math.max(16, lerpNumber(lBase.FogEnd, lChase.FogEnd, alpha) * (1.0 - 0.35 * insanity))
    local targetFogStart = math.max(1, lerpNumber(lBase.FogStart, lChase.FogStart, alpha) * (1.0 - 0.4 * insanity))

    trackTween(Lighting, tweenInfo, {
        ClockTime = lerpNumber(lBase.ClockTime, lChase.ClockTime, alpha),
        Brightness = lerpNumber(lBase.Brightness, lChase.Brightness, alpha),
        Ambient = lBase.Ambient:Lerp(lChase.Ambient, alpha),
        OutdoorAmbient = lBase.OutdoorAmbient:Lerp(lChase.OutdoorAmbient, alpha),
        ColorShift_Top = lBase.ColorShift_Top:Lerp(lChase.ColorShift_Top, alpha),
        ColorShift_Bottom = lBase.ColorShift_Bottom:Lerp(lChase.ColorShift_Bottom, alpha),
        FogColor = lBase.FogColor:Lerp(lChase.FogColor, alpha),
        FogStart = targetFogStart,
        FogEnd = targetFogEnd,
        EnvironmentDiffuseScale = lerpNumber(lBase.EnvironmentDiffuseScale, lChase.EnvironmentDiffuseScale, alpha),
        EnvironmentSpecularScale = lerpNumber(lBase.EnvironmentSpecularScale, lChase.EnvironmentSpecularScale, alpha),
        ExposureCompensation = lerpNumber(lBase.ExposureCompensation, lChase.ExposureCompensation, alpha),
    })

    if atmosphereInstance then
        local aBase = basePreset.Atmosphere
        local aChase = chasePreset.Atmosphere
        trackTween(atmosphereInstance, tweenInfo, {
            Density = lerpNumber(aBase.Density, aChase.Density, alpha),
            Offset = lerpNumber(aBase.Offset, aChase.Offset, alpha),
            Color = aBase.Color:Lerp(aChase.Color, alpha),
            Decay = aBase.Decay:Lerp(aChase.Decay, alpha),
            Glare = lerpNumber(aBase.Glare, aChase.Glare, alpha),
            Haze = lerpNumber(aBase.Haze, aChase.Haze, alpha),
        })
    end

    if colorCorrectionInstance then
        local ccBase = basePreset.ColorCorrection
        local ccChase = chasePreset.ColorCorrection
        local blendedTint = ccBase.TintColor:Lerp(ccChase.TintColor, alpha)
        local finalTint = blendedTint:Lerp(Color3.fromRGB(185, 165, 190), insanity * 0.45)

        trackTween(colorCorrectionInstance, tweenInfo, {
            Brightness = lerpNumber(ccBase.Brightness, ccChase.Brightness, alpha) - (0.08 * insanity),
            Contrast = lerpNumber(ccBase.Contrast, ccChase.Contrast, alpha) + (0.28 * insanity),
            Saturation = math.clamp(lerpNumber(ccBase.Saturation, ccChase.Saturation, alpha) - (0.45 * insanity), -1, 1),
            TintColor = finalTint,
        })
    end

    if depthOfFieldInstance then
        local dofBase = basePreset.DepthOfField
        local dofChase = chasePreset.DepthOfField
        depthOfFieldInstance.Enabled = dofBase.Enabled or alpha > 0.1 or insanity > 0.25
        trackTween(depthOfFieldInstance, tweenInfo, {
            FarIntensity = math.clamp(lerpNumber(dofBase.FarIntensity, dofChase.FarIntensity, alpha) + (0.25 * insanity), 0, 0.65),
            NearIntensity = math.clamp(lerpNumber(dofBase.NearIntensity, dofChase.NearIntensity, alpha) + (0.18 * insanity), 0, 0.35),
            FocusDistance = math.max(8, lerpNumber(dofBase.FocusDistance, dofChase.FocusDistance, alpha) - (6 * insanity)),
            InFocusRadius = math.max(6, lerpNumber(dofBase.InFocusRadius, dofChase.InFocusRadius, alpha) - (8 * insanity)),
        })
    end

    if bloomInstance then
        local bBase = basePreset.Bloom
        local bChase = chasePreset.Bloom
        bloomInstance.Enabled = bBase.Enabled or alpha > 0.05
        trackTween(bloomInstance, tweenInfo, {
            Intensity = lerpNumber(bBase.Intensity, bChase.Intensity, alpha) + (0.15 * insanity),
            Size = lerpNumber(bBase.Size, bChase.Size, alpha) + (4 * insanity),
            Threshold = math.max(0.65, lerpNumber(bBase.Threshold, bChase.Threshold, alpha) - (0.08 * insanity)),
        })
    end

    if #vignetteFrames > 0 then
        local baseVignette = lerpNumber(basePreset.VignetteIntensity, chasePreset.VignetteIntensity, alpha)
        local finalVignette = math.clamp(baseVignette + (0.24 * insanity), 0.1, 0.9)
        local targetTransparency = math.clamp(1.0 - finalVignette, 0.12, 0.92)
        local targetVignetteColor = Color3.fromRGB(6, 4, 6):Lerp(Color3.fromRGB(48, 6, 8), alpha)

        for _, frame in ipairs(vignetteFrames) do
            trackTween(frame, tweenInfo, {
                BackgroundTransparency = targetTransparency,
                BackgroundColor3 = targetVignetteColor,
            })
        end
    end

    if dustEmitter then
        local d = if alpha >= 0.5 then chasePreset.DustMotes else basePreset.DustMotes
        dustEmitter.Enabled = d.Enabled
        dustEmitter.Rate = lerpNumber(basePreset.DustMotes.Rate, chasePreset.DustMotes.Rate, alpha)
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
end

function AtmosphereController.Init()
    if isInitialized then
        return
    end
    isInitialized = true

    ensureLightingEffects()
    ensureVignetteGui()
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
    ensureVignetteGui()
    ensureDustMotes()
    applyCompositeVisuals(ACT_TRANSITION_INFO)
end

function AtmosphereController.SetSanityVisuals(sanityRatio: number)
    currentSanityRatio = math.clamp(sanityRatio, 0, 1)
    if not isInitialized then
        return
    end

    ensureLightingEffects()
    ensureVignetteGui()
    applyCompositeVisuals(SANITY_TRANSITION_INFO)
end

function AtmosphereController.SetChaseIntensity(alpha: number)
    currentChaseAlpha = math.clamp(alpha, 0, 1)
    if not isInitialized then
        return
    end

    ensureLightingEffects()
    ensureVignetteGui()
    applyCompositeVisuals(CHASE_TRANSITION_INFO)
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

    if vignetteGui then
        vignetteGui:Destroy()
        vignetteGui = nil
    end
    table.clear(vignetteFrames)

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

    if bloomInstance then
        bloomInstance:Destroy()
        bloomInstance = nil
    end
end

return AtmosphereController
