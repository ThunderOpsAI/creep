/**
 * PostProcessSystem.ts
 * Computes sanity-driven film grain, vignette, chromatic aberration,
 * critical BPM/O2 peripheral tunneling (#74), lens glare (#75),
 * mud & blood edge vignettes (#77), 1974 Super-8 Film Stock LUTs (#80),
 * and colorblind accessibility CSS filter matrices (#115).
 */
import { ColorblindPreset, FilmStockPreset } from './GameState';
import { JumpscareIntensity } from './SettingsStore';

export interface PostProcessUniforms {
  grainOpacity: number;
  vignetteStrength: number;
  chromaticAberrationPx: number;
  jumpscareFlashOpacity: number;
  peripheralTunnelStrength: number;
  desaturationAmount: number;
  mudVignetteOpacity: number;
  bloodDropletOpacity: number;
  lensGlareOpacity: number;
  filmCssFilter: string;
}

export interface PostProcessOptions {
  heartRateBpm?: number;
  oxygen?: number;
  isWounded?: boolean;
  mudVignetteTimer?: number;
  lensGlareIntensity?: number;
  filmStock?: FilmStockPreset;
  colorblindMode?: ColorblindPreset;
  monochromeVHS?: boolean;
}

const FILM_STOCK_FILTERS: Record<FilmStockPreset, string> = {
  standard: '',
  kodachrome74: 'contrast(1.14) saturate(1.18) sepia(0.16) hue-rotate(-6deg)',
  noirBW: 'grayscale(1) contrast(1.28) brightness(0.95)',
  cryptGreen: 'sepia(0.35) hue-rotate(68deg) saturate(1.2) contrast(1.12)',
  sepiaArchive: 'sepia(0.68) contrast(1.08) brightness(0.94)',
};

const COLORBLIND_FILTERS: Record<ColorblindPreset, string> = {
  none: '',
  protanopia: 'sepia(0.18) hue-rotate(-14deg) saturate(1.15) contrast(1.08)',
  deuteranopia: 'sepia(0.14) hue-rotate(18deg) saturate(1.18) contrast(1.08)',
  tritanopia: 'sepia(0.2) hue-rotate(152deg) saturate(0.95) contrast(1.08)',
};

export class PostProcessSystem {
  public compute(
    sanity: number,
    stressLevel: number,
    jumpscareActive: boolean,
    jumpscareIntensity: JumpscareIntensity,
    options?: PostProcessOptions
  ): PostProcessUniforms {
    const lowSanityFactor = Math.max(0, Math.min(1, (100 - sanity) / 100));
    const combined = Math.max(lowSanityFactor, Math.min(1, stressLevel));

    const intensityMultiplier =
      jumpscareIntensity === 'full' ? 1.0 : jumpscareIntensity === 'reduced' ? 0.5 : 0.15;

    // #74 Critical BPM (> 155) or low O2 (< 25%) peripheral tunneling
    const bpm = options?.heartRateBpm ?? 65;
    const o2 = options?.oxygen ?? 100;
    const bpmTunnel = bpm > 155 ? Math.min(1, (bpm - 155) / 35) : 0;
    const o2Tunnel = o2 < 25 ? Math.min(1, (25 - o2) / 25) : 0;
    const peripheralTunnelStrength = Number(Math.max(bpmTunnel, o2Tunnel).toFixed(3));
    const desaturationAmount = Number((peripheralTunnelStrength * 0.55 + lowSanityFactor * 0.2).toFixed(3));

    // #77 Mud & Blood edge vignette
    const mudVignetteOpacity = Number(Math.min(0.85, (options?.mudVignetteTimer ?? 0) * 0.25).toFixed(3));
    const bloodDropletOpacity = options?.isWounded ? Number((0.45 + bpmTunnel * 0.35).toFixed(3)) : 0;

    // #75 Lens scratches & glare
    const lensGlareOpacity = Number(Math.max(0, Math.min(0.85, options?.lensGlareIntensity ?? 0)).toFixed(3));

    // #80 Film Stock + #115 Colorblind Filter Composition (discrete presets only so WebGL canvas never flickers)
    const stockFilter = options?.monochromeVHS
      ? 'grayscale(1) contrast(1.22)'
      : FILM_STOCK_FILTERS[options?.filmStock ?? 'standard'];
    const cbFilter = COLORBLIND_FILTERS[options?.colorblindMode ?? 'none'];

    const filmCssFilter = [stockFilter, cbFilter].filter(Boolean).join(' ').trim();

    return {
      grainOpacity: Number((0.06 + combined * 0.24 + (options?.filmStock === 'kodachrome74' ? 0.05 : 0)).toFixed(3)),
      vignetteStrength: Number((0.35 + combined * 0.55 + peripheralTunnelStrength * 0.25).toFixed(3)),
      chromaticAberrationPx: Number(
        ((combined * 4.5 + peripheralTunnelStrength * 3.8) * intensityMultiplier).toFixed(2)
      ),
      jumpscareFlashOpacity: jumpscareActive ? Number((0.85 * intensityMultiplier).toFixed(2)) : 0,
      peripheralTunnelStrength,
      desaturationAmount,
      mudVignetteOpacity,
      bloodDropletOpacity,
      lensGlareOpacity,
      filmCssFilter,
    };
  }
}
