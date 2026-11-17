/**
 * InstancedPropBuilder.ts
 * Batches repeated props into Three.js InstancedMesh with frustum culling enabled.
 */
import * as THREE from 'three';

export interface PropTransform {
  position: THREE.Vector3;
  rotationY?: number;
  scale?: THREE.Vector3;
}

export function buildInstancedProps(
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  transforms: PropTransform[]
): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(geometry, material, transforms.length);
  mesh.frustumCulled = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  const dummy = new THREE.Object3D();
  transforms.forEach((t, i) => {
    dummy.position.copy(t.position);
    dummy.rotation.set(0, t.rotationY ?? 0, 0);
    dummy.scale.copy(t.scale ?? new THREE.Vector3(1, 1, 1));
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  });

  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
