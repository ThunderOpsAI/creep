import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { StalkerEntity } from '../entities/StalkerEntity';
import { SoundSynthesizer } from '../audio/SoundSynthesizer';
import { NoiseSystem, type NoiseReason } from '../systems/NoiseSystem';
import { GameConfig } from '../config/GameConfig';

describe('Floor-Attenuated Noise Propagation', () => {
  it('maps 5-floor Y heights to distinct floor indices', () => {
    expect(StalkerEntity.getFloorIndex(-4.5)).toBe(-1); // B1
    expect(StalkerEntity.getFloorIndex(0.0)).toBe(0);   // GF
    expect(StalkerEntity.getFloorIndex(4.5)).toBe(1);   // F1
    expect(StalkerEntity.getFloorIndex(9.0)).toBe(2);   // F2
    expect(StalkerEntity.getFloorIndex(13.5)).toBe(3);  // F3
  });

  it('keeps quiet walking/flashlight local to same floor while loud decoys bleed 1 floor', () => {
    const stalker = new StalkerEntity(new SoundSynthesizer());
    stalker.group.position.set(0, 0, 0); // GF

    // Quiet walk (radius 4.5) on F1 (4.5m above) should NOT alert Stalker on GF (4.5 * 0.45 = 2.025 < 4.5)
    stalker.notifyNoise(new THREE.Vector3(0, 4.5, 0), 4.5, new THREE.Vector3(0, 4.5, 0));
    expect(stalker.state).toBe('Patrol');

    // Loud SoundDecoy (radius 35) on F1 (4.5m above) DOES bleed 1 floor (35 * 0.45 = 15.75 >= 4.5)
    stalker.notifyNoise(new THREE.Vector3(2, 4.5, 2), 35, new THREE.Vector3(0, 4.5, 0));
    expect(stalker.state).toBe('InvestigateNoise');
  });

  it('emits configured radii for every noise source and attenuates across floors', () => {
    const noise = new NoiseSystem();
    const received: Array<{ reason: NoiseReason; radius: number }> = [];
    const unsub = noise.subscribe((ev) => received.push({ reason: ev.reason, radius: ev.radius }));

    const pos = new THREE.Vector3(1, 0, 1);
    const sources: Array<[Exclude<NoiseReason, 'custom'>, number]> = [
      ['crouch_walk', GameConfig.NOISE.CROUCH_RADIUS],
      ['walk', GameConfig.NOISE.WALK_RADIUS],
      ['sprint', GameConfig.NOISE.SPRINT_RADIUS],
      ['flashlight_click', GameConfig.NOISE.FLASHLIGHT_CLICK_RADIUS],
      ['door', GameConfig.NOISE.DOOR_INTERACT_RADIUS],
      ['drawer', GameConfig.NOISE.DRAWER_INTERACT_RADIUS],
      ['lockpick_fail', GameConfig.NOISE.LOCKPICK_FAIL_RADIUS],
      ['padlock_fail', GameConfig.NOISE.PADLOCK_FAIL_RADIUS],
      ['breaker_toggle', GameConfig.NOISE.BREAKER_TOGGLE_RADIUS],
      ['bottle_land', GameConfig.NOISE.BOTTLE_THROW_RADIUS],
      ['breath_release', GameConfig.NOISE.BREATH_RELEASE_RADIUS],
    ];

    for (const [reason, expectedRadius] of sources) {
      const ev = noise.emit(reason, pos);
      expect(ev.radius).toBe(expectedRadius);
    }

    expect(received).toHaveLength(sources.length);
    expect(NoiseSystem.getAttenuatedRadius(0, 0, 10)).toBe(10);
    expect(NoiseSystem.getAttenuatedRadius(0, 4.5, 10)).toBeCloseTo(4.5);
    expect(NoiseSystem.getAttenuatedRadius(0, 9.0, 10)).toBeCloseTo(1.5);
    unsub();
  });
});
