--!strict
--[[
    FirstPersonController.luau
    Phase 2 & 5: First-Person Horror Character Controller
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.FirstPersonController)

    Features:
    - True first-person camera lock (arms visible, head offset)
    - Dynamic physical head bobbing with sinusoidal frequency scaled by velocity
    - [C] and [LeftControl] toggle Crouch-Stealth (CROUCH_WALK_SPEED = 7, CameraOffset Y = -1.2)
    - Sprint mechanic with stamina drain and throttled noise (once per 0.5s)
    - Dynamic FOV expansion on sprint (70 -> 80)
    - Center-screen interaction raycaster with distance clamp (8.5 studs)
    - Support for SoundDecoy, ShortcutLatch, and HazardZone interactions
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local HorrorHUD = require(script.Parent.HorrorHUD)

local FirstPersonController = {}

local player = Players.LocalPlayer
local camera = Workspace.CurrentCamera
local character: Model?
local humanoid: Humanoid?
local rootPart: BasePart?

-- Movement & Stealth State
local stamina = GameConfig.PLAYER.STAMINA_MAX
local oxygen = 100
local isSprinting = false
local isCrouching = false
local isCeilingLocked = false
local isExhausted = false
local isHoldingBreath = false
local isFirstPersonLocked = false
local bobTimer = 0
local lastSprintNoiseTime = 0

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

        -- Sprint Key (Shift)
        if input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.RightShift then
            if not isCeilingLocked and not isExhausted and stamina > 10 then
                isSprinting = true
                if isCrouching then
                    isCrouching = false
                    Net.FireServer("ToggleCrouch", false)
                end
            end

        -- Crouch Key [C] or [LeftControl] (Blocked if ceiling lock is active)
        elseif input.KeyCode == Enum.KeyCode.C or input.KeyCode == Enum.KeyCode.LeftControl then
            if isCeilingLocked then
                -- Cannot uncrouch under low crawlspace ceiling
                isCrouching = true
            else
                isCrouching = not isCrouching
                if isCrouching then
                    isSprinting = false
                end
                Net.FireServer("ToggleCrouch", isCrouching)
            end

        -- Hold Breath [Space]
        elseif input.KeyCode == Enum.KeyCode.Space then
            isHoldingBreath = true
            Net.FireServer("HoldBreath", true)

        -- Dynamo Crank [R]
        elseif input.KeyCode == Enum.KeyCode.R then
            Net.FireServer("DynamoCharge")

        -- Polaroid Flash Stun [Q]
        elseif input.KeyCode == Enum.KeyCode.Q then
            Net.FireServer("CameraFlash")

        -- Glass Bottle Toss [T]
        elseif input.KeyCode == Enum.KeyCode.T then
            Net.FireServer("ThrowBottle", camera.CFrame.LookVector)

        -- Walkie / Radio Ping [V]
        elseif input.KeyCode == Enum.KeyCode.V then
            Net.FireServer("RadioPing")

        -- Door Barricade [B]
        elseif input.KeyCode == Enum.KeyCode.B then
            Net.FireServer("BarricadeDoor")

        -- Interact Key [E] (or [Shift+E] for kicking vent grate)
        elseif input.KeyCode == Enum.KeyCode.E then
            if HorrorHUD.IsModalOpen() then
                HorrorHUD.CloseModals()
                return
            end
            local isShiftHeld = UserInputService:IsKeyDown(Enum.KeyCode.LeftShift) or UserInputService:IsKeyDown(Enum.KeyCode.RightShift)
            if isShiftHeld and currentHoveredObject and (currentHoveredObject:HasTag(GameConfig.TAGS.VentGrate) or (currentHoveredObject.Parent and currentHoveredObject.Parent:HasTag(GameConfig.TAGS.VentGrate))) then
                Net.FireServer("CrawlspaceVentKick", currentHoveredObject)
            else
                FirstPersonController.TryInteract()
            end
        end
    end)

    UserInputService.InputEnded:Connect(function(input)
        if input.KeyCode == Enum.KeyCode.LeftShift or input.KeyCode == Enum.KeyCode.RightShift then
            isSprinting = false
        elseif input.KeyCode == Enum.KeyCode.Space then
            isHoldingBreath = false
            Net.FireServer("HoldBreath", false)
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
    isCrouching = false
    isSprinting = false
end

function FirstPersonController.Update(dt: number)
    if not humanoid or not rootPart or not character then return end

    local velocity = rootPart.AssemblyLinearVelocity
    local flatVelocity = Vector3.new(velocity.X, 0, velocity.Z)
    local speed = flatVelocity.Magnitude

    -- Ceiling Clearance Raycast for Forced Crouch Ceiling Lock (#3)
    local ceilingRayParams = RaycastParams.new()
    ceilingRayParams.FilterType = Enum.RaycastFilterType.Exclude
    if character then
        ceilingRayParams.FilterDescendantsInstances = { character }
    end
    local ceilingHit = Workspace:Raycast(rootPart.Position, Vector3.new(0, 4.8, 0), ceilingRayParams)
    if ceilingHit and ceilingHit.Distance < 4.2 then
        isCeilingLocked = true
        if not isCrouching then
            isCrouching = true
            isSprinting = false
            Net.FireServer("ToggleCrouch", true)
        end
    else
        isCeilingLocked = false
    end

    -- Speed & Stamina Management
    if isCrouching then
        humanoid.WalkSpeed = GameConfig.PLAYER.CROUCH_WALK_SPEED
        stamina = math.min(GameConfig.PLAYER.STAMINA_MAX, stamina + GameConfig.PLAYER.STAMINA_RECOVERY_RATE * dt)
    elseif isSprinting and speed > 2 then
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

        -- Throttled sprint noise emission for Stalker hearing (once every 0.5s)
        if os.clock() - lastSprintNoiseTime >= 0.5 then
            lastSprintNoiseTime = os.clock()
            Net.FireServer("NoiseEmitted", rootPart.Position, 25, "Sprint")
        end
    else
        humanoid.WalkSpeed = GameConfig.PLAYER.BASE_WALK_SPEED
        stamina = math.min(GameConfig.PLAYER.STAMINA_MAX, stamina + GameConfig.PLAYER.STAMINA_RECOVERY_RATE * dt)
    end

    -- Camera Bobbing & Crouch Height Offset
    local targetBaseY = if isCrouching then -1.2 else 0
    if speed > 1 and humanoid.FloorMaterial ~= Enum.Material.Air then
        local freq = if isSprinting then 14 elseif isCrouching then 6 else 9
        local ampY = if isSprinting then 0.22 elseif isCrouching then 0.06 else 0.12
        local ampX = if isSprinting then 0.14 elseif isCrouching then 0.04 else 0.08
        bobTimer += dt * freq
        local bobOffset = Vector3.new(math.cos(bobTimer * 0.5) * ampX, targetBaseY + math.sin(bobTimer) * ampY, 0)
        humanoid.CameraOffset = humanoid.CameraOffset:Lerp(bobOffset, 0.2)
    else
        local restOffset = Vector3.new(0, targetBaseY, 0)
        humanoid.CameraOffset = humanoid.CameraOffset:Lerp(restOffset, 0.15)
    end

    -- Dynamic FOV Shift
    local targetFov = if isSprinting then 80 elseif isCrouching then 68 else 70
    camera.FieldOfView = math.clamp(camera.FieldOfView + (targetFov - camera.FieldOfView) * 0.1, 65, 82)

    -- Breath-hold Oxygen Drain & Recovery
    if isHoldingBreath then
        oxygen = math.max(0, oxygen - 22 * dt)
        if oxygen <= 0 then
            isHoldingBreath = false
            Net.FireServer("HoldBreath", false)
        end
    else
        oxygen = math.min(100, oxygen + 18 * dt)
    end

    -- Live Client HUD Telemetry Updates
    HorrorHUD.UpdateStamina(stamina)
    HorrorHUD.SetCrawlspaceLocked(isCeilingLocked)
    HorrorHUD.UpdateOxygen(oxygen)

    local dbRatio = 0.08
    if isHoldingBreath then
        dbRatio = 0.05
    elseif isSprinting and speed > 2 then
        dbRatio = 0.85
    elseif isCrouching and speed > 0.5 then
        dbRatio = 0.1
    elseif speed > 1 then
        dbRatio = 0.35
    end
    HorrorHUD.UpdateDecibel(dbRatio)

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
        local prompt = result.Instance:FindFirstChildOfClass("ProximityPrompt")
            or (result.Instance.Parent and result.Instance.Parent:FindFirstChildOfClass("ProximityPrompt"))
        if prompt then
            HorrorHUD.SetPrompt("[E] " .. prompt.ActionText .. " — " .. prompt.ObjectText)
        else
            HorrorHUD.SetPrompt("")
        end
    else
        currentHoveredObject = nil
        HorrorHUD.SetPrompt("")
    end
end

function FirstPersonController.TryInteract()
    if not currentHoveredObject then return end

    local target = currentHoveredObject
    local payload: Types.InteractionPayload? = nil

    if target:HasTag(GameConfig.TAGS.Door) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.Door)) then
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
    elseif target:HasTag(GameConfig.TAGS.SoundDecoy) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.SoundDecoy)) then
        payload = { TargetInstance = target, InteractionType = "SoundDecoy" }
    elseif target:HasTag(GameConfig.TAGS.ShortcutLatch) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.ShortcutLatch)) then
        payload = { TargetInstance = target, InteractionType = "ShortcutLatch" }
    elseif target:HasTag(GameConfig.TAGS.VentGrate) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.VentGrate)) then
        payload = { TargetInstance = target, InteractionType = "VentGrate" }
    elseif target:HasTag(GameConfig.TAGS.SteamValve) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.SteamValve)) then
        payload = { TargetInstance = target, InteractionType = "SteamValve" }
    elseif target:HasTag(GameConfig.TAGS.DropChute) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.DropChute)) then
        payload = { TargetInstance = target, InteractionType = "DropChute" }
    elseif target:HasTag(GameConfig.TAGS.Dumbwaiter) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.Dumbwaiter)) then
        payload = { TargetInstance = target, InteractionType = "Dumbwaiter" }
    elseif target:HasTag(GameConfig.TAGS.OccultBook) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.OccultBook)) then
        payload = { TargetInstance = target, InteractionType = "OccultBook" }
    elseif target:HasTag(GameConfig.TAGS.StormShutter) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.StormShutter)) then
        payload = { TargetInstance = target, InteractionType = "StormShutter" }
    elseif target:HasTag(GameConfig.TAGS.Drawer) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.Drawer)) then
        payload = { TargetInstance = target, InteractionType = "Drawer" }
    elseif target:HasTag(GameConfig.TAGS.BoneChime) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.BoneChime)) then
        payload = { TargetInstance = target, InteractionType = "BoneChime" }
    elseif target:HasTag(GameConfig.TAGS.HeavyGateLever) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.HeavyGateLever)) then
        payload = { TargetInstance = target, InteractionType = "HeavyGateLever" }
    elseif target:HasTag(GameConfig.TAGS.PerkWorkbench) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.PerkWorkbench)) then
        payload = { TargetInstance = target, InteractionType = "PerkWorkbench" }
    elseif target:HasTag(GameConfig.TAGS.VHSTapeDeck) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.VHSTapeDeck)) then
        payload = { TargetInstance = target, InteractionType = "VHSTapeDeck" }
    elseif target:HasTag(GameConfig.TAGS.KeyPickup) or target:HasTag(GameConfig.TAGS.ToolPickup) or target:HasTag(GameConfig.TAGS.MedicinePickup) then
        payload = { TargetInstance = target, InteractionType = "ItemPickup" }
    elseif target:HasTag(GameConfig.TAGS.EscapeAltar) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.EscapeAltar)) then
        payload = { TargetInstance = target, InteractionType = "EscapeAltar" }
    elseif target:HasTag(GameConfig.TAGS.MineGenerator) or (target.Parent and target.Parent:HasTag(GameConfig.TAGS.MineGenerator)) then
        payload = { TargetInstance = target, InteractionType = "MineGenerator" }
    end

    if payload then
        Net.FireServer("InteractRequest", payload)
    end
end

function FirstPersonController.GetStamina(): number
    return stamina
end

function FirstPersonController.IsCrouching(): boolean
    return isCrouching
end

function FirstPersonController.IsSprinting(): boolean
    return isSprinting
end

return FirstPersonController
