import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { CollisionSystem } from '../systems/CollisionSystem';
import { AtmosphereController } from '../world/AtmosphereController';
import { RoomAtmosphereZone } from '../world/ChapterDefinitions';

describe('Multi-floor CollisionSystem & 3D Zone Bounds', () => {
  it('grounds player on current floor without snapping up through ceilings', () => {
    const collision = new CollisionSystem();
    collision.setFloorSurfaces([
      new THREE.Box3(new THREE.Vector3(-20, -4.2, -20), new THREE.Vector3(20, -4.0, 20)), // B1
      new THREE.Box3(new THREE.Vector3(-20, -0.2, -20), new THREE.Vector3(20, 0.0, 20)),  // GF
      new THREE.Box3(new THREE.Vector3(-20, 4.3, -20), new THREE.Vector3(20, 4.5, 20)),   // F1
      new THREE.Box3(new THREE.Vector3(-20, 8.8, -20), new THREE.Vector3(20, 9.0, 20)),   // F2
    ]);

    expect(collision.getGroundY(0, 0, -4.0)).toBeCloseTo(-4.0);
    expect(collision.getGroundY(0, 0, 0.0)).toBeCloseTo(0.0);
    expect(collision.getGroundY(0, 0, 4.5)).toBeCloseTo(4.5);
    expect(collision.getGroundY(0, 0, 9.0)).toBeCloseTo(9.0);
  });

  it('smoothly interpolates Y along a stair ramp and steps onto the upper landing', () => {
    const collision = new CollisionSystem();
    collision.setFloorSurfaces([
      new THREE.Box3(new THREE.Vector3(-10, -0.2, -10), new THREE.Vector3(10, 0.0, 10)),
      new THREE.Box3(new THREE.Vector3(-10, 4.3, -10), new THREE.Vector3(10, 4.5, 10)),
    ]);
    collision.setStairRamps([
      {
        id: 'grand_stairs_gf_f1',
        minX: -2,
        maxX: 2,
        minZ: -8,
        maxZ: 0,
        axis: 'z',
        startCoord: 0,
        endCoord: -8,
        startY: 0.0,
        endY: 4.5,
      },
    ]);

    // Walk up the ramp in small steps
    let footY = 0.0;
    for (let z = 0; z >= -8; z -= 0.5) {
      const nextY = collision.getGroundY(0, z, footY);
      expect(nextY).not.toBeNull();
      footY = nextY!;
    }
    expect(footY).toBeCloseTo(4.5);
    // Once at top, stepping onto F1 landing holds Y = 4.5
    expect(collision.getGroundY(5, -5, footY)).toBeCloseTo(4.5);
  });

  it('isolates stacked RoomAtmosphereZones by minY and maxY', () => {
    const ctrl = new AtmosphereController();
    const zones: RoomAtmosphereZone[] = [
      {
        id: 'b1_boiler',
        name: 'Boiler Room',
        bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, minY: -5, maxY: -0.5 },
        fogColor: 0x110000,
        fogDensity: 0.08,
        ambientColor: 0x220000,
        flickerIntensity: 0.5,
      },
      {
        id: 'gf_foyer',
        name: 'Foyer',
        bounds: { minX: -10, maxX: 10, minZ: -10, maxZ: 10, minY: -0.4, maxY: 4.0 },
        fogColor: 0x05080d,
        fogDensity: 0.04,
        ambientColor: 0x111122,
        flickerIntensity: 0.1,
      },
    ];

    expect(ctrl.findZone(zones, new THREE.Vector3(0, -2.3, 0))?.id).toBe('b1_boiler');
    expect(ctrl.findZone(zones, new THREE.Vector3(0, 1.7, 0))?.id).toBe('gf_foyer');
  });
});
