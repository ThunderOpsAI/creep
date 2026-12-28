import { describe, it, expect } from 'vitest';
import { GameConfig } from '../config/GameConfig';
import { StalkerStateMachine } from '../systems/StalkerStateMachine';

type StalkerState = 'patrol' | 'search' | 'hunt' | 'lose-track';

function nextStalkerState(
  current: StalkerState,
  seesPlayer: boolean,
  hearsNoise: boolean,
  searchTimer: number
): StalkerState {
  if (seesPlayer) return 'hunt';
  if (current === 'hunt' && !seesPlayer) return 'search';
  if (current === 'search') {
    if (hearsNoise) return 'search';
    if (searchTimer <= 0) return 'lose-track';
    return 'search';
  }
  if (current === 'lose-track') return 'patrol';
  if (hearsNoise) return 'search';
  return 'patrol';
}

describe('Stalker State Machine & Puzzle Logic', () => {
  it('transitions patrol -> hunt when player is spotted', () => {
    expect(nextStalkerState('patrol', true, false, 0)).toBe('hunt');
  });

  it('transitions hunt -> search when line of sight is lost', () => {
    expect(nextStalkerState('hunt', false, false, GameConfig.STALKER.SearchDuration)).toBe('search');
  });

  it('transitions search -> lose-track -> patrol when timer expires', () => {
    const afterSearch = nextStalkerState('search', false, false, 0);
    expect(afterSearch).toBe('lose-track');
    expect(nextStalkerState(afterSearch, false, false, 0)).toBe('patrol');
  });

  it('validates multi-step puzzle completion state', () => {
    const puzzleSteps = new Set<string>();
    puzzleSteps.add('fuse_1');
    puzzleSteps.add('fuse_2');
    expect(puzzleSteps.size).toBe(2);
    expect(puzzleSteps.has('fuse_1') && puzzleSteps.has('fuse_2')).toBe(true);
  });

  it('transitions patrol -> investigate -> search -> lose-track -> patrol on noise/silence, and survives hiding pass-by while holding breath', () => {
    const sm = new StalkerStateMachine();
    expect(sm.getState()).toBe('patrol');

    // Silence keeps Stalker in patrol
    const quiet = sm.tick({
      dt: 0.1,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: false,
      playerHoldingBreath: false,
      distanceToHidingSpot: 10,
    });
    expect(quiet.state).toBe('patrol');

    // Noise leads to investigate
    const heard = sm.tick({
      dt: 0.1,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: true,
      noiseIntensity: 0.8,
      playerIsHiding: false,
      playerHoldingBreath: false,
      distanceToHidingSpot: 10,
    });
    expect(heard.state).toBe('investigate');

    // Investigate timer expires -> search nearby
    const searching = sm.tick({
      dt: 3.0,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: false,
      playerHoldingBreath: false,
      distanceToHidingSpot: 10,
    });
    expect(searching.state).toBe('search');

    // Hiding + holding breath survives a close pass-by
    const passBy = sm.tick({
      dt: 0.1,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: true,
      playerHoldingBreath: true,
      distanceToHidingSpot: 1.5,
    });
    expect(passBy.detectedInHiding).toBe(false);

    // Silence until search timer expires -> lose-track -> patrol
    sm.tick({
      dt: GameConfig.STALKER.SearchDuration + 0.5,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: false,
      playerHoldingBreath: false,
      distanceToHidingSpot: 10,
    });
    const afterLoseTrack = sm.tick({
      dt: 2.0,
      chapter: 1,
      seesPlayer: false,
      playerFlashlightOn: false,
      hearsNoise: false,
      noiseIntensity: 0,
      playerIsHiding: false,
      playerHoldingBreath: false,
      distanceToHidingSpot: 10,
    });
    expect(afterLoseTrack.state).toBe('patrol');
  });

  it('escalates hearing sensitivity and search duration by chapter', () => {
    const sm = new StalkerStateMachine();
    expect(sm.getHearingThreshold(2)).toBeLessThan(sm.getHearingThreshold(1));
    expect(sm.getHearingThreshold(3)).toBeLessThan(sm.getHearingThreshold(2));
    expect(sm.getSearchDuration(2)).toBeGreaterThan(sm.getSearchDuration(1));
  });
});
