import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';

export type NoiseReason =
  | 'crouch_walk'
  | 'walk'
  | 'sprint'
  | 'flashlight_click'
  | 'door'
  | 'drawer'
  | 'lockpick_fail'
  | 'padlock_fail'
  | 'breaker_toggle'
  | 'bottle_land'
  | 'breath_release'
  | 'custom';

export interface NoiseEvent {
  reason: NoiseReason;
  position: THREE.Vector3;
  radius: number;
  timestamp: number;
}

export type NoiseListener = (event: NoiseEvent) => void;

const REASON_RADIUS_MAP: Record<Exclude<NoiseReason, 'custom'>, number> = {
  crouch_walk: GameConfig.NOISE.CROUCH_RADIUS,
  walk: GameConfig.NOISE.WALK_RADIUS,
  sprint: GameConfig.NOISE.SPRINT_RADIUS,
  flashlight_click: GameConfig.NOISE.FLASHLIGHT_CLICK_RADIUS,
  door: GameConfig.NOISE.DOOR_INTERACT_RADIUS,
  drawer: GameConfig.NOISE.DRAWER_INTERACT_RADIUS,
  lockpick_fail: GameConfig.NOISE.LOCKPICK_FAIL_RADIUS,
  padlock_fail: GameConfig.NOISE.PADLOCK_FAIL_RADIUS,
  breaker_toggle: GameConfig.NOISE.BREAKER_TOGGLE_RADIUS,
  bottle_land: GameConfig.NOISE.BOTTLE_THROW_RADIUS,
  breath_release: GameConfig.NOISE.BREATH_RELEASE_RADIUS,
};

/**
 * Centralized noise emitter for all player and world stealth-relevant sounds.
 * Computes floor-attenuated effective radius and notifies subscribed listeners.
 */
export class NoiseSystem {
  private listeners: Set<NoiseListener> = new Set();
  private currentLevel = 0; // 0..1 normalized for HUD noise meter
  private lastEmitTime = 0;

  public subscribe(listener: NoiseListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public static getRadiusForReason(reason: NoiseReason, overrideRadius?: number): number {
    if (overrideRadius !== undefined) return Math.max(0, overrideRadius);
    if (reason === 'custom') return 0;
    return REASON_RADIUS_MAP[reason];
  }

  public static getFloorIndex(y: number): number {
    if (y < -2.0) return -1;
    if (y < 2.5) return 0;
    if (y < 7.0) return 1;
    if (y < 11.5) return 2;
    return 3;
  }

  /**
   * Computes effective hearing radius between source and listener accounting for floor separation.
   */
  public static getAttenuatedRadius(sourceY: number, listenerY: number, baseRadius: number): number {
    const floorDiff = Math.abs(NoiseSystem.getFloorIndex(sourceY) - NoiseSystem.getFloorIndex(listenerY));
    if (floorDiff === 0) return baseRadius;
    if (floorDiff === 1) return baseRadius * 0.45;
    return baseRadius * 0.15;
  }

  public emit(reason: NoiseReason, position: THREE.Vector3, overrideRadius?: number): NoiseEvent {
    const radius = NoiseSystem.getRadiusForReason(reason, overrideRadius);
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const event: NoiseEvent = {
      reason,
      position: position.clone(),
      radius,
      timestamp: now,
    };

    const normalized = Math.min(1, radius / GameConfig.NOISE.BOTTLE_THROW_RADIUS);
    if (normalized >= this.currentLevel || now - this.lastEmitTime > 120) {
      this.currentLevel = normalized;
      this.lastEmitTime = now;
    }

    for (const listener of this.listeners) {
      listener(event);
    }

    return event;
  }

  public update(dt: number): void {
    if (this.currentLevel > 0) {
      this.currentLevel = Math.max(0, this.currentLevel - dt * 1.8);
    }
  }

  public getCurrentLevel(): number {
    return this.currentLevel;
  }
}
