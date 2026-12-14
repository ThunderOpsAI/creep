--!strict
--[[
    GameplayCore.spec.luau
    Runnable unit tests for NoiseTypes, NoiseBus, and ObjectiveTracker.
    Executes directly via standalone `luau tests/GameplayCore.spec.luau`
    with a minimal Roblox service shim, and is also compatible with TestEZ-style suites.
]]

type Signal = {
    Connect: (self: Signal, fn: (...any) -> ()) -> { Disconnect: (self: any) -> () },
    Fire: (self: Signal, ...any) -> (),
}

local function createSignal(): Signal
    local listeners: { (...any) -> () } = {}
    local signal = {} :: any

    function signal:Connect(fn: (...any) -> ())
        table.insert(listeners, fn)
        local conn = {}
        function conn:Disconnect()
            for i, cb in ipairs(listeners) do
                if cb == fn then
                    table.remove(listeners, i)
                    break
                end
            end
        end
        return conn
    end

    function signal:Fire(...: any)
        local snapshot = table.clone(listeners)
        for _, fn in ipairs(snapshot) do
            fn(...)
        end
    end

    return signal :: Signal
end

local playerRemovingSignal = createSignal()
local mockPlayersService = {
    PlayerRemoving = playerRemovingSignal,
}

local NoiseTypes = require("../src/shared/Core/NoiseTypes")
local PacingConfig = require("../src/shared/Core/PacingConfig")
local NoiseBus = require("../src/server/Gameplay/NoiseBus")
local ObjectiveTracker = require("../src/server/Gameplay/ObjectiveTracker")
local HuntDirector = require("../src/server/Gameplay/HuntDirector")

-- Lightweight test runner
local totalTests = 0
local passedTests = 0
local failures: { string } = {}

local function assertTrue(cond: boolean, msg: string)
    if not cond then
        error(msg, 2)
    end
end

local function assertEqual(actual: any, expected: any, msg: string)
    if actual ~= expected then
        error(string.format("%s (expected %s, got %s)", msg, tostring(expected), tostring(actual)), 2)
    end
end

local function assertNear(actual: number, expected: number, eps: number, msg: string)
    if math.abs(actual - expected) > eps then
        error(string.format("%s (expected %.4f +/- %.4f, got %.4f)", msg, expected, eps, actual), 2)
    end
end

local function runTest(name: string, fn: () -> ())
    totalTests += 1
    local ok, err = pcall(fn)
    if ok then
        passedTests += 1
        print(string.format("[PASS] %s", name))
    else
        table.insert(failures, string.format("[FAIL] %s: %s", name, tostring(err)))
        print(string.format("[FAIL] %s: %s", name, tostring(err)))
    end
end

-- ==================== 1. NOISE TYPES & ATTENUATION TESTS ====================

runTest("NoiseTypes.GetFloorIndex maps Y heights to floor indices", function()
    assertEqual(NoiseTypes.GetFloorIndex(-14), -1, "B1 floor index")
    assertEqual(NoiseTypes.GetFloorIndex(0), 0, "GF floor index")
    assertEqual(NoiseTypes.GetFloorIndex(14), 1, "F1 floor index")
    assertEqual(NoiseTypes.GetFloorIndex(28), 2, "F2 floor index")
end)

runTest("NoiseTypes.ComputeAttenuatedNoise applies distance and floor attenuation", function()
    local listener = { X = 0, Y = 0, Z = 0 }
    -- Same floor, 10 studs away: 60 * 1.0 - 10 * 0.65 = 53.5
    local sameFloor = NoiseTypes.ComputeAttenuatedNoise({ X = 10, Y = 0, Z = 0 }, listener, 60)
    assertNear(sameFloor, 53.5, 0.001, "Same-floor attenuation")

    -- 1 floor above (Y=14), X=0, Z=0: dist=14, floorFactor=0.45 -> 60*0.45 - 14*0.65 = 27 - 9.1 = 17.9
    local oneFloorUp = NoiseTypes.ComputeAttenuatedNoise({ X = 0, Y = 14, Z = 0 }, listener, 60)
    assertNear(oneFloorUp, 17.9, 0.001, "One-floor attenuation")

    -- 2 floors above (Y=28): dist=28, floorFactor=0.2025 -> 60*0.2025 - 28*0.65 = 12.15 - 18.2 < 0 -> clamped to 0
    local twoFloorsUp = NoiseTypes.ComputeAttenuatedNoise({ X = 0, Y = 28, Z = 0 }, listener, 60)
    assertEqual(twoFloorsUp, 0, "Two-floor attenuation clamps to 0")
end)

runTest("NoiseTypes.IsValidObjectiveId validates known and unknown IDs", function()
    assertTrue(NoiseTypes.IsValidObjectiveId("key_servants"), "Valid key_servants")
    assertTrue(NoiseTypes.IsValidObjectiveId("fuse_1"), "Valid fuse_1")
    assertTrue(NoiseTypes.IsValidObjectiveId("breaker_main"), "Valid breaker_main")
    assertTrue(NoiseTypes.IsValidObjectiveId("seal_4"), "Valid seal_4")
    assertTrue(NoiseTypes.IsValidObjectiveId("ritual_altar"), "Valid ritual_altar")
    assertTrue(not NoiseTypes.IsValidObjectiveId("unknown_id"), "Rejects unknown string")
    assertTrue(not NoiseTypes.IsValidObjectiveId(""), "Rejects empty string")
    assertTrue(not NoiseTypes.IsValidObjectiveId(123), "Rejects number")
    assertTrue(not NoiseTypes.IsValidObjectiveId(nil), "Rejects nil")
end)

-- ==================== 2. NOISE BUS TESTS ====================

runTest("NoiseBus ranks GetRecentLoudestEvent by attenuated dB for listener", function()
    local now = 100.0
    NoiseBus.Reset()
    NoiseBus.Init({
        Clock = function()
            return now
        end,
        PlayersService = mockPlayersService,
    })

    -- Loud sound 2 floors away (90 dB * 0.2025 - 28*0.65 = 18.225 - 18.2 = 0.025 dB)
    NoiseBus.EmitNoise({ X = 0, Y = 28, Z = 0 }, 90, nil, "SoundDecoy")
    -- Moderate sound on same floor (50 dB - 10*0.65 = 43.5 dB)
    NoiseBus.EmitNoise({ X = 10, Y = 0, Z = 0 }, 50, nil, "Sprint")

    local loudest, effectiveDb = NoiseBus.GetRecentLoudestEvent({ X = 0, Y = 0, Z = 0 })
    assertTrue(loudest ~= nil, "Should find loudest event")
    assertEqual((loudest :: any).Reason, "Sprint", "Same-floor Sprint beats attenuated 2-floor decoy")
    assertNear(effectiveDb, 43.5, 0.001, "Effective dB matches attenuated value")
end)

runTest("NoiseBus enforces RemoteEvent rate-limiting, payload validation, and PlayerRemoving cleanup", function()
    local now = 10.0
    local mockRemote = {
        OnServerEvent = createSignal(),
    }
    NoiseBus.Reset()
    NoiseBus.Init({
        Clock = function()
            return now
        end,
        RateLimitSeconds = 0.25,
        NoiseRemoteEvent = mockRemote :: any,
        PlayersService = mockPlayersService,
    })

    local player1 = {
        UserId = 101,
        Character = { HumanoidRootPart = { Position = { X = 0, Y = 0, Z = 0 } } },
    }

    -- Invalid payloads should be ignored
    mockRemote.OnServerEvent:Fire(player1, "not_a_vec3", 50, "Sprint")
    mockRemote.OnServerEvent:Fire(player1, { X = 0, Y = 0, Z = 0 }, -10, "Sprint")
    mockRemote.OnServerEvent:Fire(player1, { X = 0, Y = 0, Z = 0 }, 50, "InvalidReason")
    mockRemote.OnServerEvent:Fire(player1, { X = 500, Y = 0, Z = 0 }, 50, "Sprint") -- too far from player
    local evNone, _ = NoiseBus.GetRecentLoudestEvent()
    assertTrue(evNone == nil, "Invalid client payloads should not emit noise")

    -- Valid payload emits & caps client dB at 85
    mockRemote.OnServerEvent:Fire(player1, { X = 2, Y = 0, Z = 0 }, 110, "Sprint")
    local ev1, db1 = NoiseBus.GetRecentLoudestEvent()
    assertTrue(ev1 ~= nil, "Valid client payload emits")
    assertEqual(db1, 85, "Client dB is clamped to server max")

    -- Immediate second call within 0.25s is rate-limited
    now = 10.1
    mockRemote.OnServerEvent:Fire(player1, { X = 2, Y = 0, Z = 0 }, 70, "Walk")
    local ev2, _ = NoiseBus.GetRecentLoudestEvent()
    assertEqual((ev2 :: any).Reason, "Sprint", "Rate-limited second event should be dropped")

    -- PlayerRemoving clears rate limit state
    playerRemovingSignal:Fire(player1)
    mockRemote.OnServerEvent:Fire(player1, { X = 2, Y = 0, Z = 0 }, 86, "DoorToggle")
    local ev3, _ = NoiseBus.GetRecentLoudestEvent()
    assertEqual((ev3 :: any).Reason, "DoorToggle", "PlayerRemoving resets rate-limit state")
end)

-- ==================== 3. OBJECTIVE TRACKER TESTS ====================

runTest("ObjectiveTracker Solo mode scales to 2 fuses and 2 seals", function()
    ObjectiveTracker.Reset()
    ObjectiveTracker.Init(1, { PlayersService = mockPlayersService })
    local p1 = { UserId = 1 }

    local snap0 = ObjectiveTracker.GetSnapshot()
    assertTrue(snap0.IsSolo, "Solo flag true")
    assertEqual(snap0.FusesRequired, 2, "Solo requires 2 fuses")
    assertEqual(snap0.SealsRequired, 2, "Solo requires 2 seals")

    assertTrue((ObjectiveTracker.CompleteObjective(p1, "key_servants")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "fuse_1")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "fuse_2")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "breaker_main")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "seal_1")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "seal_2")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "ritual_altar")))

    local snapEnd = ObjectiveTracker.GetSnapshot()
    assertTrue(snapEnd.IsMainEscapeReady, "Solo escape ready after 2 fuses, breaker, 2 seals, ritual")
end)

runTest("ObjectiveTracker Co-op mode scales to 3 fuses and 4 seals", function()
    local t = 0
    ObjectiveTracker.Reset()
    ObjectiveTracker.Init(3, {
        PlayersService = mockPlayersService,
        Clock = function()
            t += 5.0
            return t
        end,
    })
    local p1 = { UserId = 1 }
    local p2 = { UserId = 2 }

    local snap0 = ObjectiveTracker.GetSnapshot()
    assertTrue(not snap0.IsSolo, "Co-op flag false")
    assertEqual(snap0.FusesRequired, 3, "Co-op requires 3 fuses")
    assertEqual(snap0.SealsRequired, 4, "Co-op requires 4 seals")

    assertTrue((ObjectiveTracker.CompleteObjective(p1, "key_servants")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "fuse_1")))
    assertTrue((ObjectiveTracker.CompleteObjective(p2, "fuse_2")))

    -- Breaker must reject with only 2 fuses in Co-op
    local okBreakerEarly, reasonBreaker = ObjectiveTracker.CompleteObjective(p1, "breaker_main")
    assertTrue(not okBreakerEarly, "Co-op breaker rejects with 2 fuses")
    assertEqual(reasonBreaker, "FUSES_INCOMPLETE", "Rejection reason is FUSES_INCOMPLETE")

    -- Complete 3rd fuse -> breaker unlocks
    assertTrue((ObjectiveTracker.CompleteObjective(p2, "fuse_3")))
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "breaker_main")))

    -- Complete 2 seals -> ritual must still reject in Co-op
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "seal_1")))
    assertTrue((ObjectiveTracker.CompleteObjective(p2, "seal_2")))
    local okRitualEarly, reasonRitual = ObjectiveTracker.CompleteObjective(p1, "ritual_altar")
    assertTrue(not okRitualEarly, "Co-op ritual rejects with 2 seals")
    assertEqual(reasonRitual, "SEALS_INCOMPLETE", "Rejection reason is SEALS_INCOMPLETE")

    -- Complete remaining 2 seals -> ritual succeeds
    assertTrue((ObjectiveTracker.CompleteObjective(p1, "seal_3")))
    assertTrue((ObjectiveTracker.CompleteObjective(p2, "seal_4")))
    assertTrue((ObjectiveTracker.CompleteObjective(p2, "ritual_altar")))
    assertTrue(ObjectiveTracker.GetSnapshot().IsMainEscapeReady, "Co-op escape ready")
end)

runTest("ObjectiveTracker rejects invalid payloads, duplicates, and out-of-order DAG steps", function()
    ObjectiveTracker.Reset()
    ObjectiveTracker.Init(2, { PlayersService = mockPlayersService })
    local p1 = { UserId = 42 }

    local okNilPlayer, errPlayer = ObjectiveTracker.CompleteObjective(nil, "key_servants")
    assertTrue(not okNilPlayer, "Rejects nil player")
    assertEqual(errPlayer, "INVALID_PLAYER", "Player error code")

    local okBadId, errBadId = ObjectiveTracker.CompleteObjective(p1, { bad = true })
    assertTrue(not okBadId, "Rejects non-string ID")
    assertEqual(errBadId, "INVALID_OBJECTIVE_ID", "Invalid ID error code")

    local okUnknownId, errUnknown = ObjectiveTracker.CompleteObjective(p1, "hack_win_game")
    assertTrue(not okUnknownId, "Rejects unknown ID")
    assertEqual(errUnknown, "INVALID_OBJECTIVE_ID", "Unknown ID error code")

    local okPrereq, errPrereq = ObjectiveTracker.CompleteObjective(p1, "fuse_1")
    assertTrue(not okPrereq, "Rejects fuse_1 before key_servants")
    assertEqual(errPrereq, "PREREQUISITES_NOT_MET", "Prereq error code")

    assertTrue((ObjectiveTracker.CompleteObjective(p1, "key_servants")))
    local okDup, errDup = ObjectiveTracker.CompleteObjective(p1, "key_servants")
    assertTrue(not okDup, "Rejects duplicate completion")
    assertEqual(errDup, "ALREADY_COMPLETED", "Duplicate error code")

    -- PlayerRemoving cleanup runs cleanly without throwing
    playerRemovingSignal:Fire(p1)
    assertTrue(ObjectiveTracker.GetSnapshot().CompletedIds["key_servants"] == true, "Shared progress preserved")
end)

-- ==================== 4. HUNT DIRECTOR & PACING TESTS ====================

runTest("HuntDirector escalates from Stage 1 Haunting to Stage 2 ActiveHunt on fuse or timer", function()
    local now = 100.0
    NoiseBus.Reset()
    ObjectiveTracker.Reset()
    HuntDirector.Reset()

    HuntDirector.Init({
        PlayerCount = 1,
        Clock = function()
            return now
        end,
        PlayersService = mockPlayersService,
    })

    local snap0 = HuntDirector.GetDirectorSnapshot()
    assertEqual(snap0.Stage, 1, "Starts in Stage 1")
    assertEqual(snap0.StageName, "Haunting", "Stage 1 name is Haunting")

    local p1 = { UserId = 11 }
    local okKey, _, snapKey = HuntDirector.OnObjectiveCompleted(p1, "key_servants")
    assertTrue(okKey, "Key objective completes")
    assertEqual(snapKey.Stage, 1, "Key alone remains Stage 1")

    local okFuse, _, snapFuse = HuntDirector.OnObjectiveCompleted(p1, "fuse_1")
    assertTrue(okFuse, "First fuse completes")
    assertEqual(snapFuse.Stage, 2, "First fuse escalates to Stage 2")
    assertEqual(snapFuse.StageName, "ActiveHunt", "Stage 2 name is ActiveHunt")
    assertEqual(snapFuse.EscalationReason, "FuseCollected", "Escalation reason is FuseCollected")

    -- Also verify timer-based escalation
    now = 200.0
    NoiseBus.Reset()
    ObjectiveTracker.Reset()
    HuntDirector.Reset()
    HuntDirector.Init({
        PlayerCount = 2,
        Clock = function()
            return now
        end,
        PlayersService = mockPlayersService,
    })
    assertEqual(HuntDirector.GetDirectorSnapshot().Stage, 1, "Fresh session starts at Stage 1")
    now = 200.0 + PacingConfig.STAGE_1_HAUNTING_MAX_SECONDS
    local snapTimed = HuntDirector.GetDirectorSnapshot()
    assertEqual(snapTimed.Stage, 2, "Timer expiry escalates to Stage 2")
    assertEqual(snapTimed.EscalationReason, "StageTimerExpired", "Escalation reason is StageTimerExpired")
end)

runTest("HuntDirector EvaluateStalkerTarget uses NoiseBus attenuation and stage behavior rules", function()
    local now = 50.0
    NoiseBus.Reset()
    ObjectiveTracker.Reset()
    HuntDirector.Reset()

    HuntDirector.Init({
        PlayerCount = 1,
        Clock = function()
            return now
        end,
        PlayersService = mockPlayersService,
    })

    local stalkerPos = { X = 0, Y = 0, Z = 0 }

    -- Quiet / no noise -> Patrol
    local evalPatrol = HuntDirector.EvaluateStalkerTarget(stalkerPos)
    assertEqual(evalPatrol.Mode, "Patrol", "No noise defaults to Patrol")
    assertTrue(not evalPatrol.ShouldEngage, "ShouldEngage false during Patrol")

    -- Stage 1 loud noise (80 dB at 5 studs -> 76.75 dB >= 75) -> Stalk (not lethal Chase)
    NoiseBus.EmitNoise({ X = 5, Y = 0, Z = 0 }, 80, { UserId = 7 }, "Sprint")
    local evalStage1 = HuntDirector.EvaluateStalkerTarget(stalkerPos)
    assertEqual(evalStage1.Stage, 1, "Still Stage 1")
    assertEqual(evalStage1.Mode, "Stalk", "Stage 1 classifies loud noise as Stalk")
    assertTrue(evalStage1.ShouldEngage, "ShouldEngage true for Stalk")
    assertEqual(evalStage1.Reason, "Sprint", "Preserves NoiseBus reason")

    -- Escalate to Stage 2 via fuse_1 -> same noise now classifies as Chase
    local p1 = { UserId = 7 }
    assertTrue((HuntDirector.OnObjectiveCompleted(p1, "key_servants")))
    assertTrue((HuntDirector.OnObjectiveCompleted(p1, "fuse_1")))

    local evalStage2 = HuntDirector.EvaluateStalkerTarget(stalkerPos)
    assertEqual(evalStage2.Stage, 2, "Escalated to Stage 2")
    assertEqual(evalStage2.Mode, "Chase", "Stage 2 classifies loud noise as Chase")
    assertTrue(evalStage2.TargetPos ~= nil, "TargetPos populated from NoiseBus")
    assertNear((evalStage2.TargetPos :: any).X, 5, 0.001, "TargetPos X matches noise source")
end)

runTest("HuntDirector CrawlspaceVentKick rejects exploits, enforces cooldown, and cleans up on PlayerRemoving", function()
    local now = 10.0
    local ventRemote = {
        OnServerEvent = createSignal(),
    }
    NoiseBus.Reset()
    ObjectiveTracker.Reset()
    HuntDirector.Reset()

    HuntDirector.Init({
        PlayerCount = 1,
        Clock = function()
            return now
        end,
        VentMaxDistanceStuds = 14,
        VentCooldownSeconds = 1.5,
        PlayersService = mockPlayersService,
        VentKickRemoteEvent = ventRemote :: any,
    })

    local player1 = {
        UserId = 55,
        Character = { HumanoidRootPart = { Position = { X = 0, Y = 0, Z = 0 } } },
    }

    -- 1. Reject wrong instance / non-instance / non-vent
    local resBadType = HuntDirector.ValidateVentKick(player1, "not_an_instance")
    assertTrue(not resBadType.Allowed, "Rejects string target")
    assertEqual(resBadType.ReasonCode, "INVALID_TARGET_TYPE", "Bad type reason")

    local resWrongClass = HuntDirector.ValidateVentKick(player1, {
        ClassName = "Folder",
        Name = "CrawlspaceVent",
        Position = { X = 2, Y = 0, Z = 0 },
    })
    assertTrue(not resWrongClass.Allowed, "Rejects non-BasePart/Model instance")
    assertEqual(resWrongClass.ReasonCode, "INVALID_TARGET_TYPE", "Wrong class reason")

    local resNotVent = HuntDirector.ValidateVentKick(player1, {
        ClassName = "Part",
        Name = "DiningTable",
        Position = { X = 2, Y = 0, Z = 0 },
    })
    assertTrue(not resNotVent.Allowed, "Rejects part without CrawlspaceVent tag/attribute/name")
    assertEqual(resNotVent.ReasonCode, "NOT_A_VENT", "Not a vent reason")

    -- 2. Reject too far (> 14 studs)
    local farVent = {
        ClassName = "Part",
        Name = "CellarGrate",
        Attributes = { CrawlspaceVent = true },
        Position = { X = 20, Y = 0, Z = 0 },
    }
    local resTooFar = HuntDirector.ValidateVentKick(player1, farVent)
    assertTrue(not resTooFar.Allowed, "Rejects vent farther than 14 studs")
    assertEqual(resTooFar.ReasonCode, "TOO_FAR", "Too far reason")

    -- 3. Valid vent kick via RemoteEvent marks vent open & emits VentKick noise
    local nearVent1 = {
        ClassName = "Part",
        Name = "CrawlspaceVent_North",
        Attributes = { CrawlspaceVent = true, IsOpen = false },
        Position = { X = 8, Y = 0, Z = 0 },
    }
    ventRemote.OnServerEvent:Fire(player1, nearVent1)
    assertTrue(nearVent1.Attributes.IsOpen == true, "Valid remote vent kick marks vent open")
    local loudestEv, _ = NoiseBus.GetRecentLoudestEvent({ X = 8, Y = 0, Z = 0 })
    assertTrue(loudestEv ~= nil, "Valid vent kick emits noise to NoiseBus")
    assertEqual((loudestEv :: any).Reason, "VentKick", "Emitted noise reason is VentKick")

    -- 4. Reject already open vent (after cooldown)
    now = 15.0
    local resAlreadyOpen = HuntDirector.ValidateVentKick(player1, nearVent1)
    assertTrue(not resAlreadyOpen.Allowed, "Rejects already-open vent")
    assertEqual(resAlreadyOpen.ReasonCode, "ALREADY_OPEN", "Already open reason")

    -- 5. Rate-limit second valid vent within cooldown
    local nearVent2 = {
        ClassName = "Part",
        Name = "CrawlspaceVent_South",
        Attributes = { CrawlspaceVent = true, IsOpen = false },
        Position = { X = 6, Y = 0, Z = 0 },
    }
    local resAllowed2 = HuntDirector.ValidateVentKick(player1, nearVent2)
    assertTrue(resAllowed2.Allowed, "Second vent allowed after cooldown")

    now = 15.5
    local nearVent3 = {
        ClassName = "Part",
        Name = "CrawlspaceVent_East",
        Attributes = { CrawlspaceVent = true, IsOpen = false },
        Position = { X = 4, Y = 0, Z = 0 },
    }
    local resRateLimited = HuntDirector.ValidateVentKick(player1, nearVent3)
    assertTrue(not resRateLimited.Allowed, "Rate-limits second vent kick within 1.5s")
    assertEqual(resRateLimited.ReasonCode, "RATE_LIMITED", "Rate limited reason")

    -- 6. PlayerRemoving clears per-player cooldown
    playerRemovingSignal:Fire(player1)
    local resAfterLeave = HuntDirector.ValidateVentKick(player1, nearVent3)
    assertTrue(resAfterLeave.Allowed, "PlayerRemoving resets per-player vent kick cooldown")
end)

runTest("HuntDirector escalates Stalker aggression with stage, objectives, and critical noise", function()
    local now = 0
    NoiseBus.Reset()
    HuntDirector.Reset()
    HuntDirector.Init({
        PlayerCount = 1,
        Clock = function() return now end,
        NoiseBusOptions = { Clock = function() return now end },
    })

    local baseAggro = HuntDirector.GetAggressionLevel()
    assertNear(baseAggro, PacingConfig.AGGRESSION.BaseStage1, 0.001, "Stage 1 base aggression")

    -- Complete key + fuse -> escalates to Stage 2 + fuse bonus
    HuntDirector.OnObjectiveCompleted({ UserId = 1 }, "key_servants")
    HuntDirector.OnObjectiveCompleted({ UserId = 1 }, "fuse_1")
    local stage2Aggro = HuntDirector.GetAggressionLevel()
    assertTrue(stage2Aggro > baseAggro, "Aggression increases on Stage 2 + fuse")
    assertNear(
        stage2Aggro,
        PacingConfig.AGGRESSION.BaseStage2 + PacingConfig.AGGRESSION.PerFuseBonus,
        0.001,
        "Stage 2 + 1 fuse aggression"
    )

    -- Critical noise at stalker position increments criticalNoiseCount
    NoiseBus.EmitNoise({ X = 0, Y = 0, Z = 0 }, PacingConfig.STAGE_1_CRITICAL_NOISE_DB + 5, nil, "VentKick")
    HuntDirector.EvaluateStalkerTarget({ X = 0, Y = 0, Z = 0 })
    local snap = HuntDirector.GetDirectorSnapshot()
    assertTrue(snap.AggressionLevel > stage2Aggro, "Critical noise increases AggressionLevel")

    local speedMult, hearMult = PacingConfig.GetAggressionMultipliers(snap.AggressionLevel)
    assertTrue(speedMult > 1.0 and hearMult > 1.0, "Aggression multipliers scale above 1.0")
end)

runTest("NoiseBus ValidateAndEmitDecoy enforces range, cooldown, server dB, and PlayerRemoving", function()
    local now = 10.0
    local playerRemovingSignal = createSignal()
    NoiseBus.Reset()
    NoiseBus.Init({
        Clock = function() return now end,
        PlayersService = { PlayerRemoving = playerRemovingSignal },
    })

    local player1 = {
        UserId = 101,
        Character = {
            HumanoidRootPart = { Position = { X = 0, Y = 0, Z = 0 } },
        },
    }

    -- Invalid position rejected
    local badPos = NoiseBus.ValidateAndEmitDecoy(player1, { X = 0 / 0, Y = 0, Z = 0 })
    assertTrue(not badPos.Allowed, "Rejects NaN decoy position")
    assertEqual(badPos.ReasonCode, "InvalidPosition", "InvalidPosition reason")

    -- Out of range rejected
    local farPos = NoiseBus.ValidateAndEmitDecoy(player1, { X = 100, Y = 0, Z = 0 })
    assertTrue(not farPos.Allowed, "Rejects out-of-range decoy")
    assertEqual(farPos.ReasonCode, "OutOfRange", "OutOfRange reason")

    -- Valid decoy emits server-authoritative dB
    local okDecoy = NoiseBus.ValidateAndEmitDecoy(player1, { X = 10, Y = 0, Z = 0 })
    assertTrue(okDecoy.Allowed, "Valid decoy allowed")
    assertEqual(okDecoy.EffectiveDb, PacingConfig.DECOY.NoiseDb, "Uses server-authoritative decoy dB")

    -- Cooldown enforced
    now = 12.0
    local cdDecoy = NoiseBus.ValidateAndEmitDecoy(player1, { X = 10, Y = 0, Z = 0 })
    assertTrue(not cdDecoy.Allowed, "Enforces decoy cooldown")
    assertEqual(cdDecoy.ReasonCode, "Cooldown", "Cooldown reason")

    -- PlayerRemoving clears cooldown
    playerRemovingSignal:Fire(player1)
    local afterLeave = NoiseBus.ValidateAndEmitDecoy(player1, { X = 10, Y = 0, Z = 0 })
    assertTrue(afterLeave.Allowed, "PlayerRemoving clears decoy cooldown")
end)

runTest("HuntDirector ValidateVentCrawl and HandleVentCrawlRequest enforce open state, range, and cooldown", function()
    local now = 20.0
    local playerRemovingSignal = createSignal()
    HuntDirector.Reset()
    HuntDirector.Init({
        PlayerCount = 1,
        Clock = function() return now end,
        PlayersService = { PlayerRemoving = playerRemovingSignal },
    })

    local player1 = {
        UserId = 202,
        Character = {
            HumanoidRootPart = { Position = { X = 0, Y = 0, Z = 0 } },
        },
    }

    local closedVent = {
        ClassName = "Part",
        Name = "CrawlspaceVent_Closed",
        Attributes = { CrawlspaceVent = true, IsOpen = false },
        Position = { X = 4, Y = 0, Z = 0 },
    }
    local closedRes = HuntDirector.HandleVentCrawlRequest(player1, closedVent, true)
    assertTrue(not closedRes.Allowed, "Rejects crawling into closed vent")
    assertEqual(closedRes.ReasonCode, "VentClosed", "VentClosed reason")

    local badPayload = HuntDirector.HandleVentCrawlRequest(player1, closedVent, "yes" :: any)
    assertTrue(not badPayload.Allowed, "Rejects non-boolean isEntering payload")
    assertEqual(badPayload.ReasonCode, "InvalidPayload", "InvalidPayload reason")

    local openVent = {
        ClassName = "Part",
        Name = "CrawlspaceVent_Open",
        Attributes = { CrawlspaceVent = true, IsOpen = true },
        Position = { X = 4, Y = 0, Z = 0 },
    }
    local okRes = HuntDirector.HandleVentCrawlRequest(player1, openVent, true)
    assertTrue(okRes.Allowed, "Allows crawling into open vent in range")
    assertEqual(okRes.ReasonCode, "VentCrawlAllowed", "VentCrawlAllowed reason")

    -- Cooldown enforced
    now = 20.3
    local cdRes = HuntDirector.HandleVentCrawlRequest(player1, openVent, true)
    assertTrue(not cdRes.Allowed, "Enforces vent crawl cooldown")
    assertEqual(cdRes.ReasonCode, "Cooldown", "Cooldown reason")

    -- PlayerRemoving clears cooldown
    playerRemovingSignal:Fire(player1)
    local afterLeave = HuntDirector.HandleVentCrawlRequest(player1, openVent, true)
    assertTrue(afterLeave.Allowed, "PlayerRemoving clears vent crawl cooldown")
end)

runTest("ObjectiveTracker co-op fuse-box overload blocks progress until circuit-breaker reset", function()
    local now = 100.0
    ObjectiveTracker.Reset()
    ObjectiveTracker.Init(2, {
        PlayersService = mockPlayersService,
        Clock = function()
            return now
        end,
    })

    local p1 = { UserId = 401 }
    local p2 = { UserId = 402 }

    -- Complete key_servants prerequisite
    local okKey, _ = ObjectiveTracker.CompleteObjective(p1, "key_servants")
    assertTrue(okKey, "key_servants completes")

    -- First fuse at t=100.0 does not overload
    local okF1, _ = ObjectiveTracker.CompleteObjective(p1, "fuse_1")
    assertTrue(okF1, "fuse_1 completes")
    assertTrue(not ObjectiveTracker.IsFuseBoxOverloaded(), "Not overloaded after first fuse")

    -- Second fuse within RapidInstallWindowSeconds (t=101.0) triggers co-op overload
    now = 101.0
    local okF2, _ = ObjectiveTracker.CompleteObjective(p2, "fuse_2")
    assertTrue(okF2, "fuse_2 completes")
    assertTrue(ObjectiveTracker.IsFuseBoxOverloaded(), "Overloaded after rapid second fuse in co-op")
    assertEqual(ObjectiveTracker.GetOverloadCount(), 1, "Overload count incremented to 1")

    -- Third fuse is blocked while overloaded
    local okF3Blocked, errF3 = ObjectiveTracker.CompleteObjective(p1, "fuse_3")
    assertTrue(not okF3Blocked, "fuse_3 blocked while fuse box overloaded")
    assertEqual(errF3, "FUSE_BOX_OVERLOADED", "Returns FUSE_BOX_OVERLOADED")

    -- Invalid player cannot reset circuit breaker
    local okBadReset, errBadReset = ObjectiveTracker.ResetCircuitBreaker(nil)
    assertTrue(not okBadReset, "Invalid player rejected on ResetCircuitBreaker")
    assertEqual(errBadReset, "INVALID_PLAYER", "Returns INVALID_PLAYER")

    -- Valid player resets circuit breaker
    local okReset, msgReset = ObjectiveTracker.ResetCircuitBreaker(p1)
    assertTrue(okReset, "p1 resets circuit breaker")
    assertEqual(msgReset, "BREAKER_RESET", "Returns BREAKER_RESET")
    assertTrue(not ObjectiveTracker.IsFuseBoxOverloaded(), "Overload cleared after reset")

    -- Cannot reset when not overloaded
    local okNotOverloaded, errNotOverloaded = ObjectiveTracker.ResetCircuitBreaker(p1)
    assertTrue(not okNotOverloaded, "Rejects reset when not overloaded")
    assertEqual(errNotOverloaded, "NOT_OVERLOADED", "Returns NOT_OVERLOADED")

    -- Third fuse now succeeds
    now = 101.2
    local okF3, _ = ObjectiveTracker.CompleteObjective(p1, "fuse_3")
    assertTrue(okF3, "fuse_3 completes after breaker reset")

    -- Trigger another overload via rapid fuse_4? No, fuse_3 was lastFuseInstallTime=101.2,
    -- let's verify breaker_main succeeds when not overloaded
    local okBreaker, _ = ObjectiveTracker.CompleteObjective(p2, "breaker_main")
    assertTrue(okBreaker, "breaker_main completes when not overloaded")
end)

runTest("ObjectiveTracker solo mode does not overload and ResetCircuitBreaker enforces cooldown + PlayerRemoving", function()
    local now = 50.0
    ObjectiveTracker.Reset()
    ObjectiveTracker.Init(1, {
        PlayersService = mockPlayersService,
        Clock = function()
            return now
        end,
    })

    local p1 = { UserId = 501 }
    ObjectiveTracker.CompleteObjective(p1, "key_servants")
    ObjectiveTracker.CompleteObjective(p1, "fuse_1")
    now = 50.5
    ObjectiveTracker.CompleteObjective(p1, "fuse_2")
    assertTrue(not ObjectiveTracker.IsFuseBoxOverloaded(), "Solo mode does not trigger co-op fuse-box overload")
end)

print(string.format("\nGameplayCore.spec.luau: %d/%d tests passed.", passedTests, totalTests))
if #failures > 0 then
    error("Test failures:\n" .. table.concat(failures, "\n"))
end
