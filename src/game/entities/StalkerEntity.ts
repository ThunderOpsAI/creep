import * as THREE from 'three';
import { SoundSynthesizer } from '../audio/SoundSynthesizer';
import { InteractiveObject } from '../world/LevelBuilder';
import { GameConfig } from '../config/GameConfig';
import { StalkerStateMachine, StalkerSensoryInput, StalkerTickResult } from '../systems/StalkerStateMachine';
import { EstateNavGraph } from '../world/EstateNavGraph';

export type StalkerState = 'Patrol' | 'InvestigateNoise' | 'Stalk' | 'Chase' | 'SearchLastKnown' | 'Stunned' | 'Attack';

// Reusable scratchpads for spatial hunt audio panning (Zero-GC)
const _upVec = new THREE.Vector3(0, 1, 0);
const _rightVec = new THREE.Vector3();
const _toStalker = new THREE.Vector3();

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
  private wallColliders: THREE.Box3[] = [];
  private doorColliders: Map<string, THREE.Box3> = new Map();
  private interactiveDoors: InteractiveObject[] = [];
  private onDoorForcedOpen?: (doorId: string) => void;

  // Phase 8 AI Mechanics
  public rageTier: number = 0;
  private doorPeekingTimer: number = 0;
  private peekingDoorObj: InteractiveObject | null = null;
  private isPeekingDoor: boolean = false;
  private fakeOutTimer: number = 0;
  private isFakingOut: boolean = false;
  private audioMimicTimer: number = 65;
  private windowStalkTimer: number = 28;
  private bashingBarricadeTimer: number = 0;
  private bashingDoorObj: InteractiveObject | null = null;
  public isReachInGrabbing: boolean = false;
  private reachInTimer: number = 0;
  private huntRadioTimer: number = 0.6;
  private whisperProximityTimer: number = 1.8;
  private wasBeingHunted: boolean = false;
  public readonly stateMachine = new StalkerStateMachine();
  private navGraph = new EstateNavGraph();
  private activePath: THREE.Vector3[] = [];
  private pathRefreshTimer: number = 0;
  private patrolTarget: THREE.Vector3 | null = null;

  public evaluateBehavior(input: StalkerSensoryInput): StalkerTickResult {
    return this.stateMachine.tick(input);
  }

  public getBasePatrolSpeed(chapter: 1 | 2 | 3): number {
    return chapter >= 2
      ? GameConfig.STALKER.PatrolSpeed * GameConfig.STALKER.Chapter2SpeedScale
      : GameConfig.STALKER.PatrolSpeed;
  }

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

    // Interconnected 6-room patrol waypoints navigating through real doorway openings
    this.waypoints = [
      new THREE.Vector3(0, 0, 4),        // Room 1: Entrance Foyer
      new THREE.Vector3(0, 0, 0),        // Archway Doorway (Foyer <-> Hallway)
      new THREE.Vector3(0, 0, -6),       // Room 2: Grand Hallway North
      new THREE.Vector3(-5, 0, -9.5),    // Doorway Opening (Hallway <-> Dining Parlor)
      new THREE.Vector3(-12, 0, -6),     // Room 3: Dining Parlor North (China Cabinet)
      new THREE.Vector3(-12, 0, -20),    // Room 3: Dining Parlor South (Sideboard)
      new THREE.Vector3(-5, 0, -9.5),    // Doorway Opening (Dining Parlor <-> Hallway)
      new THREE.Vector3(0, 0, -18),      // Room 2: Grand Hallway Mid-South
      new THREE.Vector3(0, 0, -27),      // Doorway Opening (Hallway <-> Cellar Corridor)
      new THREE.Vector3(0, 0, -32),      // Room 6: Utility Basement / Cellar Hatch
      new THREE.Vector3(0, 0, -27),      // Doorway Opening (Cellar Corridor <-> Hallway)
      new THREE.Vector3(0, 0, -13),      // Room 2: Grand Hallway Central
      new THREE.Vector3(5, 0, -5.5),     // Doorway Opening (Hallway <-> Butcher Kitchen)
      new THREE.Vector3(11, 0, -6),      // Room 4: Butcher Kitchen (Counter & Sink Decoy)
      new THREE.Vector3(11, 0, -14),     // Doorway Opening (Kitchen <-> Master Study)
      new THREE.Vector3(12, 0, -21),     // Room 5: Master Study (Desk & TV Decoy)
      new THREE.Vector3(11, 0, -14),     // Doorway Opening (Study <-> Kitchen)
      new THREE.Vector3(5, 0, -5.5),     // Doorway Opening (Kitchen <-> Hallway)
      new THREE.Vector3(0, 0, -6),       // Room 2: Grand Hallway North
    ];
  }

  public setWallColliders(colliders: THREE.Box3[]) {
    this.wallColliders = colliders;
  }

  public setDoorColliders(
    doorColliders: Map<string, THREE.Box3>,
    interactiveDoors: InteractiveObject[],
    onDoorForcedOpen?: (doorId: string) => void
  ) {
    this.doorColliders = doorColliders;
    this.interactiveDoors = interactiveDoors.filter((o) => o.type === 'Door');
    this.onDoorForcedOpen = onDoorForcedOpen;
  }

  public setRageTier(tier: number) {
    this.rageTier = Math.min(3, Math.max(0, tier));
    if (this.rageTier === 0) {
      this.eyeLight.color.setHex(0xffaa00);
      (this.leftEye.material as THREE.MeshBasicMaterial).color.setHex(0xffb703);
      (this.rightEye.material as THREE.MeshBasicMaterial).color.setHex(0xffb703);
    } else if (this.rageTier === 1) {
      this.eyeLight.color.setHex(0xff7700);
      (this.leftEye.material as THREE.MeshBasicMaterial).color.setHex(0xff7700);
      (this.rightEye.material as THREE.MeshBasicMaterial).color.setHex(0xff7700);
    } else if (this.rageTier === 2) {
      this.eyeLight.color.setHex(0xff3300);
      (this.leftEye.material as THREE.MeshBasicMaterial).color.setHex(0xff3300);
      (this.rightEye.material as THREE.MeshBasicMaterial).color.setHex(0xff3300);
    } else if (this.rageTier === 3) {
      this.eyeLight.color.setHex(0xff0000);
      (this.leftEye.material as THREE.MeshBasicMaterial).color.setHex(0xff0000);
      (this.rightEye.material as THREE.MeshBasicMaterial).color.setHex(0xff0000);
    }
  }

  public triggerReachInGrab(ventPos: THREE.Vector3, playerPos: THREE.Vector3, onGrabbed: () => void) {
    if (this.isReachInGrabbing || this.isStunned) return;
    this.isReachInGrabbing = true;
    this.reachInTimer = 2.4;
    this.state = 'Attack';
    const floorY = ventPos.y < -8 ? -12.0 : (ventPos.y < -2 ? -5.0 : 0);
    this.group.position.set(ventPos.x, floorY, ventPos.z + 1.2);
    this.group.lookAt(ventPos);

    // Kneel down and reach hook arm into vent
    this.rightArm.rotation.x = -Math.PI / 2;
    this.rightArm.position.z = 1.6;

    if (playerPos.distanceTo(ventPos) < 2.5) {
      setTimeout(() => {
        if (this.isReachInGrabbing) {
          onGrabbed();
        }
      }, 700);
    }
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
    this.wasBeingHunted = false;
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, this.group.position.x, this.group.position.y, this.group.position.z, 0);

    // Stun recoil shriek audio
    this.soundSynth.playStalkerStunRecoil();

    // Shield eyes / face recoil posture
    this.leftArm.rotation.x = -1.7;
    this.rightArm.rotation.x = -1.7;
    this.leftArm.rotation.z = 0.55;
    this.rightArm.rotation.z = -0.55;
    this.head.rotation.x = -0.4;
  }

  public static getFloorIndex(y: number): number {
    return Math.round(y / 4.5);
  }

  public notifyNoise(noisePos: THREE.Vector3, radius: number, _playerPos: THREE.Vector3) {
    if (this.state === 'Chase' || this.isStunned) return;

    const floorDiff = Math.abs(
      StalkerEntity.getFloorIndex(this.group.position.y) - StalkerEntity.getFloorIndex(noisePos.y)
    );
    const effectiveRadius = radius * Math.pow(0.45, floorDiff);
    const dist = this.group.position.distanceTo(noisePos);
    if (dist <= effectiveRadius) {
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
    onPlayerCaught: () => void,
    chapter: 1 | 2 | 3 = 1,
    isPlayerHoldingBreath: boolean = false
  ) {
    this.screechCooldown = Math.max(0, this.screechCooldown - dt);
    this.stageTimer += dt;

    // Transition from Stage 1 (Haunting) to Stage 2 (Active Hunt) after 45s
    if (this.stage === 1 && this.stageTimer > 45.0) {
      this.stage = 2;
    }

    // 1. Handle Stunned State
    if (this.isStunned) {
      this.soundSynth.updateHuntRadioBed(false, 0, 0);
      this.soundSynth.updateWhisperProximity(false, this.group.position.x, this.group.position.y, this.group.position.z, 0);
      this.wasBeingHunted = false;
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

    // Evaluate deterministic state machine for chapter scaling & hiding-spot breath check
    const smResult = this.evaluateBehavior({
      dt,
      chapter,
      seesPlayer: this.state === 'Chase' || this.state === 'Stalk',
      playerFlashlightOn: isFlashlightOn,
      hearsNoise: this.state === 'InvestigateNoise',
      noiseIntensity: this.state === 'InvestigateNoise' ? 0.8 : 0,
      playerIsHiding: isPlayerHiding,
      playerHoldingBreath: isPlayerHoldingBreath,
      distanceToHidingSpot: distToPlayer,
    });
    if (smResult.detectedInHiding) {
      this.state = 'Chase';
      this.lastKnownPosition = playerPos.clone();
      if (this.screechCooldown <= 0) {
        this.soundSynth.playStalkerScreech();
        this.screechCooldown = 5.0;
      }
    }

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

    // 3. Sight & Sensory Detection (Stage + Chapter dependent via StalkerStateMachine)
    if (!isPlayerHiding) {
      const stageRatio = this.stage === 1 ? 0.55 : 1.0;
      const maxDetectRange = smResult.sightRange * stageRatio;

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

    // 3b. Hunted 1970s Radio-Style Audio Snippets & Spatialized Whispers (Proximity-Scaled)
    const isBeingHunted =
      this.state === 'Chase' ||
      this.state === 'Stalk' ||
      this.state === 'InvestigateNoise' ||
      this.state === 'SearchLastKnown';

    if (isBeingHunted) {
      const rawProximity = THREE.MathUtils.clamp(1.0 - (distToPlayer - 2.0) / 28.0, 0.06, 1.0);
      const huntIntensity =
        this.state === 'Chase'
          ? Math.max(0.35, rawProximity)
          : rawProximity * 0.78;

      _rightVec.crossVectors(cameraDir, _upVec);
      if (_rightVec.lengthSq() > 0.0001) _rightVec.normalize();
      _toStalker.subVectors(this.group.position, playerPos);
      _toStalker.y = 0;
      if (_toStalker.lengthSq() > 0.0001) _toStalker.normalize();
      const pan = THREE.MathUtils.clamp(_toStalker.dot(_rightVec), -0.95, 0.95);

      this.soundSynth.updateHuntRadioBed(true, huntIntensity, pan);

      if (!this.wasBeingHunted) {
        this.huntRadioTimer = Math.min(this.huntRadioTimer, 0.2);
      }

      this.huntRadioTimer -= dt;
      if (this.huntRadioTimer <= 0) {
        this.soundSynth.playHuntRadioSnippet(huntIntensity, pan);
        const minCd = THREE.MathUtils.lerp(4.8, 1.35, huntIntensity);
        const jitterCd = THREE.MathUtils.lerp(2.5, 1.1, huntIntensity);
        this.huntRadioTimer = minCd + Math.random() * jitterCd;
      }
      this.wasBeingHunted = true;
    } else {
      this.soundSynth.updateHuntRadioBed(false, 0, 0);
      this.huntRadioTimer = 0.45;
      this.wasBeingHunted = false;
    }

    // 3c. Localized 3D Whisper Proximity System (triggers at any AI state within 28m, scaling by distance)
    const whisperRange = 28.0;
    if (distToPlayer < whisperRange) {
      const distNorm = THREE.MathUtils.clamp(1.0 - (distToPlayer - 2.0) / (whisperRange - 2.0), 0.04, 1.0);
      const stateBoost = this.state === 'Chase' ? 1.15 : this.state === 'Stalk' ? 1.05 : 0.85;
      const whisperIntensity = THREE.MathUtils.clamp(distNorm * stateBoost, 0.04, 1.0);

      this.soundSynth.updateWhisperProximity(
        true,
        this.group.position.x,
        this.group.position.y,
        this.group.position.z,
        whisperIntensity
      );

      this.whisperProximityTimer -= dt;
      if (this.whisperProximityTimer <= 0) {
        this.soundSynth.playWhisperProximityClip(
          this.group.position.x,
          this.group.position.y,
          this.group.position.z,
          whisperIntensity
        );
        const baseCd = THREE.MathUtils.lerp(6.4, 1.35, whisperIntensity);
        this.whisperProximityTimer = baseCd + Math.random() * THREE.MathUtils.lerp(2.6, 0.85, whisperIntensity);
      }
    } else {
      this.soundSynth.updateWhisperProximity(
        false,
        this.group.position.x,
        this.group.position.y,
        this.group.position.z,
        0
      );
      this.whisperProximityTimer = Math.min(this.whisperProximityTimer, 1.1);
    }

    // Handle Reach-In Grab (#5)
    if (this.isReachInGrabbing) {
      this.reachInTimer -= dt;
      if (this.reachInTimer <= 0) {
        this.isReachInGrabbing = false;
        this.state = 'Patrol';
        this.rightArm.rotation.x = 0;
        this.rightArm.position.z = 0;
      }
      return;
    }

    // Handle Barricade Bashing (#14)
    if (this.bashingDoorObj) {
      this.bashingBarricadeTimer -= dt;
      if (Math.floor(this.bashingBarricadeTimer * 2) !== Math.floor((this.bashingBarricadeTimer + dt) * 2)) {
        this.soundSynth.playBarricadeThud();
      }
      if (this.bashingBarricadeTimer <= 0) {
        const door = this.bashingDoorObj;
        this.bashingDoorObj = null;
        if (door.extraData) {
          door.extraData.isBarricaded = false;
          door.extraData.isOpen = true;
          const hinge = door.extraData.hingeGroup as THREE.Group;
          if (hinge) {
            hinge.rotation.y = -Math.PI / 2;
            hinge.updateMatrixWorld(true);
          }
        }
        this.doorColliders.delete(door.id);
        this.soundSynth.playDoorCreak();
        if (this.onDoorForcedOpen) this.onDoorForcedOpen(door.id);
      }
      return;
    }

    // Handle Door Peeking (#21)
    if (this.isPeekingDoor && this.peekingDoorObj) {
      this.doorPeekingTimer -= dt;
      if (this.doorPeekingTimer <= 0) {
        this.isPeekingDoor = false;
        const door = this.peekingDoorObj;
        this.peekingDoorObj = null;
        if (door.extraData) {
          door.extraData.isOpen = true;
          const hinge = door.extraData.hingeGroup as THREE.Group;
          if (hinge) {
            hinge.rotation.y = -Math.PI / 2;
            hinge.updateMatrixWorld(true);
          }
        }
        this.doorColliders.delete(door.id);
        this.soundSynth.playDoorCreak();
        if (this.onDoorForcedOpen) this.onDoorForcedOpen(door.id);
      }
      return;
    }

    // Audio Mimicry Bait in Stage 2 (#28)
    if (this.stage === 2) {
      this.audioMimicTimer -= dt;
      if (this.audioMimicTimer <= 0) {
        this.audioMimicTimer = 65 + Math.random() * 25;
        this.soundSynth.playRadioMimic();
      }
    }

    // 4. State Machine Navigation
    let targetPos = new THREE.Vector3();
    let moveSpeed = this.getBasePatrolSpeed(chapter) * (1.0 + this.rageTier * 0.08);

    if (this.state === 'Chase') {
      if (isPlayerHiding && !smResult.detectedInHiding) {
        this.state = 'SearchLastKnown';
        this.searchTimer = 6.0;
        this.isFakingOut = Math.random() > 0.45;
        this.fakeOutTimer = this.isFakingOut ? 4.0 : 0;
        targetPos = this.lastKnownPosition || this.group.position;
      } else {
        targetPos = playerPos;
        moveSpeed = smResult.moveSpeed * 0.72 * (1.0 + this.rageTier * 0.08);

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
        this.state = 'Patrol';
      }
    } else if (this.state === 'InvestigateNoise') {
      if (this.lastKnownPosition) {
        targetPos = this.lastKnownPosition;
        moveSpeed = 3.2 * (1.0 + this.rageTier * 0.08);
        if (this.group.position.distanceTo(targetPos) < 1.8) {
          this.state = 'SearchLastKnown';
          this.searchTimer = 5.0;
          this.isFakingOut = Math.random() > 0.4;
          this.fakeOutTimer = this.isFakingOut ? 4.0 : 0;
        }
      } else {
        this.state = 'Patrol';
      }
    } else if (this.state === 'SearchLastKnown') {
      // Fake-Out Departures (#22)
      if (this.isFakingOut) {
        this.fakeOutTimer -= dt;
        // Pause dead silent
        if (this.fakeOutTimer <= 0) {
          this.isFakingOut = false;
        }
        return;
      }

      this.searchTimer -= dt;
      // Head scan
      this.head.rotation.y = Math.sin(this.walkCycleTimer * 2.5) * 0.9;
      if (this.searchTimer <= 0) {
        this.state = 'Patrol';
      }
      return;
    } else { // Patrol
      moveSpeed = this.getBasePatrolSpeed(chapter) * (this.stage === 1 ? 0.52 : 0.68) * (1.0 + this.rageTier * 0.08);
      if (chapter === 1) {
        if (!this.patrolTarget || this.group.position.distanceTo(this.patrolTarget) < 2.2) {
          this.patrolTarget = this.navGraph.getFloorBiasedPatrolTarget(playerPos.y);
          this.activePath = [];
        }
        targetPos = this.patrolTarget;
      } else if (this.waypoints.length > 0) {
        targetPos = this.waypoints[this.currentWaypointIndex];
        if (this.group.position.distanceTo(targetPos) < 1.8) {
          this.currentWaypointIndex = (this.currentWaypointIndex + 1) % this.waypoints.length;
        }
      }
    }

    // Door collision & interaction check before moving
    for (const door of this.interactiveDoors) {
      if (!door.extraData?.isOpen) {
        const distDoor = this.group.position.distanceTo(door.position);
        if (distDoor < 2.4) {
          if (door.extraData?.isBarricaded) {
            // Stalker starts violently bashing barricaded door (#14)
            this.bashingDoorObj = door;
            this.bashingBarricadeTimer = 6.0;
            return;
          } else if (!door.extraData?.isLocked) {
            // Crack door and peek glowing eyes through (#21)
            this.isPeekingDoor = true;
            this.doorPeekingTimer = 1.8;
            this.peekingDoorObj = door;
            const hinge = door.extraData?.hingeGroup as THREE.Group;
            if (hinge) {
              hinge.rotation.y = -0.25; // cracked open 15 degrees
              hinge.updateMatrixWorld(true);
            }
            this.soundSynth.playDoorCreak();
            return;
          }
        }
      }
    }

    // Cross-floor A* steering for 5-floor Act 1 estate
    let steerTarget = targetPos;
    if (chapter === 1) {
      this.pathRefreshTimer -= dt;
      if (this.pathRefreshTimer <= 0 || this.activePath.length === 0) {
        this.activePath = this.navGraph.findPath(this.group.position, targetPos);
        this.pathRefreshTimer = 0.45;
      }
      while (
        this.activePath.length > 1 &&
        Math.hypot(
          this.activePath[0].x - this.group.position.x,
          this.activePath[0].z - this.group.position.z
        ) < 1.2
      ) {
        this.activePath.shift();
      }
      if (this.activePath.length > 0) {
        steerTarget = this.activePath[0];
      }
      this.group.position.y = THREE.MathUtils.damp(this.group.position.y, steerTarget.y, 10, dt);
    }

    // Move toward target
    const dir = new THREE.Vector3().subVectors(steerTarget, this.group.position);
    dir.y = 0;
    if (dir.lengthSq() > 0.01) {
      dir.normalize();
      const desiredPos = this.group.position.clone().addScaledVector(dir, moveSpeed * dt);

      // Resolve sliding collisions against wall colliders
      if (this.wallColliders.length > 0) {
        const radius = 0.55;
        const curX = this.group.position.x;
        const curZ = this.group.position.z;
        let nextX = desiredPos.x;
        let nextZ = desiredPos.z;
        const minY = this.group.position.y + 0.4;
        const maxY = this.group.position.y + 4.0;

        // Resolve X
        for (const box of this.wallColliders) {
          if (box.min.y <= maxY && box.max.y >= minY) {
            if (
              box.min.x - radius < nextX && nextX < box.max.x + radius &&
              box.min.z - radius < curZ && curZ < box.max.z + radius
            ) {
              if (curX <= box.min.x) nextX = Math.min(nextX, box.min.x - radius);
              else if (curX >= box.max.x) nextX = Math.max(nextX, box.max.x + radius);
              else nextX = curX;
            }
          }
        }

        // Resolve Z
        for (const box of this.wallColliders) {
          if (box.min.y <= maxY && box.max.y >= minY) {
            if (
              box.min.x - radius < nextX && nextX < box.max.x + radius &&
              box.min.z - radius < nextZ && nextZ < box.max.z + radius
            ) {
              if (curZ <= box.min.z) nextZ = Math.min(nextZ, box.min.z - radius);
              else if (curZ >= box.max.z) nextZ = Math.max(nextZ, box.max.z + radius);
              else nextZ = curZ;
            }
          }
        }

        this.group.position.x = nextX;
        this.group.position.z = nextZ;
      } else {
        this.group.position.copy(desiredPos);
      }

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
