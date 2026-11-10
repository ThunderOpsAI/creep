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
