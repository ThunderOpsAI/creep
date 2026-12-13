import * as THREE from 'three';
import { LevelAct } from '../systems/GameState';
import { GameConfig } from '../config/GameConfig';

// Reusable scratchpads (Zero-GC in animation loop)
const _camForward = new THREE.Vector3();
const _camRight = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _candidate = new THREE.Vector3();
const _toGhost = new THREE.Vector3();

export interface GhostUpdateResult {
  spawnedPan: number | null;
  vanishedOnApproachPan: number | null;
  activeCount: number;
  mimicDoorKnock?: boolean;
  phantomStalkerSilhouette?: boolean;
}

interface ActiveGhost {
  group: THREE.Group;
  shroudMat: THREE.MeshBasicMaterial;
  fleshMat: THREE.MeshBasicMaterial;
  maskMat: THREE.MeshBasicMaterial;
  eyeMat: THREE.MeshBasicMaterial;
  leftArm: THREE.Mesh;
  rightArm: THREE.Mesh;
  head: THREE.Mesh;
  shroud: THREE.Mesh;
  baseY: number;
  age: number;
  maxLifetime: number;
  opacity: number;
  targetOpacity: number;
  phase: number;
  isVanishing: boolean;
  vanishReason: 'approach' | 'timeout' | null;
  vanishTimer: number;
}

export class GhostHallucinationManager {
  private scene: THREE.Scene;
  private ghosts: ActiveGhost[] = [];
  private spawnCooldown: number = 14;
  private readonly maxGhosts = 2;

  // Shared geometries across spawned ghosts (disposed cleanly on manager dispose)
  private shroudGeo = new THREE.CylinderGeometry(0.28, 0.72, 2.35, 10, 1, true);
  private torsoGeo = new THREE.CylinderGeometry(0.32, 0.24, 1.3, 8);
  private headGeo = new THREE.DodecahedronGeometry(0.34);
  private maskGeo = new THREE.SphereGeometry(0.3, 8, 8, 0, Math.PI);
  private eyeGeo = new THREE.SphereGeometry(0.055, 6, 6);
  private armGeo = new THREE.CylinderGeometry(0.06, 0.035, 1.55, 6);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
    this.headGeo.scale(0.85, 1.25, 0.92);
  }

  public clearAll() {
    for (const g of this.ghosts) {
      this.scene.remove(g.group);
      g.shroudMat.dispose();
      g.fleshMat.dispose();
      g.maskMat.dispose();
      g.eyeMat.dispose();
    }
    this.ghosts = [];
    this.spawnCooldown = 14;
  }

  public scatterAllOnFlash(): number {
    let scattered = 0;
    for (const g of this.ghosts) {
      if (!g.isVanishing) {
        g.isVanishing = true;
        g.vanishReason = 'timeout';
        g.vanishTimer = 0.28;
        scattered++;
      }
    }
    return scattered;
  }

  public update(
    dt: number,
    act: LevelAct,
    playerPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    stressLevel: number,
    batteryRatio: number,
    isFlashlightOn: boolean,
    isHiding: boolean,
    wallColliders: THREE.Box3[]
  ): GhostUpdateResult {
    let spawnedPan: number | null = null;
    let vanishedOnApproachPan: number | null = null;

    if (act === 'Lobby' || act === 'GameOver' || act === 'Victory') {
      if (this.ghosts.length > 0) this.clearAll();
      return { spawnedPan: null, vanishedOnApproachPan: null, activeCount: 0 };
    }

    // Combined hallucination drive from stress & low flashlight battery (scaled by GameConfig.GHOST)
    const lowBatteryDrive = Math.max(0, (0.35 - batteryRatio) / 0.35);
    const darkDrive = !isFlashlightOn ? 0.28 : 0;
    const aggroBoost = stressLevel * 100 >= (100 - GameConfig.GHOST.LowSanityAggroThreshold) ? 0.2 : 0;
    const combinedDrive = THREE.MathUtils.clamp(
      stressLevel * 0.72 + lowBatteryDrive * 0.62 + darkDrive * 0.3 + aggroBoost,
      0,
      1
    );

    // Spawn timer counts down much faster under high stress or near-depleted battery
    const tickRate = 0.65 + combinedDrive * 2.6;
    this.spawnCooldown -= dt * tickRate;

    let mimicDoorKnock = false;
    let phantomStalkerSilhouette = false;

    if (this.spawnCooldown <= 0 && !isHiding && this.ghosts.length < this.maxGhosts) {
      // Even at low stress there's a random chance; very frequent when stress/low-battery is high
      const spawnChance = 0.28 + combinedDrive * 0.7;
      if (Math.random() <= spawnChance) {
        const pan = this.trySpawnGhost(act, playerPos, cameraDir, combinedDrive, wallColliders);
        if (pan !== null) {
          spawnedPan = pan;
          if (combinedDrive > 0.55) {
            mimicDoorKnock = Math.random() < 0.45;
            phantomStalkerSilhouette = Math.random() < 0.5;
          }
        }
      }
      // Next check interval: ~18-28s calm, ~5-9s panicked/low-battery
      this.spawnCooldown = THREE.MathUtils.lerp(20, 5.5, combinedDrive) + Math.random() * 5.0;
    }

    // Horizontal right vector for audio panning when ghosts vanish
    _camForward.copy(cameraDir);
    _camForward.y = 0;
    if (_camForward.lengthSq() > 0.0001) _camForward.normalize();
    else _camForward.set(0, 0, -1);
    _camRight.crossVectors(_camForward, _up).normalize();

    for (let i = this.ghosts.length - 1; i >= 0; i--) {
      const g = this.ghosts[i];
      g.age += dt;
      g.phase += dt * 2.6;

      // Face player gently
      const dx = playerPos.x - g.group.position.x;
      const dz = playerPos.z - g.group.position.z;
      const distSq = dx * dx + dz * dz;
      const dist = Math.sqrt(distSq);

      g.group.rotation.y = Math.atan2(dx, dz);

      if (!g.isVanishing) {
        // Hover & eerie sway animation
        g.group.position.y = g.baseY + Math.sin(g.phase) * 0.09;
        g.head.rotation.z = Math.sin(g.phase * 1.9) * 0.16;
        g.leftArm.rotation.x = -0.65 + Math.sin(g.phase * 1.3) * 0.14;
        g.rightArm.rotation.x = -0.65 - Math.sin(g.phase * 1.3) * 0.14;
        g.shroud.rotation.y = Math.sin(g.phase * 0.7) * 0.08;

        // Flickering spectral opacity
        const fadeOutTail = g.age > g.maxLifetime - 1.2 ? Math.max(0, (g.maxLifetime - g.age) / 1.2) : 1;
        const fadeInHead = Math.min(1, g.age / 0.65);
        const flicker = Math.random() > 0.92 ? 0.45 : 1.0;
        g.opacity = THREE.MathUtils.damp(
          g.opacity,
          g.targetOpacity * fadeInHead * fadeOutTail * flicker,
          9,
          dt
        );

        // Vanish immediately into static mist when approached closely!
        if (dist < 4.35) {
          g.isVanishing = true;
          g.vanishReason = 'approach';
          g.vanishTimer = 0.34;
          _toGhost.subVectors(g.group.position, playerPos);
          _toGhost.y = 0;
          if (_toGhost.lengthSq() > 0.0001) _toGhost.normalize();
          vanishedOnApproachPan = THREE.MathUtils.clamp(_toGhost.dot(_camRight), -0.95, 0.95);
        } else if (g.age >= g.maxLifetime) {
          g.isVanishing = true;
          g.vanishReason = 'timeout';
          g.vanishTimer = 0.4;
        }
      } else {
        // Dissolve burst upward & outward
        g.vanishTimer -= dt;
        const t = Math.max(0, g.vanishTimer / (g.vanishReason === 'approach' ? 0.34 : 0.4));
        if (g.vanishReason === 'approach') {
          g.group.position.y += dt * 2.2;
          g.group.scale.set(1 + (1 - t) * 0.45, 1 + (1 - t) * 0.35, 1 + (1 - t) * 0.45);
          g.group.rotation.y += dt * 5.0;
        }
        g.opacity = g.targetOpacity * t;
      }

      // Apply opacity to composite materials
      g.shroudMat.opacity = g.opacity * 0.62;
      g.fleshMat.opacity = g.opacity * 0.72;
      g.maskMat.opacity = g.opacity * 0.85;
      g.eyeMat.opacity = Math.min(1, g.opacity * 1.35);

      if (g.isVanishing && g.vanishTimer <= 0) {
        this.scene.remove(g.group);
        g.shroudMat.dispose();
        g.fleshMat.dispose();
        g.maskMat.dispose();
        g.eyeMat.dispose();
        this.ghosts.splice(i, 1);
      }
    }

    return {
      spawnedPan,
      vanishedOnApproachPan,
      activeCount: this.ghosts.length,
      mimicDoorKnock,
      phantomStalkerSilhouette,
    };
  }

  private trySpawnGhost(
    act: LevelAct,
    playerPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    intensity: number,
    wallColliders: THREE.Box3[]
  ): number | null {
    _camForward.copy(cameraDir);
    _camForward.y = 0;
    if (_camForward.lengthSq() < 0.0001) _camForward.set(0, 0, -1);
    else _camForward.normalize();
    _camRight.crossVectors(_camForward, _up).normalize();

    const floorY = act === 'Act3_AbyssalMine' ? -12.0 : act === 'Act2_Gothic' ? -5.0 : 0.0;
    const baseAngle = Math.atan2(_camForward.x, _camForward.z);

    // Pick a spot 7m - 13.5m away either in forward-peripheral arc or behind shoulder
    for (let attempt = 0; attempt < 6; attempt++) {
      const peripheralOffset =
        attempt < 4
          ? (Math.random() > 0.5 ? 1 : -1) * (0.25 + Math.random() * 0.85)
          : (Math.random() - 0.5) * Math.PI * 1.4;
      const angle = baseAngle + peripheralOffset;
      const dist = 7.0 + Math.random() * 6.5;

      _candidate.set(
        playerPos.x + Math.sin(angle) * dist,
        floorY + 1.4,
        playerPos.z + Math.cos(angle) * dist
      );

      // Keep inside active level X/Z bounds
      if (act === 'Act1_Appalachian' && (_candidate.x < -16.5 || _candidate.x > 16.5 || _candidate.z < -34.5 || _candidate.z > 14)) {
        continue;
      }
      if (act === 'Act2_Gothic' && (_candidate.x < -8.8 || _candidate.x > 8.8 || _candidate.z < -93 || _candidate.z > -37)) {
        continue;
      }
      if (act === 'Act3_AbyssalMine' && (_candidate.x < -20.5 || _candidate.x > 20.5 || _candidate.z < -170 || _candidate.z > -104)) {
        continue;
      }

      // Skip if inside a solid wall/rock obstacle
      let blocked = false;
      for (const box of wallColliders) {
        if (box.containsPoint(_candidate)) {
          blocked = true;
          break;
        }
      }
      if (blocked) continue;

      const ghost = this.createGhostGroup(floorY, intensity);
      ghost.group.position.set(_candidate.x, floorY, _candidate.z);
      ghost.group.rotation.y = Math.atan2(playerPos.x - _candidate.x, playerPos.z - _candidate.z);
      this.scene.add(ghost.group);
      this.ghosts.push(ghost);

      _toGhost.subVectors(ghost.group.position, playerPos);
      _toGhost.y = 0;
      if (_toGhost.lengthSq() > 0.0001) _toGhost.normalize();
      return THREE.MathUtils.clamp(_toGhost.dot(_camRight), -0.95, 0.95);
    }

    return null;
  }

  private createGhostGroup(floorY: number, intensity: number): ActiveGhost {
    const group = new THREE.Group();

    const shroudMat = new THREE.MeshBasicMaterial({
      color: 0x0b1014,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fleshMat = new THREE.MeshBasicMaterial({
      color: 0x3b4852,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const maskMat = new THREE.MeshBasicMaterial({
      color: 0xc9d6dc,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0x90e0ef,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    // 1. Draped Shroud (Bottom-center grounded)
    const shroud = new THREE.Mesh(this.shroudGeo, shroudMat);
    shroud.position.y = 1.25;
    group.add(shroud);

    // 2. Spectral Ribbed Torso
    const torso = new THREE.Mesh(this.torsoGeo, fleshMat);
    torso.position.y = 2.05;
    group.add(torso);

    // 3. Bowed Head + Cracked Phantom Mask + Glowing Eyes
    const head = new THREE.Mesh(this.headGeo, fleshMat);
    head.position.y = 3.05;
    group.add(head);

    const mask = new THREE.Mesh(this.maskGeo, maskMat);
    mask.rotation.y = -Math.PI / 2;
    mask.position.set(0, 0.02, 0.12);
    head.add(mask);

    const leftEye = new THREE.Mesh(this.eyeGeo, eyeMat);
    leftEye.position.set(-0.11, 0.06, 0.34);
    head.add(leftEye);

    const rightEye = new THREE.Mesh(this.eyeGeo, eyeMat);
    rightEye.position.set(0.11, 0.06, 0.34);
    head.add(rightEye);

    // 4. Outstretched Reaching Arms
    const leftArm = new THREE.Mesh(this.armGeo, fleshMat);
    leftArm.position.set(-0.48, 2.15, 0.25);
    leftArm.rotation.x = -0.65;
    leftArm.rotation.z = 0.18;
    group.add(leftArm);

    const rightArm = new THREE.Mesh(this.armGeo, fleshMat);
    rightArm.position.set(0.48, 2.15, 0.25);
    rightArm.rotation.x = -0.65;
    rightArm.rotation.z = -0.18;
    group.add(rightArm);

    return {
      group,
      shroudMat,
      fleshMat,
      maskMat,
      eyeMat,
      leftArm,
      rightArm,
      head,
      shroud,
      baseY: floorY,
      age: 0,
      maxLifetime: 6.5 + Math.random() * 4.5,
      opacity: 0,
      targetOpacity: 0.42 + intensity * 0.32,
      phase: Math.random() * Math.PI * 2,
      isVanishing: false,
      vanishReason: null,
      vanishTimer: 0,
    };
  }

  public dispose() {
    this.clearAll();
    this.shroudGeo.dispose();
    this.torsoGeo.dispose();
    this.headGeo.dispose();
    this.maskGeo.dispose();
    this.eyeGeo.dispose();
    this.armGeo.dispose();
  }
}
