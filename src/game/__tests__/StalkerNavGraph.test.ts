import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { EstateNavGraph } from '../world/EstateNavGraph';
import { ESTATE_FLOOR_Y } from '../world/EstateLayout';

describe('EstateNavGraph Cross-Floor Pathfinding', () => {
  it('finds a connected path from Basement (B1) to Attic (F3) across stairs', () => {
    const graph = new EstateNavGraph();
    const fromB1 = new THREE.Vector3(-14, ESTATE_FLOOR_Y.B1, 0); // Root Cellar
    const toF3 = new THREE.Vector3(-2, ESTATE_FLOOR_Y.F3, -24);  // Occult Ritual Study

    const path = graph.findPath(fromB1, toF3);
    expect(path.length).toBeGreaterThan(4);
    expect(path[0].y).toBeCloseTo(ESTATE_FLOOR_Y.B1);
    expect(path[path.length - 1].y).toBeCloseTo(ESTATE_FLOOR_Y.F3);
  });

  it('biases patrol targets toward the player floor or adjacent floors', () => {
    const graph = new EstateNavGraph();
    let nearCount = 0;
    for (let i = 0; i < 40; i++) {
      const target = graph.getFloorBiasedPatrolTarget(ESTATE_FLOOR_Y.F2, () => (i % 10) / 10);
      const floorIdx = Math.round(target.y / 4.5);
      if (Math.abs(floorIdx - 2) <= 1) nearCount++;
    }
    expect(nearCount).toBeGreaterThanOrEqual(25);
  });
});
