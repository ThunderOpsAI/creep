/**
 * WeatherAndDecalsSystem.ts
 * Upgrades #7, #16, #17, #25, #34:
 * - Dynamic wounded blood-trail decals tracked by the Stalker
 * - Persistent broken bottle glass shards that emit crunch noise when walked over
 * - Environmental storytelling decals (chalk ritual sigils, claw scratches, damp sheen puddles)
 * - Exterior window lightning silhouettes during storms
 */
import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';

export interface BloodTrailPoint {
  position: THREE.Vector3;
  createdAt: number;
}

export interface BrokenGlassPatch {
  position: THREE.Vector3;
  radius: number;
}

export class WeatherAndDecalsSystem {
  private readonly group: THREE.Group;
  private readonly bloodPoints: BloodTrailPoint[] = [];
  private readonly glassPatches: BrokenGlassPatch[] = [];
  private readonly bloodGeo: THREE.PlaneGeometry;
  private readonly bloodMat: THREE.MeshStandardMaterial;
  private readonly glassGeo: THREE.CircleGeometry;
  private readonly glassMat: THREE.MeshStandardMaterial;
  private windowSilhouette: THREE.Mesh | null = null;
  private silhouetteTimer = 0;

  constructor(scene: THREE.Scene) {
    this.group = new THREE.Group();
    this.group.name = 'WeatherAndDecalsGroup';
    scene.add(this.group);

    this.bloodGeo = new THREE.PlaneGeometry(0.65, 0.65);
    this.bloodGeo.rotateX(-Math.PI / 2);
    this.bloodMat = new THREE.MeshStandardMaterial({
      map: ProceduralTextures.getBloodDecal(),
      transparent: true,
      roughness: 0.2,
      metalness: 0.05,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });

    this.glassGeo = new THREE.CircleGeometry(0.85, 9);
    this.glassGeo.rotateX(-Math.PI / 2);
    this.glassMat = new THREE.MeshStandardMaterial({
      map: ProceduralTextures.getShatteredGlass(),
      transparent: true,
      opacity: 0.85,
      roughness: 0.15,
      metalness: 0.4,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
  }

  public clear(): void {
    while (this.group.children.length > 0) {
      const child = this.group.children[0];
      this.group.remove(child);
    }
    this.bloodPoints.length = 0;
    this.glassPatches.length = 0;
    this.windowSilhouette = null;
  }

  /**
   * Drop a wounded blood decal (#7)
   */
  public dropBloodTrail(pos: THREE.Vector3, nowSec: number): void {
    if (this.bloodPoints.length > 32) {
      this.bloodPoints.shift();
    }
    const mesh = new THREE.Mesh(this.bloodGeo, this.bloodMat);
    mesh.position.set(pos.x, pos.y + 0.025, pos.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    const s = 0.75 + Math.random() * 0.55;
    mesh.scale.set(s, 1, s);
    this.group.add(mesh);
    this.bloodPoints.push({ position: pos.clone(), createdAt: nowSec });
  }

  /**
   * Returns freshest blood trail position within maxAgeSec for Stalker tracking (#7)
   */
  public getLatestBloodTrail(nowSec: number, maxAgeSec = 45): THREE.Vector3 | null {
    for (let i = this.bloodPoints.length - 1; i >= 0; i--) {
      if (nowSec - this.bloodPoints[i].createdAt <= maxAgeSec) {
        return this.bloodPoints[i].position;
      }
    }
    return null;
  }

  /**
   * Spawn persistent shattered glass shards where a thrown bottle lands (#34)
   */
  public spawnBottleShards(pos: THREE.Vector3): void {
    const mesh = new THREE.Mesh(this.glassGeo, this.glassMat);
    mesh.position.set(pos.x, pos.y + 0.028, pos.z);
    mesh.rotation.y = Math.random() * Math.PI * 2;
    this.group.add(mesh);
    this.glassPatches.push({ position: pos.clone(), radius: 1.05 });
  }

  /**
   * Checks if player is walking on shattered bottle glass (#34)
   */
  public isOnBottleShards(pos: THREE.Vector3): boolean {
    for (const p of this.glassPatches) {
      if (Math.abs(pos.y - p.position.y) < 1.2) {
        const dx = pos.x - p.position.x;
        const dz = pos.z - p.position.z;
        if (dx * dx + dz * dz <= p.radius * p.radius) return true;
      }
    }
    return false;
  }

  /**
   * Adds occult chalk sigils, claw scratches, and wet specular puddles (#16, #25)
   */
  public populateStorytellingDecals(act: 'Act1_Appalachian' | 'Act2_Gothic' | 'Act3_AbyssalMine'): void {
    const sigilMat = new THREE.MeshStandardMaterial({
      map: ProceduralTextures.getChalkSigilDecal(),
      transparent: true,
      roughness: 0.9,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });
    const wetPuddleMat = new THREE.MeshStandardMaterial({
      color: 0x0b1218,
      roughness: 0.08,
      metalness: 0.45,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    if (act === 'Act1_Appalachian') {
      // Occult chalk sigil in F3 Occult Study & B1 Crypt Threshold
      const sigil1 = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), sigilMat);
      sigil1.rotation.x = -Math.PI / 2;
      sigil1.position.set(-10, 13.53, -4);
      this.group.add(sigil1);

      const sigil2 = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 2.8), sigilMat);
      sigil2.rotation.x = -Math.PI / 2;
      sigil2.position.set(-8, -4.47, -29);
      this.group.add(sigil2);

      // Damp basement puddles for specular flashlight bounce (#16)
      const puddleCoords: [number, number, number, number][] = [
        [-12, -4.47, 2, 2.4],
        [2, -4.47, -6, 2.8],
        [14, -4.47, -20, 3.2],
      ];
      for (const [x, y, z, r] of puddleCoords) {
        const p = new THREE.Mesh(new THREE.CircleGeometry(r, 14), wetPuddleMat);
        p.rotation.x = -Math.PI / 2;
        p.position.set(x, y, z);
        this.group.add(p);
      }

      // Shifting exterior silhouette visible outside front window during lightning (#17)
      const silMat = new THREE.MeshBasicMaterial({ color: 0x050507, transparent: true, opacity: 0.0 });
      this.windowSilhouette = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.45, 2.6, 8), silMat);
      this.windowSilhouette.position.set(2.5, 1.3, 15.2);
      this.group.add(this.windowSilhouette);
    } else if (act === 'Act2_Gothic') {
      const sigil = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 4.4), sigilMat);
      sigil.rotation.x = -Math.PI / 2;
      sigil.position.set(0, -4.46, -54);
      this.group.add(sigil);
    } else {
      const puddle = new THREE.Mesh(new THREE.CircleGeometry(4.5, 16), wetPuddleMat);
      puddle.rotation.x = -Math.PI / 2;
      puddle.position.set(0, -14.96, -18);
      this.group.add(puddle);
    }
  }

  /**
   * Brief eerie silhouette flash outside porch window when lightning strikes (#17)
   */
  public onLightningStrike(): void {
    if (!this.windowSilhouette) return;
    this.silhouetteTimer = 0.75;
    this.windowSilhouette.position.x = (Math.random() - 0.5) * 8;
    const mat = this.windowSilhouette.material as THREE.MeshBasicMaterial;
    mat.opacity = 0.88;
  }

  public update(dt: number): void {
    if (this.windowSilhouette && this.silhouetteTimer > 0) {
      this.silhouetteTimer = Math.max(0, this.silhouetteTimer - dt);
      const mat = this.windowSilhouette.material as THREE.MeshBasicMaterial;
      mat.opacity = this.silhouetteTimer * 1.1;
    }
  }
}
