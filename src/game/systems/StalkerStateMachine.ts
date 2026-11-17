/**
 * StalkerStateMachine.ts
 * Deterministic Stalker AI state machine with chapter difficulty scaling
 * and hiding-spot inspection logic.
 */
import { GameConfig } from '../config/GameConfig';

export type StalkerBehaviorState = 'patrol' | 'hunt' | 'search' | 'lose-track';

export interface StalkerSensoryInput {
  dt: number;
  chapter: 1 | 2 | 3;
  seesPlayer: boolean;
  playerFlashlightOn: boolean;
  hearsNoise: boolean;
  noiseIntensity: number;
  playerIsHiding: boolean;
  playerHoldingBreath: boolean;
  distanceToHidingSpot: number;
}

export interface StalkerTickResult {
  state: StalkerBehaviorState;
  moveSpeed: number;
  sightRange: number;
  detectedInHiding: boolean;
  checkedHidingSpot: boolean;
}

export class StalkerStateMachine {
  private state: StalkerBehaviorState = 'patrol';
  private searchTimer = 0;
  private loseTrackTimer = 0;
  private hidingCheckCooldown = 0;

  public getState(): StalkerBehaviorState {
    return this.state;
  }

  public reset(): void {
    this.state = 'patrol';
    this.searchTimer = 0;
    this.loseTrackTimer = 0;
    this.hidingCheckCooldown = 0;
  }

  public getScaledSpeeds(chapter: 1 | 2 | 3) {
    const scale =
      chapter === 1
        ? 1.0
        : chapter === 2
        ? GameConfig.STALKER.Chapter2SpeedScale
        : GameConfig.STALKER.Chapter2SpeedScale * 1.1;

    return {
      patrol: GameConfig.STALKER.PatrolSpeed * scale,
      search: GameConfig.STALKER.SearchSpeed * scale,
      hunt: GameConfig.STALKER.ChaseSpeed * scale,
    };
  }

  public getScaledSightRange(chapter: 1 | 2 | 3, flashlightOn: boolean): number {
    const chapterScale = chapter >= 2 ? GameConfig.STALKER.Chapter2SightScale : 1.0;
    const lightScale = flashlightOn ? GameConfig.STALKER.FlashlightSightMultiplier : 1.0;
    return GameConfig.STALKER.SightRange * chapterScale * lightScale;
  }

  public tick(input: StalkerSensoryInput): StalkerTickResult {
    const { dt, chapter } = input;
    const speeds = this.getScaledSpeeds(chapter);
    const sightRange = this.getScaledSightRange(chapter, input.playerFlashlightOn);

    if (this.hidingCheckCooldown > 0) {
      this.hidingCheckCooldown = Math.max(0, this.hidingCheckCooldown - dt);
    }

    let detectedInHiding = false;
    let checkedHidingSpot = false;

    // 1. Direct sight (only if not hiding)
    if (input.seesPlayer && !input.playerIsHiding) {
      this.state = 'hunt';
      this.searchTimer = GameConfig.STALKER.SearchDuration;
    } else if (this.state === 'hunt') {
      // Lost line of sight -> search last known area
      this.state = 'search';
      this.searchTimer = GameConfig.STALKER.SearchDuration;
    } else if (this.state === 'search') {
      // Check hiding spot if close enough
      if (
        input.playerIsHiding &&
        input.distanceToHidingSpot < 2.2 &&
        this.hidingCheckCooldown <= 0
      ) {
        checkedHidingSpot = true;
        this.hidingCheckCooldown = 4.0;
        if (!input.playerHoldingBreath) {
          detectedInHiding = true;
          this.state = 'hunt';
        }
      }

      if (input.hearsNoise && input.noiseIntensity > 0.5) {
        this.searchTimer = GameConfig.STALKER.SearchDuration;
      } else {
        this.searchTimer -= dt;
        if (this.searchTimer <= 0) {
          this.state = 'lose-track';
          this.loseTrackTimer = 1.5;
        }
      }
    } else if (this.state === 'lose-track') {
      this.loseTrackTimer -= dt;
      if (this.loseTrackTimer <= 0) {
        this.state = 'patrol';
      }
    } else if (this.state === 'patrol') {
      if (input.hearsNoise && input.noiseIntensity > 0.35) {
        this.state = 'search';
        this.searchTimer = GameConfig.STALKER.SearchDuration;
      }
    }

    const moveSpeed =
      this.state === 'hunt'
        ? speeds.hunt
        : this.state === 'search'
        ? speeds.search
        : speeds.patrol;

    return {
      state: this.state,
      moveSpeed,
      sightRange,
      detectedInHiding,
      checkedHidingSpot,
    };
  }
}
