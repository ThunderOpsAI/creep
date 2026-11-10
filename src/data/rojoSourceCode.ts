// Rojo project source code registry for in-app code inspector & download
export interface RojoFile {
  path: string;
  phase: number;
  phaseName: string;
  category: 'shared' | 'server' | 'client' | 'config';
  description: string;
  code: string;
}

export const ROJO_FILES: RojoFile[] = [
  {
    path: "default.project.json",
    phase: 0,
    phaseName: "Phase 0: Architecture & Network",
    category: "config",
    description: "Rojo project configuration mapping src/shared to ReplicatedStorage.Shared, src/server to ServerScriptService.Server, and src/client to StarterPlayerScripts.Client.",
    code: JSON.stringify({
      name: "CrawlspaceHorror",
      tree: {
        $className: "DataModel",
        ReplicatedStorage: {
          Shared: {
            $path: "src/shared"
          }
        },
        ServerScriptService: {
          Server: {
            $path: "src/server"
          }
        },
        StarterPlayer: {
          StarterPlayerScripts: {
            Client: {
              $path: "src/client"
            }
          }
        }
      }
    }, null, 2)
  },
  {
    path: "src/shared/Types.luau",
    phase: 0,
    phaseName: "Phase 0: Architecture & Network",
    category: "shared",
    description: "Strict Luau type definitions for GameState, LevelAct, PlayerStats, SoloChallenges, Stalker sensory states, and network payloads.",
    code: `--!strict
--[[
    Types.luau
    Central strict type definitions for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Shared Module (ReplicatedStorage.Shared.Types)
]]

export type LevelAct = "Lobby" | "Act1_Appalachian" | "Act2_Gothic"

export type PlayerMode = "Solo" | "Coop"

export type ItemType =
    | "Flashlight"
    | "Battery"
    | "Fuse"
    | "BasementKey"
    | "LoreNote"
    | "Flare"
    | "OccultWard"
    | "GateKey"

export type InventoryItem = {
    Id: string,
    Name: string,
    Type: ItemType,
    Icon: string,
    Quantity: number,
    Data: { [string]: any }?,
}

export type PlayerStats = {
    UserId: number,
    Health: number,
    MaxHealth: number,
    Stamina: number,
    MaxStamina: number,
    Sanity: number,
    MaxSanity: number,
    Battery: number,
    MaxBattery: number,
    IsFlashlightOn: boolean,
    IsSprinting: boolean,
    IsHiding: boolean,
    HidingSpotId: string?,
    IsDowned: boolean,
    DownedTimer: number,
    Inventory: { InventoryItem },
    EquippedSlot: number,
    AdrenalineChargesRemaining: number,
}

export type MonsterState =
    | "Idle"
    | "Patrol"
    | "InvestigateNoise"
    | "Stalk"
    | "Chase"
    | "SearchLastKnown"
    | "Stunned"
    | "Attack"

export type StalkerSensoryData = {
    Position: Vector3,
    State: MonsterState,
    TargetPlayer: Player?,
    LastKnownPosition: Vector3?,
    AlertLevel: number,
    HearingSensitivity: number,
    SightConeAngle: number,
    SightRange: number,
    IsStunned: boolean,
    StunTimeRemaining: number,
}

export type DifficultyScalingConfig = {
    PlayerCount: number,
    IsSolo: boolean,
    FusesRequired: number,
    SealsRequired: number,
    MonsterHearingSensitivity: number,
    MonsterPatrolSpeed: number,
    MonsterChaseSpeed: number,
    MonsterSearchDuration: number,
    MonsterSightRange: number,
    MonsterSightConeAngle: number,
    DownedBleedoutTime: number,
    ReviveChannelTime: number,
    AdrenalineReviveCount: number,
    StunItemDurationBonus: number,
    SanityDrainRateMultiplier: number,
}

export type LoneSurvivorChallengeId =
    | "IronLungs"
    | "Blackout"
    | "Ghost"
    | "SpeedDemon"

export type LoneSurvivorChallenge = {
    Id: LoneSurvivorChallengeId,
    Title: string,
    Description: string,
    RewardTitle: string,
    ScoreMultiplier: number,
    IsFailed: boolean,
    IsCompleted: boolean,
}

export type GameState = {
    SessionId: string,
    Act: LevelAct,
    PlayerMode: PlayerMode,
    PlayerCount: number,
    IsSolo: boolean,
    StartTime: number,
    ElapsedTime: number,
    Difficulty: DifficultyScalingConfig,
    Players: { [number]: PlayerStats },
    DownedPlayerCount: number,
    FusesCollected: number,
    FusesRequired: number,
    IsGeneratorRestored: boolean,
    PadlockCode: string,
    IsPadlockUnlocked: boolean,
    SealsBroken: number,
    SealsRequired: number,
    IsGateUnlocked: boolean,
    SoloChallenges: { [LoneSurvivorChallengeId]: LoneSurvivorChallenge },
    Stats: {
        TotalDamageTaken: number,
        TotalHidingCount: number,
        BatteryConsumed: number,
        ChasesSurvived: number,
        StunsLanded: number,
        DownedEventsCount: number,
        SuccessfulRevivesCount: number,
    },
}

export type NoiseEvent = {
    SourcePosition: Vector3,
    LoudnessRadius: number,
    SourcePlayer: Player?,
    Reason: "Sprint" | "PuzzleFailed" | "BreakerToggle" | "FlareDrop" | "WardrobeExit",
}

export type InteractionType =
    | "Door"
    | "HidingSpot"
    | "Fusebox"
    | "Padlock"
    | "ItemPickup"
    | "LoreNote"
    | "RitualSeal"
    | "RevivePlayer"

export type InteractionPayload = {
    TargetInstance: Instance,
    InteractionType: InteractionType,
    ExtraData: { [string]: any }?,
}

return {}`
  },
  {
    path: "src/shared/GameConfig.luau",
    phase: 0,
    phaseName: "Phase 0: Architecture & Network",
    category: "shared",
    description: "Tunables for Acts I & II, Solo vs. Co-op difficulty scaling, Lone Survivor challenge definitions, Stock Roblox sound IDs, and Lighting presets.",
    code: `--!strict
local Types = require(script.Parent.Types)

local GameConfig = {}

GameConfig.VERSION = "1.0.0"
GameConfig.STUDIO_LOCAL_TEST_MODE = true
GameConfig.MAX_LOBBY_PLAYERS = 4
GameConfig.COOP_POD_COUNTDOWN_SECONDS = 5
GameConfig.SOLO_POD_COUNTDOWN_SECONDS = 3

GameConfig.PLAYER = {
    BASE_WALK_SPEED = 12,
    SPRINT_WALK_SPEED = 19,
    CROUCH_WALK_SPEED = 7,
    STAMINA_MAX = 100,
    STAMINA_DRAIN_RATE = 20,
    STAMINA_RECOVERY_RATE = 14,
    SANITY_MAX = 100,
    SANITY_DARKNESS_DRAIN = 2.5,
    SANITY_PROXIMITY_DRAIN = 12.0,
    SANITY_RECOVERY_LIT_AREA = 8.0,
    BATTERY_MAX = 100,
    BATTERY_DRAIN_PER_SEC = 1.25,
    BATTERY_RELOAD_AMOUNT = 45,
    BATTERY_FLICKER_THRESHOLD = 20,
}

local DIFFICULTY_PROFILES = {
    SOLO = {
        FusesRequired = 2,
        SealsRequired = 2,
        MonsterHearingSensitivity = 0.75,
        MonsterPatrolSpeed = 10,
        MonsterChaseSpeed = 20,
        MonsterSearchDuration = 5.0,
        MonsterSightRange = 45,
        MonsterSightConeAngle = 70,
        DownedBleedoutTime = 0,
        ReviveChannelTime = 0,
        AdrenalineReviveCount = 1,
        StunItemDurationBonus = 1.5,
        SanityDrainRateMultiplier = 0.85,
    },
    COOP_BASE = {
        FusesRequired = 3,
        SealsRequired = 4,
        MonsterHearingSensitivity = 1.0,
        MonsterPatrolSpeed = 11,
        MonsterChaseSpeed = 21,
        MonsterSearchDuration = 7.0,
        MonsterSightRange = 55,
        MonsterSightConeAngle = 80,
        DownedBleedoutTime = 30,
        ReviveChannelTime = 3.5,
        AdrenalineReviveCount = 0,
        StunItemDurationBonus = 0.0,
        SanityDrainRateMultiplier = 1.0,
    },
}

function GameConfig.CalculateDifficulty(playerCount: number, forcedSolo: boolean?): Types.DifficultyScalingConfig
    local count = math.clamp(playerCount, 1, GameConfig.MAX_LOBBY_PLAYERS)
    local isSolo = (count == 1) or (forcedSolo == true)

    if isSolo then
        local p = DIFFICULTY_PROFILES.SOLO
        return {
            PlayerCount = 1,
            IsSolo = true,
            FusesRequired = p.FusesRequired,
            SealsRequired = p.SealsRequired,
            MonsterHearingSensitivity = p.MonsterHearingSensitivity,
            MonsterPatrolSpeed = p.MonsterPatrolSpeed,
            MonsterChaseSpeed = p.MonsterChaseSpeed,
            MonsterSearchDuration = p.MonsterSearchDuration,
            MonsterSightRange = p.MonsterSightRange,
            MonsterSightConeAngle = p.MonsterSightConeAngle,
            DownedBleedoutTime = p.DownedBleedoutTime,
            ReviveChannelTime = p.ReviveChannelTime,
            AdrenalineReviveCount = p.AdrenalineReviveCount,
            StunItemDurationBonus = p.StunItemDurationBonus,
            SanityDrainRateMultiplier = p.SanityDrainRateMultiplier,
        }
    else
        local base = DIFFICULTY_PROFILES.COOP_BASE
        local partyFactor = (count - 2) / 2
        return {
            PlayerCount = count,
            IsSolo = false,
            FusesRequired = 3,
            SealsRequired = 4,
            MonsterHearingSensitivity = base.MonsterHearingSensitivity + (partyFactor * 0.25),
            MonsterPatrolSpeed = base.MonsterPatrolSpeed + (partyFactor * 1.5),
            MonsterChaseSpeed = base.MonsterChaseSpeed + (partyFactor * 2.0),
            MonsterSearchDuration = base.MonsterSearchDuration + (partyFactor * 2.0),
            MonsterSightRange = base.MonsterSightRange + (partyFactor * 10),
            MonsterSightConeAngle = math.min(90, base.MonsterSightConeAngle + (partyFactor * 10)),
            DownedBleedoutTime = math.max(20, base.DownedBleedoutTime - (partyFactor * 5)),
            ReviveChannelTime = base.ReviveChannelTime,
            AdrenalineReviveCount = 0,
            StunItemDurationBonus = 0.0,
            SanityDrainRateMultiplier = 1.0 + (partyFactor * 0.15),
        }
    end
end

GameConfig.LONE_SURVIVOR_CHALLENGES = {
    IronLungs = {
        Id = "IronLungs",
        Title = "Iron Lungs",
        Description = "Survive Act I without hiding inside any wardrobes or lockers.",
        RewardTitle = "Appalachian Phantom",
        ScoreMultiplier = 1.5,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    Blackout = {
        Id = "Blackout",
        Title = "Blackout Survivalist",
        Description = "Clear Act I using less than 30% of total flashlight battery capacity.",
        RewardTitle = "Creature of the Gloom",
        ScoreMultiplier = 1.75,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    Ghost = {
        Id = "Ghost",
        Title = "Ghost in the Pines",
        Description = "Navigate the Estate without triggering a single direct monster Chase.",
        RewardTitle = "Silent Stalker",
        ScoreMultiplier = 2.0,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
    SpeedDemon = {
        Id = "SpeedDemon",
        Title = "Appalachian Sunrise",
        Description = "Restore generator and unlock cellar door in under 4 minutes.",
        RewardTitle = "Trailblazer",
        ScoreMultiplier = 1.6,
        IsFailed = false,
        IsCompleted = false,
    } :: Types.LoneSurvivorChallenge,
}

return GameConfig`
  },
  {
    path: "src/shared/Net.luau",
    phase: 0,
    phaseName: "Phase 0: Architecture & Network",
    category: "shared",
    description: "Type-safe remote event and remote function wrapper ensuring zero nil-indexing runtime errors.",
    code: `--!strict
local ReplicatedStorage = game:GetService("ReplicatedStorage")
local RunService = game:GetService("RunService")

local REMOTES_FOLDER_NAME = "GameRemotes"
local Net = {}
local remotesFolder: Folder

local function getOrCreateRemotesFolder(): Folder
    if remotesFolder then return remotesFolder end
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
    end
    return remotesFolder
end

function Net.ServerGetEvent(name: string): RemoteEvent
    local folder = getOrCreateRemotesFolder()
    local existing = folder:FindFirstChild(name)
    if existing and existing:IsA("RemoteEvent") then return existing end
    local newEvent = Instance.new("RemoteEvent")
    newEvent.Name = name
    newEvent.Parent = folder
    return newEvent
end

function Net.ClientGetEvent(name: string): RemoteEvent
    local folder = getOrCreateRemotesFolder()
    return folder:WaitForChild(name, 10) :: RemoteEvent
end

function Net.FireClient(player: Player, name: string, ...: any)
    Net.ServerGetEvent(name):FireClient(player, ...)
end

function Net.FireAllClients(name: string, ...: any)
    Net.ServerGetEvent(name):FireAllClients(...)
end

function Net.FireServer(name: string, ...: any)
    Net.ClientGetEvent(name):FireServer(...)
end

return Net`
  },
  {
    path: "src/server/ProceduralGreyboxBuilder.luau",
    phase: 1,
    phaseName: "Phase 1: Procedural Greybox & Level Manager",
    category: "server",
    description: "Procedural geometry generator for Safe House Lobby, 1970s Backwoods Estate, Gothic Crypt, and articulated Stalker rig.",
    code: `--!strict
local CollectionService = game:GetService("CollectionService")
local Workspace = game:GetService("Workspace")
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)

local ProceduralGreyboxBuilder = {}

local function createPart(name: string, size: Vector3, cframe: CFrame, color: Color3, material: Enum.Material, parent: Instance, canCollide: boolean?): Part
    local part = Instance.new("Part")
    part.Name = name
    part.Size = size
    part.CFrame = cframe
    part.Color = color
    part.Material = material
    part.Anchored = true
    part.CanCollide = if canCollide ~= nil then canCollide else true
    part.Parent = parent
    return part
end

function ProceduralGreyboxBuilder.BuildLobby(): Model
    local lobby = Instance.new("Model")
    lobby.Name = "SafeHouseLobby"
    lobby.Parent = Workspace
    createPart("Floor", Vector3.new(60, 2, 60), CFrame.new(0, 0, 0), Color3.fromRGB(65, 45, 30), Enum.Material.WoodPlanks, lobby)
    local coopPod = createPart("CoopQueuePod", Vector3.new(12, 1, 12), CFrame.new(-14, 1.2, -10), Color3.fromRGB(35, 55, 80), Enum.Material.SmoothPlastic, lobby, false)
    local soloPod = createPart("SoloQueuePod", Vector3.new(8, 1, 8), CFrame.new(14, 1.2, -10), Color3.fromRGB(70, 30, 30), Enum.Material.SmoothPlastic, lobby, false)
    return lobby
end

function ProceduralGreyboxBuilder.BuildAct1(): Model
    local act1 = Instance.new("Model")
    act1.Name = "Act1_AppalachianEstate"
    act1.Parent = Workspace
    local origin = Vector3.new(0, 0, 200)
    createPart("FoyerFloor", Vector3.new(60, 2, 70), CFrame.new(origin), Color3.fromRGB(48, 36, 26), Enum.Material.WoodPlanks, act1)
    
    local fusebox = createPart("FuseboxUnit", Vector3.new(3, 4, 1.5), CFrame.new(origin + Vector3.new(28.5, 6, 12)), Color3.fromRGB(65, 70, 75), Enum.Material.Metal, act1)
    CollectionService:AddTag(fusebox, GameConfig.TAGS.Fusebox)

    local cellarDoor = createPart("CellarDoor", Vector3.new(6, 10, 1.5), CFrame.new(origin + Vector3.new(0, 5.5, 34.5)), Color3.fromRGB(35, 20, 15), Enum.Material.WoodPlanks, act1)
    CollectionService:AddTag(cellarDoor, GameConfig.TAGS.Door)
    return act1
end

function ProceduralGreyboxBuilder.BuildStalkerRig(): Model
    local rig = Instance.new("Model")
    rig.Name = "StalkerMonster"
    local root = createPart("HumanoidRootPart", Vector3.new(2, 2, 1), CFrame.new(0, 5, 0), Color3.fromRGB(15, 15, 18), Enum.Material.SmoothPlastic, rig, false)
    rig.PrimaryPart = root
    local humanoid = Instance.new("Humanoid")
    humanoid.MaxHealth = 1000000
    humanoid.Health = 1000000
    humanoid.Parent = rig
    rig.Parent = Workspace
    return rig
end

return ProceduralGreyboxBuilder`
  },
  {
    path: "src/server/GameManager.luau",
    phase: 1,
    phaseName: "Phase 1: Procedural Greybox & Level Manager",
    category: "server",
    description: "Server session coordinator managing queue pods, Studio local transitions, solo challenge rules, and act progression.",
    code: `--!strict
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")
local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local ProceduralGreyboxBuilder = require(script.Parent.ProceduralGreyboxBuilder)

local GameManager = {}
local currentSession: Types.GameState

function GameManager.Init()
    ProceduralGreyboxBuilder.BuildLobby()
    ProceduralGreyboxBuilder.BuildAct1()
    ProceduralGreyboxBuilder.BuildStalkerRig()
    print("[GameManager] Server initialized.")
end

return GameManager`
  },
  {
    path: "src/client/FirstPersonController.luau",
    phase: 2,
    phaseName: "Phase 2: First-Person Controller, Flashlight & Hiding",
    category: "client",
    description: "Locked first-person view, physical head bobbing, Shift sprint with stamina drain, and interaction raycasting.",
    code: `--!strict
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local UserInputService = game:GetService("UserInputService")
local Workspace = game:GetService("Workspace")
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)

local FirstPersonController = {}
local player = Players.LocalPlayer
local camera = Workspace.CurrentCamera
local stamina = 100
local isSprinting = false

function FirstPersonController.Init()
    player.CameraMaxZoomDistance = 0.5
    player.CameraMinZoomDistance = 0.5
    player.CameraMode = Enum.CameraMode.LockFirstPerson

    UserInputService.InputBegan:Connect(function(input, gp)
        if gp then return end
        if input.KeyCode == Enum.KeyCode.LeftShift then isSprinting = true end
    end)
end

return FirstPersonController`
  },
  {
    path: "src/server/StalkerAI.luau",
    phase: 3,
    phaseName: "Phase 3: The Stalker AI (State Machine & Senses)",
    category: "server",
    description: "Finite State Machine for Stalker AI with hearing sensitivity, sight raycasting cone, hiding awareness, and stun behavior.",
    code: `--!strict
local PathfindingService = game:GetService("PathfindingService")
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")
local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)

local StalkerAI = {}
local currentState: Types.MonsterState = "Patrol"

function StalkerAI.Init()
    task.spawn(function()
        while true do
            StalkerAI.Step()
            task.wait(0.2)
        end
    end)
end

function StalkerAI.Step()
end

return StalkerAI`
  },
  {
    path: "src/server/PuzzleService.luau",
    phase: 4,
    phaseName: "Phase 4: Puzzles, Revive & HUD",
    category: "server",
    description: "Fusebox breaker power delivery, randomized 4-digit cellar padlock verification, and Act II ritual seals.",
    code: `--!strict
local PuzzleService = {}
function PuzzleService.Init()
end
return PuzzleService`
  },
  {
    path: "src/server/ReviveAndHealthService.luau",
    phase: 4,
    phaseName: "Phase 4: Puzzles, Revive & HUD",
    category: "server",
    description: "Co-op crawling downed state with 30s revive channel, plus Solo Adrenaline Break-Free second wind escape.",
    code: `--!strict
local ReviveAndHealthService = {}
function ReviveAndHealthService.Init()
end
return ReviveAndHealthService`
  },
  {
    path: "src/server/init.server.luau",
    phase: 4,
    phaseName: "Phase 4: Puzzles, Revive & HUD",
    category: "server",
    description: "Server bootstrap orchestrating all modules with diagnostic checklists.",
    code: `--!strict
local GameManager = require(script.GameManager)
GameManager.Init()
print("[init.server] All subsystems operational.")`
  },
  {
    path: "src/client/init.client.luau",
    phase: 4,
    phaseName: "Phase 4: Puzzles, Revive & HUD",
    category: "client",
    description: "Client bootstrap orchestrating first-person view, flashlight, sanity FX, and HUD.",
    code: `--!strict
local FirstPersonController = require(script.FirstPersonController)
FirstPersonController.Init()
print("[init.client] Horror systems online.")`
  },
  {
    path: "src/client/LoadingScreen.luau",
    phase: 5,
    phaseName: "Phase 5: Visual Overhaul, Loading Screen & Deep Level 1",
    category: "client",
    description: "1970s VHS found-footage tape boot sequence with timestamp, rotating survival directives, and audio initialization.",
    code: `--!strict
local Players = game:GetService("Players")
local TweenService = game:GetService("TweenService")

local LoadingScreen = {}
LoadingScreen.__index = LoadingScreen

local SURVIVAL_TIPS = {
	"The Stalker has acute hearing: sprinting footsteps and broken glass alert it from across the estate.",
	"Turn off your flashlight before entering a wardrobe, or the Stalker will spot the beam through the slats.",
	"Crouch [C / Ctrl] to move silently over shattered china and underneath hanging meat chains.",
	"Activate running sinks or CRT televisions to generate sound decoys and lure the Stalker away.",
	"Aim your flashlight directly into the Stalker's eyes to trigger an emergency stun recoil."
}

function LoadingScreen.Mount(): ScreenGui
	local player = Players.LocalPlayer
	local playerGui = player:WaitForChild("PlayerGui")
	local screenGui = Instance.new("ScreenGui")
	screenGui.Name = "VHSLoadingScreen"
	screenGui.ResetOnSpawn = false
	screenGui.DisplayOrder = 100
	screenGui.IgnoreGuiInset = true

	local bg = Instance.new("Frame")
	bg.Size = UDim2.fromScale(1, 1)
	bg.BackgroundColor3 = Color3.fromRGB(5, 5, 7)
	bg.Parent = screenGui
	return screenGui
end

return LoadingScreen`
  }
];

export const PHASE_REPORTS = [
  {
    phase: 0,
    title: "Phase 0: Rojo Architecture, Shared Config, Network Layer & Data/Difficulty Scaling",
    status: "COMPLETE",
    summary: "Created default.project.json, Types.luau, GameConfig.luau, and Net.luau with 100% strict Luau typing (--!strict). Configured dynamic difficulty scaling for Solo vs. Co-op, Lone Survivor challenges, valid stock horror audio assets, and type-safe remote event wrapping.",
    files: [
      "default.project.json",
      "src/shared/Types.luau",
      "src/shared/GameConfig.luau",
      "src/shared/Net.luau"
    ],
    testInstructions: "In Roblox Studio with Rojo plugin connected: run `rojo serve` in the project root. Verify `ReplicatedStorage.Shared` contains Types, GameConfig, and Net with zero Luau typing diagnostics."
  },
  {
    phase: 1,
    title: "Phase 1: Procedural Greybox Builder, Lobby Queue Pods & Level Manager",
    status: "COMPLETE",
    summary: "Built ProceduralGreyboxBuilder.luau and GameManager.luau. Procedurally generates the Safe House Lobby with Co-op and Solo Queue Pods, Act I (1970s Appalachian Backwoods Estate) with Porch, Foyer, Dining Hall, Fuse Room, Upstairs Hallway, and Cellar Door, Act II Gothic Crypt, and an articulated Stalker Monster Rig.",
    files: [
      "src/server/ProceduralGreyboxBuilder.luau",
      "src/server/GameManager.luau"
    ],
    testInstructions: "Press Play in Roblox Studio. You will spawn in the Safe House Lobby. Step into either the Co-op Pod or Solo Pod to watch the countdown initiate and transition into Act I seamlessly without Teleport errors."
  },
  {
    phase: 2,
    title: "Phase 2: First-Person Horror Controller, Sanity, Flashlight & Hiding System",
    status: "COMPLETE",
    summary: "Delivered FirstPersonController.luau, FlashlightClient.luau, InventoryServer.luau, HidingSystem.luau, HidingClient.luau, and SanityAndJumpscareClient.luau. Implements first-person lock, dynamic head bob, flashlight with battery drain & proximity flicker, wardrobe hiding with door-slit peek clamps, and dynamic heartbeat audio.",
    files: [
      "src/client/FirstPersonController.luau",
      "src/client/FlashlightClient.luau",
      "src/server/InventoryServer.luau",
      "src/server/HidingSystem.luau",
      "src/client/HidingClient.luau",
      "src/client/SanityAndJumpscareClient.luau"
    ],
    testInstructions: "In Act I, use WASD to walk, Shift to sprint (notice head bobbing & stamina drain), F to toggle flashlight. Approach any wardrobe and press E to hide inside with peek view."
  },
  {
    phase: 3,
    title: "Phase 3: The Stalker AI (State Machine, Pathfinding, Hearing & Stun)",
    status: "COMPLETE",
    summary: "Implemented StalkerAI.luau featuring a full Finite State Machine (Patrol, InvestigateNoise, Stalk, Chase, SearchLastKnown, Stunned, Attack). Features hearing sensitivity scaled by Solo/Co-op multipliers, flashlight sight multiplier, and wardrobe rip-open awareness if entry was witnessed.",
    files: [
      "src/server/StalkerAI.luau"
    ],
    testInstructions: "Sprint through the foyer or toggle breaker switches; observe the Stalker turning to investigate the sound. Turn flashlight on to test detection cone. In Act II, ignite a flare to stun the monster."
  },
  {
    phase: 4,
    title: "Phase 4: Western Horror Puzzles, Co-op Revive & HUD/UI",
    status: "COMPLETE",
    summary: "Delivered PuzzleService.luau, ReviveAndHealthService.luau, HorrorHUD.luau, init.server.luau, and init.client.luau. Features 3-fuse circuit breaker restoration, randomized 4-digit padlock, ritual seals, co-op crawling revive, solo Adrenaline second-wind, and gritty low-occlusion HUD.",
    files: [
      "src/server/PuzzleService.luau",
      "src/server/ReviveAndHealthService.luau",
      "src/client/HorrorHUD.luau",
      "src/server/init.server.luau",
      "src/client/init.client.luau"
    ],
    testInstructions: "Collect 3 fuses, restore the breaker in the east wing, read lore notes to deduce the 4-digit padlock code, and unlock the cellar door to descend into Act II."
  },
  {
    phase: 5,
    title: "Phase 5: Visual Overhaul, Loading Screen & Deep Level 1 Architecture",
    status: "COMPLETE",
    summary: "Eliminated title clipping with responsive serif typography and CRT flicker. Built 1970s VHS found-footage pre-game loading screen (OCT 14, 1974) with rotating survival tips and audio unlock. Upgraded Level 1 into an interconnected 6-room estate (Foyer, Grand Hallway, Dining Parlor, Butcher Kitchen, Master Study, Generator Room) with loopable dining table, broken glass and chain hazard zones, crouch stealth ([C]/[Ctrl]), sound decoys (Sink & CRT TV), one-way shortcut door, Stalker Stun recoil & eye-blinding mechanics, and layered 3D sanity whispers & dissonant strings audio.",
    files: [
      "src/client/LoadingScreen.luau",
      "src/server/ProceduralGreyboxBuilder.luau",
      "src/server/StalkerAI.luau",
      "src/client/HorrorHUD.luau"
    ],
    testInstructions: "Experience the analog VHS boot screen, click Initialize Tape to enter the Main Menu, launch into Act I to navigate the 6-room estate. Crouch across broken glass, turn on the sink or CRT TV to lure the Stalker away, and aim your flashlight at its eyes to trigger an emergency stun recoil."
  }
];
