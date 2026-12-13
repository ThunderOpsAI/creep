/**
 * Phase12TacticalController.ts
 * Implements tactical gear & performance controllers:
 * - #91 Chalk Marking Tool (places glowing 3D chalk X / directional arrows on walls & floors)
 * - #92 Wind-Up Kitchen Timer Decoy (10s countdown 3D prop that rings loudly to lure Stalker)
 * - #93 Adrenaline Syringe Consumable (12s unlimited stamina + wound suppression)
 * - #94 Bandage 2.5s Channeled Wrap (cancelable by sprinting)
 * - #95 Manual Flashlight Focus Ring (wide floodlight vs. tight long-throw spotlight)
 * - #97 Inventory Weight & Noise Trade-Off calculation
 * - #98 Quick-Peek Door Cracking (cracks closed door 20% quietly before opening)
 * - #99 Photo Evidence Side-Quest anomaly detection on Polaroid snap
 * - #114 Photo Mode Free-Cam fly controller
 * - #116 WebGL FPS & Draw-Call monitor + Auto-Adaptive Pixel Ratio scaling
 */
import * as THREE from 'three';
import { FlashlightBeamMode, LevelAct, PhotoEvidenceItem } from '../systems/GameState';
import { InputState } from '../systems/InputSystem';

export interface ActiveKitchenTimer {
  mesh: THREE.Group;
  position: THREE.Vector3;
  remaining: number;
  ringing: boolean;
  ringTimer: number;
}

export class Phase12TacticalController {
  private chalkMeshes: THREE.Mesh[] = [];
  private activeTimer: ActiveKitchenTimer | null = null;
  private beamMode: FlashlightBeamMode = 'wide';

  // #94 Bandage Channeling
  private bandageChanneling = false;
  private bandageProgress = 0;

  // #114 Photo Mode Free-Cam
  private photoModeActive = false;
  private savedCamPos = new THREE.Vector3();
  private savedCamQuat = new THREE.Quaternion();
  private photoYaw = 0;
  private photoPitch = 0;

  // #116 Perf Monitor & Auto-Adaptive Quality
  private frameAccumTime = 0;
  private frameCount = 0;
  private slowFrameStreak = 0;
  public currentFps = 60;
  public currentDrawCalls = 0;

  public dispose(scene: THREE.Scene): void {
    for (const m of this.chalkMeshes) {
      scene.remove(m);
      m.geometry.dispose();
      (m.material as THREE.Material).dispose();
    }
    this.chalkMeshes = [];
    this.clearKitchenTimer(scene);
    this.bandageChanneling = false;
    this.bandageProgress = 0;
    this.photoModeActive = false;
  }

  public clearKitchenTimer(scene: THREE.Scene): void {
    if (!this.activeTimer) return;
    scene.remove(this.activeTimer.mesh);
    this.activeTimer.mesh.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const m = child as THREE.Mesh;
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    });
    this.activeTimer = null;
  }

  // #91 Place Glowing Chalk Mark on nearby surface or floor
  public placeChalkMark(scene: THREE.Scene, origin: THREE.Vector3, lookDir: THREE.Vector3): boolean {
    const pos = origin.clone().addScaledVector(lookDir, 1.45);
    pos.y = Math.max(0.06, pos.y - 0.1);

    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 128, 128);
      ctx.strokeStyle = '#efe7c8';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      // Draw bold chalk arrow + X
      ctx.beginPath();
      ctx.moveTo(26, 26);
      ctx.lineTo(102, 102);
      ctx.moveTo(102, 26);
      ctx.lineTo(26, 102);
      ctx.stroke();
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), mat);
    plane.position.copy(pos);
    plane.lookAt(origin);
    scene.add(plane);
    this.chalkMeshes.push(plane);
    if (this.chalkMeshes.length > 24) {
      const oldest = this.chalkMeshes.shift()!;
      scene.remove(oldest);
      oldest.geometry.dispose();
      (oldest.material as THREE.Material).dispose();
    }
    return true;
  }

  // #92 Deploy Wind-Up Kitchen Timer (10s countdown -> loud ring)
  public deployKitchenTimer(scene: THREE.Scene, dropPos: THREE.Vector3): boolean {
    this.clearKitchenTimer(scene);
    const group = new THREE.Group();
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.13, 0.14, 12),
      new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.5, metalness: 0.3 })
    );
    const dial = new THREE.Mesh(
      new THREE.SphereGeometry(0.05, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xb8332a })
    );
    dial.position.y = 0.08;
    group.add(body, dial);
    group.position.set(dropPos.x, dropPos.y + 0.08, dropPos.z);
    scene.add(group);

    this.activeTimer = {
      mesh: group,
      position: group.position.clone(),
      remaining: 10.0,
      ringing: false,
      ringTimer: 0,
    };
    return true;
  }

  public updateKitchenTimer(
    dt: number,
    scene: THREE.Scene,
    onTick: (pos: THREE.Vector3) => void,
    onRing: (pos: THREE.Vector3) => void
  ): number {
    if (!this.activeTimer) return 0;
    const t = this.activeTimer;
    if (!t.ringing) {
      const prevSec = Math.ceil(t.remaining);
      t.remaining = Math.max(0, t.remaining - dt);
      const nextSec = Math.ceil(t.remaining);
      if (nextSec !== prevSec && nextSec > 0) {
        onTick(t.position);
      }
      if (t.remaining <= 0) {
        t.ringing = true;
        t.ringTimer = 4.0;
        onRing(t.position);
      }
      return t.remaining;
    } else {
      t.ringTimer -= dt;
      t.mesh.rotation.z = Math.sin(t.ringTimer * 48) * 0.25;
      if (t.ringTimer <= 0) {
        this.clearKitchenTimer(scene);
      }
      return 0;
    }
  }

  // #94 Bandage 2.5s Channeling
  public startBandageChannel(): void {
    this.bandageChanneling = true;
    this.bandageProgress = 0;
  }

  public updateBandageChannel(dt: number, isSprinting: boolean): { progress: number; completed: boolean; cancelled: boolean } {
    if (!this.bandageChanneling) {
      return { progress: 0, completed: false, cancelled: false };
    }
    if (isSprinting) {
      this.bandageChanneling = false;
      this.bandageProgress = 0;
      return { progress: 0, completed: false, cancelled: true };
    }
    this.bandageProgress = Math.min(1, this.bandageProgress + dt / 2.5);
    if (this.bandageProgress >= 1) {
      this.bandageChanneling = false;
      this.bandageProgress = 0;
      return { progress: 1, completed: true, cancelled: false };
    }
    return { progress: this.bandageProgress, completed: false, cancelled: false };
  }

  public isChannelingBandage(): boolean {
    return this.bandageChanneling;
  }

  // #95 Manual Flashlight Focus Ring (Wide Flood vs Tight Spotlight)
  public toggleFlashlightBeamMode(flashlight: THREE.SpotLight): { mode: FlashlightBeamMode; blindMult: number } {
    this.beamMode = this.beamMode === 'wide' ? 'tight' : 'wide';
    if (this.beamMode === 'tight') {
      flashlight.angle = Math.PI / 11;
      flashlight.penumbra = 0.28;
      flashlight.distance = 38;
      return { mode: 'tight', blindMult: 1.5 };
    } else {
      flashlight.angle = Math.PI / 5.2;
      flashlight.penumbra = 0.62;
      flashlight.distance = 24;
      return { mode: 'wide', blindMult: 1.0 };
    }
  }

  public getBeamMode(): FlashlightBeamMode {
    return this.beamMode;
  }

  // #97 Inventory Weight & Noise Trade-Off
  public static computeInventoryWeightDb(counts: {
    bottles: number;
    flares: number;
    planks: number;
    timers: number;
  }): number {
    const raw = counts.bottles * 1.4 + counts.flares * 1.1 + counts.planks * 1.8 + counts.timers * 1.2;
    return Number(Math.min(14, raw).toFixed(1));
  }

  // #99 Photo Evidence Anomaly Evaluation on Polaroid Snap
  public evaluatePhotoEvidence(
    cameraPos: THREE.Vector3,
    cameraDir: THREE.Vector3,
    stalkerPos: THREE.Vector3,
    ghostPositions: THREE.Vector3[],
    act: LevelAct,
    floor: string,
    existing: PhotoEvidenceItem[]
  ): PhotoEvidenceItem | null {
    const checkLook = (target: THREE.Vector3, maxDist: number) => {
      const to = new THREE.Vector3().subVectors(target, cameraPos);
      const dist = to.length();
      if (dist > maxDist || dist < 0.5) return false;
      return cameraDir.dot(to.normalize()) > 0.72;
    };

    if (checkLook(stalkerPos, 18) && !existing.some((e) => e.subject === 'Stalker' && e.act === act)) {
      return {
        id: `photo_stalker_${act}_${Date.now()}`,
        subject: 'Stalker',
        label: `The Hollow Stalker (${act.replace('_', ' ')})`,
        act,
        floor,
        capturedAt: Date.now(),
      };
    }

    for (const gp of ghostPositions) {
      if (checkLook(gp, 16) && !existing.some((e) => e.subject === 'Ghost' && e.act === act)) {
        return {
          id: `photo_ghost_${act}_${Date.now()}`,
          subject: 'Ghost',
          label: `Appalachian Apparition (${floor})`,
          act,
          floor,
          capturedAt: Date.now(),
        };
      }
    }

    if (!existing.some((e) => e.subject === 'OccultMural' && e.act === act)) {
      return {
        id: `photo_mural_${act}_${Date.now()}`,
        subject: 'OccultMural',
        label: `1974 Estate Evidence Plate (${floor})`,
        act,
        floor,
        capturedAt: Date.now(),
      };
    }

    return null;
  }

  // #114 Photo Mode Free-Cam Controller
  public togglePhotoMode(camera: THREE.PerspectiveCamera): boolean {
    if (!this.photoModeActive) {
      this.savedCamPos.copy(camera.position);
      this.savedCamQuat.copy(camera.quaternion);
      const euler = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
      this.photoYaw = euler.y;
      this.photoPitch = euler.x;
      this.photoModeActive = true;
    } else {
      camera.position.copy(this.savedCamPos);
      camera.quaternion.copy(this.savedCamQuat);
      this.photoModeActive = false;
    }
    return this.photoModeActive;
  }

  public isPhotoModeActive(): boolean {
    return this.photoModeActive;
  }

  public updatePhotoModeCamera(dt: number, input: InputState, camera: THREE.PerspectiveCamera): void {
    if (!this.photoModeActive) return;
    this.photoYaw -= input.lookDeltaX;
    this.photoPitch = THREE.MathUtils.clamp(this.photoPitch - input.lookDeltaY, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
    camera.rotation.set(this.photoPitch, this.photoYaw, 0, 'YXZ');

    const speed = input.sprint ? 11.0 : 5.5;
    const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion);
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion);
    if (input.forward) camera.position.addScaledVector(forward, speed * dt);
    if (input.backward) camera.position.addScaledVector(forward, -speed * dt);
    if (input.right) camera.position.addScaledVector(right, speed * dt);
    if (input.left) camera.position.addScaledVector(right, -speed * dt);
    if (input.holdBreath) camera.position.y += speed * 0.7 * dt;
    if (input.crouch) camera.position.y -= speed * 0.7 * dt;
  }

  // #116 WebGL Performance Monitor & Auto-Adaptive Pixel Ratio Scaling
  public updatePerformanceMetrics(
    dt: number,
    renderer: THREE.WebGLRenderer,
    autoAdaptive: boolean
  ): { fps: number; drawCalls: number; downscaled: boolean } {
    this.frameAccumTime += dt;
    this.frameCount += 1;
    let downscaled = false;

    if (dt > 0.024) {
      this.slowFrameStreak += 1;
    } else {
      this.slowFrameStreak = Math.max(0, this.slowFrameStreak - 1);
    }

    if (autoAdaptive && this.slowFrameStreak > 24) {
      const currentDpr = renderer.getPixelRatio();
      if (currentDpr > 0.85) {
        renderer.setPixelRatio(Math.max(0.85, Number((currentDpr - 0.15).toFixed(2))));
        downscaled = true;
      }
      this.slowFrameStreak = 0;
    }

    if (this.frameAccumTime >= 0.5) {
      this.currentFps = Math.min(144, Math.round(this.frameCount / this.frameAccumTime));
      this.currentDrawCalls = renderer.info.render.calls;
      this.frameAccumTime = 0;
      this.frameCount = 0;
    }

    return {
      fps: this.currentFps,
      drawCalls: this.currentDrawCalls,
      downscaled,
    };
  }
}
