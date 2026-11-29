---
id: "005"
parent: "000"
title: "Design the noise propagation and Stalker cross-floor AI contract"
labels: ["wayfinder:grilling"]
status: closed
assignee: "coordinator"
blocked_by: ["001"]
---

## Question

What actions emit noise (crouching, walking, sprinting, opening/slamming doors, broken glass, sound decoys, puzzle interactions), how does noise attenuate across rooms and floors (horizontal radius vs. vertical floor bleed), and how should the Stalker react, pathfind across stairs, and patrol across 5 floors without feeling unfair or getting stuck?

## Resolution

- **Floor-Attenuated Noise Model**:
  - Same-floor noise uses `100%` of its radius; each floor of vertical separation applies a `0.45×` multiplier (`effectiveRadius = baseRadius * (0.45 ^ floorDiff)`), keeping walking/doors/flashlight local while allowing sprinting, hazards, Sound Decoys, and the Boiler Breaker to bleed 1 floor up/down.
- **Unified Noise Bus & Complete Action Wiring**:
  - Route `UpdateSystem.updatePlayer().noiseRadius` + discrete events into a single noise emitter that updates both Stalker hearing and `stats.noiseLevelDb` (VU meter).
  - Wire previously silent actions: Crouch (`1.5`), Walk (`4.5`), Flashlight Click (`5.0`), Door Open/Close (`8.0`, halved by `GreasedHinges`), plus periodic pulses for active `SoundDecoy`s and proper `BoneChime` hazard disarming.
  - Fix Rojo server bugs: `HidingSystem.ExitHiding` calling `Net.FireServer` on server, and `FlareDrop` using `FireAllClients` without calling `StalkerAI.OnNoiseDetected`.
- **Stalker Cross-Floor Navigation & Patrol**:
  - **Web**: Room-and-stairwell Waypoint Graph (BFS/A\*) connecting all 31 rooms and 3 stairwells + unify `StalkerEntity` with `StalkerStateMachine`.
  - **Roblox/Rojo**: `PathfindingService:ComputeAsync` with smooth stair ramps + floor-grouped patrol nodes.
  - **Patrol Bias**: Bias patrol target selection toward the player's current or adjacent floor so tension stays high across 5 levels without camping.
