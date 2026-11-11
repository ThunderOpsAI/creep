--!strict
--[[
    HidingSystem.luau
    Phase 2: Authoritative Wardrobe & Locker Hiding System
    Architecture: Rojo Server Module (ServerScriptService.Server.HidingSystem)

    Features:
    - Authoritative occupancy management (prevents multiple players inside one spot)
    - Anchors and aligns player inside wardrobe interior
    - Tracks Lone Survivor "IronLungs" challenge failure if triggered in Solo mode
    - Line-of-sight awareness: If Stalker has line of sight to player entering, alerts monster to rip wardrobe open!
]]

local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local HidingSystem = {}

local hidingPlayers: { [number]: { SpotInstance: Instance, OriginalCFrame: CFrame } } = {}

function HidingSystem.Init()
    local enterEvent = Net.ServerGetEvent("EnterHiding")
    local exitEvent = Net.ServerGetEvent("ExitHiding")

    enterEvent.OnServerEvent:Connect(function(player, spotInstance)
        HidingSystem.EnterHiding(player, spotInstance)
    end)

    exitEvent.OnServerEvent:Connect(function(player)
        HidingSystem.ExitHiding(player)
    end)
end

function HidingSystem.EnterHiding(player: Player, spotInstance: Instance)
    local character = player.Character
    if not character or not character:FindFirstChild("HumanoidRootPart") then return end
    local rootPart = character.HumanoidRootPart :: BasePart

    if spotInstance:GetAttribute("IsOccupied") == true then
        return
    end

    local spotPos = if spotInstance:IsA("BasePart") then spotInstance.Position else spotInstance:GetPivot().Position
    if (rootPart.Position - spotPos).Magnitude > 10 then
        return
    end

    local session = GameManager.GetSession()
    local stats = session.Players[player.UserId]
    if stats then
        stats.IsHiding = true
        stats.HidingSpotId = spotInstance.Name
    end

    -- Lone Survivor Challenge: IronLungs fails immediately if player enters wardrobe
    if session.IsSolo and session.SoloChallenges["IronLungs"] then
        session.SoloChallenges["IronLungs"].IsFailed = true
        print("[HidingSystem] Lone Survivor 'Iron Lungs' challenge FAILED for", player.Name)
    end

    session.Stats.TotalHidingCount += 1
    spotInstance:SetAttribute("IsOccupied", true)
    spotInstance:SetAttribute("OccupantUserId", player.UserId)

    hidingPlayers[player.UserId] = {
        SpotInstance = spotInstance,
        OriginalCFrame = rootPart.CFrame,
    }

    -- Anchor character inside wardrobe
    rootPart.CFrame = CFrame.new(spotPos)
    rootPart.Anchored = true

    -- Check if Stalker had line of sight when player hid
    local stalker = Workspace:FindFirstChild("StalkerMonster")
    if stalker and stalker:FindFirstChild("HumanoidRootPart") then
        local stalkerRoot = stalker.HumanoidRootPart :: BasePart
        local stalkerPos = stalkerRoot.Position
        local ray = Ray.new(stalkerPos, (spotPos - stalkerPos))
        local hitPart = Workspace:FindPartOnRayWithIgnoreList(ray, { stalker, character })
        if not hitPart or hitPart == spotInstance or hitPart:IsDescendantOf(spotInstance) then
            stalker:SetAttribute("KnownHidingSpot", spotInstance.Name)
            print("[HidingSystem] Stalker saw player hide in", spotInstance.Name)
        end
    end

    Net.FireClient(player, "EnterHiding", spotInstance)
end

function HidingSystem.ExitHiding(player: Player)
    local data = hidingPlayers[player.UserId]
    if not data then return end

    local character = player.Character
    if character and character:FindFirstChild("HumanoidRootPart") then
        local rootPart = character.HumanoidRootPart :: BasePart
        rootPart.Anchored = false
        -- Step 3 studs forward out of wardrobe
        rootPart.CFrame = data.OriginalCFrame * CFrame.new(0, 0, -3)
    end

    data.SpotInstance:SetAttribute("IsOccupied", false)
    data.SpotInstance:SetAttribute("OccupantUserId", 0)

    local session = GameManager.GetSession()
    local stats = session.Players[player.UserId]
    if stats then
        stats.IsHiding = false
        stats.HidingSpotId = nil
    end

    hidingPlayers[player.UserId] = nil
    Net.FireClient(player, "ExitHiding")

    -- Exiting makes minor wooden squeak noise
    if character and character:FindFirstChild("HumanoidRootPart") then
        Net.FireServer("NoiseEmitted", character.HumanoidRootPart.Position, 15, "WardrobeExit")
    end
end

return HidingSystem
