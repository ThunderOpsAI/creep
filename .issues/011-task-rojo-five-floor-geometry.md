---
id: "011"
parent: "000"
title: "Port 5-floor 31-room Blackwood Estate & unique hiding spots to Roblox (ProceduralGreyboxBuilder.luau)"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["003", "004", "007"]
---

## Question

Update `rojo_project/src/server/ProceduralGreyboxBuilder.luau` and `rojo_project/src/server/HidingSystem.luau` to build the 31-room asymmetric 5-floor Blackwood Estate (B1, GF, F1, F2, F3) with smooth wedge stair ramps, stairwell cutouts, 0–1 interactive item per room, and unique `HidingSpot` names (fixing the `WardrobeFrame` ID collision).

## Resolution

- Replaced `ProceduralGreyboxBuilder.BuildAct1()` with the 31-room, 5-floor Blackwood Estate (`B1: -16`, `GF: 0`, `F1: 16`, `F2: 32`, `F3: 48` at `3.5 studs/m`), stairwell floor-slab cutouts, interior doorway walls/lintels, smooth `WedgePart` stair ramps (`PathfindingService`-friendly), floor-tagged `PatrolNode`s (`FloorIndex`, `RoomId`), and 0–1 interactive item per room.
- Fixed the `WardrobeFrame` ID collision in `ProceduralGreyboxBuilder.CreateWardrobe` (`HidingSpotId` attribute + unique frame name) and `HidingSystem.EnterHiding`.
- Verified with `rojo build rojo_project/default.project.json` (exit code 0).
