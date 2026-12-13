/**
 * AtmosphereController.ts
 * Handles per-room fog, ambient color palettes, and procedural light flicker.
 */
import * as THREE from 'three';
import { RoomAtmosphereZone } from './ChapterDefinitions';

export class AtmosphereController {
  private time = 0;

  public findZone(
    zones: RoomAtmosphereZone[],
    pos: THREE.Vector3
  ): RoomAtmosphereZone | null {
    for (const z of zones) {
      if (
        pos.x >= z.bounds.minX &&
        pos.x <= z.bounds.maxX &&
        pos.z >= z.bounds.minZ &&
        pos.z <= z.bounds.maxZ &&
        (z.bounds.minY === undefined || pos.y >= z.bounds.minY) &&
        (z.bounds.maxY === undefined || pos.y <= z.bounds.maxY)
      ) {
        return z;
      }
    }
    return zones[0] ?? null;
  }

  public update(
    dt: number,
    scene: THREE.Scene,
    ambientLight: THREE.AmbientLight | null,
    flickerLights: THREE.PointLight[],
    zones: RoomAtmosphereZone[],
    playerPos: THREE.Vector3,
    darknessFogBoost: number = 0
  ): void {
    this.time += dt;
    const zone = this.findZone(zones, playerPos);
    if (!zone) return;

    if (scene.fog instanceof THREE.FogExp2) {
      const targetColor = new THREE.Color(zone.fogColor);
      if (darknessFogBoost > 0.001) {
        targetColor.lerp(new THREE.Color(0x020204), Math.min(0.88, darknessFogBoost * 10));
      }
      scene.fog.color.lerp(targetColor, Math.min(1, dt * 3.0));
      scene.fog.density = THREE.MathUtils.lerp(
        scene.fog.density,
        zone.fogDensity + darknessFogBoost,
        Math.min(1, dt * 3.0)
      );
    }

    if (ambientLight) {
      ambientLight.color.lerp(new THREE.Color(zone.ambientColor), Math.min(1, dt * 2.0));
    }

    // Procedural light flicker scaled by room flickerIntensity
    for (let i = 0; i < flickerLights.length; i++) {
      const light = flickerLights[i];
      const wave =
        Math.sin(this.time * (11 + i * 3.1)) * 0.5 +
        Math.sin(this.time * (27 + i * 5.7)) * 0.5;
      const dip = wave < -0.55 ? 1 - zone.flickerIntensity : 1.0;
      const base = light.userData.baseIntensity ?? 1.2;
      light.intensity = base * dip;
    }
  }
}
