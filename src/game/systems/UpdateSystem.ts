/**
 * UpdateSystem.ts
 * Coordinates per-frame player movement, stamina, noise emission, sanity, and battery drain.
 */
import * as THREE from 'three';
import { GameConfig } from '../config/GameConfig';
import { InputState } from './InputSystem';
import { CollisionSystem } from './CollisionSystem';

export interface PlayerUpdateContext {
  dt: number;
  input: InputState;
  position: THREE.Vector3;
  yaw: number;
  stamina: number;
  sanity: number;
  battery: number;
  flashlightOn: boolean;
  isHiding: boolean;
  isInLitArea: boolean;
  nearestEnemyDistance: number;
  exhaustionTimer: number;
  collision: CollisionSystem;
}

export interface PlayerUpdateResult {
  position: THREE.Vector3;
  stamina: number;
  sanity: number;
  battery: number;
  noiseRadius: number;
  exhaustionTimer: number;
  isSprinting: boolean;
  isCrouching: boolean;
}

export class UpdateSystem {
  public updatePlayer(ctx: PlayerUpdateContext): PlayerUpdateResult {
    const { dt, input, collision } = ctx;
    let { stamina, sanity, battery, exhaustionTimer } = ctx;

    const isMoving = input.forward || input.backward || input.left || input.right;
    const isCrouching = input.crouch;

    if (exhaustionTimer > 0) {
      exhaustionTimer = Math.max(0, exhaustionTimer - dt);
    }

    const canSprint = !isCrouching && !ctx.isHiding && exhaustionTimer <= 0 && stamina > 0;
    const isSprinting = input.sprint && isMoving && canSprint;

    // Speed selection from GameConfig
    let speed: number = GameConfig.PLAYER.BASE_WALK_SPEED;
    if (isSprinting) {
      speed = GameConfig.PLAYER.SPRINT_WALK_SPEED;
    } else if (isCrouching) {
      speed = GameConfig.PLAYER.CROUCH_WALK_SPEED;
    }

    // Stamina drain / recovery
    if (isSprinting) {
      stamina = Math.max(0, stamina - GameConfig.PLAYER.STAMINA_DRAIN_RATE * dt);
      if (stamina <= 0) {
        exhaustionTimer = GameConfig.PLAYER.STAMINA_EXHAUST_PENALTY_TIME;
      }
    } else {
      stamina = Math.min(
        GameConfig.PLAYER.STAMINA_MAX,
        stamina + GameConfig.PLAYER.STAMINA_RECOVERY_RATE * dt
      );
    }

    // Movement vector
    const nextPos = ctx.position.clone();
    if (isMoving && !ctx.isHiding) {
      const forward = new THREE.Vector3(-Math.sin(ctx.yaw), 0, -Math.cos(ctx.yaw));
      const right = new THREE.Vector3(Math.cos(ctx.yaw), 0, -Math.sin(ctx.yaw));
      const moveDir = new THREE.Vector3();

      if (input.forward) moveDir.add(forward);
      if (input.backward) moveDir.sub(forward);
      if (input.right) moveDir.add(right);
      if (input.left) moveDir.sub(right);

      if (moveDir.lengthSq() > 0) {
        moveDir.normalize().multiplyScalar(speed * dt);
        const target = ctx.position.clone().add(moveDir);
        const resolved = collision.resolveMovement(ctx.position, target);
        nextPos.copy(resolved);
      }
    }

    // Noise emission
    let noiseRadius = 0;
    if (isMoving && !ctx.isHiding) {
      if (isSprinting) noiseRadius = GameConfig.NOISE.SPRINT_RADIUS;
      else if (isCrouching) noiseRadius = GameConfig.NOISE.CROUCH_RADIUS;
      else noiseRadius = GameConfig.NOISE.WALK_RADIUS;
    }

    // Flashlight battery drain
    if (ctx.flashlightOn && battery > 0) {
      battery = Math.max(0, battery - GameConfig.PLAYER.BATTERY_DRAIN_PER_SEC * dt);
    }

    // Sanity drain / recovery
    if (ctx.nearestEnemyDistance < GameConfig.SANITY_DECAY_RATES.NearMonsterDistance) {
      sanity = Math.max(0, sanity - GameConfig.PLAYER.SANITY_PROXIMITY_DRAIN * dt);
    } else if (ctx.isInLitArea) {
      sanity = Math.min(
        GameConfig.PLAYER.SANITY_MAX,
        sanity + GameConfig.PLAYER.SANITY_RECOVERY_LIT_AREA * dt
      );
    } else if (!ctx.flashlightOn || battery <= 0) {
      sanity = Math.max(0, sanity - GameConfig.PLAYER.SANITY_DARKNESS_DRAIN * dt);
    }

    return {
      position: nextPos,
      stamina,
      sanity,
      battery,
      noiseRadius,
      exhaustionTimer,
      isSprinting,
      isCrouching,
    };
  }
}
