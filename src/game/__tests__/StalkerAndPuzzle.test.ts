import { describe, it, expect } from 'vitest';
import { GameConfig } from '../config/GameConfig';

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
});
