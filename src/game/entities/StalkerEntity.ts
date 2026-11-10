import * as THREE from 'three';
import { SoundSynthesizer } from '../audio/SoundSynthesizer';

export type StalkerState = 'Patrol' | 'InvestigateNoise' | 'Stalk' | 'Chase' | 'SearchLastKnown' | 'Stunned' | 'Attack';

export class StalkerEntity {
  public group: THREE.Group;
  public state: StalkerState = 'Patrol';
  public position: THREE.Vector3 = new THREE.Vector3(0, 0, 40);
  public lastKnownPosition: THREE.Vector3 | null = null;
  public isStunned: boolean = false;
  public stunTimer: number = 0;

  // Staged Pacing: Stage 1 (Haunting / Stalking) vs Stage 2 (Active Hunt)
  public stage: 1 | 2 = 1;
  public stageTimer: number = 0;
  private flashlightFocusTimer: number = 0;

  // Procedural Horror Anatomy (12-part mesh structure)
  private head: THREE.Mesh;
  private mask: THREE.Mesh;
  private torso: THREE.Mesh;
  private coat: THREE.Mesh;
  private leftArm: THREE.Mesh;
  private rightArm: THREE.Mesh;
  private weapon: THREE.Mesh;
  private leftLeg: THREE.Mesh;
  private rightLeg: THREE.Mesh;
  private leftEye: THREE.Mesh;
  private rightEye: THREE.Mesh;
  private eyeLight: THREE.PointLight;

  private soundSynth: SoundSynthesizer;
  private waypoints: THREE.Vector3[] = [];
  private currentWaypointIndex: number = 0;
  private searchTimer: number = 0;
  private walkCycleTimer: number = 0;
  private screechCooldown: number = 0;

  constructor(soundSynth: SoundSynthesizer) {
    this.soundSynth = soundSynth;
    this.group = new THREE.Group();
    this.group.name = 'StalkerMonster';

    // PBR Materials
    const fleshMat = new THREE.MeshStandardMaterial({
      color: 0x1c191e,
      roughness: 0.9,
      metalness: 0.05,
    });
    const maskMat = new THREE.MeshStandardMaterial({
      color: 0xdcd0b8,
      roughness: 0.7,
      metalness: 0.1,
    });
    const coatMat = new THREE.MeshStandardMaterial({
      color: 0x100e12,
      roughness: 0.95,
      metalness: 0.02,
    });
    const rustedMetalMat = new THREE.MeshStandardMaterial({
      color: 0x5a3825,
      roughness: 0.6,
      metalness: 0.8,
    });
    const eyeMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
    });

    // 1. Torso & Ribcage
    const torsoGeo = new THREE.CylinderGeometry(0.5, 0.4, 2.4, 8);
    this.torso = new THREE.Mesh(torsoGeo, fleshMat);
    this.torso.position.y = 2.4;
    this.torso.castShadow = true;
    this.group.add(this.torso);

    // 2. Tattered Long Trench Coat
    const coatGeo = new THREE.ConeGeometry(0.95, 2.8, 8, 1, true);
    this.coat = new THREE.Mesh(coatGeo, coatMat);
    this.coat.position.y = 1.6;
    this.coat.castShadow = true;
    this.group.add(this.coat);

    // 3. Sunken Head
    const headGeo = new THREE.DodecahedronGeometry(0.46);
    headGeo.scale(0.85, 1.25, 0.95);
    this.head = new THREE.Mesh(headGeo, fleshMat);
    this.head.position.y = 3.9;
    this.head.castShadow = true;
    this.group.add(this.head);

    // 4. Cracked Porcelain Death Mask / Skull Faceplate
    const maskGeo = new THREE.SphereGeometry(0.42, 8, 8, 0, Math.PI);
    this.mask = new THREE.Mesh(maskGeo, maskMat);
    this.mask.rotation.y = -Math.PI / 2;
    this.mask.position.set(0, 3.92, 0.16);
    this.group.add(this.mask);

    // 5. Piercing Hollow Golden Eyes
    const eyeGeo = new THREE.SphereGeometry(0.075, 6, 6);
    this.leftEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.leftEye.position.set(-0.16, 3.98, 0.44);
    this.rightEye = new THREE.Mesh(eyeGeo, eyeMat);
    this.rightEye.position.set(0.16, 3.98, 0.44);
    this.group.add(this.leftEye);
    this.group.add(this.rightEye);

    // 6. Ominous Eye Glow PointLight
    this.eyeLight = new THREE.PointLight(0xffaa00, 2.2, 14);
    this.eyeLight.position.set(0, 4.0, 0.55);
    this.eyeLight.castShadow = true;
    this.group.add(this.eyeLight);

    // 7. Spindly Left Arm
    const armGeo = new THREE.CylinderGeometry(0.1, 0.07, 2.7, 6);
    this.leftArm = new THREE.Mesh(armGeo, fleshMat);
    this.leftArm.position.set(-0.72, 2.3, 0);
    this.leftArm.rotation.z = 0.15;
    this.leftArm.castShadow = true;
    this.group.add(this.leftArm);

    // 8. Spindly Right Arm
    this.rightArm = new THREE.Mesh(armGeo, fleshMat);
    this.rightArm.position.set(0.72, 2.3, 0);
    this.rightArm.rotation.z = -0.15;
    this.rightArm.castShadow = true;
    this.group.add(this.rightArm);

    // 9. Rusted Meat Hook / Heavy Cleaver in Right Hand
    const hookGeo = new THREE.TorusGeometry(0.35, 0.06, 6, 12, Math.PI * 1.3);
    this.weapon = new THREE.Mesh(hookGeo, rustedMetalMat);
    this.weapon.position.set(0.75, 1.0, 0.25);
    this.weapon.rotation.x = Math.PI / 2;
    this.group.add(this.weapon);

    // 10 & 11. Legs
    const legGeo = new THREE.CylinderGeometry(0.17, 0.11, 2.2, 6);
    this.leftLeg = new THREE.Mesh(legGeo, coatMat);
    this.leftLeg.position.set(-0.35, 1.1, 0);
    this.leftLeg.castShadow = true;
    this.group.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, coatMat);
    this.rightLeg.position.set(0.35, 1.1, 0);
    this.rightLeg.castShadow = true;
    this.group.add(this.rightLeg);

    // Initial position
    this.group.position.copy(this.position);

    // Interconnected 6-room patrol waypoints
    this.waypoints = [
      new THREE.Vector3(0, 0, 5),       // Room 1: Entrance Foyer
      new THREE.Vector3(0, 0, -8),      // Room 2: Grand Hallway
      new THREE.Vector3(-10, 0, -12),   // Room 3: Dining Parlor
      new THREE.Vector3(-12, 0, -22),   // Room 3: North dining nook
      new THREE.Vector3(10, 0, -12),    // Room 4: Butcher Kitchen
      new THREE.Vector3(11, 0, -22),    // Room 5: Master Study
      new THREE.Vector3(0, 0, -26),     // Room 6: Cellar Hatch corridor
    ];
  }

  public setWaypoints(points: THREE.Vector3[]) {
    this.waypoints = points;
    this.currentWaypointIndex = 0;
  }

  public stun(durationSeconds: number = 6.0) {
    if (this.isStunned) return;

    this.isStunned = true;
    this.stunTimer = durationSeconds;
    this.state = 'Stunned';

    // Stun recoil shriek audio
    this.soundSynth.playStalkerStunRecoil();

    // Shield eyes / face recoil posture
    this.leftArm.rotation.x = -1.7;
    this.rightArm.rotation.x = -1.7;
    this.leftArm.rotation.z = 0.55;
    this.rightArm.rotation.z = -0.55;
    this.head.rotation.x = -0.4;
  }

  public notifyNoise(noisePos: THREE.Vector3, radius: number, playerPos: THREE.Vector3) {
    if (this.state === 'Chase' || this.isStunned) return;

    const dist = this.group.position.distanceTo(noisePos);
    if (dist <= radius) {
      this.lastKnownPosition = noisePos.clone();
      this.state = 'InvestigateNoise';
    }
  }

  public advanceToStage2() {
    this.stage = 2;
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    isPlayerHiding: boolean,
    isFlashlightOn: boolean,
    cameraDir: THREE.Vector3,
    onPlayerCaught: () => void
  ) {
    this.screechCooldown = Math.max(0, this.screechCooldown - dt);
    this.stageTimer += dt;

    // Transition from Stage 1 (Haunting) to Stage 2 (Active Hunt) after 45s
    if (this.stage === 1 && this.stageTimer > 45.0) {
      this.stage = 2;
    }

    // 1. Handle Stunned State
    if (this.isStunned) {
      this.stunTimer -= dt;

      // Tremor spasm & backward stagger
      this.head.rotation.z = (Math.random() - 0.5) * 0.4;
      this.head.rotation.y = (Math.random() - 0.5) * 0.3;

      // Stagger backward slightly
      const backDir = new THREE.Vector3(0, 0, -1).applyQuaternion(this.group.quaternion);
      this.group.position.addScaledVector(backDir, 1.2 * dt);

      if (this.stunTimer <= 0) {
        this.isStunned = false;
        this.state = 'SearchLastKnown';
        this.searchTimer = 4.0;
        this.leftArm.rotation.x = 0;
        this.rightArm.rotation.x = 0;
        this.leftArm.rotation.z = 0.15;
        this.rightArm.rotation.z = -0.15;
        this.head.rotation.x = 0;
      }
      return;
    }

    const distToPlayer = this.group.position.distanceTo(playerPos);

    // 2. Direct Flashlight Blinding Detection
    // If player is looking directly at Stalker's eyes with flashlight on within 12 meters
    if (isFlashlightOn && !isPlayerHiding && distToPlayer < 12.0) {
      const toStalker = new THREE.Vector3().subVectors(this.group.position, playerPos).normalize();
      const dot = cameraDir.dot(toStalker);

      if (dot > 0.94) {
        this.flashlightFocusTimer += dt;
        if (this.flashlightFocusTimer > 1.2) {
          this.flashlightFocusTimer = 0;
          this.stun(4.5); // Blinded by flashlight beam!
          return;
        }
      } else {
        this.flashlightFocusTimer = Math.max(0, this.flashlightFocusTimer - dt * 2);
      }
    } else {
      this.flashlightFocusTimer = Math.max(0, this.flashlightFocusTimer - dt * 2);
    }

    // 3. Sight & Sensory Detection (Stage dependent)
    if (!isPlayerHiding) {
      let maxDetectRange = this.stage === 1 ? 10.0 : 18.0;
      if (isFlashlightOn) maxDetectRange = this.stage === 1 ? 18.0 : 30.0;

      if (distToPlayer <= maxDetectRange) {
        const toPlayer = new THREE.Vector3().subVectors(playerPos, this.group.position).normalize();
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
        const dot = forward.dot(toPlayer);

        if (dot > 0.2 || distToPlayer < 6.0) {
          if (this.stage === 1) {
            // In Stage 1, stalker stalks and stays visible in shadows
            this.state = 'Stalk';
            this.lastKnownPosition = playerPos.clone();
          } else {
            // In Stage 2, full aggressive chase
            if (this.state !== 'Chase') {
              this.state = 'Chase';
              if (this.screechCooldown <= 0) {
                this.soundSynth.playStalkerScreech();
                this.screechCooldown = 7.0;
              }
            }
            this.lastKnownPosition = playerPos.clone();
          }
        }
      }
    }

    // 4. State Machine Navigation
    let targetPos = new THREE.Vector3();
    let moveSpeed = 2.2;

    if (this.state === 'Chase') {
      if (isPlayerHiding) {
        this.state = 'SearchLastKnown';
        this.searchTimer = 6.0;
        targetPos = this.lastKnownPosition || this.group.position;
      } else {
        targetPos = playerPos;
        moveSpeed = 4.8;

        if (distToPlayer < 2.2) {
          this.state = 'Attack';
          onPlayerCaught();
          return;
        }
      }
    } else if (this.state === 'Stalk') {
      // In Stage 1 Stalk mode, approach slowly to creepy proximity
      targetPos = playerPos;
      moveSpeed = 1.6;
      if (distToPlayer < 7.0) {
        // Disengage or linger eerily
        this.state = 'Patrol';
      }
    } else if (this.state === 'InvestigateNoise') {
      if (this.lastKnownPosition) {
        targetPos = this.lastKnownPosition;
        moveSpeed = 3.2;
        if (this.group.position.distanceTo(targetPos) < 1.8) {
          this.state = 'SearchLastKnown';
          this.searchTimer = 5.0;
        }
      } else {
        this.state = 'Patrol';
      }
    } else if (this.state === 'SearchLastKnown') {
      this.searchTimer -= dt;
      // Head scan
      this.head.rotation.y = Math.sin(this.walkCycleTimer * 2.5) * 0.9;
      if (this.searchTimer <= 0) {
        this.state = 'Patrol';
      }
      return;
    } else { // Patrol
      if (this.waypoints.length > 0) {
        targetPos = this.waypoints[this.currentWaypointIndex];
        moveSpeed = this.stage === 1 ? 1.8 : 2.4;
        if (this.group.position.distanceTo(targetPos) < 1.8) {
          this.currentWaypointIndex = (this.currentWaypointIndex + 1) % this.waypoints.length;
        }
      }
    }

    // Move toward target
    const dir = new THREE.Vector3().subVectors(targetPos, this.group.position);
    dir.y = 0;
    if (dir.lengthSq() > 0.01) {
      dir.normalize();
      this.group.position.addScaledVector(dir, moveSpeed * dt);

      // Rotate smoothly toward travel heading
      const targetAngle = Math.atan2(dir.x, dir.z);
      this.group.rotation.y = THREE.MathUtils.damp(this.group.rotation.y, targetAngle, 8.0, dt);

      // Procedural walking animation
      this.walkCycleTimer += dt * (moveSpeed * 2.4);
      this.leftLeg.rotation.x = Math.sin(this.walkCycleTimer) * 0.45;
      this.rightLeg.rotation.x = -Math.sin(this.walkCycleTimer) * 0.45;
      this.leftArm.rotation.x = -Math.sin(this.walkCycleTimer) * 0.35;
      this.rightArm.rotation.x = Math.sin(this.walkCycleTimer) * 0.35;
      this.weapon.rotation.z = Math.sin(this.walkCycleTimer) * 0.2;

      // Eerie head twitch
      this.head.rotation.z = Math.sin(this.walkCycleTimer * 3.5) * 0.15;
      this.torso.position.y = 2.4 + Math.abs(Math.sin(this.walkCycleTimer)) * 0.12;
    }
  }
}
