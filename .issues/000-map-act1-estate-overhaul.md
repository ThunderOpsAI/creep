---
id: "000"
title: "Act I Blackwood Estate Overhaul (5-Floor House, Spread Items, Noise & Quests)"
labels: ["wayfinder:map"]
status: open
---

## Destination

Fully implement the overhauled Act I Blackwood Estate in **Web (`src/game/`)** first as the playable prototype, then port the exact layout and systems to **Roblox/Rojo (`rojo_project/`)**:
- **5 levels total**: Basement + Ground Floor + Floors 1, 2, and 3 (~30–35 rooms, ~20× larger footprint).
- **Spread-out interactives**: 0–1 interactive item per room (no 3–4 items crammed into one room).
- **Wired systems**: Expanded multi-step escape quest + 1–2 optional side quests, full noise emission (sprinting, doors, glass, decoys) and Stalker cross-floor AI/hearing.

## Notes

- **Domain**: Appalachian Gothic Survival Horror (`crawl-space`), dual-target: Three.js/TypeScript (`src/game/`) first, then Roblox/Luau (`rojo_project/`).
- **Execution override**: Execution IS carried into this map (beyond planning), resolving design/architecture decisions first, then graduating implementation & verification tickets.
- **Skills to consult**: `/grilling`, `/domain-modeling`, `/research`, `/tdd` (for Web tests).
- **Tracker**: Local-markdown tracker in `.issues/`.

## Decisions so far

<!-- one line per closed ticket: [Ticket Title](./xxx-slug.md) — one-line gist -->
- [Audit Web (src/game/) Act I level, puzzle, noise, and Stalker systems](./001-research-audit-web-act1-systems.md) — Player Y hardcoded to 1.7; stairs are wallColliders; PuzzleSystem DAG bypassed by GameStats; walking/doors/flashlight silent; Stalker locked to Y=0 with no pathfinding or floor noise occlusion.
- [Audit Roblox/Rojo (rojo_project/) Act I level, puzzle, noise, and Stalker systems](./002-research-audit-rojo-act1-systems.md) — Hardcoded 60×70 3-level layout; no PathfindingService (MoveTo-only); raw 3D noise pierces floors; walking/doors silent; WardrobeFrame name collision & server `FireServer` bug.
- [Design the 5-floor Blackwood Estate floorplan and vertical circulation](./003-grilling-five-floor-floorplan-and-circulation.md) — 31-room asymmetric 5-floor manor (B1/GF/F1/F2/F3) with Grand Stairs (GF–F2), Servants' Back Stairs (B1–F3), Cellar Stairs (B1–GF), one-way F3→B1 chute, and uniquely-named hiding spots.
- [Design the Act I quest chain, side quests, and item spread (0-1 per room)](./004-grilling-quest-chain-and-item-spread.md) — 3-phase main escape (Servants' Key + 4 Fuses → Boiler Breaker → F2/F3 Code Halves → Crypt Padlock), 2 side quests (Blackwood Lore, Master Safe), 0–1 item per room across 31 rooms.
- [Design the noise propagation and Stalker cross-floor AI contract](./005-grilling-noise-and-stalker-verticality.md) — `0.45×` per-floor noise attenuation; unified noise bus (walk/crouch/doors/flashlight/decoys); Web room-stairwell A\* nav-graph & Rojo `PathfindingService` with floor-biased patrol.
- [Implement Web multi-floor Y-grounding, stair ramps, and 3D zone bounds](./006-task-web-multifloor-collision-and-zones.md) — Added `CollisionSystem.getGroundY()` + `StairRamp`, `minY/maxY` on `RoomAtmosphereZone`/`HazardZone`, and `HorrorEngine.computeTargetCamY()`; 18/18 tests & `tsc --noEmit` pass.
- [Build 5-floor 31-room Blackwood Estate geometry & spread items in Web](./007-task-web-five-floor-level-geometry.md) — Created `EstateLayout.ts` + `EstateBuilder.ts` (31 rooms, 5 floors, 7 stair flights, 0–1 item/room, 5 unique hiding spots) & wired into `LevelBuilder.ts`; 21/21 tests & `tsc --noEmit` pass.
- [Wire PuzzleSystem quest DAG and dynamic HorrorHUD quest tracker in Web](./008-task-web-puzzle-dag-and-hud.md) — Wired 3-phase 5-floor main quest DAG + 2 optional side quests into `PuzzleSystem`, `HorrorEngine`, and `HorrorHUD.tsx`; 23/23 tests & `tsc --noEmit` pass.
- [Wire unified Web noise bus, floor attenuation, and VU meter](./009-task-web-unified-noise-bus.md) — Added `0.45^floorDiff` floor attenuation in `StalkerEntity.notifyNoise()`, `HorrorEngine.emitNoise()` + VU spike decay, walk/crouch/door/flashlight noise, & BoneChime disarm; 25/25 tests & `tsc --noEmit` pass.
- [Implement Web Stalker cross-floor nav-graph and unified state machine](./010-task-web-stalker-navgraph.md) — Created `EstateNavGraph.ts` (31-room/doorway/stair A\* + floor-biased patrol) & wired into `StalkerEntity.ts`; 27/27 tests & `tsc --noEmit` pass.
- [Port 5-floor 31-room Blackwood Estate & unique hiding spots to Roblox (ProceduralGreyboxBuilder.luau)](./011-task-rojo-five-floor-geometry.md) — Built 31-room 5-floor estate (`WedgePart` stair ramps, cutouts, 0–1 item/room, floor-tagged patrol nodes) & fixed `WardrobeFrame` ID collision; `rojo build` passes.
- [Port Act I quest chain, side quests, and HUD tracker to Roblox (PuzzleService.luau, HorrorHUD.luau)](./012-task-rojo-quests-and-hud.md) — Added `ActiveQuests`, sanitized `GameStateSync` (no `PadlockCode` leak), `MasterSafe` + `LoreNote` tracking, dynamic `HorrorHUD`, & double-interact fix; `rojo build` passes.
- [Port floor-attenuated noise, server fixes, and PathfindingService Stalker to Roblox (StalkerAI.luau)](./013-task-rojo-noise-and-pathfinding.md) — Added `PathfindingService` + floor-biased patrol, `0.45^floorDiff` noise attenuation, walk/door noise, & fixed `ExitHiding`/`FlareDrop` server bugs; `rojo build` & all Web tests pass.

## Not yet specified

- Performance, instancing, and lighting/atmosphere tuning across ~31 rooms in Web (if needed after browser playtest).
- Roblox Studio live playtest & `sync:rojo` verification after Rojo porting tickets complete.
- Performance, instancing, and lighting/atmosphere tuning across ~30–35 rooms.
- Roblox/Rojo (`rojo_project/`) porting tickets: `ProceduralGreyboxBuilder.luau`, `PuzzleService.luau`, `StalkerAI.luau`, `HorrorHUD.luau`, and `GameConfig.luau`.

## Out of scope

- Act II (Subterranean Gothic Crypt) and Act III (Mine) layout overhauls — only Act I (Blackwood Estate) and its exit transition into Act II are in scope.
