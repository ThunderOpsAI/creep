---
id: "007"
parent: "000"
title: "Build 5-floor 31-room Blackwood Estate geometry & spread items in Web"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["003", "004", "006"]
---

## Question

Implement the 31-room asymmetric 5-floor Blackwood Estate (B1, GF, F1, F2, F3), dual staircases, cellar stairs, F3→B1 chute, uniquely-named hiding spots, and 0–1 interactive item per room in `src/game/world/LevelBuilder.ts`, `LevelExpansion.ts`, and `ChapterDefinitions.ts`.

## Resolution

- Created [EstateLayout.ts](file:///Users/thunderopsai/Documents/Workspace/01_Projects/roblox-games/crawl-space/src/game/world/EstateLayout.ts) defining all 31 rooms across `B1` (`Y=-4.5`), `GF` (`Y=0`), `F1` (`Y=4.5`), `F2` (`Y=9.0`), `F3` (`Y=13.5`), 7 staircase flights (`ESTATE_STAIRS`), 3D `ESTATE_ATMOSPHERE_ZONES`, and `ESTATE_ITEMS` (strictly 0–1 interactive item per room, 5 uniquely-named hiding spots).
- Created [EstateBuilder.ts](file:///Users/thunderopsai/Documents/Workspace/01_Projects/roblox-games/crawl-space/src/game/world/EstateBuilder.ts) generating floor slabs with stairwell cutouts, shared interior doorway walls/lintels, `StairRamp`s, basement water hazard with `minY/maxY`, and all spread-out interactive meshes.
- Wired `EstateBuilder` into `LevelBuilder.ts`, updated `CHAPTER_1_MANIFEST.rooms` in `ChapterDefinitions.ts`, and added `skipAct1` guard to `LevelExpansion.ts`.
- Added `src/game/__tests__/EstateLayout.test.ts` (3 tests); `npm test` (7 files, 21 tests) and `npm run lint` pass.
