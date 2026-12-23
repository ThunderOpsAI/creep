import { describe, it, expect, beforeEach } from 'vitest';
import { GameConfig } from '../config/GameConfig';

describe('GameConfig & Player Resource Rules', () => {
  beforeEach(() => {
    // Pure config & state invariants
  });

  it('defines core GameConfig constants and disables weapons by default', () => {
    expect(GameConfig.WEAPONS_ENABLED).toBe(false);
    expect(GameConfig.PLAYER.STAMINA_MAX).toBe(100);
    expect(GameConfig.PLAYER.SANITY_MAX).toBe(100);
    expect(GameConfig.PLAYER.BATTERY_MAX).toBe(100);
    expect(GameConfig.PLAYER.BATTERY_DRAIN_PER_SEC).toBeCloseTo(1.25);
    expect(GameConfig.STALKER.SightConeAngleDeg).toBe(70);
  });

  it('scales sprint speed faster than walk and crouch', () => {
    expect(GameConfig.PLAYER.SPRINT_WALK_SPEED).toBeGreaterThan(GameConfig.PLAYER.BASE_WALK_SPEED);
    expect(GameConfig.PLAYER.BASE_WALK_SPEED).toBeGreaterThan(GameConfig.PLAYER.CROUCH_WALK_SPEED);
  });

  it('emits larger noise radius when sprinting than crouching', () => {
    expect(GameConfig.NOISE.SPRINT_RADIUS).toBeGreaterThan(GameConfig.NOISE.WALK_RADIUS);
    expect(GameConfig.NOISE.WALK_RADIUS).toBeGreaterThan(GameConfig.NOISE.CROUCH_RADIUS);
  });
});
