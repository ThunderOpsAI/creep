/**
 * CheckpointSystem.ts
 * Persistent checkpoint save/resume using localStorage.
 * Returns explicit null/error states on missing or invalid data (never mock fallbacks).
 */
import { LevelAct } from './GameState';

const CHECKPOINT_STORAGE_KEY = 'crawlspace_checkpoint_v1';

export interface CheckpointData {
  version: number;
  act: LevelAct;
  position: { x: number; y: number; z: number };
  health: number;
  sanity: number;
  battery: number;
  stamina: number;
  completedPuzzles: string[];
  collectedItems: string[];
  savedAt: string;
}

export class CheckpointSystem {
  public static save(data: Omit<CheckpointData, 'version' | 'savedAt'>): boolean {
    try {
      const payload: CheckpointData = {
        ...data,
        version: 1,
        savedAt: new Date().toISOString(),
      };
      localStorage.setItem(CHECKPOINT_STORAGE_KEY, JSON.stringify(payload));
      return true;
    } catch {
      return false;
    }
  }

  public static load(): { data: CheckpointData | null; error?: string } {
    try {
      const raw = localStorage.getItem(CHECKPOINT_STORAGE_KEY);
      if (!raw) return { data: null };
      const parsed = JSON.parse(raw) as Partial<CheckpointData>;
      if (
        parsed.version !== 1 ||
        !parsed.act ||
        !parsed.position ||
        typeof parsed.health !== 'number'
      ) {
        return { data: null, error: 'Corrupt checkpoint data' };
      }
      return { data: parsed as CheckpointData };
    } catch {
      return { data: null, error: 'Failed to read checkpoint' };
    }
  }

  public static clear(): void {
    try {
      localStorage.removeItem(CHECKPOINT_STORAGE_KEY);
    } catch {
      // Ignore storage errors in restricted environments
    }
  }
}
