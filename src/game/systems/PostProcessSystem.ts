/**
 * PostProcessSystem.ts
 * Computes sanity-driven film grain, vignette, and chromatic aberration
 * with accessibility scaling for jumpscare intensity.
 */
import { JumpscareIntensity } from './SettingsStore';

export interface PostProcessUniforms {
  grainOpacity: number;
  vignetteStrength: number;
  chromaticAberrationPx: number;
  jumpscareFlashOpacity: number;
}

export class PostProcessSystem {
  public compute(
    sanity: number,
    stressLevel: number,
    jumpscareActive: boolean,
    jumpscareIntensity: JumpscareIntensity
  ): PostProcessUniforms {
    const lowSanityFactor = Math.max(0, Math.min(1, (100 - sanity) / 100));
    const combined = Math.max(lowSanityFactor, Math.min(1, stressLevel));

    const intensityMultiplier =
      jumpscareIntensity === 'full' ? 1.0 : jumpscareIntensity === 'reduced' ? 0.5 : 0.15;

    return {
      grainOpacity: Number((0.06 + combined * 0.24).toFixed(3)),
      vignetteStrength: Number((0.35 + combined * 0.55).toFixed(3)),
      chromaticAberrationPx: Number((combined * 4.5 * intensityMultiplier).toFixed(2)),
      jumpscareFlashOpacity: jumpscareActive ? Number((0.85 * intensityMultiplier).toFixed(2)) : 0,
    };
  }
}
