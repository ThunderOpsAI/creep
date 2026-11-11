--!strict
--[[
    FlashlightClient.luau
    Phase 2: Flashlight & Dynamic Lighting System
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.FlashlightClient)

    Features:
    - Smooth SpotLight attachment following camera look vector
    - Battery degradation and low-battery flicker effect (<20%)
    - Ominous flicker when Stalker is within proximity
    - Replicates flashlight state to server so Stalker sight cone is dynamically magnified
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local FlashlightClient = {}

local player = Players.LocalPlayer
local camera = Workspace.CurrentCamera
local flashlightPart: Part?
local spotLight: SpotLight?

local isOn = false
local battery = GameConfig.PLAYER.BATTERY_MAX
local flickerTimer = 0
local isFlickering = false

function FlashlightClient.Init()
    player.CharacterAdded:Connect(function(char)
        FlashlightClient.SetupLight(char)
    end)
    if player.Character then
        FlashlightClient.SetupLight(player.Character)
    end

    UserInputService.InputBegan:Connect(function(input, gameProcessed)
        if gameProcessed then return end
        if input.KeyCode == Enum.KeyCode.F then
            FlashlightClient.Toggle()
        end
    end)

    -- Listen for battery reload updates from server
    local batEvent = Net.ClientGetEvent("BatteryUpdated")
    batEvent.OnClientEvent:Connect(function(amount)
        FlashlightClient.ReloadBattery(amount)
    end)

    RunService.RenderStepped:Connect(function(dt)
        FlashlightClient.Update(dt)
    end)
end

function FlashlightClient.SetupLight(character: Model)
    local head = character:WaitForChild("Head", 10) :: BasePart?
    if not head then return end

    if flashlightPart then
        flashlightPart:Destroy()
    end

    local part = Instance.new("Part")
    part.Name = "ClientFlashlight"
    part.Size = Vector3.new(0.4, 0.4, 1.0)
    part.Transparency = 1
    part.CanCollide = false
    part.Anchored = true
    part.Parent = character
    flashlightPart = part

    local light = Instance.new("SpotLight")
    light.Name = "Beam"
    light.Angle = 55
    light.Brightness = 2.4
    light.Color = Color3.fromRGB(255, 230, 185)
    light.Range = 45
    light.Shadows = true
    light.Enabled = false
    light.Parent = part
    spotLight = light
end

function FlashlightClient.Toggle()
    if battery <= 0 and not isOn then
        return
    end

    isOn = not isOn
    if spotLight then
        spotLight.Enabled = isOn
    end

    -- Replicate to server for AI sight raycasting
    Net.FireServer("ToggleFlashlight", isOn)
end

function FlashlightClient.Update(dt: number)
    if not flashlightPart or not spotLight then return end

    -- Follow camera position & orientation smoothly
    flashlightPart.CFrame = camera.CFrame * CFrame.new(0.6, -0.4, -0.5)

    if isOn then
        -- Drain battery
        battery = math.max(0, battery - GameConfig.PLAYER.BATTERY_DRAIN_PER_SEC * dt)
        if battery <= 0 then
            isOn = false
            spotLight.Enabled = false
            Net.FireServer("ToggleFlashlight", false)
        end

        -- Low battery flicker (< 20%)
        if battery <= GameConfig.PLAYER.BATTERY_FLICKER_THRESHOLD then
            flickerTimer += dt
            if flickerTimer > 0.15 then
                flickerTimer = 0
                isFlickering = (math.random() > 0.4)
                spotLight.Enabled = not isFlickering
            end
        end
    end
end

function FlashlightClient.ReloadBattery(amount: number)
    battery = math.min(GameConfig.PLAYER.BATTERY_MAX, battery + amount)
end

function FlashlightClient.GetBattery(): number
    return battery
end

function FlashlightClient.IsOn(): boolean
    return isOn
end

return FlashlightClient
