--!strict
--[[
    InventoryServer.luau
    Phase 2: Authoritative Inventory & Item Defense Server
    Architecture: Rojo Server Module (ServerScriptService.Server.InventoryServer)

    Features:
    - Authoritative item pickup validation with distance checks (<= 14 studs)
    - Battery reloading and synchronization
    - Fuse collection tracking
    - Act II Light Defense / Stun item usage (Flare / Occult Ward stun against the Stalker)
]]

local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local InventoryServer = {}

local playerInventories: { [number]: { Types.InventoryItem } } = {}

function InventoryServer.Init()
    local interactEvent = Net.ServerGetEvent("InteractRequest")
    local defenseEvent = Net.ServerGetEvent("UseDefenseItem")
    local toggleLightEvent = Net.ServerGetEvent("ToggleFlashlight")
    local holdBreathEvent = Net.ServerGetEvent("HoldBreath")
    local dynamoEvent = Net.ServerGetEvent("DynamoCharge")
    local cameraFlashEvent = Net.ServerGetEvent("CameraFlash")
    local throwBottleEvent = Net.ServerGetEvent("ThrowBottle")
    local barricadeEvent = Net.ServerGetEvent("BarricadeDoor")
    local radioPingEvent = Net.ServerGetEvent("RadioPing")
    local equipPerkEvent = Net.ServerGetEvent("EquipPerk")

    interactEvent.OnServerEvent:Connect(function(player, payload)
        InventoryServer.HandleInteraction(player, payload)
    end)

    defenseEvent.OnServerEvent:Connect(function(player, itemType)
        InventoryServer.HandleDefenseItemUse(player, itemType)
    end)

    toggleLightEvent.OnServerEvent:Connect(function(player, isOn)
        local session = GameManager.GetSession()
        local stats = session.Players[player.UserId]
        if stats then
            stats.IsFlashlightOn = isOn
        end
    end)

    holdBreathEvent.OnServerEvent:Connect(function(player, isHolding)
        local session = GameManager.GetSession()
        local stats = session.Players[player.UserId]
        if stats then
            stats.IsHoldingBreath = isHolding
        end
    end)

    dynamoEvent.OnServerEvent:Connect(function(player)
        local session = GameManager.GetSession()
        local stats = session.Players[player.UserId]
        if stats then
            stats.Battery = math.min(GameConfig.PLAYER.BATTERY_MAX, stats.Battery + 15)
            Net.FireClient(player, "BatteryUpdated", 15)
            if player.Character and player.Character:FindFirstChild("HumanoidRootPart") then
                local hrp = player.Character.HumanoidRootPart :: BasePart
                local StalkerAI = require(script.Parent.StalkerAI)
                StalkerAI.OnNoiseDetected(hrp.Position, 14, player, "DynamoCrank")
            end
        end
    end)

    cameraFlashEvent.OnServerEvent:Connect(function(player)
        if not player.Character or not player.Character:FindFirstChild("HumanoidRootPart") then return end
        local hrp = player.Character.HumanoidRootPart :: BasePart
        local stalker = Workspace:FindFirstChild("StalkerMonster")
        local StalkerAI = require(script.Parent.StalkerAI)
        StalkerAI.OnNoiseDetected(hrp.Position, 28, player, "CameraFlash")

        if stalker and stalker:FindFirstChild("HumanoidRootPart") then
            local sHrp = stalker.HumanoidRootPart :: BasePart
            local dist = (hrp.Position - sHrp.Position).Magnitude
            if dist <= 18 then
                stalker:SetAttribute("IsStunned", true)
                stalker:SetAttribute("StunExpiry", os.clock() + 3.5)
                local session = GameManager.GetSession()
                session.Stats.StunsLanded += 1
                print(string.format("[InventoryServer] Camera flash blinded Stalker for 3.5s! (by %s)", player.Name))
            end
        end
    end)

    throwBottleEvent.OnServerEvent:Connect(function(player, direction)
        if not player.Character or not player.Character:FindFirstChild("HumanoidRootPart") then return end
        local hrp = player.Character.HumanoidRootPart :: BasePart
        local throwDir = if typeof(direction) == "Vector3" then direction else hrp.CFrame.LookVector
        local landPos = hrp.Position + throwDir * 24
        local StalkerAI = require(script.Parent.StalkerAI)
        StalkerAI.OnNoiseDetected(landPos, 32, nil, "BottleShatter")
        print(string.format("[InventoryServer] %s shattered glass bottle decoy at %s", player.Name, tostring(landPos)))
    end)

    barricadeEvent.OnServerEvent:Connect(function(player)
        if not player.Character or not player.Character:FindFirstChild("HumanoidRootPart") then return end
        local hrp = player.Character.HumanoidRootPart :: BasePart
        local CollectionService = game:GetService("CollectionService")
        for _, door in ipairs(CollectionService:GetTagged(GameConfig.TAGS.Door)) do
            if door:IsA("BasePart") and (door.Position - hrp.Position).Magnitude <= 8 then
                door:SetAttribute("IsBarricaded", true)
                door:SetAttribute("IsOpen", false)
                door.CanCollide = true
                print(string.format("[InventoryServer] %s nailed barricade across door: %s", player.Name, door.Name))
                break
            end
        end
    end)

    radioPingEvent.OnServerEvent:Connect(function(player)
        if not player.Character or not player.Character:FindFirstChild("HumanoidRootPart") then return end
        local hrp = player.Character.HumanoidRootPart :: BasePart
        local StalkerAI = require(script.Parent.StalkerAI)
        StalkerAI.OnNoiseDetected(hrp.Position, 20, player, "RadioStatic")
    end)

    equipPerkEvent.OnServerEvent:Connect(function(player, perk)
        local session = GameManager.GetSession()
        local stats = session.Players[player.UserId]
        if stats and typeof(perk) == "string" then
            stats.EquippedPerk = perk :: Types.SurvivalPerk
            print(string.format("[InventoryServer] %s equipped perk: %s", player.Name, perk))
        end
    end)
end

function InventoryServer.HandleInteraction(player: Player, payload: Types.InteractionPayload)
    local character = player.Character
    if not character or not character:FindFirstChild("HumanoidRootPart") then return end
    local rootPart = character.HumanoidRootPart :: BasePart

    local target = payload.TargetInstance
    if not target or not target:IsDescendantOf(Workspace) then return end

    -- Distance check (anti-exploit validation)
    local targetPos = if target:IsA("BasePart") then target.Position else target:GetPivot().Position
    if (rootPart.Position - targetPos).Magnitude > 14 then
        warn("[InventoryServer] Distance check failed for interaction from", player.Name)
        return
    end

    local interactionType = payload.InteractionType
    local session = GameManager.GetSession()

    if interactionType == "ItemPickup" then
        if target:HasTag(GameConfig.TAGS.FuseItem) then
            session.FusesCollected += 1
            target:Destroy()
            print(string.format("[InventoryServer] %s collected a Fuse (%d/%d)", player.Name, session.FusesCollected, session.FusesRequired))
            Net.FireAllClients("GameStateSync", session)
        elseif target:HasTag(GameConfig.TAGS.BatteryItem) then
            target:Destroy()
            local stats = session.Players[player.UserId]
            if stats then
                stats.Battery = math.min(GameConfig.PLAYER.BATTERY_MAX, stats.Battery + GameConfig.PLAYER.BATTERY_RELOAD_AMOUNT)
            end
            Net.FireClient(player, "BatteryUpdated", GameConfig.PLAYER.BATTERY_RELOAD_AMOUNT)
        elseif target:HasTag(GameConfig.TAGS.DefenseItem) then
            local defType = target:GetAttribute("DefenseType") :: string
            target:Destroy()
            local inv = playerInventories[player.UserId] or {}
            table.insert(inv, {
                Id = "DEF_" .. tostring(os.clock()),
                Name = defType,
                Type = if defType == "Flare" then "Flare" else "OccultWard",
                Icon = "rbxassetid://9114220000",
                Quantity = 1,
            })
            playerInventories[player.UserId] = inv
            print(string.format("[InventoryServer] %s collected defense item: %s", player.Name, defType))
        elseif target:HasTag(GameConfig.TAGS.KeyPickup) or target:HasTag(GameConfig.TAGS.ToolPickup) or target:HasTag(GameConfig.TAGS.MedicinePickup) then
            local itemName = target.Name
            local itemType = target:GetAttribute("ItemType") or itemName
            target:Destroy()
            local inv = playerInventories[player.UserId] or {}
            table.insert(inv, {
                Id = "ITEM_" .. tostring(os.clock()),
                Name = itemName,
                Type = itemType :: Types.ItemType,
                Icon = "rbxassetid://9114220000",
                Quantity = 1,
            })
            playerInventories[player.UserId] = inv
            print(string.format("[InventoryServer] %s collected %s (%s)", player.Name, itemName, tostring(itemType)))
        end
    end
end

function InventoryServer.HandleDefenseItemUse(player: Player, itemType: string)
    local character = player.Character
    if not character or not character:FindFirstChild("HumanoidRootPart") then return end
    local rootPart = character.HumanoidRootPart :: BasePart

    -- Find Stalker monster in workspace
    local stalker = Workspace:FindFirstChild("StalkerMonster")
    if not stalker or not stalker:FindFirstChild("HumanoidRootPart") then return end
    local stalkerRoot = stalker.HumanoidRootPart :: BasePart

    local dist = (rootPart.Position - stalkerRoot.Position).Magnitude
    local stunRange = if itemType == "Flare" then 35 else 20

    if dist <= stunRange then
        local session = GameManager.GetSession()
        local duration = GameConfig.ACT2.FlareBaseStunDuration
        if session.IsSolo then
            duration += GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.AttackCooldown
        end

        -- Stun monster
        stalker:SetAttribute("IsStunned", true)
        stalker:SetAttribute("StunExpiry", os.clock() + duration)
        session.Stats.StunsLanded += 1
        print(string.format("[InventoryServer] Stalker stunned by %s using %s for %.1f seconds!", player.Name, itemType, duration))
        
        -- Broadcast visual & noise event
        Net.FireAllClients("NoiseEmitted", rootPart.Position, 40, "FlareDrop")
    end
end

return InventoryServer
