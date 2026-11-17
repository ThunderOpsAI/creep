/**
 * CollisionSystem.ts
 * Handles AABB collision resolution and line-of-sight checks against level geometry.
 */
import * as THREE from 'three';

export class CollisionSystem {
  private colliders: THREE.Box3[] = [];
  private raycaster = new THREE.Raycaster();

  public setColliders(boxes: THREE.Box3[]): void {
    this.colliders = boxes;
  }

  public addCollider(box: THREE.Box3): void {
    this.colliders.push(box);
  }

  public clear(): void {
    this.colliders = [];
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
