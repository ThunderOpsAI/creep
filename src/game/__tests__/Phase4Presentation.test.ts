import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { PostProcessSystem } from '../systems/PostProcessSystem';
import { SettingsStore, DEFAULT_SETTINGS } from '../systems/SettingsStore';
import { buildInstancedProps } from '../world/InstancedPropBuilder';

describe('Phase 4 Presentation & Reach', () => {
  it('scales post-processing grain, vignette, and jumpscare flash with sanity and accessibility', () => {
    const pp = new PostProcessSystem();
    const calm = pp.compute(100, 0, false, 'full');
    const panicked = pp.compute(15, 0.9, true, 'full');
    const accessible = pp.compute(15, 0.9, true, 'minimal');

    expect(panicked.grainOpacity).toBeGreaterThan(calm.grainOpacity);
    expect(panicked.vignetteStrength).toBeGreaterThan(calm.vignetteStrength);
    expect(accessible.jumpscareFlashOpacity).toBeLessThan(panicked.jumpscareFlashOpacity);
  });

  it('loads default settings cleanly when storage is unavailable', () => {
    const loaded = SettingsStore.load();
    expect(loaded.fov).toBe(DEFAULT_SETTINGS.fov);
    expect(loaded.jumpscareIntensity).toBe('full');
  });

  it('creates frustum-culled InstancedMesh for repeated props', () => {
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshStandardMaterial();
    const instanced = buildInstancedProps(geo, mat, [
      { position: new THREE.Vector3(0, 0, 0) },
      { position: new THREE.Vector3(3, 0, 4), rotationY: Math.PI / 2 },
    ]);

    expect(instanced.count).toBe(2);
    expect(instanced.frustumCulled).toBe(true);
    geo.dispose();
    mat.dispose();
  });
});
