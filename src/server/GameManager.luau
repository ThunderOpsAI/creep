--!strict
--[[
    GameManager.luau
    Phase 1: Session Management, Pod Queues & Dynamic Difficulty Scaling
    Authoritative server loop for CRAWLSPACE: Appalachian Gothic Horror.
    Architecture: Rojo Server Module (ServerScriptService.Server.GameManager)

    Handles:
    - Lobby Pod touch detection & countdowns (1-4 Co-op Pod vs. Solo Challenge Pod)
    - Studio Local-Test Mode (seamless local transition without TeleportService errors)
    - Dynamic Solo scaling vs. Co-op party scaling using GameConfig.CalculateDifficulty
    - Lone Survivor Challenge initialization and tracking
    - Act transitions (Lobby -> Act I Appalachian Estate -> Act II Gothic Crypt -> Victory)
    - Dynamic randomized 4-digit padlock code generation and lore note injection
]]

local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local ProceduralGreyboxBuilder = require(script.Parent.ProceduralGreyboxBuilder)

local GameManager = {}

local initialDifficulty = GameConfig.CalculateDifficulty(1, false)

local currentSession: Types.GameState = {
    SessionId = "SESSION_" .. tostring(os.time()),
    Act = "Lobby",
    PlayerMode = "Coop",
    PlayerCount = 0,
    IsSolo = false,
    StartTime = 0,
    ElapsedTime = 0,
    Difficulty = initialDifficulty,
    Players = {},
    DownedPlayerCount = 0,
    FusesCollected = 0,
    FusesRequired = 3,
    IsGeneratorRestored = false,
    PadlockCode = "1974",
    IsPadlockUnlocked = false,
    SealsBroken = 0,
    SealsRequired = 4,
    IsGateUnlocked = false,
    MineGeneratorsCharged = 0,
    MineGeneratorsRequired = 3,
    SoloChallenges = {},
    Stats = {
        TotalDamageTaken = 0,
        TotalHidingCount = 0,
        BatteryConsumed = 0,
        ChasesSurvived = 0,
        StunsLanded = 0,
        DownedEventsCount = 0,
        SuccessfulRevivesCount = 0,
    },
}

local coopQueue: { [Player]: boolean } = {}
local soloQueue: { [Player]: boolean } = {}
local isCountdownActive = false
local countdownTime = 0

-- Generate randomized 4-digit padlock code
local function generatePadlockCode(): string
    local d1 = math.random(1, 9)
    local d2 = math.random(0, 9)
    local d3 = math.random(0, 9)
    local d4 = math.random(0, 9)
    return string.format("%d%d%d%d", d1, d2, d3, d4)
end

function GameManager.Init()
    print("[GameManager] Bootstrapping CRAWLSPACE backend systems...")

    -- Build Greybox environment
    local lobby = ProceduralGreyboxBuilder.BuildLobby()
    local act1 = ProceduralGreyboxBuilder.BuildAct1()
    ProceduralGreyboxBuilder.BuildAct2()
    ProceduralGreyboxBuilder.BuildAct3()
    ProceduralGreyboxBuilder.BuildStalkerRig()
    ProceduralGreyboxBuilder.BuildGhostRig()

    -- Generate Padlock Code
    currentSession.PadlockCode = generatePadlockCode()
    local p1 = string.sub(currentSession.PadlockCode, 1, 2)
    local p2 = string.sub(currentSession.PadlockCode, 3, 4)

    -- Inject code into Lore Notes
    local noteDining = act1:FindFirstChild("Note_Dining")
    if noteDining then
        local text = noteDining:GetAttribute("NoteText") :: string
        noteDining:SetAttribute("NoteText", string.gsub(text, "%[CODE_P1%]", p1))
    end
    local noteAttic = act1:FindFirstChild("Note_Attic")
    if noteAttic then
        local text = noteAttic:GetAttribute("NoteText") :: string
        noteAttic:SetAttribute("NoteText", string.gsub(text, "%[CODE_P2%]", p2))
    end

    -- Hook up Pod Proximity + Touch detection
    local coopPod = lobby:FindFirstChild("CoopQueuePod") :: BasePart?
    local soloPod = lobby:FindFirstChild("SoloQueuePod") :: BasePart?

    if coopPod then
        local coopPrompt = Instance.new("ProximityPrompt")
        coopPrompt.ActionText = "Enter Co-op"
        coopPrompt.ObjectText = "Co-op Queue Pod"
        coopPrompt.KeyboardKeyCode = Enum.KeyCode.E
        coopPrompt.MaxActivationDistance = 12
        coopPrompt.RequiresLineOfSight = false
        coopPrompt.Parent = coopPod
        coopPrompt.Triggered:Connect(function(player)
            if currentSession.Act == "Lobby" and not coopQueue[player] then
                coopQueue[player] = true
                GameManager.OnQueueUpdated("Coop")
            end
        end)
    end

    if soloPod then
        local soloPrompt = Instance.new("ProximityPrompt")
        soloPrompt.ActionText = "Enter Solo"
        soloPrompt.ObjectText = "Solo Queue Pod"
        soloPrompt.KeyboardKeyCode = Enum.KeyCode.E
        soloPrompt.MaxActivationDistance = 12
        soloPrompt.RequiresLineOfSight = false
        soloPrompt.Parent = soloPod
        soloPrompt.Triggered:Connect(function(player)
            if currentSession.Act == "Lobby" and not soloQueue[player] then
                soloQueue[player] = true
                GameManager.OnQueueUpdated("Solo")
            end
        end)
    end

    -- Reliable spatial pod zone check in Heartbeat (replaces flaky Touched/TouchEnded)
    local podCheckAccum = 0
    RunService.Heartbeat:Connect(function(dt)
        if currentSession.Act ~= "Lobby" then
            return
        end
        podCheckAccum += dt
        if podCheckAccum < 0.2 then
            return
        end
        podCheckAccum = 0

        for _, player in ipairs(Players:GetPlayers()) do
            local char = player.Character
            local hrp = if char then char:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
            if hrp then
                if coopPod then
                    local inCoop = (hrp.Position - coopPod.Position).Magnitude <= 8.0
                    if inCoop and not coopQueue[player] then
                        coopQueue[player] = true
                        GameManager.OnQueueUpdated("Coop")
                    elseif not inCoop and coopQueue[player] and not isCountdownActive then
                        coopQueue[player] = nil
                        GameManager.OnQueueUpdated("Coop")
                    end
                end
                if soloPod then
                    local inSolo = (hrp.Position - soloPod.Position).Magnitude <= 6.5
                    if inSolo and not soloQueue[player] then
                        soloQueue[player] = true
                        GameManager.OnQueueUpdated("Solo")
                    elseif not inSolo and soloQueue[player] and not isCountdownActive then
                        soloQueue[player] = nil
                        GameManager.OnQueueUpdated("Solo")
                    end
                end
            end
        end
    end)

    -- Player joined setup
    Players.PlayerAdded:Connect(function(player)
        GameManager.OnPlayerAdded(player)
    end)
    Players.PlayerRemoving:Connect(function(player)
        GameManager.OnPlayerRemoving(player)
    end)

    for _, p in ipairs(Players:GetPlayers()) do
        GameManager.OnPlayerAdded(p)
    end

    -- Heartbeat timer
    RunService.Heartbeat:Connect(function(dt)
        if currentSession.Act ~= "Lobby" then
            currentSession.ElapsedTime += dt
        end
    end)

    -- Padlock & Crouch events
    local toggleCrouchEvent = Net.ServerGetEvent("ToggleCrouch")
    toggleCrouchEvent.OnServerEvent:Connect(function(player, isCrouching)
        local stats = currentSession.Players[player.UserId]
        if stats then
            stats.IsCrouching = isCrouching
        end
    end)

    -- Checkpoint Save / Load remotes
    local saveCheckpointEvent = Net.ServerGetEvent("SaveCheckpoint")
    saveCheckpointEvent.OnServerEvent:Connect(function(player)
        local stats = currentSession.Players[player.UserId]
        if stats then
            GameManager.SaveCheckpoint(player, {
                Act = currentSession.Act,
                Health = stats.Health,
                Sanity = stats.Sanity,
                Battery = stats.Battery,
                Stamina = stats.Stamina,
            })
        end
    end)

    local loadCheckpointFunc = Net.ServerGetFunction("LoadCheckpoint")
    loadCheckpointFunc.OnServerInvoke = function(player)
        local data, err = GameManager.LoadCheckpoint(player)
        return { data = data, error = err }
    end

    -- Return to Lobby from Victory / Game Over screen
    local returnToLobbyEvent = Net.ServerGetEvent("ReturnToLobby")
    returnToLobbyEvent.OnServerEvent:Connect(function()
        GameManager.ResetToLobby()
    end)

    print("[GameManager] Initialization complete. Code generated:", currentSession.PadlockCode)
end

function GameManager.OnPlayerAdded(player: Player)
    local stats: Types.PlayerStats = {
        UserId = player.UserId,
        Health = 100,
        MaxHealth = 100,
        Stamina = GameConfig.PLAYER.STAMINA_MAX,
        MaxStamina = GameConfig.PLAYER.STAMINA_MAX,
        Sanity = GameConfig.PLAYER.SANITY_MAX,
        MaxSanity = GameConfig.PLAYER.SANITY_MAX,
        Battery = GameConfig.PLAYER.BATTERY_MAX,
        MaxBattery = GameConfig.PLAYER.BATTERY_MAX,
        IsFlashlightOn = false,
        IsSprinting = false,
        IsCrouching = false,
        IsHiding = false,
        HidingSpotId = nil,
        IsDowned = false,
        DownedTimer = 0,
        Inventory = {},
        EquippedSlot = 1,
        AdrenalineChargesRemaining = 1,
        EquippedPerk = "None",
        IsWounded = false,
        IsHoldingBreath = false,
        Oxygen = 100,
    }
    currentSession.Players[player.UserId] = stats
    currentSession.PlayerCount = #Players:GetPlayers()

    local function placeInLobby(character: Model)
        if currentSession.Act ~= "Lobby" then
            return
        end
        local hrp = character:WaitForChild("HumanoidRootPart", 5) :: BasePart?
        if hrp then
            task.wait(0.05)
            hrp.AssemblyLinearVelocity = Vector3.zero
            hrp.CFrame = CFrame.new(0, 5, 15)
        end
    end

    player.CharacterAdded:Connect(placeInLobby)
    if player.Character then
        task.spawn(placeInLobby, player.Character)
    end
end

function GameManager.OnPlayerRemoving(player: Player)
    currentSession.Players[player.UserId] = nil
    coopQueue[player] = nil
    soloQueue[player] = nil
    currentSession.PlayerCount = #Players:GetPlayers()
end

function GameManager.OnQueueUpdated(queueType: "Coop" | "Solo")
    local count = 0
    local targetQueue = if queueType == "Coop" then coopQueue else soloQueue
    for _ in pairs(targetQueue) do
        count += 1
    end

    local lobby = Workspace:FindFirstChild("SafeHouseLobby")
    if not lobby then return end

    if queueType == "Coop" then
        local pod = lobby:FindFirstChild("CoopQueuePod")
        if pod then
            local billboard = pod:FindFirstChild("StatusGui")
            if billboard then
                local label = billboard:FindFirstChild("Text") :: TextLabel?
                if label then
                    label.Text = string.format("CO-OP SURVIVAL (1-4)\nQueued [%d/4]", count)
                end
            end
        end
        if count >= 1 and not isCountdownActive then
            GameManager.StartPodCountdown(queueType, GameConfig.COOP_POD_COUNTDOWN_SECONDS)
        end
    else
        local pod = lobby:FindFirstChild("SoloQueuePod")
        if pod then
            local billboard = pod:FindFirstChild("StatusGui")
            if billboard then
                local label = billboard:FindFirstChild("Text") :: TextLabel?
                if label then
                    label.Text = string.format("SOLO CHALLENGE\nQueued [%d/1]", count)
                end
            end
        end
        if count >= 1 and not isCountdownActive then
            GameManager.StartPodCountdown(queueType, GameConfig.SOLO_POD_COUNTDOWN_SECONDS)
        end
    end
end

function GameManager.StartPodCountdown(queueType: "Coop" | "Solo", seconds: number)
    isCountdownActive = true
    countdownTime = seconds
    task.spawn(function()
        while countdownTime > 0 do
            local lobby = Workspace:FindFirstChild("SafeHouseLobby")
            if lobby then
                local podName = if queueType == "Coop" then "CoopQueuePod" else "SoloQueuePod"
                local pod = lobby:FindFirstChild(podName)
                if pod then
                    local billboard = pod:FindFirstChild("StatusGui")
                    local label = if billboard then billboard:FindFirstChild("Text") :: TextLabel? else nil
                    if label then
                        label.Text = string.format("%s\nLaunching in %ds...", if queueType == "Coop" then "CO-OP SURVIVAL" else "SOLO CHALLENGE", countdownTime)
                    end
                end
            end
            task.wait(1)
            countdownTime -= 1
        end
        isCountdownActive = false
        GameManager.LaunchGame(queueType)
    end)
end

function GameManager.LaunchGame(queueType: "Coop" | "Solo")
    local isSolo = (queueType == "Solo")
    local activePlayers = if isSolo then 1 else math.max(1, #Players:GetPlayers())
    
    currentSession.IsSolo = isSolo
    currentSession.PlayerMode = if isSolo then "Solo" else "Coop"
    currentSession.Act = "Act1_Appalachian"
    currentSession.StartTime = os.time()
    currentSession.ElapsedTime = 0

    -- Dynamic Difficulty Scaling calculation
    local diff = GameConfig.CalculateDifficulty(activePlayers, isSolo)
    currentSession.Difficulty = diff
    currentSession.FusesRequired = diff.FusesRequired
    currentSession.SealsRequired = diff.SealsRequired

    if isSolo then
        currentSession.SoloChallenges = GameConfig.GetInitialSoloChallenges()
        print(string.format("[GameManager] Solo mode launched! Fuses: %d, Seals: %d, Hearing: %.2f", diff.FusesRequired, diff.SealsRequired, diff.MonsterHearingSensitivity))
    else
        currentSession.SoloChallenges = {}
        print(string.format("[GameManager] Co-op mode launched for %d players! Fuses: %d, Seals: %d, ChaseSpeed: %.1f", activePlayers, diff.FusesRequired, diff.SealsRequired, diff.MonsterChaseSpeed))
    end

    -- Teleport / Local Transition to Act spawn (Act 1 Porch or resumed Act 2 Crypt)
    local act1SpawnPosition = Vector3.new(0, 4, 155)
    local act2SpawnPosition = Vector3.new(0, -46, 395)
    for _, player in ipairs(Players:GetPlayers()) do
        local saved, _ = GameManager.LoadCheckpoint(player)
        local stats = currentSession.Players[player.UserId]
        local spawnPos = act1SpawnPosition
        if saved and stats then
            stats.Health = saved.Health or stats.Health
            stats.Sanity = saved.Sanity or stats.Sanity
            stats.Battery = saved.Battery or stats.Battery
            stats.Stamina = saved.Stamina or stats.Stamina
            if saved.Act then
                currentSession.Act = saved.Act
                if saved.Act == "Act2_Gothic" then
                    spawnPos = act2SpawnPosition
                end
            end
        end

        local character = player.Character
        if character and character:FindFirstChild("HumanoidRootPart") then
            local hrp = character.HumanoidRootPart :: BasePart
            hrp.CFrame = CFrame.new(spawnPos)
        end

        if stats then
            GameManager.SaveCheckpoint(player, {
                Act = currentSession.Act,
                Health = stats.Health,
                Sanity = stats.Sanity,
                Battery = stats.Battery,
                Stamina = stats.Stamina,
            })
        end
    end

    -- Relocate Stalker & Ghost AI to active Act
    local StalkerAI = require(script.Parent.StalkerAI)
    StalkerAI.OnActChanged(currentSession.Act)

    -- Broadcast session state sync
    Net.FireAllClients("GameStateSync", currentSession)
end

function GameManager.TransitionToAct(newAct: Types.LevelAct)
    currentSession.Act = newAct
    local StalkerAI = require(script.Parent.StalkerAI)
    StalkerAI.OnActChanged(newAct)

    for _, player in ipairs(Players:GetPlayers()) do
        local stats = currentSession.Players[player.UserId]
        if stats then
            GameManager.SaveCheckpoint(player, {
                Act = newAct,
                Health = stats.Health,
                Sanity = stats.Sanity,
                Battery = stats.Battery,
                Stamina = stats.Stamina,
            })
        end
    end
    Net.FireAllClients("GameStateSync", currentSession)
end

function GameManager.ResetToLobby()
    currentSession.Act = "Lobby"
    currentSession.ElapsedTime = 0
    currentSession.FusesCollected = 0
    currentSession.IsGeneratorRestored = false
    currentSession.IsPadlockUnlocked = false
    currentSession.SealsBroken = 0
    currentSession.IsGateUnlocked = false
    currentSession.MineGeneratorsCharged = 0
    coopQueue = {}
    soloQueue = {}

    for _, player in ipairs(Players:GetPlayers()) do
        local stats = currentSession.Players[player.UserId]
        if stats then
            stats.Health = stats.MaxHealth
            stats.Sanity = stats.MaxSanity
            stats.Battery = stats.MaxBattery
            stats.Stamina = stats.MaxStamina
            stats.IsDowned = false
            stats.IsHiding = false
        end
        local char = player.Character
        local hrp = if char then char:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
        if hrp then
            hrp.CFrame = CFrame.new(0, 5, 15)
        end
    end

    local StalkerAI = require(script.Parent.StalkerAI)
    StalkerAI.OnActChanged("Lobby")
    Net.FireAllClients("GameStateSync", currentSession)
end

function GameManager.GetSession(): Types.GameState
    return currentSession
end

local DataStoreService = game:GetService("DataStoreService")
local CHECKPOINT_STORE_NAME = "CrawlspaceCheckpoints_v1"

function GameManager.SaveCheckpoint(player: Player, checkpointData: { [string]: any }): (boolean, string?)
    local ok, err = pcall(function()
        local store = DataStoreService:GetDataStore(CHECKPOINT_STORE_NAME)
        store:SetAsync("player_" .. tostring(player.UserId), checkpointData)
    end)
    if not ok then
        return false, tostring(err)
    end
    return true, nil
end

function GameManager.LoadCheckpoint(player: Player): ({ [string]: any }?, string?)
    local result: { [string]: any }? = nil
    local ok, err = pcall(function()
        local store = DataStoreService:GetDataStore(CHECKPOINT_STORE_NAME)
        result = store:GetAsync("player_" .. tostring(player.UserId))
    end)
    if not ok then
        return nil, tostring(err)
    end
    return result, nil
end

return GameManager
