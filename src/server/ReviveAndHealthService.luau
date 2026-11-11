--!strict
--[[
    ReviveAndHealthService.luau
    Phase 4: Co-op Downed/Revive State & Solo Adrenaline Break-Free
    Architecture: Rojo Server Module (ServerScriptService.Server.ReviveAndHealthService)

    Features:
    - Co-op Mode: First strike downs player into crawling state (WalkSpeed 4, 30s bleedout timer).
      Teammates can channel revive within 8 studs.
    - Solo Mode: 1 Adrenaline Break-Free charge gives an instant second wind escape burst.
    - Second strike on a downed player triggers full elimination.
]]

local Players = game:GetService("Players")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local ReviveAndHealthService = {}

local adrenalineCharges: { [number]: number } = {}

function ReviveAndHealthService.Init()
    local reviveRequest = Net.ServerGetEvent("RevivePlayerRequest")
    reviveRequest.OnServerEvent:Connect(function(player, downedPlayer)
        ReviveAndHealthService.HandleRevive(player, downedPlayer)
    end)
end

function ReviveAndHealthService.OnPlayerStruck(player: Player)
    local session = GameManager.GetSession()
    local stats = session.Players[player.UserId]
    if not stats then return end

    local character = player.Character
    if not character or not character:FindFirstChild("Humanoid") then return end
    local humanoid = character.Humanoid :: Humanoid

    session.Stats.TotalDamageTaken += 50

    if session.IsSolo then
        local charges = adrenalineCharges[player.UserId] or session.Difficulty.AdrenalineReviveCount
        if charges > 0 then
            adrenalineCharges[player.UserId] = charges - 1
            stats.AdrenalineChargesRemaining = charges - 1
            print(string.format("[ReviveService] %s used ADRENALINE BREAK-FREE! (Remaining: %d)", player.Name, charges - 1))
            stats.Health = 50
            stats.IsWounded = true
            -- Teleport slight distance away with sprint burst
            if character:FindFirstChild("HumanoidRootPart") then
                local hrp = character.HumanoidRootPart :: BasePart
                hrp.CFrame = hrp.CFrame * CFrame.new(0, 0, -15)
            end

            -- Wounded Blood-Trail loop (#24)
            task.spawn(function()
                while stats.IsWounded and stats.Health > 0 do
                    task.wait(4.0)
                    if character:FindFirstChild("HumanoidRootPart") then
                        local hrp = character.HumanoidRootPart :: BasePart
                        local StalkerAI = require(script.Parent.StalkerAI)
                        StalkerAI.OnNoiseDetected(hrp.Position, 16, player, "BloodDrip")
                    end
                end
            end)
        else
            -- Full death in solo
            stats.Health = 0
            humanoid.Health = 0
            print("[ReviveService] Solo survivor succumbed to the Stalker. Game Over.")
        end
    else
        -- Co-op Mode: Downed state on first strike
        if not stats.IsDowned then
            stats.IsDowned = true
            stats.DownedTimer = session.Difficulty.DownedBleedoutTime
            session.DownedPlayerCount += 1
            session.Stats.DownedEventsCount += 1
            humanoid.WalkSpeed = 4 -- Crawling speed
            print(string.format("[ReviveService] %s is DOWNED! Crawling for help (Bleedout: %ds).", player.Name, stats.DownedTimer))
            Net.FireAllClients("PlayerDownedStateChanged", player, true)

            -- Bleedout timer loop
            task.spawn(function()
                while stats.IsDowned and stats.DownedTimer > 0 do
                    task.wait(1)
                    stats.DownedTimer -= 1
                end
                if stats.IsDowned and stats.DownedTimer <= 0 then
                    stats.Health = 0
                    humanoid.Health = 0
                    session.DownedPlayerCount = math.max(0, session.DownedPlayerCount - 1)
                    print(string.format("[ReviveService] %s bled out.", player.Name))
                end
            end)
        else
            -- Second strike while already downed: lethal elimination
            stats.Health = 0
            humanoid.Health = 0
            session.DownedPlayerCount = math.max(0, session.DownedPlayerCount - 1)
            print(string.format("[ReviveService] %s eliminated while downed.", player.Name))
        end
    end
end

function ReviveAndHealthService.HandleRevive(rescuer: Player, downedPlayer: Player)
    local rescuerChar = rescuer.Character
    local downedChar = downedPlayer.Character
    if not rescuerChar or not downedChar then return end

    local rRoot = rescuerChar:FindFirstChild("HumanoidRootPart") :: BasePart?
    local dRoot = downedChar:FindFirstChild("HumanoidRootPart") :: BasePart?
    if not rRoot or not dRoot then return end

    -- Distance check (anti-exploit)
    if (rRoot.Position - dRoot.Position).Magnitude > 8 then return end

    local session = GameManager.GetSession()
    local stats = session.Players[downedPlayer.UserId]
    if stats and stats.IsDowned then
        stats.IsDowned = false
        stats.IsWounded = true
        stats.Health = 60
        session.DownedPlayerCount = math.max(0, session.DownedPlayerCount - 1)
        session.Stats.SuccessfulRevivesCount += 1

        local humanoid = downedChar:FindFirstChild("Humanoid") :: Humanoid?
        if humanoid then
            humanoid.WalkSpeed = GameConfig.PLAYER.BASE_WALK_SPEED
        end
        print(string.format("[ReviveService] %s successfully REVIVED %s (Wounded state active)!", rescuer.Name, downedPlayer.Name))
        Net.FireAllClients("PlayerDownedStateChanged", downedPlayer, false)

        -- Wounded Blood-Trail tracking loop (#24)
        task.spawn(function()
            while stats.IsWounded and stats.Health > 0 do
                task.wait(4.0)
                if downedChar:FindFirstChild("HumanoidRootPart") then
                    local hrp = downedChar.HumanoidRootPart :: BasePart
                    local StalkerAI = require(script.Parent.StalkerAI)
                    StalkerAI.OnNoiseDetected(hrp.Position, 16, downedPlayer, "BloodDrip")
                end
            end
        end)
    end
end

function ReviveAndHealthService.ApplyBandage(player: Player)
    local session = GameManager.GetSession()
    local stats = session.Players[player.UserId]
    if stats and stats.IsWounded then
        stats.IsWounded = false
        stats.Health = math.min(stats.MaxHealth, stats.Health + 35)
        print(string.format("[ReviveService] %s applied bandages, halting blood-trail.", player.Name))
    end
end

return ReviveAndHealthService
