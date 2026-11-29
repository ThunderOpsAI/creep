/**
 * CollisionSystem.ts
 * Handles AABB collision resolution and line-of-sight checks against level geometry.
 */
import * as THREE from 'three';

export interface StairRamp {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startCoord: number;
  endCoord: number;
  startY: number;
  endY: number;
}

export class CollisionSystem {
  private colliders: THREE.Box3[] = [];
  private floorSurfaces: THREE.Box3[] = [];
  private stairRamps: StairRamp[] = [];
  private raycaster = new THREE.Raycaster();

  public setColliders(boxes: THREE.Box3[]): void {
    this.colliders = boxes;
  }

  public addCollider(box: THREE.Box3): void {
    this.colliders.push(box);
  }

  public setFloorSurfaces(surfaces: THREE.Box3[]): void {
    this.floorSurfaces = surfaces;
  }

  public setStairRamps(ramps: StairRamp[]): void {
    this.stairRamps = ramps;
  }

  public clear(): void {
    this.colliders = [];
    this.floorSurfaces = [];
    this.stairRamps = [];
  }

  /**
   * Returns the highest walkable floor or stair-ramp Y reachable from `currentFootY`
   * within `maxStepUp`, or `null` if no surfaces are registered at `(x, z)`.
   */
  public getGroundY(
    x: number,
    z: number,
    currentFootY: number,
    maxStepUp = 0.75
  ): number | null {
    let bestY: number | null = null;

    for (const ramp of this.stairRamps) {
      if (x >= ramp.minX && x <= ramp.maxX && z >= ramp.minZ && z <= ramp.maxZ) {
        const coord = ramp.axis === 'x' ? x : z;
        const span = ramp.endCoord - ramp.startCoord;
        const t = Math.abs(span) > 1e-5
          ? THREE.MathUtils.clamp((coord - ramp.startCoord) / span, 0, 1)
          : 0;
        const rampY = THREE.MathUtils.lerp(ramp.startY, ramp.endY, t);
        if (rampY <= currentFootY + maxStepUp) {
          if (bestY === null || rampY > bestY) {
            bestY = rampY;
          }
        }
      }
    }

    for (const slab of this.floorSurfaces) {
      if (
        x >= slab.min.x &&
        x <= slab.max.x &&
        z >= slab.min.z &&
        z <= slab.max.z &&
        slab.max.y <= currentFootY + maxStepUp
      ) {
        if (bestY === null || slab.max.y > bestY) {
          bestY = slab.max.y;
        }
      }
    }

    return bestY;
  }

  /**
   * Resolves horizontal movement against registered AABB colliders.
   */
  public resolveMovement(
    currentPos: THREE.Vector3,
    targetPos: THREE.Vector3,
    radius = 0.4,
    height = 1.6
  ): THREE.Vector3 {
    const resolved = currentPos.clone();

    // Test X axis
    const testX = new THREE.Vector3(targetPos.x, currentPos.y, currentPos.z);
    if (!this.collidesAt(testX, radius, height)) {
      resolved.x = targetPos.x;
    }

    // Test Z axis
    const testZ = new THREE.Vector3(resolved.x, currentPos.y, targetPos.z);
    if (!this.collidesAt(testZ, radius, height)) {
      resolved.z = targetPos.z;
    }

    return resolved;
  }

  public collidesAt(pos: THREE.Vector3, radius = 0.45, height = 1.8): boolean {
    const playerBox = new THREE.Box3(
      new THREE.Vector3(pos.x - radius, pos.y - height * 0.85, pos.z - radius),
      new THREE.Vector3(pos.x + radius, pos.y + height * 0.2, pos.z + radius)
    );

    for (const box of this.colliders) {
      if (playerBox.intersectsBox(box)) {
        return true;
      }
    }
    return false;
  }

  /**
   * Checks if there is an unobstructed line of sight between two points
   * against the given occluder meshes.
   */
  public hasLineOfSight(
    from: THREE.Vector3,
    to: THREE.Vector3,
    occluders: THREE.Object3D[]
  ): boolean {
    const dir = new THREE.Vector3().subVectors(to, from);
    const dist = dir.length();
    if (dist < 0.01) return true;

    dir.normalize();
    this.raycaster.set(from, dir);
    this.raycaster.far = dist;

    const hits = this.raycaster.intersectObjects(occluders, true);
    return hits.length === 0;
  }
}
