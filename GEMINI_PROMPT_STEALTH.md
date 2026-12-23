# Prompt for Gemini: Make Creep a Stealth-Only Game ("Quiet is life")

## Context
Creep is a **web-only** horror game: Three.js + React + Vite + TypeScript. All Roblox/Rojo/Luau code has been deleted, so do not recreate it.
Key files:
- `src/game/HorrorEngine.ts` (~3,700 lines, the monolith)
- `src/game/systems/*` (GameState, StalkerStateMachine, HuntDirectorSystem, InputSystem, UpdateSystem, PuzzleSystem, Phase12DirectorAndHabits)
- `src/game/entities/StalkerEntity.ts`, `GhostEntity.ts`
- `src/game/audio/AcousticEngine.ts`, `AdaptiveAudioSystem.ts`
- `src/game/controllers/*` (FlashlightAndTools, Phase12Tactical, HidingAndLean)
- `src/game/config/GameConfig.ts`, `src/game/world/ChapterDefinitions.ts`
- `src/components/*` (HorrorHUD, ToolQuickWheel, etc.)
- Tests: `src/game/__tests__/`

## Design: noise is the only currency
The monster is nearly blind but hears everything. The player has **no weapons**: no damage, no stun, no kill. The player survives by staying quiet, hiding and completing missions. Weapons may come in a later chapter (Chapter 4+), behind a config flag that is **off** for now.

## Rules
- Make surgical patches. Do not rewrite whole files, except where a split is listed below.
- Before any change that touches more than one file, show a short execution plan, then proceed.
- Never add mock data or fallback arrays. Empty or failed data must show an explicit empty or error state.
- After each phase, run `npm install`, `npm run lint`, `npm test` and `npm run build`. Fix every error before moving on.
- Do not reintroduce Roblox/Rojo/Luau code. `GameConfig.ts` and `GameState.test.ts` still contain comments and tests that mention Luau. Remove those references.

## Phase 1: Remove weapons and combat
1. Audit for anything that damages, stuns or kills the monster (flares, taser, any "weapon" in the tool wheel, `FlashlightAndToolsController`, `Phase12TacticalController`). List them first, then remove or disable them.
2. Add `GAME_CONFIG.WEAPONS_ENABLED = false`. Gate any weapon code behind it. Do not delete code that is useful for later chapters. Gate it instead.
3. Keep non-lethal tools: flashlight, a throwable bottle or decoy (noise lure), and a hold-breath mechanic.
4. Update tests that referenced removed features.

## Phase 2: Noise as the core system
5. Define one noise table in `GameConfig.ts` (radius or dB per action):
   - crouch-walk: silent (near zero)
   - walk: quiet
   - sprint: loud, and it drains stamina
   - door open or close, drawer, failed lockpick, wrong padlock code, breaker toggle: noisy
   - thrown bottle: loud at the landing point, not at the player
6. Route every player action through ONE noise emitter (e.g. `NoiseSystem.emit(reason, position, level)`). Pull the logic out of `HorrorEngine.ts` and `AcousticEngine.ts` into `src/game/systems/NoiseSystem.ts`.
7. Keep floor and distance attenuation (see `NoiseAttenuation.test.ts`). Add unit tests for every noise source.
8. Add a **noise meter** to the HUD that shows how loud the player is right now and flashes when the monster can hear them.

## Phase 3: Monster that listens
9. Rework the Stalker state machine (`StalkerStateMachine.ts`) to: **patrol -> hear noise -> investigate the noise position -> search nearby -> lose interest -> patrol**.
10. The Stalker investigates the **location** of the noise, not the player. It only chases if it sees or touches the player at close range (a short cone, reduced further in darkness).
11. Escalate by chapter: a longer search, a better hearing threshold, and more patrol routes. Use `HuntDirectorSystem` for pacing.
12. Ghost: reacts to sanity and loud events only. It does not path to the player directly.
13. Hiding: the monster may check hiding spots. While hiding, the player holds their breath. The breath bar drains, and releasing it makes a small noise.
14. Add unit tests: noise leads to investigate, silence leads to patrol, and hiding survives a pass-by.

## Phase 4: Missions and survival
15. Each chapter gets 3-4 clear objectives (key, fuse, breaker, exit), with a visible objective list in the HUD.
16. Chapter 1 is the tutorial: teach crouch -> noise meter -> hiding -> first Stalker pass-by -> exit, in that order, with no combat prompts.
17. Resources: flashlight battery and a limited number of throwables. A scarcity loop with no health regeneration.
18. Randomize key and puzzle locations per run.
19. Chapters 1 and 2 must be completable from the title screen to the victory screen with no dead ends.

## Phase 5: Cleanup (only after Phases 1-4 pass)
20. Split `HorrorEngine.ts` into smaller modules (input, noise, stalker, rendering, update). Keep behavior identical and keep the tests green after each split.
21. Remove dead code and unused imports left over from the deleted Roblox hub (e.g. unused `BookOpen` icons).

## Definition of done
- No weapon is usable. Silence is rewarded and noise is punished.
- The noise meter is visible, and the Stalker's reaction to noise is tested.
- Chapters 1 and 2 are completable.
- `npm run lint`, `npm test` and `npm run build` all pass.
- The final report lists what changed per phase and anything left unverified.
