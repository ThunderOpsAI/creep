--!strict
--[[
    StalkerAI.luau
    Phase 3 & 5: The Stalker AI - Sensory Perception, State Machine & Pathfinding
    Architecture: Rojo Server Module (ServerScriptService.Server.StalkerAI)

    Finite State Machine:
    Patrol -> InvestigateNoise -> Stalk -> Chase -> SearchLastKnown -> Stunned -> Attack

    Sensory Perception & Pacing:
    - Stage 1 (Haunting / Stalking): First 45s of Act I or until first Fuse collected.
      Stalker stalks from distance without lethal chase unless provoked at point-blank (< 8 studs).
    - Stage 2 (Active Hunt): Full aggressive patrol, hearing-driven pursuit, and lethal chase.
    - Flashlight Eye-Blinding Stun: If a survivor points their flashlight directly at the Stalker's head
      within 25 studs for 1.2s, the Stalker screams and is stunned for 4.5s (7.5s in Solo).
    - Hearing: Scaled dynamically by Solo vs. Co-op multipliers in GameConfig.
      Detects sprinting, failed padlock rattles, breaker toggles, and wardrobe exits.
    - Sight: FOV cone raycasting. Flashlight beam magnifies sight range.
    - Hiding Awareness: If Stalker witnessed a player entering a wardrobe via line-of-sight, it marches to that wardrobe and tears the doors open!
    - Stun Reaction: Blinding defense items (Flares in Act II) stun the Stalker, freezing movement.
]]

local CollectionService = game:GetService("CollectionService")
local Players = game:GetService("Players")
local Workspace = game:GetService("Workspace")

local Types = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Types") :: ModuleScript)
local GameConfig = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("GameConfig") :: ModuleScript)
local Net = require(game:GetService("ReplicatedStorage"):WaitForChild("Shared"):WaitForChild("Net") :: ModuleScript)
local GameManager = require(script.Parent.GameManager)

local StalkerAI = {}

local monsterModel: Model?
local humanoid: Humanoid?
local rootPart: BasePart?
local ghostModel: Model?
local ghostRoot: BasePart?
local ghostAlertPosition: Vector3? = nil
local ghostBanishedUntil: number = 0
local ghostDrainCooldown: { [number]: number } = {}

local ACT_MONSTER_SPAWNS: { [string]: Vector3 } = {
    Act1_Appalachian = Vector3.new(0, 5, 226),
    Act2_Gothic = Vector3.new(0, -45, 450),
    Act3_AbyssalMine = Vector3.new(0, -95, 750),
}

local currentState: Types.MonsterState = "Patrol"
local targetPlayer: Player? = nil
local lastKnownPosition: Vector3? = nil
local stateTimer: number = 0

-- Pacing & Staged Hunt
local currentStage: number = 1
local stageTimer: number = 0
local flashlightFocusTimers: { [number]: number } = {}

local patrolNodes: { BasePart } = {}
local currentPatrolIndex = 1

-- Advanced AI State variables
local isFakeDeparting = false
local fakeDepartTimer = 0
local doorBashTimer = 0
local doorPeekTimer = 0
local lastMimicTime = 0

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

    -- Camera Flash [Q] banishes Ghost Wraith & stuns nearby Stalker
    local cameraFlashEvent = Net.ServerGetEvent("CameraFlash")
    cameraFlashEvent.OnServerEvent:Connect(function(player)
        local char = player.Character
        local pRoot = if char then char:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
        if not pRoot then return end
        if ghostRoot and (ghostRoot.Position - pRoot.Position).Magnitude <= 35 then
            StalkerAI.BanishGhost(12.0)
        end
        if rootPart and monsterModel and (rootPart.Position - pRoot.Position).Magnitude <= 28 then
            monsterModel:SetAttribute("IsStunned", true)
            monsterModel:SetAttribute("StunExpiry", os.clock() + 4.0)
            currentState = "Stunned"
        end
    end)

    -- Bind AI tick loop (5Hz tick)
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

function StalkerAI.OnActChanged(act: Types.LevelAct)
    -- Filter patrol nodes to the active Act
    table.clear(patrolNodes)
    for _, instance in ipairs(CollectionService:GetTagged(GameConfig.TAGS.PatrolNode)) do
        if instance:IsA("BasePart") then
            local nodeAct = instance:GetAttribute("Act")
            if nodeAct == act or (nodeAct == nil and act == "Act1_Appalachian") then
                table.insert(patrolNodes, instance)
            end
        end
    end
    currentPatrolIndex = 1
    currentState = "Patrol"
    targetPlayer = nil
    lastKnownPosition = nil
    stageTimer = 0
    currentStage = if act == "Act1_Appalachian" then 1 else 2

    local spawnPos = ACT_MONSTER_SPAWNS[act]
    if spawnPos then
        if not monsterModel then
            local found = Workspace:FindFirstChild("StalkerMonster")
            if found and found:IsA("Model") then
                StalkerAI.BindRig(found)
            end
        end
        if rootPart then
            rootPart.CFrame = CFrame.new(spawnPos)
        end
        if not ghostModel then
            local foundGhost = Workspace:FindFirstChild("GhostMonster")
            if foundGhost and foundGhost:IsA("Model") then
                ghostModel = foundGhost
                ghostRoot = foundGhost:FindFirstChild("HumanoidRootPart") :: BasePart?
            end
        end
        if ghostRoot then
            ghostRoot.CFrame = CFrame.new(spawnPos + Vector3.new(12, 3, 10))
        end
        print(string.format("[StalkerAI] Relocated Stalker & Ghost to %s (%d patrol nodes)", act, #patrolNodes))
    end
end

function StalkerAI.BanishGhost(duration: number)
    ghostBanishedUntil = os.clock() + duration
    if ghostModel then
        ghostModel:SetAttribute("BanishedUntil", ghostBanishedUntil)
        for _, desc in ipairs(ghostModel:GetDescendants()) do
            if desc:IsA("BasePart") then
                desc.Transparency = 1
            elseif desc:IsA("PointLight") then
                desc.Enabled = false
            end
        end
    end
    print(string.format("[StalkerAI] Ghost Wraith BANISHED for %.1fs!", duration))
end

function StalkerAI.StepGhost(session: Types.GameState)
    if not ghostModel or not ghostRoot then
        local found = Workspace:FindFirstChild("GhostMonster")
        if found and found:IsA("Model") then
            ghostModel = found
            ghostRoot = found:FindFirstChild("HumanoidRootPart") :: BasePart?
        end
        return
    end

    if os.clock() < ghostBanishedUntil then
        return
    else
        -- Restore spectral visibility after banishment expires
        if ghostRoot.Transparency >= 0.99 then
            ghostRoot.Transparency = 0.55
            local head = ghostModel:FindFirstChild("Head")
            if head and head:IsA("BasePart") then head.Transparency = 0.4 end
            local glow = ghostRoot:FindFirstChildOfClass("PointLight")
            if glow then glow.Enabled = true end
        end
    end

    -- Check direct flashlight beam banishment
    for _, player in ipairs(Players:GetPlayers()) do
        local stats = session.Players[player.UserId]
        local char = player.Character
        if stats and stats.IsFlashlightOn and char and char:FindFirstChild("Head") then
            local pHead = char.Head :: BasePart
            local offset = ghostRoot.Position - pHead.Position
            if offset.Magnitude <= 26 and pHead.CFrame.LookVector:Dot(offset.Unit) > 0.90 then
                StalkerAI.BanishGhost(12.0)
                return
            end
        end
    end

    -- Target player with lowest sanity (< 60) or move toward recent noise
    local huntedPos: Vector3? = ghostAlertPosition
    local huntedPlayer: Player? = nil
    local lowestSanity = 60

    for _, player in ipairs(Players:GetPlayers()) do
        local stats = session.Players[player.UserId]
        local char = player.Character
        local pRoot = if char then char:FindFirstChild("HumanoidRootPart") :: BasePart? else nil
        if stats and pRoot and not stats.IsDowned and stats.Sanity < lowestSanity then
            lowestSanity = stats.Sanity
            huntedPos = pRoot.Position + Vector3.new(0, 2, 0)
            huntedPlayer = player
        end
    end

    if huntedPos then
        local delta = huntedPos - ghostRoot.Position
        local dist = delta.Magnitude
        if dist > 2.5 then
            -- Phases directly through closed doors/walls
            local stepDist = math.min(dist, 2.2)
            local nextPos = ghostRoot.Position + delta.Unit * stepDist
            ghostRoot.CFrame = CFrame.lookAt(nextPos, huntedPos)
        elseif ghostAlertPosition and not huntedPlayer then
            ghostAlertPosition = nil
        end

        -- Drain sanity & health at close range
        if huntedPlayer and dist <= 6.5 then
            local lastDrain = ghostDrainCooldown[huntedPlayer.UserId] or 0
            if os.clock() - lastDrain >= 1.5 then
                ghostDrainCooldown[huntedPlayer.UserId] = os.clock()
                local stats = session.Players[huntedPlayer.UserId]
                if stats then
                    stats.Sanity = math.max(0, stats.Sanity - 10)
                    stats.Health = math.max(10, stats.Health - 8)
                    Net.FireClient(huntedPlayer, "SanityUpdated", stats.Sanity)
                end
            end
        end
    end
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
    if session.Act == "Lobby" or session.Act == "Victory" then
        currentStage = 1
        stageTimer = 0
        return
    end

    -- Step Ghost Wraith Entity alongside Stalker
    StalkerAI.StepGhost(session)

    local diff = session.Difficulty
    stageTimer += 0.2

    -- Escalating Rage Tier Speed Multiplier (#27)
    local rageTier = 1
    if session.Act == "Act1_Appalachian" then
        rageTier = math.clamp(session.FusesCollected + 1, 1, 4)
    elseif session.Act == "Act2_Gothic" then
        rageTier = math.clamp(session.SealsBroken + 1, 1, 4)
    elseif session.Act == "Act3_AbyssalMine" then
        rageTier = math.clamp((session.MineGeneratorsCharged or 0) + 1, 1, 4)
    end
    local rageSpeedMultiplier = 1.0 + (rageTier - 1) * 0.12

    -- Audio Mimicry Bait in Act II (#28)
    if session.Act == "Act2_Gothic" and os.clock() - lastMimicTime >= 35.0 then
        lastMimicTime = os.clock()
        Net.FireAllClients("NoiseEmitted", rootPart.Position, 25, "RadioStatic")
    end

    -- Transition from Stage 1 (Haunting) to Stage 2 (Active Hunt) after 45s or upon first Fuse collected
    if currentStage == 1 then
        if session.FusesCollected >= 1 or stageTimer >= 45.0 then
            currentStage = 2
            print("[StalkerAI] Stage 1 elapsed -> Advanced to STAGE 2: ACTIVE HUNT!")
        end
    end

    -- 1. Check if monster is currently stunned by Flare / Occult Ward / Flashlight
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

    -- 2. Flashlight Eye-Blinding Stun Check
    StalkerAI.CheckFlashlightBlinding(session)
    if currentState == "Stunned" then
        return
    end

    -- 3. Door interaction / Peeking & Barricade Bashing (#14, #21)
    StalkerAI.HandleDoorCollisions()

    -- 4. Crawlspace Reach-In Grab Check (#5)
    StalkerAI.CheckCrawlspaceReachIn(session)

    -- 5. Senses check: Sight
    local visiblePlayer = StalkerAI.CheckSight(diff)
    if visiblePlayer then
        targetPlayer = visiblePlayer
        local char = visiblePlayer.Character
        if char and char:FindFirstChild("HumanoidRootPart") then
            lastKnownPosition = char.HumanoidRootPart.Position
            local dist = (rootPart.Position - char.HumanoidRootPart.Position).Magnitude

            if currentStage == 1 and dist > 8 then
                -- Stage 1: Stalk eerily from distance
                currentState = "Stalk"
            else
                -- Stage 2 or point-blank provoke: Active Chase
                if currentState ~= "Chase" then
                    currentState = "Chase"
                    -- Check Lone Survivor Ghost challenge failure
                    if session.IsSolo and session.SoloChallenges["Ghost"] then
                        session.SoloChallenges["Ghost"].IsFailed = true
                    end
                end
            end
        end
    end

    -- 6. State Machine
    if currentState == "Patrol" then
        humanoid.WalkSpeed = (if currentStage == 1 then diff.MonsterPatrolSpeed * 0.85 else diff.MonsterPatrolSpeed) * rageSpeedMultiplier
        StalkerAI.HandlePatrol()

    elseif currentState == "Stalk" then
        humanoid.WalkSpeed = (diff.MonsterPatrolSpeed * 0.9) * rageSpeedMultiplier
        StalkerAI.HandleStalk()

    elseif currentState == "Chase" then
        humanoid.WalkSpeed = diff.MonsterChaseSpeed * rageSpeedMultiplier
        StalkerAI.HandleChase()

    elseif currentState == "InvestigateNoise" then
        humanoid.WalkSpeed = (diff.MonsterPatrolSpeed * 1.3) * rageSpeedMultiplier
        StalkerAI.HandleInvestigate()

    elseif currentState == "SearchLastKnown" then
        humanoid.WalkSpeed = (diff.MonsterPatrolSpeed * 0.8) * rageSpeedMultiplier
        StalkerAI.HandleSearch(diff)
    end
end

function StalkerAI.CheckFlashlightBlinding(session: Types.GameState)
    if not monsterModel or not rootPart or not humanoid then return end
    local headPart = monsterModel:FindFirstChild("Head") :: BasePart? or rootPart

    for _, player in ipairs(Players:GetPlayers()) do
        local stats = session.Players[player.UserId]
        local char = player.Character

        if stats and stats.IsFlashlightOn and char and char:FindFirstChild("Head") then
            local pHead = char.Head :: BasePart
            local offset = headPart.Position - pHead.Position
            local dist = offset.Magnitude

            if dist <= 25 then
                local lookDir = pHead.CFrame.LookVector
                local toMonster = offset.Unit
                local dot = lookDir:Dot(toMonster)

                if dot > 0.92 then
                    -- Line of sight raycast
                    local raycastParams = RaycastParams.new()
                    raycastParams.FilterType = Enum.RaycastFilterType.Exclude
                    raycastParams.FilterDescendantsInstances = { char, monsterModel :: any }

                    local hit = Workspace:Raycast(pHead.Position, offset, raycastParams)
                    if not hit then
                        local currentFocus = (flashlightFocusTimers[player.UserId] or 0) + 0.2
                        flashlightFocusTimers[player.UserId] = currentFocus

                        if currentFocus >= 1.2 then
                            flashlightFocusTimers[player.UserId] = 0
                            local stunDuration = if session.IsSolo then 7.5 else 4.5
                            monsterModel:SetAttribute("IsStunned", true)
                            monsterModel:SetAttribute("StunExpiry", os.clock() + stunDuration)
                            currentState = "Stunned"
                            humanoid.WalkSpeed = 0

                            local screech = headPart:FindFirstChild("ScreechAudio") :: Sound?
                            if screech then
                                screech:Play()
                            end
                            print(string.format("[StalkerAI] Stalker BLINDED by %s's flashlight! Stunned for %.1fs", player.Name, stunDuration))
                            return
                        end
                        continue
                    end
                end
            end
        end

        -- Decay focus timer if not focused
        flashlightFocusTimers[player.UserId] = math.max(0, (flashlightFocusTimers[player.UserId] or 0) - 0.3)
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

            -- Ignore hidden players unless witnessed
            if stats and stats.IsHiding then
                continue
            end

            local offset = pRoot.Position - rootPart.Position
            local dist = offset.Magnitude

            -- Flashlight beam magnifies sight range
            local maxRange = if currentStage == 1 then diff.MonsterSightRange * 0.75 else diff.MonsterSightRange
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

function StalkerAI.OnNoiseDetected(noisePos: Vector3, radius: number, sourcePlayer: Player?, reason: string)
    if not rootPart or currentState == "Chase" or currentState == "Stunned" then return end

    local session = GameManager.GetSession()
    local diff = session.Difficulty

    local dist = (rootPart.Position - noisePos).Magnitude
    local effectiveRadius = radius * diff.MonsterHearingSensitivity

    if dist <= effectiveRadius then
        print(string.format("[StalkerAI] Noise heard! Reason: %s (Dist: %.1f, Radius: %.1f)", reason, dist, effectiveRadius))
        lastKnownPosition = noisePos
        ghostAlertPosition = noisePos + Vector3.new(0, 2, 0)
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

function StalkerAI.HandleStalk()
    if not targetPlayer or not rootPart or not humanoid then
        currentState = "Patrol"
        return
    end

    local char = targetPlayer.Character
    if not char or not char:FindFirstChild("HumanoidRootPart") then
        currentState = "Patrol"
        return
    end

    local pRoot = char.HumanoidRootPart :: BasePart
    local dist = (rootPart.Position - pRoot.Position).Magnitude

    if dist < 8 then
        -- Provoked at point-blank -> Advance to Chase
        currentState = "Chase"
        return
    elseif dist > 35 then
        -- Lost stalk target
        currentState = "Patrol"
        return
    end

    -- Slowly creep closer to eerie proximity (~14 studs)
    if dist > 14 then
        humanoid:MoveTo(pRoot.Position)
    else
        -- Linger and stare ominously
        humanoid:MoveTo(rootPart.Position)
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

function StalkerAI.HandleDoorCollisions()
    if not rootPart or not humanoid then return end

    local CollectionService = game:GetService("CollectionService")
    for _, door in ipairs(CollectionService:GetTagged(GameConfig.TAGS.Door)) do
        if door:IsA("BasePart") then
            local dist = (rootPart.Position - door.Position).Magnitude
            if dist < 6.5 and door:GetAttribute("IsOpen") ~= true then
                -- Check if door is barricaded (#14)
                if door:GetAttribute("IsBarricaded") == true then
                    humanoid.WalkSpeed = 0
                    doorBashTimer += 0.2
                    if doorBashTimer >= 6.0 then
                        doorBashTimer = 0
                        door:SetAttribute("IsBarricaded", false)
                        door:SetAttribute("IsOpen", true)
                        door.CanCollide = false
                        door.Transparency = 0.7
                        print("[StalkerAI] Stalker shattered through wooden door barricade!")
                        Net.FireAllClients("NoiseEmitted", door.Position, 35, "BreakerToggle")
                    end
                    return
                else
                    -- Door Peeking (#21): Pause for 1.8s peering through gap
                    doorPeekTimer += 0.2
                    if doorPeekTimer < 1.8 then
                        humanoid.WalkSpeed = 0
                        return
                    else
                        doorPeekTimer = 0
                        door:SetAttribute("IsOpen", true)
                        door.CanCollide = false
                        door.Transparency = 0.65
                        print("[StalkerAI] Stalker pushed door open after peeking:", door.Name)
                    end
                end
            end
        end
    end
end

function StalkerAI.CheckCrawlspaceReachIn(session: Types.GameState)
    if not rootPart or not humanoid then return end

    local CollectionService = game:GetService("CollectionService")
    for _, vent in ipairs(CollectionService:GetTagged(GameConfig.TAGS.VentGrate)) do
        if vent:IsA("BasePart") then
            local ventDist = (rootPart.Position - vent.Position).Magnitude
            if ventDist <= 8.0 then
                -- Check if any crouching player is within 4.5 studs of vent inside crawl space (#5)
                for _, player in ipairs(Players:GetPlayers()) do
                    local char = player.Character
                    if char and char:FindFirstChild("HumanoidRootPart") then
                        local pHrp = char.HumanoidRootPart :: BasePart
                        local pDist = (vent.Position - pHrp.Position).Magnitude
                        local stats = session.Players[player.UserId]
                        local isLightOn = stats and stats.IsFlashlightOn
                        if pDist <= 4.5 and (currentState == "Chase" or isLightOn) then
                            print(string.format("[StalkerAI] Stalker reaching into vent grate to grab %s!", player.Name))
                            StalkerAI.AttackPlayer(player)
                            return
                        end
                    end
                end
            end
        end
    end
end

function StalkerAI.HandleSearch(diff: Types.DifficultyScalingConfig)
    stateTimer += 0.2

    -- Fake-Out Departure (#22): At midpoint, simulate quiet departure pause
    if stateTimer >= (diff.MonsterSearchDuration * 0.45) and not isFakeDeparting then
        isFakeDeparting = true
        fakeDepartTimer = 0
    end

    if isFakeDeparting then
        fakeDepartTimer += 0.2
        if humanoid then humanoid.WalkSpeed = 0 end
        if fakeDepartTimer < 4.0 then
            -- Silent waiting period
            return
        else
            isFakeDeparting = false
        end
    end

    if stateTimer >= diff.MonsterSearchDuration then
        currentState = "Patrol"
        targetPlayer = nil
        lastKnownPosition = nil
        isFakeDeparting = false
        fakeDepartTimer = 0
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
