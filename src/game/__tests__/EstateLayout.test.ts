import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  ESTATE_ROOMS,
  ESTATE_ITEMS,
  ESTATE_STAIRS,
  ESTATE_ATMOSPHERE_ZONES,
  ESTATE_FLOOR_Y,
} from '../world/EstateLayout';
import { EstateBuilder } from '../world/EstateBuilder';

describe('5-Floor 31-Room Blackwood Estate Layout', () => {
  it('defines 31 rooms spanning all 5 floors (B1, GF, F1, F2, F3)', () => {
    expect(ESTATE_ROOMS).toHaveLength(31);
    const floors = new Set(ESTATE_ROOMS.map((r) => r.floor));
    expect(floors).toEqual(new Set(['B1', 'GF', 'F1', 'F2', 'F3']));
    expect(ESTATE_ATMOSPHERE_ZONES).toHaveLength(31);
  });

  it('enforces 0-1 interactive item per room and unique hiding spot IDs', () => {
    const roomIds = new Set(ESTATE_ROOMS.map((r) => r.id));
    const seenItemRooms = new Set<string>();
    const hidingIds = new Set<string>();

    for (const item of ESTATE_ITEMS) {
      expect(roomIds.has(item.roomId)).toBe(true);
      expect(seenItemRooms.has(item.roomId)).toBe(false);
      seenItemRooms.add(item.roomId);

      if (item.kind === 'HidingSpot') {
        expect(hidingIds.has(item.id)).toBe(false);
        hidingIds.add(item.id);
      }
    }
    expect(hidingIds.size).toBe(5);
  });

  it('connects all 5 floors via stairs and builds Three.js geometry cleanly', () => {
    expect(ESTATE_STAIRS.length).toBe(7);
    const scene = new THREE.Scene();
    const mat = new THREE.MeshStandardMaterial();
    const out = EstateBuilder.buildEstate(
      scene,
      [],
      [],
      [],
      new Map(),
      [],
      { woodMat: mat, wallpaperMat: mat, stoneMat: mat, metalMat: mat, darkWoodMat: mat }
    );

    expect(out.floorSurfaces.length).toBeGreaterThanOrEqual(31);
    expect(out.stairRamps).toHaveLength(7);
    expect(ESTATE_FLOOR_Y.F3 - ESTATE_FLOOR_Y.B1).toBe(18.0);
  });
});
