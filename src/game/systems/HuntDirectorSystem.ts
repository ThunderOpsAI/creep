/**
 * HuntDirectorSystem.ts
 * Upgrades #1, #2, #6, #30:
 * - Dynamic Tension / Hunt Director (Calm -> BuildUp -> PeakHunt -> Relief)
 * - Stalker Room & Hiding-Spot Heatmap Memory
 * - Soft Line-of-Sight Detection Meter
 * - Deterministic Seeded PRNG & Padlock Code Generator
 */
import type { DirectorPhase } from './GameState';

export interface DirectorTickInput {
  dt: number;
  stalkerDistance: number;
  playerStress: number;
  playerNoiseDb: number;
  isPlayerHiding: boolean;
  isRelentless: boolean;
}

export interface DirectorTickOutput {
  phase: DirectorPhase;
  tension: number; // 0..1
  aggressionMultiplier: number;
  patrolSpeedMultiplier: number;
  allowPeakHunt: boolean;
}

export class HuntDirectorSystem {
  private phase: DirectorPhase = 'Calm';
  private phaseTimer = 20;
  private tension = 0.15;

  // Room visit & hiding-spot usage heatmap (#2)
  private roomHeat: Map<string, number> = new Map();
  private hidingSpotHeat: Map<string, number> = new Map();

  // Soft line-of-sight detection meter (#6)
  private detectionMeter = 0;

  public reset(): void {
    this.phase = 'Calm';
    this.phaseTimer = 18;
    this.tension = 0.12;
    this.roomHeat.clear();
    this.hidingSpotHeat.clear();
    this.detectionMeter = 0;
  }

  public getPhase(): DirectorPhase {
    return this.phase;
  }

  public getTension(): number {
    return this.tension;
  }

  public getDetectionMeter(): number {
    return this.detectionMeter;
  }

  public recordRoomPresence(roomId: string, dt: number): void {
    if (!roomId) return;
    const prev = this.roomHeat.get(roomId) ?? 0;
    this.roomHeat.set(roomId, Math.min(100, prev + dt * 2.5));
    // Gentle decay on other rooms
    for (const [id, val] of this.roomHeat.entries()) {
      if (id !== roomId && val > 0) {
        this.roomHeat.set(id, Math.max(0, val - dt * 0.22));
      }
    }
  }

  public recordHidingUse(spotId: string): void {
    if (!spotId) return;
    this.hidingSpotHeat.set(spotId, (this.hidingSpotHeat.get(spotId) ?? 0) + 1);
  }

  public getHidingSpotSuspicion(spotId: string | null): number {
    if (!spotId) return 0;
    const uses = this.hidingSpotHeat.get(spotId) ?? 0;
    return Math.min(1, Math.max(0, (uses - 1) * 0.35));
  }

  public getHottestRoomId(): string | null {
    let bestId: string | null = null;
    let bestScore = 8;
    for (const [id, score] of this.roomHeat.entries()) {
      if (score > bestScore) {
        bestScore = score;
        bestId = id;
      }
    }
    return bestId;
  }

  /**
   * Soft detection meter (#6): fills faster when standing, flashlight on, or close;
   * drains when occluded, crouched in shadow, or hiding.
   */
  public tickDetection(params: {
    dt: number;
    hasLineOfSight: boolean;
    distance: number;
    isCrouching: boolean;
    isFlashlightOn: boolean;
    isZippoOn: boolean;
    isHiding: boolean;
    bloodhoundPenalty?: boolean;
  }): { meter: number; spotted: boolean } {
    const {
      dt,
      hasLineOfSight,
      distance,
      isCrouching,
      isFlashlightOn,
      isZippoOn,
      isHiding,
      bloodhoundPenalty = false,
    } = params;

    if (hasLineOfSight && !isHiding) {
      const distFactor = Math.max(0.25, 1.45 - distance / 24);
      const stanceFactor = isCrouching ? 0.62 : 1.0;
      const lightFactor = isFlashlightOn ? (bloodhoundPenalty ? 1.55 : 1.4) : isZippoOn ? 1.12 : 0.72;
      const fillRate = 75 * distFactor * stanceFactor * lightFactor;
      this.detectionMeter = Math.min(100, this.detectionMeter + fillRate * dt);
    } else {
      const decayRate = isHiding ? 42 : 28;
      this.detectionMeter = Math.max(0, this.detectionMeter - decayRate * dt);
    }

    return {
      meter: this.detectionMeter,
      spotted: this.detectionMeter >= 100,
    };
  }

  public forceSpotted(): void {
    this.detectionMeter = 100;
  }

  public tick(input: DirectorTickInput): DirectorTickOutput {
    const { dt, stalkerDistance, playerStress, playerNoiseDb, isRelentless } = input;
    const proximity = Math.max(0, Math.min(1, 1 - stalkerDistance / 22));
    const noiseFactor = Math.max(0, Math.min(1, playerNoiseDb / 90));

    // Smoothly track intensity
    const targetTension = Math.min(
      1,
      proximity * 0.65 + playerStress * 0.25 + noiseFactor * 0.2 + (isRelentless ? 0.15 : 0)
    );
    this.tension += (targetTension - this.tension) * Math.min(1, dt * 1.4);

    this.phaseTimer -= dt;
    if (this.phaseTimer <= 0) {
      if (this.phase === 'Calm') {
        this.phase = 'BuildUp';
        this.phaseTimer = isRelentless ? 14 : 24;
      } else if (this.phase === 'BuildUp') {
        this.phase = 'PeakHunt';
        this.phaseTimer = isRelentless ? 34 : 22;
      } else if (this.phase === 'PeakHunt') {
        this.phase = isRelentless ? 'BuildUp' : 'Relief';
        this.phaseTimer = isRelentless ? 10 : 18;
      } else {
        this.phase = 'Calm';
        this.phaseTimer = 16;
      }
    }

    // Sudden loud noises can push Calm/Relief straight into BuildUp
    if (playerNoiseDb >= 72 && (this.phase === 'Calm' || this.phase === 'Relief')) {
      this.phase = 'BuildUp';
      this.phaseTimer = 18;
    }

    const aggressionMultiplier =
      this.phase === 'PeakHunt'
        ? 1.25
        : this.phase === 'BuildUp'
        ? 1.05
        : this.phase === 'Relief'
        ? 0.72
        : 0.88;

    const patrolSpeedMultiplier =
      this.phase === 'PeakHunt'
        ? 1.15
        : this.phase === 'Relief'
        ? 0.82
        : 1.0;

    return {
      phase: this.phase,
      tension: this.tension,
      aggressionMultiplier,
      patrolSpeedMultiplier,
      allowPeakHunt: this.phase === 'PeakHunt' || this.phase === 'BuildUp' || isRelentless,
    };
  }
}

/**
 * Deterministic Mulberry32 PRNG for seeded runs (#30)
 */
export function createSeededRng(seed: number): () => number {
  let t = seed >>> 0;
  return () => {
    t += 0x6d2b79f5;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a memorable 4-digit padlock code from a run seed (#30)
 */
export function generateSeededPadlockCode(seed: number): string {
  const rng = createSeededRng(seed ^ 0x1974);
  const d1 = 1 + Math.floor(rng() * 8);
  const d2 = Math.floor(rng() * 10);
  const d3 = Math.floor(rng() * 10);
  const d4 = Math.floor(rng() * 10);
  return `${d1}${d2}${d3}${d4}`;
}
