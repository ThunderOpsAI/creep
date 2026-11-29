---
id: "008"
parent: "000"
title: "Wire PuzzleSystem quest DAG and dynamic HorrorHUD quest tracker in Web"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["004"]
---

## Question

Update `src/game/systems/PuzzleSystem.ts`, `src/game/world/ChapterDefinitions.ts`, `src/game/HorrorEngine.ts`, and `src/components/HorrorHUD.tsx` so:
1. All main quest phases (Servants' Key, 4 Fuses, Boiler Breaker, Mag-lock F3, 2 Code Halves, Crypt Padlock) and both side quests (Blackwood Lore, Master Safe) are enforced by `PuzzleSystem` instead of bypassed `GameStats` booleans.
2. `HorrorHUD.tsx` renders active main & side quest objectives dynamically from `PuzzleSystem`.
3. Unit tests in `src/game/__tests__/` verify quest gating, side-quest completion, and HUD state.

## Resolution

- Added `optional?: boolean`, `getAllSteps()`, and `getActiveObjectives()` to `src/game/systems/PuzzleSystem.ts`.
- Updated `CHAPTER_1_MANIFEST.puzzles` (`ChapterDefinitions.ts`) to the 3-phase 5-floor main quest DAG (`key_servants`, `fuse_1..4`, `fusebox_main`, `note_code_1`, `note_code_2`, `padlock_cellar`) plus both optional side quests (`key_brass_safe` → `safe_f1_study`, and 4 `lore_*` notes).
- Updated `EstateBuilder.ts`, `GameState.ts`, `HorrorEngine.ts` (`fusesRequired = 4`, prerequisite checks on `Fusebox` and `MasterSafe`, `LoreNote`/`Fuse`/`Key` step completion, `activeQuests` sync in `notifyState()`), and `HorrorHUD.tsx` (dynamic active main & side quest rendering).
- Added `src/game/__tests__/QuestDAG.test.ts` and updated `Chapters.test.ts`; `npm test` (8 files, 23 tests) and `npm run lint` pass.
