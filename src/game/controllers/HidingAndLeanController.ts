/**
 * HidingAndLeanController.ts
 * Upgrades #10, #18, #32, #38, #57:
 * - Animated smooth 3D hiding transitions (damped camera glide into wardrobe/under-desk)
 * - Corner leaning left/right with subtle camera roll
 * - Interactive door bracing struggle against Stalker rams
 * - Hold-to-turn Act II boiler steam valve progress
 */
import * as THREE from 'three';

export class HidingAndLeanController {
  // Animated hiding transition state (#18)
  private isTransitioningHide = false;
  private hideTargetPos = new THREE.Vector3();

  // Corner lean state (#38)
  private currentLean = 0; // -1..+1
  private readonly maxLeanOffset = 0.52;
  private readonly maxLeanRoll = 0.14;

  // Tactile hiding peek state (forward door-crack & left/right lean inside cover)
  private hidePeekForward = 0; // 0..1
  private hidePeekSide = 0; // -1..+1

  // Interactive door brace (#10)
  private doorBraceProgress = 0;

  // Steam valve hold progress (#32)
  private valveProgress = 0;

  public startHideGlide(target: THREE.Vector3): void {
    this.hideTargetPos.copy(target);
    this.isTransitioningHide = true;
    this.hidePeekForward = 0;
    this.hidePeekSide = 0;
  }

  public cancelHideGlide(): void {
    this.isTransitioningHide = false;
  }

  public updateHideGlide(cameraPos: THREE.Vector3, dt: number, fastPerk = false): boolean {
    if (!this.isTransitioningHide) return false;
    const speed = fastPerk ? 13 : 8.5;
    cameraPos.x = THREE.MathUtils.damp(cameraPos.x, this.hideTargetPos.x, speed, dt);
    cameraPos.y = THREE.MathUtils.damp(cameraPos.y, this.hideTargetPos.y, speed, dt);
    cameraPos.z = THREE.MathUtils.damp(cameraPos.z, this.hideTargetPos.z, speed, dt);
    if (cameraPos.distanceToSquared(this.hideTargetPos) < 0.0025) {
      cameraPos.copy(this.hideTargetPos);
      this.isTransitioningHide = false;
    }
    return true;
  }

  public updateHidePeek(params: {
    dt: number;
    isHiding: boolean;
    peekForward: boolean;
    peekLeft: boolean;
    peekRight: boolean;
  }): {
    peekAmount: number;
    peekSide: number;
    forwardOffset: number;
    lateralOffset: number;
    rollRad: number;
    fovBoost: number;
  } {
    const targetSide = !params.isHiding
      ? 0
      : params.peekLeft && !params.peekRight
      ? -1
      : params.peekRight && !params.peekLeft
      ? 1
      : 0;
    const targetForward = !params.isHiding
      ? 0
      : params.peekForward
      ? 1
      : targetSide !== 0
      ? 0.45
      : 0;

    this.hidePeekForward = THREE.MathUtils.damp(this.hidePeekForward, targetForward, 10, params.dt);
    this.hidePeekSide = THREE.MathUtils.damp(this.hidePeekSide, targetSide, 10, params.dt);

    const peekAmount = Math.min(1, Math.max(this.hidePeekForward, Math.abs(this.hidePeekSide) * 0.85));
    return {
      peekAmount,
      peekSide: this.hidePeekSide,
      forwardOffset: this.hidePeekForward * 0.72,
      lateralOffset: this.hidePeekSide * 0.48,
      rollRad: -this.hidePeekSide * 0.14,
      fovBoost: peekAmount * 11,
    };
  }

  public updateLean(params: {
    dt: number;
    leanLeft: boolean;
    leanRight: boolean;
    isHiding: boolean;
  }): { leanAmount: number; lateralOffset: number; rollRad: number } {
    const target = params.isHiding
      ? 0
      : params.leanLeft && !params.leanRight
      ? -1
      : params.leanRight && !params.leanLeft
      ? 1
      : 0;
    this.currentLean = THREE.MathUtils.damp(this.currentLean, target, 11, params.dt);
    return {
      leanAmount: this.currentLean,
      lateralOffset: this.currentLean * this.maxLeanOffset,
      rollRad: -this.currentLean * this.maxLeanRoll,
    };
  }

  public tickDoorBrace(params: {
    dt: number;
    holding: boolean;
    stamina: number;
  }): { active: boolean; staminaDrain: number; progress: number } {
    if (params.holding && params.stamina > 5) {
      this.doorBraceProgress = Math.min(1, this.doorBraceProgress + params.dt * 1.6);
      return { active: true, staminaDrain: 24 * params.dt, progress: this.doorBraceProgress };
    }
    this.doorBraceProgress = Math.max(0, this.doorBraceProgress - params.dt * 2.5);
    return { active: false, staminaDrain: 0, progress: this.doorBraceProgress };
  }

  public tickSteamValve(params: {
    dt: number;
    holdingInteract: boolean;
    steadyHandsPerk: boolean;
  }): { progress: number; completed: boolean; noiseDb: number } {
    if (!params.holdingInteract) {
      this.valveProgress = Math.max(0, this.valveProgress - params.dt * 0.25);
      return { progress: this.valveProgress, completed: false, noiseDb: 0 };
    }
    const rate = params.steadyHandsPerk ? 0.55 : 0.36;
    this.valveProgress = Math.min(1, this.valveProgress + params.dt * rate);
    return {
      progress: this.valveProgress,
      completed: this.valveProgress >= 1,
      noiseDb: Math.round(45 + this.valveProgress * 35),
    };
  }

  public reset(): void {
    this.isTransitioningHide = false;
    this.currentLean = 0;
    this.hidePeekForward = 0;
    this.hidePeekSide = 0;
    this.doorBraceProgress = 0;
    this.valveProgress = 0;
  }
}
