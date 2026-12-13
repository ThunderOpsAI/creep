/**
 * FlashlightAndToolsController.ts
 * Upgrades #12, #13, #19, #26, #34, #35, #37, #57, #58:
 * - Shadow-casting flashlight with radial 1970s cookie texture & quality preset tuning
 * - Powered Estate hallway sconces flicker-on when B1 generator is restored
 * - Visual barricade planks nailed onto barricaded doorways
 * - Dynamic floor culling hiding Estate floors >1 level away from player
 * - Bottle throw arc landing computation
 */
import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';
import { ESTATE_FLOOR_Y, type EstateFloorId } from '../world/EstateLayout';
import type { QualityPreset } from '../systems/RenderSystem';

const FLOOR_ORDER: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];

export class FlashlightAndToolsController {
  private sconcesPowered = false;
  private sconceSurgeTimer = 0;

  public configureFlashlightCookie(flashlight: THREE.SpotLight, isSoftwareGl: boolean): void {
    if (!isSoftwareGl) {
      flashlight.map = ProceduralTextures.getFlashlightCookie();
    }
  }

  public applyQualityPreset(params: {
    preset: QualityPreset;
    renderer: THREE.WebGLRenderer;
    flashlight: THREE.SpotLight;
    isSoftwareGl: boolean;
  }): void {
    const { preset, renderer, flashlight, isSoftwareGl } = params;
    if (isSoftwareGl || preset === 'low') {
      renderer.setPixelRatio(1);
      renderer.shadowMap.enabled = false;
      flashlight.castShadow = false;
    } else if (preset === 'medium') {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
      renderer.shadowMap.enabled = true;
      flashlight.castShadow = true;
      flashlight.shadow.mapSize.set(512, 512);
    } else {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = true;
      flashlight.castShadow = true;
      flashlight.shadow.mapSize.set(1024, 1024);
    }
  }

  /**
   * #13 Snap on hallway sconces with relay surge flicker when B1 breaker is restored
   */
  public activatePoweredSconces(
    sconces: THREE.PointLight[],
    bulbs: THREE.MeshStandardMaterial[]
  ): void {
    this.sconcesPowered = true;
    this.sconceSurgeTimer = 2.4;
    for (const b of bulbs) {
      b.color.setHex(0xffe5b0);
      b.emissive.setHex(0xff9f38);
      b.emissiveIntensity = 1.1;
    }
    for (const s of sconces) {
      s.intensity = 1.55;
    }
  }

  public updatePoweredSconces(dt: number, sconces: THREE.PointLight[]): void {
    if (!this.sconcesPowered || sconces.length === 0) return;
    if (this.sconceSurgeTimer > 0) {
      this.sconceSurgeTimer = Math.max(0, this.sconceSurgeTimer - dt);
      const buzz = Math.random() > 0.35 ? 1.75 : 0.35;
      for (const s of sconces) s.intensity = buzz;
    } else {
      for (const s of sconces) s.intensity = 1.45;
    }
  }

  /**
   * #26 Visually nail 2 angled timber barricade planks onto a door
   */
  public attachBarricadePlanksVisual(doorMesh: THREE.Object3D): void {
    if (doorMesh.getObjectByName('BarricadePlanksVisual')) return;
    const group = new THREE.Group();
    group.name = 'BarricadePlanksVisual';
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x5c3d22, roughness: 0.92 });
    const p1 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, 0.08), plankMat);
    p1.position.set(0, 0.25, 0.22);
    p1.rotation.z = 0.14;
    const p2 = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.2, 0.08), plankMat);
    p2.position.set(0, -0.25, 0.22);
    p2.rotation.z = -0.11;
    group.add(p1, p2);
    doorMesh.add(group);
  }

  /**
   * #58 Dynamic floor culling: only keep Estate floor props/lights active within ±1 floor of player
   */
  public updateFloorCulling(
    playerY: number,
    floorGroups: Map<string, THREE.Group> | undefined
  ): EstateFloorId {
    let closestFloor: EstateFloorId = 'GF';
    let bestDist = Infinity;
    for (const f of FLOOR_ORDER) {
      const d = Math.abs(playerY - ESTATE_FLOOR_Y[f]);
      if (d < bestDist) {
        bestDist = d;
        closestFloor = f;
      }
    }

    if (floorGroups && floorGroups.size > 0) {
      const activeIdx = FLOOR_ORDER.indexOf(closestFloor);
      for (let i = 0; i < FLOOR_ORDER.length; i++) {
        const g = floorGroups.get(FLOOR_ORDER[i]);
        if (g) {
          g.visible = Math.abs(i - activeIdx) <= 1;
        }
      }
    }
    return closestFloor;
  }

  /**
   * #34 Compute landing point for a thrown glass bottle
   */
  public computeBottleLanding(origin: THREE.Vector3, dir: THREE.Vector3, floorY: number): THREE.Vector3 {
    const landing = origin.clone().addScaledVector(dir, 8.5);
    landing.y = floorY;
    return landing;
  }
}
