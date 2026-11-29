/**
 * PuzzleSystem.ts
 * Manages padlock, fuse box, valve, lore notes, and multi-step item chains
 * with optional per-run location randomization.
 */

export type PuzzleType = 'padlock' | 'fuse_box' | 'valve' | 'item_chain' | 'lore_note';

export interface PuzzleStep {
  id: string;
  type: PuzzleType;
  label: string;
  prerequisiteIds: string[];
  completed: boolean;
  optional?: boolean;
  code?: string;
}

export interface SpawnAnchor {
  id: string;
  x: number;
  y: number;
  z: number;
}

export class PuzzleSystem {
  private steps = new Map<string, PuzzleStep>();

  public registerStep(step: Omit<PuzzleStep, 'completed'>): void {
    this.steps.set(step.id, { ...step, completed: false });
  }

  public canComplete(id: string): { allowed: boolean; missingPrerequisites: string[] } {
    const step = this.steps.get(id);
    if (!step) return { allowed: false, missingPrerequisites: ['unknown_step'] };

    const missing = step.prerequisiteIds.filter((preId) => !this.steps.get(preId)?.completed);
    return { allowed: missing.length === 0, missingPrerequisites: missing };
  }

  public completeStep(id: string, enteredCode?: string): { success: boolean; reason?: string } {
    const step = this.steps.get(id);
    if (!step) return { success: false, reason: 'Puzzle not found' };
    if (step.completed) return { success: true };

    const check = this.canComplete(id);
    if (!check.allowed) {
      return {
        success: false,
        reason: `Requires: ${check.missingPrerequisites.join(', ')}`,
      };
    }

    if (step.type === 'padlock' && step.code && enteredCode !== step.code) {
      return { success: false, reason: 'Incorrect padlock code' };
    }

    step.completed = true;
    return { success: true };
  }

  public isCompleted(id: string): boolean {
    return this.steps.get(id)?.completed ?? false;
  }

  public getCompletedIds(): string[] {
    return Array.from(this.steps.values())
      .filter((s) => s.completed)
      .map((s) => s.id);
  }

  public getAllSteps(): PuzzleStep[] {
    return Array.from(this.steps.values()).map((s) => ({ ...s }));
  }

  public getActiveObjectives(): PuzzleStep[] {
    return Array.from(this.steps.values())
      .filter((s) => !s.completed && this.canComplete(s.id).allowed)
      .sort((a, b) => Number(Boolean(a.optional)) - Number(Boolean(b.optional)))
      .map((s) => ({ ...s }));
  }

  /**
   * Deterministically or randomly assigns key/puzzle items to candidate spawn anchors.
   */
  public static assignRandomizedLocations(
    itemIds: string[],
    anchors: SpawnAnchor[],
    rng: () => number = Math.random
  ): Record<string, SpawnAnchor> {
    if (anchors.length === 0) return {};
    const pool = [...anchors];
    // Fisher-Yates shuffle
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [pool[i], pool[j]] = [pool[j], pool[i]];
    }
    const result: Record<string, SpawnAnchor> = {};
    itemIds.forEach((id, idx) => {
      result[id] = pool[idx % pool.length];
    });
    return result;
  }
}
