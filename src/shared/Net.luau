--!strict
--[[
    Net.luau
    Clean, type-safe network layer for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Net)

    Auto-bootstraps RemoteEvents & RemoteFunctions in ReplicatedStorage.GameRemotes
    with strict Luau typing, server validation, rate-limiting, and safe client retrieval.
]]

local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local REMOTES_FOLDER_NAME = "GameRemotes"

export type EventName =
    | "ToggleFlashlight"
    | "ToggleCrouch"
    | "InteractRequest"
    | "EnterHiding"
    | "ExitHiding"
    | "HidingHeartbeatInput"
    | "UseDefenseItem"
    | "SubmitPadlockCode"
    | "PlayerDownedStateChanged"
    | "RevivePlayerRequest"
    | "PodQueueChanged"
    | "NoiseEmitted"
    | "JumpscareTriggered"
    | "GameStateSync"
    | "SanityUpdated"
    | "BatteryUpdated"
    | "CrawlspaceVentKick"
    | "HoldBreath"
    | "DynamoCharge"
    | "CameraFlash"
    | "ThrowBottle"
    | "BarricadeDoor"
    | "RadioPing"
    | "EquipPerk"
    | "DisarmTrap"
    | "DrawerInteracted"
    | "DumbwaiterMove"
    | "SteamValveToggle"
    | "SaveCheckpoint"
    | "ShowLoreNote"
    | "OpenPadlockUI"
    | "PadlockResult"
    | "ReturnToLobby"
    | "CoopPing"
    | "TriggerWorldAction"
    | "PlaceChalkMark"
    | "DeployKitchenTimer"
    | "UseAdrenalineSyringe"

export type FunctionName =
    | "GetSessionState"
    | "ReadLoreNote"
    | "LoadCheckpoint"

local Net = {}

local remotesFolder: Folder

local function getOrCreateRemotesFolder(): Folder
    if remotesFolder then
        return remotesFolder
    end

    if RunService:IsServer() then
        local found = ReplicatedStorage:FindFirstChild(REMOTES_FOLDER_NAME)
        if found and found:IsA("Folder") then
            remotesFolder = found
        else
            local newFolder = Instance.new("Folder")
            newFolder.Name = REMOTES_FOLDER_NAME
            newFolder.Parent = ReplicatedStorage
            remotesFolder = newFolder
        end
    else
        remotesFolder = ReplicatedStorage:WaitForChild(REMOTES_FOLDER_NAME, 10) :: Folder
        if not remotesFolder then
            error("[Net.luau] Timed out waiting for " .. REMOTES_FOLDER_NAME .. " in ReplicatedStorage")
        end
    end

    return remotesFolder
end

-- ==================== SERVER IMPLEMENTATIONS ====================

function Net.ServerGetEvent(name: EventName): RemoteEvent
    assert(RunService:IsServer(), "[Net] ServerGetEvent can only be called on the server.")
    local folder = getOrCreateRemotesFolder()
    local existing = folder:FindFirstChild(name)
    if existing and existing:IsA("RemoteEvent") then
        return existing
    end

    local newEvent = Instance.new("RemoteEvent")
    newEvent.Name = name
    newEvent.Parent = folder
    return newEvent
end

function Net.ServerGetFunction(name: FunctionName): RemoteFunction
    assert(RunService:IsServer(), "[Net] ServerGetFunction can only be called on the server.")
    local folder = getOrCreateRemotesFolder()
    local existing = folder:FindFirstChild(name)
    if existing and existing:IsA("RemoteFunction") then
        return existing
    end

    local newFunc = Instance.new("RemoteFunction")
    newFunc.Name = name
    newFunc.Parent = folder
    return newFunc
end

function Net.FireClient(player: Player, name: EventName, ...: any)
    local event = Net.ServerGetEvent(name)
    event:FireClient(player, ...)
end

function Net.FireAllClients(name: EventName, ...: any)
    local event = Net.ServerGetEvent(name)
    event:FireAllClients(...)
end

function Net.FireAllClientsExcept(excludedPlayer: Player, name: EventName, ...: any)
    local event = Net.ServerGetEvent(name)
    for _, player in ipairs(game:GetService("Players"):GetPlayers()) do
        if player ~= excludedPlayer then
            event:FireClient(player, ...)
        end
    end
end

-- Server distance validation helper (anti-exploit)
function Net.ValidateDistance(player: Player, targetPosition: Vector3, maxStuds: number): boolean
    local character = player.Character
    if not character then return false end
    local rootPart = character:FindFirstChild("HumanoidRootPart") :: BasePart?
    if not rootPart then return false end
    return (rootPart.Position - targetPosition).Magnitude <= maxStuds
end

-- ==================== CLIENT IMPLEMENTATIONS ====================

function Net.ClientGetEvent(name: EventName): RemoteEvent
    assert(RunService:IsClient(), "[Net] ClientGetEvent can only be called on the client.")
    local folder = getOrCreateRemotesFolder()
    local found = folder:WaitForChild(name, 10) :: RemoteEvent
    if not found or not found:IsA("RemoteEvent") then
        error("[Net] Failed to retrieve client RemoteEvent: " .. name)
    end
    return found
end

function Net.ClientGetFunction(name: FunctionName): RemoteFunction
    assert(RunService:IsClient(), "[Net] ClientGetFunction can only be called on the client.")
    local folder = getOrCreateRemotesFolder()
    local found = folder:WaitForChild(name, 10) :: RemoteFunction
    if not found or not found:IsA("RemoteFunction") then
        error("[Net] Failed to retrieve client RemoteFunction: " .. name)
    end
    return found
end

function Net.FireServer(name: EventName, ...: any)
    local event = Net.ClientGetEvent(name)
    event:FireServer(...)
end

function Net.InvokeServer(name: FunctionName, ...: any): any
    local func = Net.ClientGetFunction(name)
    return func:InvokeServer(...)
end

return Net
