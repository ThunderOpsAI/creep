---
id: "006"
parent: "000"
title: "Implement Web multi-floor Y-grounding, stair ramps, and 3D zone bounds"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["003"]
---

## Question

Update `src/game/systems/CollisionSystem.ts`, `src/game/HorrorEngine.ts`, and `src/game/world/ChapterDefinitions.ts` so:
1. `CollisionSystem` supports floor-slab surface heights, smooth stair/ramp step-up, and one-way chute drops instead of locking `camera.position.y` to `1.7`.
2. `RoomAtmosphereZone` and `HazardZone` include `minY` / `maxY` bounds so stacked floors never bleed atmosphere or hazard triggers across levels.
3. Unit tests in `src/game/__tests__/` verify multi-floor Y-grounding, stair traversal, and 3D zone isolation.

## Resolution

- Added `StairRamp`, `floorSurfaces`, `stairRamps`, and `getGroundY()` to `src/game/systems/CollisionSystem.ts` so the player steps smoothly along stair ramps and stays grounded on the highest reachable floor slab without snapping through ceilings.
- Added optional `minY`/`maxY` bounds to `RoomAtmosphereZone` (`ChapterDefinitions.ts`), `AtmosphereController.findZone()`, and `HazardZone` (`LevelBuilder.ts`), plus `floorSurfaces`/`stairRamps` on `LevelBuildResult`.
- Replaced hardcoded Act I `1.7` Y-locking in `src/game/HorrorEngine.ts` with `computeTargetCamY()` backed by `collisionSystem.getGroundY()`, and added `minY`/`maxY` checks to hazard zone triggers.
- Added `src/game/__tests__/MultiFloorCollision.test.ts` (3 tests); `npm test` (6 files, 18 tests) and `npm run lint` (`tsc --noEmit`) pass.
