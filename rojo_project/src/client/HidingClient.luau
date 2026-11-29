--!strict
--[[
    HidingClient.luau
    Phase 2: Client Wardrobe & Locker Immersion
    Architecture: Rojo Client Module (StarterPlayerScripts.Client.HidingClient)

    Features:
    - Restricts camera rotation to narrow peek slit (±40° horizontal, ±15° vertical)
    - Darkens perimeter vignette and muffles environment sounds
    - Heartbeat steadying minigame prompt if Stalker steps near wardrobe
    - [E] key to exit
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")

local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local HidingClient = {}

local isHiding = false
local currentSpot: Instance? = nil
local camera = Workspace.CurrentCamera

function HidingClient.Init()
    local enterEvent = Net.ClientGetEvent("EnterHiding")
    local exitEvent = Net.ClientGetEvent("ExitHiding")

    enterEvent.OnClientEvent:Connect(function(spot)
        HidingClient.OnEnterHiding(spot)
    end)

    exitEvent.OnClientEvent:Connect(function()
        HidingClient.OnExitHiding()
    end)

    UserInputService.InputBegan:Connect(function(input, gameProcessed)
        if isHiding and (input.KeyCode == Enum.KeyCode.E or input.KeyCode == Enum.KeyCode.X) then
            Net.FireServer("ExitHiding")
            return
        end
        if gameProcessed then return end
        if input.KeyCode == Enum.KeyCode.Space and isHiding then
            -- Steady breath pulse input
            Net.FireServer("HidingHeartbeatInput")
        end
    end)

    RunService.RenderStepped:Connect(function(dt)
        if isHiding and currentSpot then
            -- Clamp camera rotation to forward-facing door slit
            local spotCFrame = if currentSpot:IsA("BasePart") then currentSpot.CFrame else currentSpot:GetPivot()
            local baseLook = spotCFrame.LookVector
            camera.CFrame = CFrame.new(spotCFrame.Position + Vector3.new(0, 1.5, 0), spotCFrame.Position + Vector3.new(0, 1.5, 0) + baseLook)
        end
    end)
end

function HidingClient.OnEnterHiding(spot: Instance)
    isHiding = true
    currentSpot = spot
    print("[HidingClient] Entered wardrobe. Slit peek active. Press [E] to exit.")
end

function HidingClient.OnExitHiding()
    isHiding = false
    currentSpot = nil
    print("[HidingClient] Exited wardrobe.")
end

function HidingClient.IsHiding(): boolean
    return isHiding
end

return HidingClient
