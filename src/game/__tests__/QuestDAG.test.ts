import { describe, it, expect } from 'vitest';
import { CHAPTER_1_MANIFEST, createChapterPuzzleSession } from '../world/ChapterDefinitions';

describe('Act I Quest DAG & Side Quests', () => {
  it('enforces 3-phase main quest gating across 5 floors', () => {
    const { puzzles } = createChapterPuzzleSession(CHAPTER_1_MANIFEST, () => 0.5);

    // Cannot restore breaker or read F3 occult code before prerequisites
    expect(puzzles.completeStep('fusebox_main').success).toBe(false);
    expect(puzzles.completeStep('note_code_2').success).toBe(false);
    expect(puzzles.completeStep('padlock_cellar', '1974').success).toBe(false);

    // Phase 1: Servants' Key unlocks F1/F2 fuses
    expect(puzzles.completeStep('fuse_3').success).toBe(false);
    expect(puzzles.completeStep('key_servants').success).toBe(true);
    expect(puzzles.completeStep('fuse_1').success).toBe(true);
    expect(puzzles.completeStep('fuse_2').success).toBe(true);
    expect(puzzles.completeStep('fuse_3').success).toBe(true);
    expect(puzzles.completeStep('fuse_4').success).toBe(true);

    // Phase 2: Boiler Breaker unlocks code halves
    expect(puzzles.completeStep('fusebox_main').success).toBe(true);
    expect(puzzles.getActiveObjectives().some((s) => s.id === 'note_code_1')).toBe(true);
    expect(puzzles.getActiveObjectives().some((s) => s.id === 'note_code_2')).toBe(true);

    // Phase 3: Both code halves unlock padlock
    expect(puzzles.completeStep('note_code_1').success).toBe(true);
    expect(puzzles.completeStep('padlock_cellar', '1974').success).toBe(false);
    expect(puzzles.completeStep('note_code_2').success).toBe(true);
    expect(puzzles.completeStep('padlock_cellar', '1974').success).toBe(true);
  });

  it('tracks optional side quests independently without blocking main escape', () => {
    const { puzzles } = createChapterPuzzleSession(CHAPTER_1_MANIFEST, () => 0.5);

    expect(puzzles.completeStep('safe_f1_study').success).toBe(false);
    expect(puzzles.completeStep('key_brass_safe').success).toBe(true);
    expect(puzzles.completeStep('safe_f1_study').success).toBe(true);
    expect(puzzles.completeStep('lore_b1_wine').success).toBe(true);
  });
});
