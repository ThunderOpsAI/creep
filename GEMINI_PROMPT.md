# Prompt for Gemini: Improve Crawl Space and Finish Chapters 1 and 2

## Context
This repo is a horror game with two implementations:
- Web (Three.js + React + Vite): `src/game/` (`HorrorEngine.ts` ~2400 lines), `src/components/`, `src/game/entities/` (StalkerEntity, GhostEntity), `src/game/systems/GameState.ts`, `src/game/world/` (LevelBuilder, LevelExpansion, Level3MineBuilder), `src/game/audio/SoundSynthesizer.ts`.
- Roblox (Luau, Rojo): `src/server`, `src/client`, `src/shared`. It is currently duplicated in `rojo_project/src` and `src/data/rojoSourceCode.ts`, synced by `scripts/syncRojoSourceCode.cjs`.

## Primary goal
Make Chapter 1 and Chapter 2 **fully playable, start to finish, with no placeholders, stubs, TODOs, or mock data.** Each chapter must have: an intro, a complete level layout, all puzzles solvable, enemy encounters, lore notes, an exit/victory condition, and transitions (Chapter 1 -> 2 -> next). Empty or failed data must show an explicit empty/error state, never fake fallback data.

## Rules
- Make surgical patches. Do not rewrite whole files unless splitting them as listed below.
- Show a short execution plan before changes that touch more than one file, then proceed.
- Run `npm run build` and the type-check after each phase. Fix every error.
- Keep the web and Roblox versions behaviorally consistent.

## Phase 1: Foundation
1. Split `HorrorEngine.ts` into input, rendering, collision, and update systems.
2. Make one source of truth for the Luau code. `src/*.luau` is canonical. Generate `rojo_project/` and `rojoSourceCode.ts` from it via the sync script, and delete hand-maintained copies.
3. Add unit tests (Vitest) for `GameState.ts`, puzzle logic, and the Stalker state machine.
4. Break `SoundSynthesizer.ts` and `LevelBuilder.ts` into smaller modules.
5. Create a central config for speeds, ranges, timers, battery drain, and noise values for the web version, mirroring `GameConfig.luau`.

## Phase 2: Gameplay systems
6. Stalker state machine: patrol, hunt, search, lose-track, with difficulty scaling per chapter.
7. Distinct Ghost and Stalker behavior. The Ghost reacts to sound and sanity, and the Stalker reacts to sight and light.
8. Puzzle variety: padlock and lore notes, plus fuse box, valve, and multi-step item chains.
9. Riskier hiding: the Stalker can check hiding spots, and the player can hold their breath.
10. Stamina and noise: running makes noise that draws enemies.
11. Resource loop: flashlight battery, sanity pills, and scarce pickups.
12. Checkpoints and save/resume (localStorage on web, DataStore on Roblox).

## Phase 3: Levels and chapters
13. **Chapter 1** (complete): tutorial pacing, first Stalker introduction, 2-3 puzzles, a key item, and an exit.
14. **Chapter 2** (complete): a larger layout, escalated enemies, 3-4 puzzles that build on the Chapter 1 mechanics, a mid-chapter set piece, and a transition to Chapter 3 (the mine in `Level3MineBuilder.ts`) or an ending.
15. Randomize key and puzzle locations per run for replay value.
16. Add per-room atmosphere with light flicker, fog, and distinct color palettes.

## Phase 4: Presentation
17. Adaptive audio: directional 3D sound, heartbeat that scales with proximity, and a dynamic music layer.
18. Post-processing (grain, vignette, chromatic aberration) that scales with sanity.
19. HUD and menus: pause menu, settings (volume, sensitivity, FOV), and a jumpscare-intensity accessibility option.
20. Performance and reach: instancing, frustum culling, a quality toggle, gamepad and mobile controls, and a loading bar tied to real asset loading.

## Definition of done
- Chapters 1 and 2 can be completed from the title screen to the victory screen with no dead ends.
- `npm run build` passes, tests pass, and there are no console errors.
- Final report lists what changed per phase and anything left unverified.
