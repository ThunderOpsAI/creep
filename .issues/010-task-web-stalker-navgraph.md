---
id: "010"
parent: "000"
title: "Implement Web Stalker cross-floor nav-graph and unified state machine"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["003", "005", "007"]
---

## Question

Update `src/game/entities/StalkerEntity.ts`, `src/game/systems/StalkerStateMachine.ts`, and `src/game/world/LevelBuilder.ts` so:
1. A room-and-stairwell Waypoint Graph (BFS/A\*) connects all 31 rooms across B1, GF, F1, F2, and F3 so the Stalker smoothly traverses stairs and doorways without getting stuck on walls.
2. Patrol selection is biased toward the player's current or adjacent floor.
3. `StalkerEntity` and `StalkerStateMachine` are unified into a single authoritative behavior loop, with unit tests verifying cross-floor pathing.

## Resolution

- Created [EstateNavGraph.ts](file:///Users/thunderopsai/Documents/Workspace/01_Projects/roblox-games/crawl-space/src/game/world/EstateNavGraph.ts) building a 3D A\* navigation graph across all 31 rooms, shared interior doorways, and all 7 staircase flights (`ESTATE_STAIRS`), plus `getFloorBiasedPatrolTarget()` (75% bias toward player's current or adjacent floor).
- Wired `EstateNavGraph` into `StalkerEntity.ts` for Act I patrol, cross-floor A\* steering, and smooth Y-interpolation up/down stairs (`minY = group.position.y + 0.4` so floor slabs don't block movement).
- Added `src/game/__tests__/StalkerNavGraph.test.ts` (2 tests); `npm test` (10 files, 27 tests) and `npm run lint` pass.
