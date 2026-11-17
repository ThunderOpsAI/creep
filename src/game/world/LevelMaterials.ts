/**
 * LevelMaterials.ts
 * Shared Three.js material factory for procedural horror environments.
 */
import * as THREE from 'three';

export interface RoomPalette {
  wallColor: number;
  floorColor: number;
  ceilingColor: number;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  ambientIntensity: number;
}

export const CHAPTER_PALETTES: Record<number, RoomPalette> = {
  1: {
    wallColor: 0x2a2420,
    floorColor: 0x1e1915,
    ceilingColor: 0x181512,
    fogColor: 0x0d0b0a,
    fogDensity: 0.055,
    ambientColor: 0x26201c,
    ambientIntensity: 0.35,
  },
  2: {
    wallColor: 0x1e2228,
    floorColor: 0x14171c,
    ceilingColor: 0x101216,
    fogColor: 0x080a0e,
    fogDensity: 0.068,
    ambientColor: 0x1a2230,
    ambientIntensity: 0.28,
  },
  3: {
    wallColor: 0x241d18,
    floorColor: 0x16110e,
    ceilingColor: 0x0f0c0a,
    fogColor: 0x060504,
    fogDensity: 0.075,
    ambientColor: 0x201812,
    ambientIntensity: 0.22,
  },
};

export function createStandardMaterial(
  color: number,
  roughness = 0.88,
  metalness = 0.08
): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color,
    roughness,
    metalness,
  });
}
