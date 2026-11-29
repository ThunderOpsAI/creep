---
id: "012"
parent: "000"
title: "Port Act I quest chain, side quests, and HUD tracker to Roblox (PuzzleService.luau, HorrorHUD.luau)"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["008", "011"]
---

## Question

Update `rojo_project/src/shared/Types.luau`, `GameManager.luau`, `PuzzleService.luau`, `InventoryServer.luau`, `FirstPersonController.luau`, and `HorrorHUD.luau` so:
1. The 3-phase 5-floor main quest (`Servants' Key`, 4 Fuses, Boiler Breaker, 2 Code Halves, Crypt Padlock) + both side quests (`Blackwood Lore`, `Master Safe`) are tracked and replicated cleanly (without leaking `PadlockCode` in `GameStateSync`).
2. `HorrorHUD.luau` renders active main & side quest objectives dynamically, and `FirstPersonController` + `ProximityPrompt` do not double-fire on `E`.

## Resolution

- Added `ActiveQuests` and `IsSafeUnlocked` to `Types.GameState` (`Types.luau`), made `PadlockCode` optional, and added `GameManager.BroadcastSanitizedState()` + `GameManager.CompleteQuestStep()` in `GameManager.luau` so `PadlockCode` is stripped before `GameStateSync` replication.
- Updated `GameManager.luau` (`FusesRequired = 4`, `Note_Code1`/`Note_Code2` code injection, GF Porch spawn at `Z=252.5`), `InventoryServer.luau`, and `PuzzleService.luau` (`FusePickup`/`BatteryPickup`/`KeyPickup` prompt routing, `MasterSafe` side quest, `NoteBody` lore & quest tracking).
- Updated `HorrorHUD.luau` to render `ActiveQuests` (main + side quest progress) and `FirstPersonController.luau` to avoid double-firing when `ProximityPrompt` is enabled.
- Verified with `rojo build rojo_project/default.project.json` (exit code 0).
