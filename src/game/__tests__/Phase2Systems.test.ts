import { describe, it, expect } from 'vitest';
import { StalkerStateMachine } from '../systems/StalkerStateMachine';
import { PuzzleSystem } from '../systems/PuzzleSystem';
import { CheckpointSystem } from '../systems/CheckpointSystem';

describe('Phase 2 Gameplay Systems', () => {
  it('scales Stalker speed in Chapter 2 and detects un-held breath in hiding', () => {
    const sm = new StalkerStateMachine();
    const ch1 = sm.getScaledSpeeds(1);
    const ch2 = sm.getScaledSpeeds(2);
    expect(ch2.hunt).toBeGreaterThan(ch1.hunt);

    // Trigger investigate via loud noise, then transition to search
    const r1 = sm.tick({
      dt: 0.1,
      chapter: 2,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: true,
      noiseIntensity: 0.8,
      playerIsHiding: true,
      playerHoldingBreath: false,
      distanceToHidingSpot: 1.5,
    });
    expect(r1.state).toBe('investigate');

    const rSearch = sm.tick({
      dt: 3.0,
      chapter: 2,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: true,
      playerHoldingBreath: false,
      distanceToHidingSpot: 1.5,
    });
    expect(rSearch.state).toBe('search');

    // Next tick in search checks hiding spot -> detected when not holding breath
    const r2 = sm.tick({
      dt: 0.1,
      chapter: 2,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: true,
      playerHoldingBreath: false,
      distanceToHidingSpot: 1.5,
    });
    expect(r2.checkedHidingSpot).toBe(true);
    expect(r2.detectedInHiding).toBe(true);
    expect(r2.state).toBe('hunt');
  });

  it('enforces multi-step puzzle chains and randomized spawn assignments', () => {
    const puzzles = new PuzzleSystem();
    puzzles.registerStep({
      id: 'shut_valve',
      type: 'valve',
      label: 'Shut Steam Valve',
      prerequisiteIds: [],
    });
    puzzles.registerStep({
      id: 'install_fuse',
      type: 'fuse_box',
      label: 'Install Corroded Fuse',
      prerequisiteIds: ['shut_valve'],
    });

    expect(puzzles.completeStep('install_fuse').success).toBe(false);
    expect(puzzles.completeStep('shut_valve').success).toBe(true);
    expect(puzzles.completeStep('install_fuse').success).toBe(true);

    const assigned = PuzzleSystem.assignRandomizedLocations(
      ['key_shed', 'fuse_1'],
      [
        { id: 'a1', x: 1, y: 0, z: 2 },
        { id: 'a2', x: 5, y: 0, z: 6 },
      ],
      () => 0.42
    );
    expect(Object.keys(assigned)).toHaveLength(2);
  });

  it('returns null without fake fallback when no checkpoint exists', () => {
    const res = CheckpointSystem.load();
    expect(res.data).toBeNull();
  });
});
