/**
 * SettingsStore.ts
 * Persists user settings (volume, sensitivity, FOV, quality, jumpscare intensity) in localStorage.
 */
import { QualityPreset } from './RenderSystem';

export type JumpscareIntensity = 'full' | 'reduced' | 'minimal';

export interface GameSettings {
  volume: number;
  sensitivity: number;
  fov: number;
  quality: QualityPreset;
  jumpscareIntensity: JumpscareIntensity;
  mobileControlsEnabled: boolean;
}

export const DEFAULT_SETTINGS: GameSettings = {
  volume: 0.75,
  sensitivity: 0.0022,
  fov: 75,
  quality: 'high',
  jumpscareIntensity: 'full',
  mobileControlsEnabled: false,
};

const SETTINGS_KEY = 'crawlspace_settings_v1';

export class SettingsStore {
  public static load(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return { ...DEFAULT_SETTINGS };
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  public static save(settings: GameSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage errors
    }
  }
}
