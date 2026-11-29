---
id: "009"
parent: "000"
title: "Wire unified Web noise bus, floor attenuation, and VU meter"
labels: ["wayfinder:task"]
status: closed
assignee: "coordinator"
blocked_by: ["005"]
---

## Question

Update `src/game/HorrorEngine.ts`, `src/game/systems/UpdateSystem.ts`, `src/game/entities/StalkerEntity.ts`, and `src/game/config/GameConfig.ts` so:
1. All player/world noise sources (walk, crouch, sprint, flashlight click, door open/close with `GreasedHinges`, hazards, decoys, bottles, boiler) emit through a unified noise handler.
2. Floor separation attenuates effective noise radius by `0.45 ^ floorDiff`.
3. `stats.noiseLevelDb` (VU meter) reflects both continuous movement and discrete noise spikes, and `BoneChime` disarm disables its hazard zone.
4. Unit tests in `src/game/__tests__/` verify floor attenuation and noise routing.

## Resolution

- Added `StalkerEntity.getFloorIndex()` and `0.45 ^ floorDiff` floor attenuation to `StalkerEntity.notifyNoise()`.
- Added `HorrorEngine.emitNoise()` + decaying `noiseSpikeDb` wired into `stats.noiseLevelDb` (VU meter).
- Wired previously silent actions: walking/crouching (`UpdateSystem.updatePlayer().noiseRadius`), flashlight clicks, door open/close (halved by `GreasedHinges`), and `BoneChime` disarming its `hazardZone`.
- Added `src/game/__tests__/NoiseAttenuation.test.ts` (2 tests); `npm test` (9 files, 25 tests) and `npm run lint` pass.
