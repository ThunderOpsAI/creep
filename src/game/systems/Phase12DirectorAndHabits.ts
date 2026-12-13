/**
 * Phase12DirectorAndHabits.ts
 * Implements:
 * - #61 Dynamic Light-Switch Sabotage (Rage Tier 2+ Stalker trips hallway sconces)
 * - #62 Acoustic Mimicry Decoys (low-sanity radio static / muffled door knocks)
 * - #67 Mannequin Micro-Poses & Head-Turn Telegraph
 * - #69 Multi-Stalker / Doppelganger Nightmare Mutator (silent cross-floor phantom)
 * - #70 Adaptive Learning Between Acts (records hiding/sprinting/crawlspace dominance)
 * - #90 Weather Escalation Across Act I (drizzle -> gale/hail per installed fuse)
 * - #113 Run Timeline & Heatmap Replay Recorder
 */
import * as THREE from 'three';
import { PlayerHabitType, RunTimelinePoint } from './GameState';
import { ESTATE_FLOOR_Y, EstateFloorId } from '../world/EstateLayout';

export interface WeatherStageSpec {
  stage: 0 | 1 | 2 | 3;
  label: string;
  rainDensity: number;
  windIntensity: number;
  thunderIntervalMin: number;
  thunderIntervalMax: number;
  fogDensityBoost: number;
}

export interface AdaptiveHabitCounter {
  dominantHabit: PlayerHabitType;
  hidingCheckBoost: number;
  chaseSpeedBoost: number;
  crawlspaceAmbushBoost: number;
  counterDescription: string;
}

export class Phase12DirectorAndHabits {
  // #70 Habit Telemetry
  private hideSeconds = 0;
  private sprintSeconds = 0;
  private crawlSeconds = 0;
  private totalTrackedSeconds = 0;

  // #61 Light Sabotage
  private sabotageCooldown = 22;
  private sabotagedLights: { light: THREE.Light; baseIntensity: number; restoreAt: number }[] = [];

  // #62 Acoustic Mimicry
  private mimicCooldown = 34;

  // #69 Doppelganger Phantom
  private phantomGroup: THREE.Group | null = null;
  private phantomFloor: EstateFloorId = 'F2';
  private phantomAngle = 0;
  private phantomActive = false;

  // #67 Mannequins
  private mannequins: THREE.Object3D[] = [];
  private mannequinPulseTimer = 8;

  // #113 Timeline Recorder
  private timeline: RunTimelinePoint[] = [];
  private breadcrumbTimer = 0;
  private runElapsed = 0;

  public reset(): void {
    this.hideSeconds = 0;
    this.sprintSeconds = 0;
    this.crawlSeconds = 0;
    this.totalTrackedSeconds = 0;
    this.sabotageCooldown = 22;
    this.sabotagedLights = [];
    this.mimicCooldown = 34;
    this.timeline = [];
    this.breadcrumbTimer = 0;
    this.runElapsed = 0;
    this.mannequins = [];
  }

  public registerMannequins(objs: THREE.Object3D[]): void {
    this.mannequins = objs;
  }

  // #70 Track player escape habits during Act I
  public recordHabitTick(dt: number, isHiding: boolean, isSprinting: boolean, inCrawlspace: boolean): void {
    this.runElapsed += dt;
    this.totalTrackedSeconds += dt;
    if (isHiding) this.hideSeconds += dt;
    if (isSprinting) this.sprintSeconds += dt;
    if (inCrawlspace) this.crawlSeconds += dt;
  }

  public getAdaptiveCounter(): AdaptiveHabitCounter {
    const total = Math.max(1, this.totalTrackedSeconds);
    const hideRatio = this.hideSeconds / total;
    const sprintRatio = this.sprintSeconds / total;
    const crawlRatio = this.crawlSeconds / total;

    if (hideRatio >= sprintRatio && hideRatio >= crawlRatio && hideRatio > 0.14) {
      return {
        dominantHabit: 'hider',
        hidingCheckBoost: 1.35,
        chaseSpeedBoost: 1.0,
        crawlspaceAmbushBoost: 1.05,
        counterDescription: 'Stalker learned your locker habits and inspects hiding furniture sooner.',
      };
    }
    if (sprintRatio >= hideRatio && sprintRatio >= crawlRatio && sprintRatio > 0.16) {
      return {
        dominantHabit: 'sprinter',
        hidingCheckBoost: 1.0,
        chaseSpeedBoost: 1.12,
        crawlspaceAmbushBoost: 1.0,
        counterDescription: 'Stalker anticipates sprint routes and closes hallway gaps faster.',
      };
    }
    if (crawlRatio > 0.12) {
      return {
        dominantHabit: 'crawler',
        hidingCheckBoost: 1.05,
        chaseSpeedBoost: 1.0,
        crawlspaceAmbushBoost: 1.4,
        counterDescription: 'Stalker listens aggressively at low vents and crawlspace entries.',
      };
    }
    return {
      dominantHabit: 'balanced',
      hidingCheckBoost: 1.0,
      chaseSpeedBoost: 1.0,
      crawlspaceAmbushBoost: 1.0,
      counterDescription: 'No single escape habit dominates yet.',
    };
  }

  // #90 Weather Escalation based on fuses collected/installed
  public static getWeatherStage(fusesCollected: number): WeatherStageSpec {
    const stage = Math.min(3, Math.max(0, fusesCollected)) as 0 | 1 | 2 | 3;
    const table: Record<0 | 1 | 2 | 3, WeatherStageSpec> = {
      0: {
        stage: 0,
        label: 'Drizzle',
        rainDensity: 0.45,
        windIntensity: 0.35,
        thunderIntervalMin: 26,
        thunderIntervalMax: 42,
        fogDensityBoost: 0,
      },
      1: {
        stage: 1,
        label: 'Heavy Rain',
        rainDensity: 0.72,
        windIntensity: 0.58,
        thunderIntervalMin: 18,
        thunderIntervalMax: 30,
        fogDensityBoost: 0.004,
      },
      2: {
        stage: 2,
        label: 'Appalachian Squall',
        rainDensity: 0.92,
        windIntensity: 0.8,
        thunderIntervalMin: 12,
        thunderIntervalMax: 22,
        fogDensityBoost: 0.008,
      },
      3: {
        stage: 3,
        label: 'Hail & Gale Blackout',
        rainDensity: 1.0,
        windIntensity: 1.0,
        thunderIntervalMin: 7,
        thunderIntervalMax: 14,
        fogDensityBoost: 0.013,
      },
    };
    return table[stage];
  }

  // #61 Stalker Dynamic Light-Switch Sabotage on Rage Tier >= 2
  public updateLightSabotage(
    dt: number,
    rageTier: number,
    stalkerPos: THREE.Vector3,
    scene: THREE.Scene,
    onSabotage: (pos: THREE.Vector3) => void
  ): void {
    const now = this.runElapsed;
    for (let i = this.sabotagedLights.length - 1; i >= 0; i--) {
      const entry = this.sabotagedLights[i];
      if (now >= entry.restoreAt) {
        entry.light.intensity = entry.baseIntensity;
        this.sabotagedLights.splice(i, 1);
      }
    }

    if (rageTier < 2) return;
    this.sabotageCooldown -= dt;
    if (this.sabotageCooldown > 0) return;

    let closest: THREE.PointLight | null = null;
    let closestDist = 9.5;
    scene.traverse((obj) => {
      if ((obj as THREE.PointLight).isPointLight && obj.name !== 'StalkerEyeLight') {
        const pl = obj as THREE.PointLight;
        if (pl.intensity > 0.3) {
          const wp = new THREE.Vector3();
          pl.getWorldPosition(wp);
          const d = wp.distanceTo(stalkerPos);
          if (d < closestDist) {
            closestDist = d;
            closest = pl;
          }
        }
      }
    });

    if (closest) {
      const targetLight = closest as THREE.PointLight;
      const baseIntensity = targetLight.intensity;
      targetLight.intensity = 0.02;
      this.sabotagedLights.push({
        light: targetLight,
        baseIntensity,
        restoreAt: now + 18,
      });
      this.sabotageCooldown = 26;
      const wp = new THREE.Vector3();
      targetLight.getWorldPosition(wp);
      onSabotage(wp);
    } else {
      this.sabotageCooldown = 6;
    }
  }

  // #62 Low-Sanity Acoustic Mimicry Decoy
  public updateAcousticMimicry(
    dt: number,
    sanity: number,
    stalkerPos: THREE.Vector3,
    onMimic: (kind: 'radio' | 'knock', pos: THREE.Vector3) => void
  ): void {
    if (sanity > 65) return;
    this.mimicCooldown -= dt;
    if (this.mimicCooldown > 0) return;
    this.mimicCooldown = 28 + Math.random() * 20;
    const kind = Math.random() > 0.5 ? 'radio' : 'knock';
    onMimic(kind, stalkerPos.clone());
  }

  // #67 Mannequin Micro-Poses & Head-Turn Telegraph
  public updateMannequins(dt: number, playerPos: THREE.Vector3, cameraDir: THREE.Vector3, lightsFlickering: boolean): void {
    if (this.mannequins.length === 0) return;
    this.mannequinPulseTimer -= dt;
    if (!lightsFlickering && this.mannequinPulseTimer > 0) return;
    this.mannequinPulseTimer = 6.5;

    for (const m of this.mannequins) {
      const toM = new THREE.Vector3().subVectors(m.position, playerPos);
      const dist = toM.length();
      if (dist > 22 || dist < 1.5) continue;
      toM.normalize();
      const playerLooking = cameraDir.dot(toM) > 0.65;
      // Only shift poses when player looks away or lights flicker
      if (!playerLooking || lightsFlickering) {
        const yaw = Math.atan2(playerPos.x - m.position.x, playerPos.z - m.position.z);
        m.rotation.y = THREE.MathUtils.lerp(m.rotation.y, yaw, 0.35);
      }
    }
  }

  // #69 Doppelganger Shadow Phantom Mutator
  public spawnDoppelganger(scene: THREE.Scene, enabled: boolean): void {
    this.disposeDoppelganger(scene);
    this.phantomActive = enabled;
    if (!enabled) return;

    const group = new THREE.Group();
    group.name = 'DoppelgangerPhantom';
    const shadowMat = new THREE.MeshStandardMaterial({
      color: 0x07060a,
      emissive: 0x16091f,
      emissiveIntensity: 0.7,
      transparent: true,
      opacity: 0.78,
      roughness: 0.95,
    });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.48, 2.35, 8), shadowMat);
    body.position.y = 1.25;
    group.add(body);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), shadowMat);
    head.position.y = 2.65;
    group.add(head);

    const eyeMat = new THREE.MeshBasicMaterial({ color: 0x99d6ff });
    const lEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
    lEye.position.set(-0.1, 2.7, 0.25);
    const rEye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 6), eyeMat);
    rEye.position.set(0.1, 2.7, 0.25);
    group.add(lEye, rEye);

    this.phantomFloor = 'F2';
    group.position.set(0, ESTATE_FLOOR_Y[this.phantomFloor], -8);
    scene.add(group);
    this.phantomGroup = group;
  }

  public disposeDoppelganger(scene: THREE.Scene): void {
    if (this.phantomGroup) {
      scene.remove(this.phantomGroup);
      this.phantomGroup.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const m = child as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.phantomGroup = null;
    }
    this.phantomActive = false;
  }

  public updateDoppelganger(
    dt: number,
    playerPos: THREE.Vector3,
    playerFloor: string,
    cameraDir: THREE.Vector3
  ): { active: boolean; floor: string | null; sanityDrain: number } {
    if (!this.phantomActive || !this.phantomGroup) {
      return { active: false, floor: null, sanityDrain: 0 };
    }

    const floors: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];
    // Patrol a floor different from the player unless player enters its floor
    this.phantomAngle += dt * 0.42;
    if (Math.floor(this.phantomAngle / 14) !== Math.floor((this.phantomAngle - dt * 0.42) / 14)) {
      const candidates = floors.filter((f) => f !== playerFloor);
      this.phantomFloor = candidates[Math.floor(Math.abs(Math.sin(this.phantomAngle * 3.1)) * candidates.length) % candidates.length];
    }

    const targetY = ESTATE_FLOOR_Y[this.phantomFloor];
    this.phantomGroup.position.set(
      Math.cos(this.phantomAngle) * 11.5,
      THREE.MathUtils.damp(this.phantomGroup.position.y, targetY, 6, dt),
      -10 + Math.sin(this.phantomAngle * 1.3) * 8.5
    );
    this.phantomGroup.lookAt(playerPos.x, this.phantomGroup.position.y, playerPos.z);

    let sanityDrain = 0;
    const dist = this.phantomGroup.position.distanceTo(playerPos);
    if (dist < 14) {
      const toPhantom = new THREE.Vector3().subVectors(this.phantomGroup.position, playerPos).normalize();
      if (cameraDir.dot(toPhantom) > 0.72) {
        sanityDrain = 6.5 * dt;
      }
    }

    return {
      active: true,
      floor: this.phantomFloor,
      sanityDrain,
    };
  }

  // #113 Run Timeline & Heatmap Replay Recorder
  public recordBreadcrumb(dt: number, x: number, z: number, floor: string): void {
    this.breadcrumbTimer += dt;
    if (this.breadcrumbTimer < 2.2) return;
    this.breadcrumbTimer = 0;
    this.pushTimelinePoint(x, z, floor, 'path');
  }

  public pushTimelinePoint(
    x: number,
    z: number,
    floor: string,
    kind: RunTimelinePoint['kind']
  ): void {
    if (this.timeline.length >= 260) {
      // Keep event markers and downsample oldest path points
      const idx = this.timeline.findIndex((p) => p.kind === 'path');
      if (idx >= 0) this.timeline.splice(idx, 1);
    }
    this.timeline.push({
      x: Number(x.toFixed(2)),
      z: Number(z.toFixed(2)),
      floor,
      t: Number(this.runElapsed.toFixed(1)),
      kind,
    });
  }

  public getTimeline(): RunTimelinePoint[] {
    return this.timeline;
  }
}
