--!strict
--[[
    init.server.luau
    Master server bootstrap for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Entrypoint (ServerScriptService.Server.init)

    Orchestrates all server-authoritative subsystems in strict dependency order:
    1. GameManager & Procedural Greybox Builder
    2. Inventory & Pickup Server
    3. Wardrobe Hiding System
    4. Stalker AI Sensory FSM
    5. Puzzle Validation Service
    6. Revive & Health Service
]]

print("==================================================")
print(" CRAWLSPACE: Appalachian Gothic Horror [SERVER]   ")
print("==================================================")

local GameManager = require(script.GameManager)
local InventoryServer = require(script.InventoryServer)
local HidingSystem = require(script.HidingSystem)
local StalkerAI = require(script.StalkerAI)
local PuzzleService = require(script.PuzzleService)
local ReviveAndHealthService = require(script.ReviveAndHealthService)
local HorrorPropKit = require(script.WorldArt.HorrorPropKit)
local WorldFramingAndTrim = require(script.WorldArt.WorldFramingAndTrim)
local NoiseBus = require(script.Gameplay.NoiseBus)
local ObjectiveTracker = require(script.Gameplay.ObjectiveTracker)
local HuntDirector = require(script.Gameplay.HuntDirector)
local PlayerDataService = require(script.Meta.PlayerDataService)
local LeaderboardAndQuestService = require(script.Meta.LeaderboardAndQuestService)

-- 1. Initialize GameManager (spawns greybox maps & pods)
GameManager.Init()
HorrorPropKit.Init()
HorrorPropKit.DecorateWorkspace()
WorldFramingAndTrim.Init()
WorldFramingAndTrim.BuildFraming()

-- 2. Initialize authoritarians
InventoryServer.Init()
HidingSystem.Init()
PuzzleService.Init()
ReviveAndHealthService.Init()
NoiseBus.Init()
ObjectiveTracker.Init(1)
HuntDirector.Init()
StalkerAI.Init()

-- 3. Initialize persistence, leaderboards, and daily quests
PlayerDataService.Init()
LeaderboardAndQuestService.Init()

print("[init.server] All server subsystems operational.")
print("  ✓ Procedural Greybox Map (Lobby, Act I Estate, Act II Crypt)")
print("  ✓ Procedural Stalker Rig + FSM (Patrol, Senses, Chase, Hiding Awareness)")
print("  ✓ Network Remotes & Safe House Queue Pods")
print("  ✓ Dynamic Solo Scaling & Lone Survivor Challenge Tracker")
print("==================================================")
