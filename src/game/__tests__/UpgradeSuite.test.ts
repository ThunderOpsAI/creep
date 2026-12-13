import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { ESTATE_FLOOR_Y, ESTATE_ITEMS, ESTATE_ROOMS, ESTATE_STAIRS } from '../world/EstateLayout';
import { EstateNavGraph } from '../world/EstateNavGraph';
import {
  HuntDirectorSystem,
  createSeededRng,
  generateSeededPadlockCode,
} from '../systems/HuntDirectorSystem';
import { AcousticEngine } from '../audio/AcousticEngine';
import { ActTransitionController } from '../controllers/ActTransitionController';
import { HidingAndLeanController } from '../controllers/HidingAndLeanController';
import { INITIAL_GAME_STATE, PERK_DEFINITIONS } from '../systems/GameState';
import { SettingsStore, DossierStore, DEFAULT_KEYBINDS } from '../systems/SettingsStore';

describe('Phase 11 — 60-Upgrade Comprehensive Smoke & Regression Suite', () => {
  it('validates all Estate quest items are placed inside valid rooms and reachable on EstateNavGraph', () => {
    const nav = new EstateNavGraph();
    const spawn = new THREE.Vector3(0, 0.2, 18); // Ground Floor Foyer

    for (const item of ESTATE_ITEMS) {
      const room = ESTATE_ROOMS.find((r) => r.id === item.roomId);
      expect(room, `Item ${item.id} references valid room ${item.roomId}`).toBeDefined();
      if (!room) continue;
      const cx = (room.minX + room.maxX) / 2 + (item.offsetX ?? 0);
      const cz = (room.minZ + room.maxZ) / 2 + (item.offsetZ ?? 0);
      const cy = ESTATE_FLOOR_Y[item.floor] + 0.5;
      const path = nav.findPath(spawn, new THREE.Vector3(cx, cy, cz));
      expect(path.length, `NavGraph path exists to ${item.id}`).toBeGreaterThan(0);
    }
  });

  it('verifies all Estate stairwells have non-zero footprint width and connect distinct floors', () => {
    for (const stair of ESTATE_STAIRS) {
      const spanX = Math.abs(stair.maxX - stair.minX);
      const spanZ = Math.abs(stair.maxZ - stair.minZ);
      expect(Math.min(spanX, spanZ)).toBeGreaterThanOrEqual(1.6);
      expect(stair.fromFloor).not.toBe(stair.toFloor);
    }
  });

  it('produces deterministic seeded PRNG and 4-digit padlock codes', () => {
    const rngA = createSeededRng(1974);
    const rngB = createSeededRng(1974);
    expect(rngA()).toBeCloseTo(rngB(), 10);

    const code1 = generateSeededPadlockCode(4242);
    const code2 = generateSeededPadlockCode(4242);
    expect(code1).toBe(code2);
    expect(code1).toMatch(/^[1-9][0-9]{3}$/);
  });

  it('runs HuntDirectorSystem pacing transitions, room heatmap memory, and soft LOS detection', () => {
    const dir = new HuntDirectorSystem();
    expect(dir.getPhase()).toBe('Calm');

    // Simulate sustained noise to push into BuildUp / PeakHunt
    const out = dir.tick({
      dt: 20,
      stalkerDistance: 12,
      playerStress: 0.7,
      playerNoiseDb: 80,
      isPlayerHiding: false,
      isRelentless: false,
    });
    expect(['BuildUp', 'PeakHunt']).toContain(out.phase);

    // Heatmap memory tracks repeated hiding spots and favorite rooms
    dir.recordRoomPresence('f2_master_bedroom', 12);
    dir.recordRoomPresence('f1_study', 2);
    expect(dir.getHottestRoomId()).toBe('f2_master_bedroom');

    dir.recordHidingUse('wardrobe_1');
    expect(dir.getHidingSpotSuspicion('wardrobe_1')).toBe(0);
    dir.recordHidingUse('wardrobe_1');
    expect(dir.getHidingSpotSuspicion('wardrobe_1')).toBeGreaterThan(0.2);

    // Soft LOS detection fills up to 100 and triggers spotted
    let det = { meter: 0, spotted: false };
    for (let i = 0; i < 40; i++) {
      det = dir.tickDetection({
        dt: 0.1,
        hasLineOfSight: true,
        distance: 8,
        isCrouching: false,
        isFlashlightOn: true,
        isZippoOn: false,
        isHiding: false,
        bloodhoundPenalty: false,
      });
    }
    expect(det.spotted).toBe(true);
    expect(det.meter).toBeGreaterThanOrEqual(100);
  });

  it('computes floor-to-floor acoustic low-pass occlusion properly', () => {
    const sameFloor = AcousticEngine.computeFloorOcclusion(0, false);
    const oneFloor = AcousticEngine.computeFloorOcclusion(1, false);
    const twoFloors = AcousticEngine.computeFloorOcclusion(2, true);

    expect(sameFloor.gainScale).toBe(1.0);
    expect(oneFloor.lowpassHz).toBeLessThan(sameFloor.lowpassHz);
    expect(twoFloors.lowpassHz).toBeLessThan(oneFloor.lowpassHz);
    expect(twoFloors.gainScale).toBeLessThan(oneFloor.gainScale);
  });

  it('handles 8 survival perks, Act III lift holdout countdown, and floor dwell tracking', () => {
    expect(PERK_DEFINITIONS.length).toBe(9); // None + 8 survival perks
    const ctrl = new ActTransitionController();
    const stats = {
      ...INITIAL_GAME_STATE,
      runStats: { ...INITIAL_GAME_STATE.runStats, floorTimes: { B1: 0, GF: 0, F1: 0, F2: 0, F3: 0 } },
    };

    ctrl.applyPerkLoadout(stats, 'Hoarder');
    expect(stats.throwableBottles).toBeGreaterThanOrEqual(2);
    expect(stats.bandagesCount).toBeGreaterThanOrEqual(2);

    ctrl.startMineHoldout(stats);
    expect(stats.mineHoldoutActive).toBe(true);
    expect(ctrl.tickMineHoldout(stats, 10)).toBe(false);
    expect(ctrl.tickMineHoldout(stats, 25)).toBe(true);
    expect(stats.mineHoldoutActive).toBe(false);

    ctrl.recordFloorTime(stats, 'F2', 5.5);
    expect(stats.runStats.floorTimes!.F2).toBeCloseTo(5.5, 2);
  });

  it('handles corner lean, steam valve progress, and door bracing controller logic', () => {
    const ctrl = new HidingAndLeanController();
    const lean = ctrl.updateLean({ dt: 0.2, leanLeft: false, leanRight: true, isHiding: false });
    expect(lean.leanAmount).toBeGreaterThan(0);

    let valve = { progress: 0, completed: false, noiseDb: 0 };
    for (let i = 0; i < 12; i++) {
      valve = ctrl.tickSteamValve({ dt: 0.25, holdingInteract: true, steadyHandsPerk: true });
    }
    expect(valve.completed).toBe(true);

    const brace = ctrl.tickDoorBrace({ dt: 0.5, holding: true, stamina: 50 });
    expect(brace.active).toBe(true);
    expect(brace.staminaDrain).toBeGreaterThan(0);
  });

  describe('SettingsStore & DossierStore persistence', () => {
    beforeEach(() => {
      if (typeof localStorage !== 'undefined') {
        localStorage.clear();
      }
    });

    it('persists custom keybinds, accessibility toggles, and dossier personal bests', () => {
      const defaults = SettingsStore.load();
      expect(defaults.keybinds.map).toBe(DEFAULT_KEYBINDS.map);

      SettingsStore.save({
        ...defaults,
        invertY: true,
        closedCaptions: true,
        diegeticHud: true,
        keybinds: { ...defaults.keybinds, map: 'KeyN' },
      });

      const reloaded = SettingsStore.load();
      if (typeof localStorage !== 'undefined') {
        expect(reloaded.keybinds.map).toBe('KeyN');
        expect(reloaded.invertY).toBe(true);
      }

      const updatedDossier = DossierStore.recordCompletion({
        rank: 'S',
        completionTime: 195,
        stealthRating: 92,
        vhsRecoveredIds: ['tape_1', 'tape_2', 'tape_3'],
      });
      expect(updatedDossier.bestRank).toBe('S');
      expect(updatedDossier.fastestSeconds).toBe(195);
      expect(updatedDossier.unlockedSkins).toContain('Consecrated Blue Lantern');
    });
  });
});
