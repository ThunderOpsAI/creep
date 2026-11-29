import { describe, it, expect } from 'vitest';
import {
  CHAPTER_1_MANIFEST,
  CHAPTER_2_MANIFEST,
  createChapterPuzzleSession,
} from '../world/ChapterDefinitions';

describe('Chapter 1 & Chapter 2 Playable Completeness', () => {
  it('completes Chapter 1 start-to-finish with real LevelBuilder IDs and no dead ends', () => {
    const { manifest, puzzles, placements } = createChapterPuzzleSession(
      CHAPTER_1_MANIFEST,
      () => 0.5
    );

    expect(manifest.act).toBe('Act1_Appalachian');
    expect(manifest.nextAct).toBe('Act2_Gothic');
    expect(manifest.loreNotes.length).toBeGreaterThanOrEqual(2);
    expect(Object.keys(placements)).toHaveLength(manifest.randomizableItemIds.length);
    expect(placements['key_rusted_shed']).toBeDefined();

    // Solve Chapter 1 5-floor quest chain
    expect(puzzles.completeStep('key_servants').success).toBe(true);
    expect(puzzles.completeStep('fuse_1').success).toBe(true);
    expect(puzzles.completeStep('fuse_2').success).toBe(true);
    expect(puzzles.completeStep('fuse_3').success).toBe(true);
    expect(puzzles.completeStep('fuse_4').success).toBe(true);
    expect(puzzles.completeStep('fusebox_main').success).toBe(true);
    expect(puzzles.completeStep('note_code_1').success).toBe(true);
    expect(puzzles.completeStep('note_code_2').success).toBe(true);
    expect(puzzles.completeStep('padlock_cellar', '0000').success).toBe(false);
    expect(puzzles.completeStep('padlock_cellar', '1974').success).toBe(true);
    expect(puzzles.isCompleted(manifest.exitObjectiveId)).toBe(true);
  });

  it('completes Chapter 2 start-to-finish with Act 2 world coordinates and transitions to Chapter 3', () => {
    const { manifest, puzzles, placements } = createChapterPuzzleSession(
      CHAPTER_2_MANIFEST,
      () => 0.25
    );

    expect(manifest.act).toBe('Act2_Gothic');
    expect(manifest.nextAct).toBe('Act3_AbyssalMine');
    expect(manifest.hasMidChapterSetPiece).toBe(true);
    expect(Object.keys(placements)).toHaveLength(manifest.randomizableItemIds.length);
    // Verify Act 2 coordinates are actually in the subterranean crypt range
    expect(placements['fuse_corroded'].y).toBeLessThan(0);
    expect(placements['fuse_corroded'].z).toBeLessThan(-35);

    // Solve Chapter 2 chain
    expect(puzzles.completeStep('valve_boiler_steam').success).toBe(true);
    expect(puzzles.completeStep('fuse_corroded').success).toBe(true);
    expect(puzzles.completeStep('seal_1').success).toBe(true);
    expect(puzzles.completeStep('seal_2').success).toBe(true);
    expect(puzzles.completeStep('crypt_descent_gate').success).toBe(true);
    expect(puzzles.isCompleted(manifest.exitObjectiveId)).toBe(true);
  });
});
