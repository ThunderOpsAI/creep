--!strict
--[[
    FirstPersonController.luau
    Phase 2: First-Person Horror Character Controller
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.FirstPersonController)

    Features:
    - True first-person camera lock (arms visible, head offset)
    - Dynamic physical head bobbing with sinusoidal frequency scaled by velocity
    - Sprint mechanic with stamina drain and audio breathing
    - Dynamic FOV expansion on sprint (70 -> 80)
    - Center-screen interaction raycaster with distance clamp (8.5 studs)
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local FirstPersonController = {}

local player = Players.LocalPlayer
local camera = Workspace.CurrentCamera
local character: Model?
local humanoid: Humanoid?
local rootPart: BasePart?

-- State
local stamina = GameConfig.PLAYER.STAMINA_MAX
local isSprinting = false
local isExhausted = false
local isFirstPersonLocked = false
local bobTimer = 0

-- Interaction raycasting
local MAX_INTERACT_DISTANCE = 8.5
local currentHoveredObject: Instance? = nil

function FirstPersonController.Init()
    player.CharacterAdded:Connect(function(newChar)
        FirstPersonController.OnCharacterAdded(newChar)
    end)
    if player.Character then
        FirstPersonController.OnCharacterAdded(player.Character)
    end

    -- Input bindings
    UserInputService.InputBegan:Connect(function(input, gameProcessed)
        if gameProcessed then return end
        if input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.RightShift then
            if not isExhausted and stamina > 10 then
                isSprinting = true
            end
        elseif input.KeyCode == Enum.KeyCode.E then
            FirstPersonController.TryInteract()
        end
    end)

    UserInputService.InputEnded:Connect(function(input)
        if input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.RightShift then
            isSprinting = false
        end
    end)

    -- RenderStepped for camera bobbing & raycasting
    RunService.RenderStepped:Connect(function(dt)
        FirstPersonController.Update(dt)
    end)
end

function FirstPersonController.OnCharacterAdded(char: Model)
    character = char
    humanoid = char:WaitForChild("Humanoid") :: Humanoid
    rootPart = char:WaitForChild("HumanoidRootPart") :: BasePart

    -- Lock camera zoom to first person during horror acts
    player.CameraMaxZoomDistance = 0.5
    player.CameraMinZoomDistance = 0.5
    player.CameraMode = Enum.CameraMode.LockFirstPerson
    isFirstPersonLocked = true
end

function FirstPersonController.Update(dt: number)
    if not humanoid or not rootPart or not character then return end

    local velocity = rootPart.AssemblyLinearVelocity
    local flatVelocity = Vector3.new(velocity.X, 0, velocity.Z)
    local speed = flatVelocity.Magnitude

    -- Stamina Management
    if isSprinting and speed > 2 then
        stamina = math.max(0, stamina - GameConfig.PLAYER.STAMINA_DRAIN_RATE * dt)
        humanoid.WalkSpeed = GameConfig.PLAYER.SPRINT_WALK_SPEED
        if stamina <= 0 then
            isSprinting = false
            isExhausted = true
            humanoid.WalkSpeed = GameConfig.PLAYER.BASE_WALK_SPEED
            task.delay(GameConfig.PLAYER.STAMINA_EXHAUST_PENALTY_TIME, function()
                isExhausted = false
            end)
        end
        -- Emit sprint noise for Stalker hearing
        Net.FireServer("NoiseEmitted", rootPart.Position, 25, "Sprint")
    else
        humanoid.WalkSpeed = GameConfig.PLAYER.BASE_WALK_SPEED
        stamina = math.min(GameConfig.PLAYER.STAMINA_MAX, stamina + GameConfig.PLAYER.STAMINA_RECOVERY_RATE * dt)
    end

    -- Camera Bobbing
    if speed > 1 and humanoid.FloorMaterial ~= Enum.Material.Air then
        local freq = if isSprinting then 14 else 9
        local ampY = if isSprinting then 0.22 else 0.12
        local ampX = if isSprinting then 0.14 else 0.08
        bobTimer += dt * freq
        local bobOffset = Vector3.new(math.cos(bobTimer * 0.5) * ampX, math.sin(bobTimer) * ampY, 0)
        humanoid.CameraOffset = humanoid.CameraOffset:Lerp(bobOffset, 0.2)
    else
        humanoid.CameraOffset = humanoid.CameraOffset:Lerp(Vector3.zero, 0.1)
    end

    -- Dynamic FOV Shift
    local targetFov = if isSprinting then 80 else 70
    camera.FieldOfView = math.clamp(camera.FieldOfView + (targetFov - camera.FieldOfView) * 0.1, 70, 80)

    -- Interaction Raycaster
    FirstPersonController.UpdateInteractionRaycast()
end

function FirstPersonController.UpdateInteractionRaycast()
    local unitRay = camera:ScreenPointToRay(camera.ViewportSize.X * 0.5, camera.ViewportSize.Y * 0.5)
    local raycastParams = RaycastParams.new()
    raycastParams.FilterType = Enum.RaycastFilterType.Exclude
    if character then
        raycastParams.FilterDescendantsInstances = { character }
    end

    local result = Workspace:Raycast(unitRay.Origin, unitRay.Direction * MAX_INTERACT_DISTANCE, raycastParams)
    if result and result.Instance then
        currentHoveredObject = result.Instance
    else
        currentHoveredObject = nil
    end
end

function FirstPersonController.TryInteract()
    if not currentHoveredObject then return end

    -- Check CollectionService tags on hovered object or parent
    local target = currentHoveredObject
    local payload: Types.InteractionPayload? = nil

    if target:HasTag(GameConfig.TAGS.Door) then
        payload = { TargetInstance = target, InteractionType = "Door" }
    elseif target:HasTag(GameConfig.TAGS.HidingSpot) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.HidingSpot)) then
        payload = { TargetInstance = target, InteractionType = "HidingSpot" }
    elseif target:HasTag(GameConfig.TAGS.Fusebox) then
        payload = { TargetInstance = target, InteractionType = "Fusebox" }
    elseif target:HasTag(GameConfig.TAGS.Padlock) then
        payload = { TargetInstance = target, InteractionType = "Padlock" }
    elseif target:HasTag(GameConfig.TAGS.FuseItem) or target:HasTag(GameConfig.TAGS.BatteryItem) or target:HasTag(GameConfig.TAGS.DefenseItem) then
        payload = { TargetInstance = target, InteractionType = "ItemPickup" }
    elseif target:HasTag(GameConfig.TAGS.LoreNote) then
        payload = { TargetInstance = target, InteractionType = "LoreNote" }
    elseif target:HasTag(GameConfig.TAGS.RitualSeal) then
        payload = { TargetInstance = target, InteractionType = "RitualSeal" }
    end

    if payload then
        Net.FireServer("InteractRequest", payload)
    end
end

function FirstPersonController.GetStamina(): number
    return stamina
end

return FirstPersonController
