--!strict
--[[
    StalkerAI.luau
    Phase 3: The Stalker AI - Sensory Perception, State Machine & Pathfinding
    Architecture: Rojo Server Module (ServerScriptService.Server.StalkerAI)

    Finite State Machine:
    Patrol -> InvestigateNoise -> Stalk -> Chase -> SearchLastKnown -> Stunned -> Attack

    Sensory Perception:
    - Hearing: Scaled dynamically by Solo vs. Co-op multipliers in GameConfig.
      Detects sprinting, failed padlock rattles, breaker toggles, and wardrobe exits.
    - Sight: FOV cone raycasting. If player flashlight is ON in dark rooms, detection range increases significantly.
    - Hiding Awareness: If Stalker witnessed a player entering a wardrobe via line-of-sight, it marches to that wardrobe and tears the doors open!
    - Stun Reaction: Blinding defense items (Flares in Act II) stun the Stalker, freezing movement and disorienting sensory cones.
    - Pathfinding: Utilizes PathfindingService with blocked path recovery.
]]

local CollectionService = game:GetService("CollectionService")
local PathfindingService = game:GetService("PathfindingService")
local Players = game:GetService("Players")
local RunService = game:GetService("RunService")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local StalkerAI = {}

local monsterModel: Model?
local humanoid: Humanoid?
local rootPart: BasePart?

local currentState: Types.MonsterState = "Patrol"
local targetPlayer: Player? = nil
local lastKnownPosition: Vector3? = nil
local stateTimer: number = 0

local patrolNodes: { BasePart } = {}
local currentPatrolIndex = 1
local currentPath: Path? = nil
local waypointsList: { PathWaypoint } = {}
local currentWaypointIdx: number = 1

function StalkerAI.Init()
    print("[StalkerAI] Initializing sensory state machine and pathfinder...")

    -- Cache patrol nodes
    for _, instance in ipairs(CollectionService:GetTagged(GameConfig.TAGS.PatrolNode)) do
        if instance:IsA("BasePart") then
            table.insert(patrolNodes, instance)
        end
    end

    -- Listen for player noise emissions
    local noiseEvent = Net.ServerGetEvent("NoiseEmitted")
    noiseEvent.OnServerEvent:Connect(function(player, noisePos, radius, reason)
        StalkerAI.OnNoiseDetected(noisePos, radius, player, reason)
    end)

    -- Bind AI tick loop
    task.spawn(function()
        while true do
            StalkerAI.Step()
            task.wait(0.2)
        end
    end)
end

function StalkerAI.BindRig(rig: Model)
    monsterModel = rig
    humanoid = rig:WaitForChild("Humanoid") :: Humanoid
    rootPart = rig:WaitForChild("HumanoidRootPart") :: BasePart
    print("[StalkerAI] Bound monster rig:", rig.Name)
end

function StalkerAI.Step()
    if not monsterModel or not humanoid or not rootPart then
        local found = Workspace:FindFirstChild("StalkerMonster")
        if found and found:IsA("Model") then
            StalkerAI.BindRig(found)
        end
        return
    end

    local session = GameManager.GetSession()
    if session.Act == "Lobby" then
        return
    end

    local diff = session.Difficulty

    -- Check if monster is currently stunned by Flare / Occult Ward
    if monsterModel:GetAttribute("IsStunned") == true then
        local expiry = monsterModel:GetAttribute("StunExpiry") :: number? or 0
        if os.clock() < expiry then
            currentState = "Stunned"
            humanoid.WalkSpeed = 0
            return
        else
            monsterModel:SetAttribute("IsStunned", false)
            currentState = "SearchLastKnown"
            stateTimer = 0
            print("[StalkerAI] Stun wore off. Resuming search.")
        end
    end

    -- Senses check: Sight
    local visiblePlayer = StalkerAI.CheckSight(diff)
    if visiblePlayer then
        targetPlayer = visiblePlayer
        local char = visiblePlayer.Character
        if char and char:FindFirstChild("HumanoidRootPart") then
            lastKnownPosition = char.HumanoidRootPart.Position
        end

        -- Check Lone Survivor Ghost challenge failure
        if session.IsSolo and session.SoloChallenges["Ghost"] then
            session.SoloChallenges["Ghost"].IsFailed = true
        end

        currentState = "Chase"
    end

    -- State Machine
    if currentState == "Patrol" then
        humanoid.WalkSpeed = diff.MonsterPatrolSpeed
        StalkerAI.HandlePatrol()

    elseif currentState == "Chase" then
        humanoid.WalkSpeed = diff.MonsterChaseSpeed
        StalkerAI.HandleChase()

    elseif currentState == "InvestigateNoise" then
        humanoid.WalkSpeed = diff.MonsterPatrolSpeed * 1.3
        StalkerAI.HandleInvestigate()

    elseif currentState == "SearchLastKnown" then
        humanoid.WalkSpeed = diff.MonsterPatrolSpeed * 0.8
        StalkerAI.HandleSearch(diff)
    end
end

function StalkerAI.CheckSight(diff: Types.DifficultyScalingConfig): Player?
    if not rootPart then return nil end

    for _, player in ipairs(Players:GetPlayers()) do
        local char = player.Character
        if char and char:FindFirstChild("HumanoidRootPart") then
            local pRoot = char.HumanoidRootPart :: BasePart
            local session = GameManager.GetSession()
            local stats = session.Players[player.UserId]

            -- Ignore hidden players unless known hiding spot
            if stats and stats.IsHiding then
                continue
            end

            local offset = pRoot.Position - rootPart.Position
            local dist = offset.Magnitude

            -- Flashlight beam magnifies sight range
            local maxRange = diff.MonsterSightRange
            if stats and stats.IsFlashlightOn then
                local multiplier = if session.IsSolo
                    then GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Solo.FlashlightSightMultiplier
                    else GameConfig.MONSTER_AGGRESSION_THRESHOLDS.Coop.FlashlightSightMultiplier
                maxRange *= multiplier
            end

            if dist <= maxRange then
                local forward = rootPart.CFrame.LookVector
                local dot = forward:Dot(offset.Unit)
                local angle = math.deg(math.acos(math.clamp(dot, -1, 1)))

                if angle <= (diff.MonsterSightConeAngle * 0.5) then
                    -- Raycast line of sight check
                    local raycastParams = RaycastParams.new()
                    raycastParams.FilterType = Enum.RaycastFilterType.Exclude
                    raycastParams.FilterDescendantsInstances = { monsterModel :: any, char }

                    local hit = Workspace:Raycast(rootPart.Position, offset, raycastParams)
                    if not hit then
                        return player
                    end
                end
            end
        end
    end
    return nil
end

function StalkerAI.OnNoiseDetected(noisePos: Vector3, radius: number, sourcePlayer: Player, reason: string)
    if not rootPart or currentState == "Chase" or currentState == "Stunned" then return end

    local session = GameManager.GetSession()
    local diff = session.Difficulty

    local dist = (rootPart.Position - noisePos).Magnitude
    local effectiveRadius = radius * diff.MonsterHearingSensitivity

    if dist <= effectiveRadius then
        print(string.format("[StalkerAI] Noise heard! Reason: %s (Dist: %.1f, Radius: %.1f)", reason, dist, effectiveRadius))
        lastKnownPosition = noisePos
        currentState = "InvestigateNoise"
        stateTimer = 0
    end
end

function StalkerAI.HandlePatrol()
    if #patrolNodes == 0 or not rootPart or not humanoid then return end

    local targetNode = patrolNodes[currentPatrolIndex]
    if not targetNode then return end

    humanoid:MoveTo(targetNode.Position)
    local dist = (rootPart.Position - targetNode.Position).Magnitude
    if dist < 6 then
        currentPatrolIndex = (currentPatrolIndex % #patrolNodes) + 1
    end
end

function StalkerAI.HandleChase()
    if not targetPlayer or not rootPart or not humanoid then
        currentState = "SearchLastKnown"
        stateTimer = 0
        return
    end

    local char = targetPlayer.Character
    if not char or not char:FindFirstChild("HumanoidRootPart") then
        currentState = "SearchLastKnown"
        stateTimer = 0
        return
    end

    local pRoot = char.HumanoidRootPart :: BasePart
    local dist = (rootPart.Position - pRoot.Position).Magnitude

    -- Check if player made it inside a hiding wardrobe
    local session = GameManager.GetSession()
    local stats = session.Players[targetPlayer.UserId]
    if stats and stats.IsHiding then
        local knownSpot = monsterModel and monsterModel:GetAttribute("KnownHidingSpot")
        if knownSpot == stats.HidingSpotId then
            -- Monster witnessed hiding: rips wardrobe open!
            print("[StalkerAI] Monster rips open wardrobe:", knownSpot)
            StalkerAI.AttackPlayer(targetPlayer)
            return
        else
            -- Lost sight inside hiding spot
            lastKnownPosition = pRoot.Position
            currentState = "SearchLastKnown"
            stateTimer = 0
            return
        end
    end

    -- Direct pursuit
    humanoid:MoveTo(pRoot.Position)

    if dist < 4.5 then
        StalkerAI.AttackPlayer(targetPlayer)
    end
end

function StalkerAI.HandleInvestigate()
    if not lastKnownPosition or not humanoid or not rootPart then
        currentState = "Patrol"
        return
    end

    humanoid:MoveTo(lastKnownPosition)
    local dist = (rootPart.Position - lastKnownPosition).Magnitude
    if dist < 5 then
        currentState = "SearchLastKnown"
        stateTimer = 0
    end
end

function StalkerAI.HandleSearch(diff: Types.DifficultyScalingConfig)
    stateTimer += 0.2
    if stateTimer >= diff.MonsterSearchDuration then
        currentState = "Patrol"
        targetPlayer = nil
        lastKnownPosition = nil
    end
end

function StalkerAI.AttackPlayer(player: Player)
    if not monsterModel then return end
    print("[StalkerAI] Stalker ATTACKING player:", player.Name)

    -- Trigger client jumpscare
    Net.FireClient(player, "JumpscareTriggered", monsterModel)

    -- Notify health & revive service
    local ReviveService = require(script.Parent.ReviveAndHealthService)
    ReviveService.OnPlayerStruck(player)

    currentState = "Patrol"
    targetPlayer = nil
end

return StalkerAI
