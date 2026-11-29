---
id: "002"
parent: "000"
title: "Audit Roblox/Rojo (rojo_project/) Act I level, puzzle, noise, and Stalker systems"
labels: ["wayfinder:research"]
status: closed
assignee: "rojo-auditor"
blocked_by: []
---

## Question

How do `rojo_project/src/server/ProceduralGreyboxBuilder.luau`, `PuzzleService.luau`, `StalkerAI.luau`, `GameManager.luau`, `HidingSystem.luau`, `src/client/HorrorHUD.luau`, and `src/shared/GameConfig.luau` currently:
1. Construct Act I rooms, doorways, and interactive `CollectionService` tags?
2. Track puzzle/quest progression and replicate state to `HorrorHUD.luau`?
3. Emit and detect noise (footsteps, sprinting, doors, decoys) and feed it into `StalkerAI.luau`?
4. Navigate the Stalker (PathfindingService vs. direct MoveTo, waypoints) and what constraints apply to a 5-floor building?

Identify what is wired vs. stubbed or broken in the Luau codebase.

## Resolution

1. **Geometry & Tagging (`ProceduralGreyboxBuilder.luau`)**: Act I is a hardcoded 60×70 stud 3-level layout (Basement `Y=-15.5`, Ground `Y=0.5`, Upper `Y=16.5`). Every wardrobe shares `Name = "WardrobeFrame"`, colliding `HidingSpotId` in `HidingSystem.EnterHiding`.
2. **Quests & HUD (`GameState`, `PuzzleService.luau`, `HorrorHUD.luau`)**: Progression is flat/hardcoded (`FusesCollected`, `IsGeneratorRestored`, `IsPadlockUnlocked`). `GameStateSync` leaks `PadlockCode` to clients. `FirstPersonController.TryInteract` and `ProximityPrompt` can both fire on `E`.
3. **Noise (`StalkerAI.OnNoiseDetected`)**: Sprinting, hazards, and one-shot SoundDecoys are wired, but **walking** and **doors** emit no noise; `HidingSystem.ExitHiding` calls `Net.FireServer` on the server (errors); `FlareDrop` uses `Net.FireAllClients` with no listener; `OnNoiseDetected` uses raw 3D distance with no floor/wall occlusion (35 studs pierces 2+ floors).
4. **Stalker Navigation (`StalkerAI.luau`)**: `PathfindingService` is unused — all movement uses direct `humanoid:MoveTo` at 5Hz, which walks into walls/floors, and patrol nodes jump between floors without stair waypoints.
