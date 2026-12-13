/**
 * SettingsStore.ts
 * Persists user settings (volume, sensitivity, FOV, quality, jumpscare intensity,
 * accessibility captions, diegetic HUD, invertY, toggle crouch/sprint, keybinds)
 * and personal-best run dossiers in localStorage.
 */
import { QualityPreset } from './RenderSystem';
import {
  ColorblindPreset,
  DEFAULT_SANDBOX_CONFIG,
  DifficultySandboxConfig,
  FilmStockPreset,
} from './GameState';

export type JumpscareIntensity = 'full' | 'reduced' | 'minimal';

export interface KeybindMap {
  interact: string;
  flashlight: string;
  crouch: string;
  sprint: string;
  holdBreath: string;
  dynamo: string;
  zippo: string;
  camera: string;
  bottle: string;
  barricade: string;
  map: string;
  leanLeft: string;
  leanRight: string;
  journal: string;
  chalk: string;
  timer: string;
  syringe: string;
  focusBeam: string;
  pingWheel: string;
  saltWard: string;
  doorWedge: string;
  compass: string;
  bestiary: string;
  smellingSalts: string;
}

export const DEFAULT_KEYBINDS: KeybindMap = {
  interact: 'KeyE',
  flashlight: 'KeyF',
  crouch: 'KeyC',
  sprint: 'ShiftLeft',
  holdBreath: 'Space',
  dynamo: 'KeyR',
  zippo: 'KeyL',
  camera: 'KeyQ',
  bottle: 'KeyT',
  barricade: 'KeyB',
  map: 'KeyM',
  leanLeft: 'KeyZ',
  leanRight: 'KeyX',
  journal: 'KeyJ',
  chalk: 'KeyK',
  timer: 'KeyU',
  syringe: 'KeyY',
  focusBeam: 'KeyV',
  pingWheel: 'Tab',
  saltWard: 'KeyH',
  doorWedge: 'KeyG',
  compass: 'KeyN',
  bestiary: 'KeyI',
  smellingSalts: 'KeyO',
};

export interface LoadoutPreset {
  id: number;
  name: string;
  perk: string;
  filmStock: FilmStockPreset;
  mutators: {
    zippoOnly: boolean;
    monochromeVHS: boolean;
    relentlessStalker: boolean;
    fragileSanity: boolean;
    doppelgangerPhantom: boolean;
  };
}

export const DEFAULT_LOADOUT_PRESETS: LoadoutPreset[] = [
  {
    id: 1,
    name: 'Stealth Archivist',
    perk: 'SilentSoles',
    filmStock: 'standard',
    mutators: { zippoOnly: false, monochromeVHS: false, relentlessStalker: false, fragileSanity: false, doppelgangerPhantom: false },
  },
  {
    id: 2,
    name: '1974 VHS Hardcore',
    perk: 'Eveready',
    filmStock: 'kodachrome74',
    mutators: { zippoOnly: false, monochromeVHS: true, relentlessStalker: true, fragileSanity: false, doppelgangerPhantom: false },
  },
  {
    id: 3,
    name: 'Nightmare Twin',
    perk: 'IronNerves',
    filmStock: 'noirBW',
    mutators: { zippoOnly: true, monochromeVHS: false, relentlessStalker: true, fragileSanity: true, doppelgangerPhantom: true },
  },
];

export interface GameSettings {
  volume: number;
  sensitivity: number;
  fov: number;
  quality: QualityPreset;
  jumpscareIntensity: JumpscareIntensity;
  mobileControlsEnabled: boolean;
  invertY: boolean;
  toggleCrouch: boolean;
  toggleSprint: boolean;
  closedCaptions: boolean;
  diegeticHud: boolean;
  filmStock: FilmStockPreset;
  colorblindMode: ColorblindPreset;
  highContrastOutlines: boolean;
  nightAudioMode: boolean;
  showPerfOverlay: boolean;
  autoAdaptiveQuality: boolean;
  showSpeedrunSplits: boolean;
  showAudioRadar: boolean;
  loadoutPresets: LoadoutPreset[];
  sandboxDifficulty: DifficultySandboxConfig;
  keybinds: KeybindMap;
}

export const DEFAULT_SETTINGS: GameSettings = {
  volume: 0.75,
  sensitivity: 0.0022,
  fov: 75,
  quality: 'high',
  jumpscareIntensity: 'full',
  mobileControlsEnabled: false,
  invertY: false,
  toggleCrouch: false,
  toggleSprint: false,
  closedCaptions: true,
  diegeticHud: false,
  filmStock: 'standard',
  colorblindMode: 'none',
  highContrastOutlines: false,
  nightAudioMode: false,
  showPerfOverlay: false,
  autoAdaptiveQuality: true,
  showSpeedrunSplits: false,
  showAudioRadar: true,
  loadoutPresets: DEFAULT_LOADOUT_PRESETS.map((p) => ({ ...p, mutators: { ...p.mutators } })),
  sandboxDifficulty: { ...DEFAULT_SANDBOX_CONFIG },
  keybinds: { ...DEFAULT_KEYBINDS },
};

export interface DailyChallengeRecord {
  rank: 'S' | 'A' | 'B' | 'C';
  seconds: number;
  stealthRating: number;
}

export interface RunDossierRecord {
  bestRank: 'S' | 'A' | 'B' | 'C';
  fastestSeconds: number;
  bestStealthRating: number;
  totalRunsCompleted: number;
  unlockedSkins: string[];
  vhsRecoveredIds: string[];
  lastCompletedAt: string;
  dailyRecords?: Record<string, DailyChallengeRecord>;
  bestSplits?: { act1Sec: number | null; act2Sec: number | null; act3Sec: number | null };
  highestMasteryMedal?: 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Obsidian';
}

const SETTINGS_KEY = 'crawlspace_settings_v2';
const DOSSIER_KEY = 'crawlspace_dossier_v1';

const RANK_ORDER: Record<'S' | 'A' | 'B' | 'C', number> = { S: 4, A: 3, B: 2, C: 1 };

export interface DailyChallengeSpec {
  dateKey: string;
  seed: number;
  title: string;
  mutators: {
    zippoOnly: boolean;
    monochromeVHS: boolean;
    relentlessStalker: boolean;
    fragileSanity: boolean;
    doppelgangerPhantom: boolean;
  };
}

export class SettingsStore {
  public static load(): GameSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY) || localStorage.getItem('crawlspace_settings_v1');
      if (!raw) {
        return {
          ...DEFAULT_SETTINGS,
          sandboxDifficulty: { ...DEFAULT_SANDBOX_CONFIG },
          keybinds: { ...DEFAULT_KEYBINDS },
        };
      }
      const parsed = JSON.parse(raw) as Partial<GameSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        sandboxDifficulty: {
          ...DEFAULT_SANDBOX_CONFIG,
          ...(parsed.sandboxDifficulty ?? {}),
        },
        keybinds: {
          ...DEFAULT_KEYBINDS,
          ...(parsed.keybinds ?? {}),
        },
      };
    } catch {
      return {
        ...DEFAULT_SETTINGS,
        sandboxDifficulty: { ...DEFAULT_SANDBOX_CONFIG },
        keybinds: { ...DEFAULT_KEYBINDS },
      };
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

export class DossierStore {
  public static getDailyChallengeSpec(date: Date = new Date()): DailyChallengeSpec {
    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${d}`;
    const seed = Number(`${y}${m}${d}`);
    const dayIndex = (y * 372 + (date.getUTCMonth() + 1) * 31 + date.getUTCDate()) % 5;

    const presets: Omit<DailyChallengeSpec, 'dateKey' | 'seed'>[] = [
      {
        title: 'Blackout Archive',
        mutators: { zippoOnly: true, monochromeVHS: true, relentlessStalker: false, fragileSanity: false, doppelgangerPhantom: false },
      },
      {
        title: 'Twin Shadows',
        mutators: { zippoOnly: false, monochromeVHS: false, relentlessStalker: false, fragileSanity: true, doppelgangerPhantom: true },
      },
      {
        title: 'Relentless Harvest',
        mutators: { zippoOnly: false, monochromeVHS: false, relentlessStalker: true, fragileSanity: false, doppelgangerPhantom: false },
      },
      {
        title: 'Found Footage 1974',
        mutators: { zippoOnly: false, monochromeVHS: true, relentlessStalker: true, fragileSanity: true, doppelgangerPhantom: false },
      },
      {
        title: 'Appalachian Nightmare',
        mutators: { zippoOnly: false, monochromeVHS: false, relentlessStalker: true, fragileSanity: true, doppelgangerPhantom: true },
      },
    ];

    return {
      dateKey,
      seed,
      ...presets[dayIndex],
    };
  }

  public static load(): RunDossierRecord | null {
    try {
      const raw = localStorage.getItem(DOSSIER_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as RunDossierRecord;
    } catch {
      return null;
    }
  }

  public static recordCompletion(entry: {
    rank: 'S' | 'A' | 'B' | 'C';
    completionTime: number;
    stealthRating: number;
    vhsRecoveredIds: string[];
    dailyDateKey?: string | null;
  }): RunDossierRecord {
    const prev = this.load();
    const mergedVhs = Array.from(
      new Set([...(prev?.vhsRecoveredIds ?? []), ...entry.vhsRecoveredIds])
    );
    const skins = new Set<string>(prev?.unlockedSkins ?? []);
    if (entry.rank === 'S' || entry.rank === 'A') skins.add('Consecrated Blue Lantern');
    if (entry.rank === 'S') skins.add('Harlan 1974 Brass Zippo');
    if (entry.stealthRating >= 85) skins.add('Ghost of Blackwood Emblem');
    if (entry.dailyDateKey) skins.add('Daily Archive Witness Badge');

    const bestRank =
      prev && RANK_ORDER[prev.bestRank] > RANK_ORDER[entry.rank] ? prev.bestRank : entry.rank;
    const fastestSeconds =
      prev && prev.fastestSeconds > 0
        ? Math.min(prev.fastestSeconds, entry.completionTime)
        : entry.completionTime;

    const dailyRecords: Record<string, DailyChallengeRecord> = { ...(prev?.dailyRecords ?? {}) };
    if (entry.dailyDateKey) {
      const existing = dailyRecords[entry.dailyDateKey];
      if (
        !existing ||
        RANK_ORDER[entry.rank] > RANK_ORDER[existing.rank] ||
        (RANK_ORDER[entry.rank] === RANK_ORDER[existing.rank] && entry.completionTime < existing.seconds)
      ) {
        dailyRecords[entry.dailyDateKey] = {
          rank: entry.rank,
          seconds: entry.completionTime,
          stealthRating: entry.stealthRating,
        };
      }
    }

    const next: RunDossierRecord = {
      bestRank,
      fastestSeconds,
      bestStealthRating: Math.max(prev?.bestStealthRating ?? 0, entry.stealthRating),
      totalRunsCompleted: (prev?.totalRunsCompleted ?? 0) + 1,
      unlockedSkins: Array.from(skins),
      vhsRecoveredIds: mergedVhs,
      lastCompletedAt: new Date().toISOString(),
      dailyRecords,
    };

    try {
      localStorage.setItem(DOSSIER_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage errors
    }
    return next;
  }

  // #176 Export / Import full Save Dossier JSON
  public static exportJson(): string {
    const payload = {
      version: 13,
      exportedAt: new Date().toISOString(),
      dossier: this.load(),
      settings: SettingsStore.load(),
    };
    return JSON.stringify(payload, null, 2);
  }

  public static importJson(rawJson: string): { ok: boolean; error?: string } {
    try {
      const parsed = JSON.parse(rawJson) as {
        dossier?: RunDossierRecord | null;
        settings?: Partial<GameSettings>;
      };
      if (parsed.dossier && typeof parsed.dossier === 'object') {
        localStorage.setItem(DOSSIER_KEY, JSON.stringify(parsed.dossier));
      }
      if (parsed.settings && typeof parsed.settings === 'object') {
        const merged = {
          ...SettingsStore.load(),
          ...parsed.settings,
          keybinds: { ...DEFAULT_KEYBINDS, ...(parsed.settings.keybinds ?? {}) },
        };
        SettingsStore.save(merged);
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Invalid dossier JSON format.' };
    }
  }
}
