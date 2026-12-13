/**
 * Phase12UpgradeSuite.test.ts (#120)
 * Automated regression & performance benchmark test suite covering Phase 12 (#61–#120):
 * - PostProcessSystem critical BPM/O2 tunneling (#74), mud/blood vignettes (#77), Super-8 film stock LUTs (#80), colorblind matrices (#115)
 * - DossierStore deterministic Daily Challenge seeds & daily leaderboard persistence (#100)
 * - Phase12DirectorAndHabits adaptive habit detection (#70), 4-stage storm weather escalation (#90), and run timeline recorder (#113)
 * - Phase12TacticalController inventory weight dB (#97), 2.5s channeled bandage & sprint cancel (#94), flashlight beam focus (#95), photo evidence (#99), and Photo Mode toggle (#114)
 * - AcousticEngine delayed thunder (#104), Night Mode compressor (#110), and spatial calibration captions (#110)
 * - Frame-budget performance benchmark (< 50ms for 1,000 combined ticks)
 */
import { describe, it, expect, beforeEach } from 'vitest';
import * as THREE from 'three';
import { PostProcessSystem } from '../systems/PostProcessSystem';
import { DossierStore } from '../systems/SettingsStore';
import { Phase12DirectorAndHabits } from '../systems/Phase12DirectorAndHabits';
import { Phase12TacticalController } from '../controllers/Phase12TacticalController';
import { AcousticEngine } from '../audio/AcousticEngine';

describe('Phase 12 Upgrades (#61–#120) Regression & Benchmark Suite', () => {
  beforeEach(() => {
    if (typeof localStorage !== 'undefined') {
      localStorage.clear();
    }
  });

  it('#74/#77/#80/#115 PostProcessSystem computes BPM/O2 tunneling, mud/blood vignettes, film stock & colorblind filters', () => {
    const pp = new PostProcessSystem();
    const normal = pp.compute(100, 0, false, 'full', {
      heartRateBpm: 72,
      oxygen: 100,
      isWounded: false,
      mudVignetteTimer: 0,
      lensGlareIntensity: 0,
      filmStock: 'standard',
      colorblindMode: 'none',
    });
    expect(normal.peripheralTunnelStrength).toBe(0);
    expect(normal.bloodDropletOpacity).toBe(0);
    expect(normal.mudVignetteOpacity).toBe(0);
    expect(normal.filmCssFilter).toBe('');

    const critical = pp.compute(30, 0.8, false, 'full', {
      heartRateBpm: 185,
      oxygen: 12,
      isWounded: true,
      mudVignetteTimer: 2.5,
      lensGlareIntensity: 0.65,
      filmStock: 'kodachrome74',
      colorblindMode: 'deuteranopia',
    });
    expect(critical.peripheralTunnelStrength).toBeGreaterThan(0.5);
    expect(critical.desaturationAmount).toBeGreaterThan(0.25);
    expect(critical.bloodDropletOpacity).toBeGreaterThan(0.45);
    expect(critical.mudVignetteOpacity).toBeGreaterThan(0.5);
    expect(critical.lensGlareOpacity).toBe(0.65);
    expect(critical.filmCssFilter).toContain('contrast');
    expect(critical.filmCssFilter).toContain('hue-rotate(18deg)');
  });

  it('#100 DossierStore generates deterministic daily challenge seeds and persists daily records', () => {
    const fixedDate = new Date('2026-10-31T12:00:00Z');
    const specA = DossierStore.getDailyChallengeSpec(fixedDate);
    const specB = DossierStore.getDailyChallengeSpec(fixedDate);
    expect(specA.dateKey).toBe('2026-10-31');
    expect(specA.seed).toBe(20261031);
    expect(specA.title).toBe(specB.title);
    expect(specA.mutators).toEqual(specB.mutators);

    const record = DossierStore.recordCompletion({
      rank: 'A',
      completionTime: 412,
      stealthRating: 88,
      vhsRecoveredIds: ['Tape #01'],
      dailyDateKey: specA.dateKey,
    });
    expect(record.dailyRecords?.[specA.dateKey]).toEqual({
      rank: 'A',
      seconds: 412,
      stealthRating: 88,
    });
    expect(record.unlockedSkins).toContain('Daily Archive Witness Badge');
  });

  it('#70/#90/#113 Phase12DirectorAndHabits classifies player habits, escalates weather, and records timeline', () => {
    const director = new Phase12DirectorAndHabits();
    for (let i = 0; i < 40; i++) {
      director.recordHabitTick(0.5, true, false, false);
    }
    const hiderCounter = director.getAdaptiveCounter();
    expect(hiderCounter.dominantHabit).toBe('hider');
    expect(hiderCounter.hidingCheckBoost).toBeGreaterThan(1.2);

    director.reset();
    for (let i = 0; i < 40; i++) {
      director.recordHabitTick(0.5, false, true, false);
    }
    expect(director.getAdaptiveCounter().dominantHabit).toBe('sprinter');

    const w0 = Phase12DirectorAndHabits.getWeatherStage(0);
    const w3 = Phase12DirectorAndHabits.getWeatherStage(4);
    expect(w0.stage).toBe(0);
    expect(w3.stage).toBe(3);
    expect(w3.rainDensity).toBeGreaterThan(w0.rainDensity);
    expect(w3.thunderIntervalMax).toBeLessThan(w0.thunderIntervalMin);

    director.recordBreadcrumb(2.5, 4.2, -9.8, 'F1');
    director.pushTimelinePoint(4.2, -9.8, 'F1', 'spotted');
    const timeline = director.getTimeline();
    expect(timeline.length).toBe(2);
    expect(timeline[1].kind).toBe('spotted');
    expect(timeline[1].floor).toBe('F1');
  });

  it('#94/#95/#97/#99/#114 Phase12TacticalController handles weight dB, bandage channeling, beam focus, photo evidence & photo mode', () => {
    const ctrl = new Phase12TacticalController();

    // #97 Weight dB math
    const lightDb = Phase12TacticalController.computeInventoryWeightDb({ bottles: 0, flares: 0, planks: 0, timers: 0 });
    const heavyDb = Phase12TacticalController.computeInventoryWeightDb({ bottles: 3, flares: 2, planks: 2, timers: 2 });
    expect(lightDb).toBe(0);
    expect(heavyDb).toBeGreaterThan(8);
    expect(heavyDb).toBeLessThanOrEqual(14);

    // #94 Bandage 2.5s channel + sprint cancel
    ctrl.startBandageChannel();
    const mid = ctrl.updateBandageChannel(1.25, false);
    expect(mid.progress).toBeCloseTo(0.5, 2);
    expect(mid.completed).toBe(false);
    const cancelled = ctrl.updateBandageChannel(0.1, true);
    expect(cancelled.cancelled).toBe(true);
    expect(ctrl.isChannelingBandage()).toBe(false);

    ctrl.startBandageChannel();
    const done = ctrl.updateBandageChannel(2.6, false);
    expect(done.completed).toBe(true);

    // #95 Flashlight beam focus toggle
    const light = new THREE.SpotLight(0xffffff, 2);
    const tight = ctrl.toggleFlashlightBeamMode(light);
    expect(tight.mode).toBe('tight');
    expect(tight.blindMult).toBe(1.5);
    expect(light.distance).toBe(38);
    const wide = ctrl.toggleFlashlightBeamMode(light);
    expect(wide.mode).toBe('wide');
    expect(wide.blindMult).toBe(1.0);

    // #99 Photo evidence detection
    const evidence = ctrl.evaluatePhotoEvidence(
      new THREE.Vector3(0, 1.7, 0),
      new THREE.Vector3(0, 0, -1),
      new THREE.Vector3(0, 1.7, -8),
      [],
      'Act1_Appalachian',
      'F1',
      []
    );
    expect(evidence?.subject).toBe('Stalker');

    // #114 Photo mode camera snapshot/restore
    const cam = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 100);
    cam.position.set(1, 2, 3);
    expect(ctrl.togglePhotoMode(cam)).toBe(true);
    cam.position.set(10, 10, 10);
    expect(ctrl.togglePhotoMode(cam)).toBe(false);
    expect(cam.position.x).toBeCloseTo(1, 4);
    expect(cam.position.y).toBeCloseTo(2, 4);
    expect(cam.position.z).toBeCloseTo(3, 4);
  });

  it('#104/#110 AcousticEngine schedules delayed thunder, toggles Night Mode, and emits spatial calibration captions', () => {
    const acoustic = new AcousticEngine();
    const nearDelay = acoustic.scheduleDelayedThunder(0);
    const farDelay = acoustic.scheduleDelayedThunder(1);
    expect(nearDelay).toBeCloseTo(0.6, 2);
    expect(farDelay).toBeCloseTo(2.4, 2);

    acoustic.setNightMode(true);
    expect(acoustic.isNightModeEnabled()).toBe(true);

    acoustic.playSpatialCalibrationTest('left');
    const captions = acoustic.getActiveCaptions();
    expect(captions.some((c) => c.direction === 'Left' && c.text.includes('LEFT'))).toBe(true);
  });

  it('#120 Performance benchmark: 1,000 combined Phase 12 director + post-process + weight ticks stay well under 50ms', () => {
    const director = new Phase12DirectorAndHabits();
    const pp = new PostProcessSystem();
    const start = performance.now();
    for (let i = 0; i < 1000; i++) {
      director.recordHabitTick(0.016, i % 5 === 0, i % 3 === 0, i % 7 === 0);
      pp.compute(55, 0.4, false, 'full', {
        heartRateBpm: 162,
        oxygen: 40,
        isWounded: true,
        mudVignetteTimer: 1.2,
        filmStock: 'kodachrome74',
        colorblindMode: 'protanopia',
      });
      Phase12TacticalController.computeInventoryWeightDb({ bottles: 2, flares: 1, planks: 1, timers: 1 });
    }
    const elapsedMs = performance.now() - start;
    expect(elapsedMs).toBeLessThan(50);
  });
});
