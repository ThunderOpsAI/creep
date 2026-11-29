---
id: "001"
parent: "000"
title: "Audit Web (src/game/) Act I level, puzzle, noise, and Stalker systems"
labels: ["wayfinder:research"]
status: closed
assignee: "web-auditor"
blocked_by: []
---

## Question

How do `src/game/world/LevelBuilder.ts`, `LevelExpansion.ts`, `ChapterDefinitions.ts`, `src/game/systems/CollisionSystem.ts`, `PuzzleSystem.ts`, `StalkerStateMachine.ts`, `src/game/entities/StalkerEntity.ts`, `src/game/audio/AdaptiveAudioSystem.ts`, and `src/game/HorrorEngine.ts` currently:
1. Build Act I rooms, walls, doors, and Y-levels (does `CollisionSystem.ts` support stairs/ramps/multi-floor Y-coordinates)?
2. Define and track puzzles, quests, and interactive items (`PuzzleSystem.ts` + `HorrorHUD.tsx`)?
3. Emit and consume noise events (sprinting, doors, glass, decoys) and route them to `StalkerStateMachine`?
4. Handle Stalker pathfinding/navigation (can it navigate stairs or multiple Y-levels, or is it 2D XZ)?

Identify what is already wired vs. stubbed, broken, or 2D-locked.

## Resolution

1. **Geometry & 2D XZ Lock (`LevelBuilder.ts`, `LevelExpansion.ts`, `CollisionSystem.ts`, `HorrorEngine.ts`)**: `CollisionSystem.resolveMovement()` only resolves X/Z, and `HorrorEngine.update()` hardcodes `camera.position.y` to `1.7` (or `1.05` crouched) in Act I. `LevelExpansion.ts` adds staircase steps to `wallColliders`, blocking traversal. `RoomAtmosphereZone` and `HazardZone` lack `minY/maxY` bounds.
2. **Puzzles & HUD (`PuzzleSystem.ts`, `ChapterDefinitions.ts`, `HorrorHUD.tsx`)**: `HorrorEngine` calls `PuzzleSystem.completeStep()` as fire-and-forget and gates progression on hardcoded `GameStats` booleans. `HorrorHUD.tsx` renders hardcoded objective strings instead of reading `PuzzleSystem`. `CHAPTER_1_MANIFEST.loreNotes` is unused.
3. **Noise Routing (`UpdateSystem.ts`, `HorrorEngine.ts`, `AdaptiveAudioSystem.ts`)**: `UpdateSystem.updatePlayer()` computes `noiseRadius` but `HorrorEngine` ignores it. Walking, crouching, door open/close, and flashlight clicks never call `stalker.notifyNoise()`. `BoneChime` disarm removes the interactive object but leaves its `hazardZone` active. `stats.noiseLevelDb` ignores discrete noise spikes.
4. **Stalker 2D & Split-Brain (`StalkerEntity.ts`, `StalkerStateMachine.ts`)**: `StalkerEntity.update()` forces `dir.y = 0` and uses straight-line XZ steering with no pathfinding or floor-aware noise occlusion. `StalkerEntity` and `StalkerStateMachine` run in parallel with most state transitions ignored.
