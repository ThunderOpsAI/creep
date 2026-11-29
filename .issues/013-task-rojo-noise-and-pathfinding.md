---
id: "013"
parent: "000"
title: "Port floor-attenuated noise, server fixes, and PathfindingService Stalker to Roblox (StalkerAI.luau)"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["009", "010", "011"]
---

## Question

Update `rojo_project/src/server/StalkerAI.luau`, `HidingSystem.luau`, `InventoryServer.luau`, `PuzzleService.luau`, and `src/client/FirstPersonController.luau` so:
1. `StalkerAI` uses `PathfindingService:ComputeAsync` with floor-grouped patrol nodes biased toward the player's floor instead of direct `MoveTo`.
2. `OnNoiseDetected` applies `0.45 ^ floorDiff` vertical attenuation; walking, doors, and periodic `SoundDecoy` pulses are wired; `HidingSystem.ExitHiding` calls `StalkerAI.OnNoiseDetected` (fixing the server `Net.FireServer` crash) and `FlareDrop` notifies `StalkerAI`.

## Resolution

- Added `PathfindingService:ComputeAsync` (`moveAlongPath`) and 75% floor-biased patrol selection (`FloorIndex`) in `StalkerAI.luau`, plus `0.45 ^ floorDiff` vertical noise attenuation in `StalkerAI.OnNoiseDetected`.
- Fixed `HidingSystem.ExitHiding` (replaced server-side `Net.FireServer` crash with `StalkerAI.OnNoiseDetected`) and `InventoryServer` `FlareDrop` (now notifies `StalkerAI.OnNoiseDetected`).
- Wired walking noise (`FirstPersonController.luau`) and door open/close noise (`PuzzleService.luau`).
- Verified with `rojo build rojo_project/default.project.json`, `npm test`, and `npm run lint` (all pass).
