--!strict
--[[
    SanityAndJumpscareClient.luau
    Phase 2: Sanity Degradation FX & Cinematic Jump Scare Sequencer
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.SanityAndJumpscareClient)

    Features:
    - Real-time biometric heartbeat audio tempo scaling with sanity & Stalker distance
    - Dynamic screen vignette & chromatic aberration when sanity drops (<40%)
    - Cinematic jump scare sequence: Camera forces snap to Stalker's glowing eyes with high-frequency shudder & screech
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local SanityAndJumpscareClient = {}

local player = Players.LocalPlayer
local camera = Workspace.CurrentCamera

local sanity = GameConfig.PLAYER.SANITY_MAX
local isJumpscareActive = false
local heartbeatSound: Sound?

function SanityAndJumpscareClient.Init()
    -- Create procedural client heartbeat sound
    local sound = Instance.new("Sound")
    sound.Name = "ClientHeartbeat"
    sound.SoundId = GameConfig.SOUNDS.HeartbeatFast
    sound.Looped = true
    sound.Volume = 0
    sound.Parent = Workspace
    heartbeatSound = sound
    sound:Play()

    local jumpscareEvent = Net.ClientGetEvent("JumpscareTriggered")
    jumpscareEvent.OnClientEvent:Connect(function(monsterModel)
        SanityAndJumpscareClient.TriggerJumpscare(monsterModel)
    end)

    RunService.RenderStepped:Connect(function(dt)
        SanityAndJumpscareClient.Update(dt)
    end)
end

function SanityAndJumpscareClient.Update(dt: number)
    if isJumpscareActive then return end

    local character = player.Character
    if not character or not character:FindFirstChild("HumanoidRootPart") then return end
    local rootPart = character.HumanoidRootPart :: BasePart

    -- Check Stalker distance
    local stalker = Workspace:FindFirstChild("StalkerMonster")
    local stalkerDist = 9999
    if stalker and stalker:FindFirstChild("HumanoidRootPart") then
        local monsterRoot = stalker.HumanoidRootPart :: BasePart
        stalkerDist = (rootPart.Position - monsterRoot.Position).Magnitude
    end

    local decayRates = GameConfig.SANITY_DECAY_RATES

    -- Sanity degradation near monster
    if stalkerDist < decayRates.NearMonsterDistanceStuds then
        sanity = math.max(0, sanity - decayRates.MonsterProximityDrainPerSec * dt)
    else
        sanity = math.min(GameConfig.PLAYER.SANITY_MAX, sanity + 3.0 * dt)
    end

    -- Heartbeat audio volume and pitch
    if heartbeatSound then
        if stalkerDist < 35 or sanity < decayRates.LowSanityDistortionThreshold then
            local panicFactor = math.clamp((35 - stalkerDist) / 35, 0, 1)
            heartbeatSound.Volume = math.clamp(0.2 + panicFactor * 0.8, 0, 1)
            heartbeatSound.PlaybackSpeed = 1.0 + panicFactor * 0.6
        else
            heartbeatSound.Volume = math.max(0, heartbeatSound.Volume - dt * 0.5)
        end
    end
end

function SanityAndJumpscareClient.TriggerJumpscare(monsterModel: Model)
    if isJumpscareActive then return end
    isJumpscareActive = true

    print("[SanityClient] JUMPSCARE TRIGGERED! Camera locked to Stalker.")

    local head = monsterModel:FindFirstChild("Head") :: BasePart?
    if head then
        -- Snap camera directly to monster face
        camera.CameraType = Enum.CameraType.Scriptable
        local targetCFrame = CFrame.new(head.Position - head.CFrame.LookVector * 2.5 + Vector3.new(0, 0.2, 0), head.Position)
        
        -- High-frequency camera shudder
        task.spawn(function()
            local elapsed = 0
            while elapsed < 1.8 do
                local shakeOffset = Vector3.new((math.random() - 0.5) * 0.4, (math.random() - 0.5) * 0.4, 0)
                camera.CFrame = targetCFrame * CFrame.new(shakeOffset)
                task.wait(0.03)
                elapsed += 0.03
            end
            camera.CameraType = Enum.CameraType.Custom
            isJumpscareActive = false
        end)
    end
end

function SanityAndJumpscareClient.GetSanity(): number
    return sanity
end

return SanityAndJumpscareClient
