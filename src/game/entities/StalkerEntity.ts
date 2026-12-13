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
  private directorSpeedScale: number = 1.0;
  private directorAggroScale: number = 1.0;
  private noiseLookTarget: THREE.Vector3 | null = null;
  private doorBraceHoldTimer: number = 0;
  private prevStalkerY: number = 0;

  // Phase 12 AI Evolution (#63-#68, #106, #112)
  private stunCount: number = 0;
  public injuredLimpTimer: number = 0;
  public isDoorListening: boolean = false;
  private doorListeningTimer: number = 0;
  private listeningDoorObj: InteractiveObject | null = null;
  private sandboxSpeedMult: number = 1.0;
  private sandboxHearingMult: number = 1.0;
  private habitHidingBoost: number = 1.0;
  private habitCrawlBoost: number = 1.0;
  private beamFocusBlindMult: number = 1.0;
  private beamBlindCooldown: number = 0;
  private mineHoldoutFlankMode: boolean = false;
  private prevVocalState: StalkerState = 'Patrol';
  private vocalCooldown: number = 0;
  public onStateVocalization?: (state: StalkerState, pos: THREE.Vector3) => void;
  public onDoorListeningCue?: (pos: THREE.Vector3) => void;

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
    this.stunCount += 1;
    // #63 After 2 stuns, trigger 25-second injured limp state
    if (this.stunCount >= 2) {
      this.stunCount = 0;
      this.injuredLimpTimer = 25.0;
    }
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, this.group.position.x, this.group.position.y, this.group.position.z, 0);

    // Stun recoil shriek audio
    this.soundSynth.playStalkerStunRecoil();
    this.onStateVocalization?.('Stunned', this.group.position.clone());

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

  public setSandboxMultipliers(speedMult: number, hearingMult: number) {
    this.sandboxSpeedMult = THREE.MathUtils.clamp(speedMult, 0.5, 1.8);
    this.sandboxHearingMult = THREE.MathUtils.clamp(hearingMult, 0.5, 2.0);
  }

  public setAdaptiveHabitCounters(hidingBoost: number, crawlBoost: number) {
    this.habitHidingBoost = hidingBoost;
    this.habitCrawlBoost = crawlBoost;
  }

  public setBeamFocusBlindMultiplier(mult: number) {
    this.beamFocusBlindMult = mult;
  }

  public setMineHoldoutFlanking(active: boolean) {
    this.mineHoldoutFlankMode = active;
    if (active) {
      // #66 Side ventilation drift flanking waypoints in Act III Coal Mine
      this.waypoints = [
        new THREE.Vector3(-12, 0, -28),
        new THREE.Vector3(-14, 0, -14),
        new THREE.Vector3(-8, 0, -4),
        new THREE.Vector3(10, 0, -6),
        new THREE.Vector3(14, 0, -20),
        new THREE.Vector3(6, 0, -30),
      ];
      this.currentWaypointIndex = 0;
      this.stage = 2;
    }
  }

  public notifyNoise(noisePos: THREE.Vector3, radius: number, _playerPos: THREE.Vector3, chapter: 1 | 2 | 3 = 1) {
    if (this.state === 'Chase' || this.isStunned) return;

    const floorDiff = Math.abs(
      StalkerEntity.getFloorIndex(this.group.position.y) - StalkerEntity.getFloorIndex(noisePos.y)
    );
    // #65 Act II Blind Crypt Crawler has amplified acoustic sensitivity (+35%)
    const blindBonus = chapter === 2 ? 1.35 : 1.0;
    const effectiveRadius = radius * Math.pow(0.45, floorDiff) * this.sandboxHearingMult * blindBonus;
    const dist = this.group.position.distanceTo(noisePos);
    if (dist <= effectiveRadius) {
      this.lastKnownPosition = noisePos.clone();
      this.noiseLookTarget = noisePos.clone();
      this.state = 'InvestigateNoise';
    }
  }

  public setDirectorMultipliers(speedScale: number, aggroScale: number) {
    this.directorSpeedScale = speedScale;
    this.directorAggroScale = aggroScale;
  }

  public investigateBloodTrail(bloodPos: THREE.Vector3) {
    if (this.isStunned || this.state === 'Chase') return;
    if (this.group.position.distanceTo(bloodPos) <= 18) {
      this.lastKnownPosition = bloodPos.clone();
      this.noiseLookTarget = bloodPos.clone();
      this.state = 'InvestigateNoise';
    }
  }

  public biasPatrolToPoint(point: THREE.Vector3) {
    if (this.state === 'Patrol') {
      this.patrolTarget = point.clone();
      this.activePath = [];
    }
  }

  public setInitialPatrolTarget(point: THREE.Vector3) {
    this.patrolTarget = point.clone();
    this.activePath = [];
    this.pathRefreshTimer = 0;
    this.flashlightFocusTimer = 0;
    this.beamBlindCooldown = 0;
  }

  private hasClearLineOfSight(from: THREE.Vector3, to: THREE.Vector3): boolean {
    if (this.wallColliders.length === 0) return true;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.8) return true;
    const steps = Math.max(2, Math.ceil(dist / 0.8));
    const checkY = from.y + 1.5;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = from.x + dx * t;
      const sz = from.z + dz * t;
      for (const box of this.wallColliders) {
        if (
          checkY >= box.min.y &&
          checkY <= box.max.y &&
          sx >= box.min.x - 0.25 &&
          sx <= box.max.x + 0.25 &&
          sz >= box.min.z - 0.25 &&
          sz <= box.max.z + 0.25
        ) {
          return false;
        }
      }
    }
    return true;
  }

  public applyDoorBraceDelay(dt: number) {
    this.doorBraceHoldTimer = Math.min(2.8, this.doorBraceHoldTimer + dt * 1.4);
  }

  public triggerCrawlspaceAmbush(playerPos: THREE.Vector3): boolean {
    if (this.isStunned || this.rageTier < 2) return false;
    if (this.group.position.distanceTo(playerPos) < 4.2) {
      this.isReachInGrabbing = true;
      this.reachInTimer = 2.4;
      this.state = 'Chase';
      this.lastKnownPosition = playerPos.clone();
      return true;
    }
    return false;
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
    isPlayerHoldingBreath: boolean = false,
    isPlayerPeeking: boolean = false
  ) {
    this.screechCooldown = Math.max(0, this.screechCooldown - dt);
    this.vocalCooldown = Math.max(0, this.vocalCooldown - dt);
    this.beamBlindCooldown = Math.max(0, this.beamBlindCooldown - dt);
    this.injuredLimpTimer = Math.max(0, this.injuredLimpTimer - dt);
    this.stageTimer += dt;

    // #106 Distinct state vocalization vocabulary
    if (this.state !== this.prevVocalState && this.vocalCooldown <= 0) {
      this.prevVocalState = this.state;
      this.vocalCooldown = 3.2;
      this.onStateVocalization?.(this.state, this.group.position.clone());
    }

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

      // Eye-cover recoil stagger pose & head tremor (#5)
      this.leftArm.rotation.x = -2.05 + Math.sin(this.stunTimer * 16) * 0.14;
      this.rightArm.rotation.x = -1.95 - Math.sin(this.stunTimer * 16) * 0.14;
      this.leftArm.rotation.z = -0.35;
      this.rightArm.rotation.z = 0.35;
      this.head.rotation.x = -0.38;
      this.head.rotation.z = (Math.random() - 0.5) * 0.42;
      this.head.rotation.y = (Math.random() - 0.5) * 0.32;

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

    // Pause briefly if player is actively bracing a door shut (#10)
    if (this.doorBraceHoldTimer > 0) {
      this.doorBraceHoldTimer = Math.max(0, this.doorBraceHoldTimer - dt);
      this.torso.rotation.x = Math.sin(this.doorBraceHoldTimer * 14) * 0.14;
      return;
    }
    this.torso.rotation.x = 0;

    const distToPlayer = this.group.position.distanceTo(playerPos);

    // #64 Ceiling Vent & Crawlspace Listening: if player is crouched low near Stalker without holding breath
    if (playerPos.y < this.group.position.y + 1.0 && distToPlayer < 4.5 * this.habitCrawlBoost && !isPlayerHoldingBreath && !isPlayerHiding) {
      this.torso.rotation.x = 0.32; // crouches low to listen at vent
      if (this.state === 'Patrol') {
        this.state = 'InvestigateNoise';
        this.lastKnownPosition = playerPos.clone();
      }
    }

    // Evaluate deterministic state machine for chapter scaling & hiding-spot breath check
    const smResult = this.evaluateBehavior({
      dt,
      chapter,
      seesPlayer: this.state === 'Chase' || this.state === 'Stalk',
      playerFlashlightOn: chapter === 2 ? false : isFlashlightOn, // #65 Act II blind Crypt Crawler ignores flashlight beam
      hearsNoise: this.state === 'InvestigateNoise',
      noiseIntensity: this.state === 'InvestigateNoise' ? 0.85 : 0,
      playerIsHiding: isPlayerHiding,
      playerHoldingBreath: isPlayerHoldingBreath,
      distanceToHidingSpot: distToPlayer / this.habitHidingBoost,
    });
    if (smResult.detectedInHiding) {
      this.state = 'Chase';
      this.lastKnownPosition = playerPos.clone();
      if (this.screechCooldown <= 0) {
        this.soundSynth.playStalkerScreech();
        this.screechCooldown = 5.0;
      }
    }

    // 2. Focused Tight-Spotlight Blinding Only (requires tight beam mode at mid-range + 15s cooldown so default lantern never passively auto-stuns a charging Stalker!)
    if (
      chapter !== 2 &&
      isFlashlightOn &&
      !isPlayerHiding &&
      this.beamFocusBlindMult > 1.0 &&
      this.beamBlindCooldown <= 0 &&
      distToPlayer > 4.2 &&
      distToPlayer < 11.0
    ) {
      const toStalker = new THREE.Vector3().subVectors(this.group.position, playerPos).normalize();
      const dot = cameraDir.dot(toStalker);

      if (dot > 0.95) {
        this.flashlightFocusTimer += dt * this.beamFocusBlindMult;
        if (this.flashlightFocusTimer > 2.2) {
          this.flashlightFocusTimer = 0;
          this.beamBlindCooldown = 15.0;
          this.stun(4.0); // Blinded by focused spotlight beam!
          return;
        }
      } else {
        this.flashlightFocusTimer = Math.max(0, this.flashlightFocusTimer - dt * 2.5);
      }
    } else {
      this.flashlightFocusTimer = Math.max(0, this.flashlightFocusTimer - dt * 2.5);
    }

    const horizDistToPlayer = Math.hypot(
      playerPos.x - this.group.position.x,
      playerPos.z - this.group.position.z
    );
    const sameFloor = Math.abs((playerPos.y - 1.7) - this.group.position.y) < 2.6;

    // 3. Sight & Sensory Detection (Immediate lethal Chase when spotted on the same floor!)
    // #65 Act II Blind Crypt Crawler only detects at close touch (< 4.2m) without sound
    if (sameFloor) {
      const maxDetectRange = chapter === 2 ? 4.2 : smResult.sightRange;
      const toPlayer = new THREE.Vector3().subVectors(playerPos, this.group.position);
      toPlayer.y = 0;
      if (toPlayer.lengthSq() > 0.0001) toPlayer.normalize();
      const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(this.group.quaternion);
      forward.y = 0;
      if (forward.lengthSq() > 0.0001) forward.normalize();
      const dot = forward.dot(toPlayer);

      const caughtPeeking =
        isPlayerHiding &&
        isPlayerPeeking &&
        !isPlayerHoldingBreath &&
        horizDistToPlayer <= 8.5 &&
        dot > 0.35;

      const spottedInOpen =
        !isPlayerHiding &&
        horizDistToPlayer <= maxDetectRange &&
        (dot > 0.1 || horizDistToPlayer < (chapter === 2 ? 4.2 : 7.5));

      if (spottedInOpen || caughtPeeking) {
        this.stage = 2;
        if (this.state !== 'Chase') {
          this.state = 'Chase';
          if (this.screechCooldown <= 0) {
            this.soundSynth.playStalkerScreech();
            this.screechCooldown = 5.5;
          }
        }
        this.lastKnownPosition = playerPos.clone();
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

    // #68 Handle 1.5s Door-Listening Pause outside closed doors before cracking/bursting open
    if (this.isDoorListening && this.listeningDoorObj) {
      this.doorListeningTimer -= dt;
      this.head.rotation.z = 0.24; // leans ear against door panel
      if (this.doorListeningTimer <= 0) {
        this.isDoorListening = false;
        this.head.rotation.z = 0;
        const door = this.listeningDoorObj;
        this.listeningDoorObj = null;
        this.isPeekingDoor = true;
        this.doorPeekingTimer = 1.4;
        this.peekingDoorObj = door;
        const hinge = door.extraData?.hingeGroup as THREE.Group;
        if (hinge) {
          hinge.rotation.y = -0.25;
          hinge.updateMatrixWorld(true);
        }
        this.soundSynth.playDoorCreak();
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
    const injuredScale = this.injuredLimpTimer > 0 ? 0.72 : 1.0; // #63 Limp drag speed penalty
    let moveSpeed =
      this.getBasePatrolSpeed(chapter) *
      (1.0 + this.rageTier * 0.08) *
      this.sandboxSpeedMult *
      injuredScale;

    if (this.state === 'Attack') {
      // Recover cleanly after an attack/grab resolves
      this.state = 'Chase';
    }

    // Immediate Grab Struggle check whenever player stands right next to the Stalker and doesn't run away
    const canGrabPlayer =
      sameFloor && (!isPlayerHiding || isPlayerPeeking || smResult.detectedInHiding);
    if (
      canGrabPlayer &&
      ((this.state === 'Chase' && horizDistToPlayer < 2.35) ||
        (this.state !== 'Chase' && horizDistToPlayer < 1.95))
    ) {
      this.state = 'Attack';
      onPlayerCaught();
      return;
    }

    if (this.state === 'Chase') {
      if (isPlayerHiding && !smResult.detectedInHiding && !isPlayerPeeking) {
        this.state = 'SearchLastKnown';
        this.searchTimer = 5.5;
        this.isFakingOut = Math.random() > 0.5;
        this.fakeOutTimer = this.isFakingOut ? 3.0 : 0;
        targetPos = this.lastKnownPosition || this.group.position;
      } else {
        targetPos = playerPos;
        moveSpeed =
          Math.max(4.75, smResult.moveSpeed * 0.94) *
          (1.0 + this.rageTier * 0.08) *
          this.sandboxSpeedMult *
          injuredScale;
      }
    } else if (this.state === 'Stalk') {
      // Escalate from Stalk straight into Chase if close
      targetPos = playerPos;
      moveSpeed = 3.2 * this.sandboxSpeedMult * injuredScale;
      if (sameFloor && horizDistToPlayer < 11.0 && !isPlayerHiding) {
        this.state = 'Chase';
        this.stage = 2;
      }
    } else if (this.state === 'InvestigateNoise') {
      if (this.lastKnownPosition) {
        targetPos = this.lastKnownPosition;
        moveSpeed = 3.2 * (1.0 + this.rageTier * 0.08) * this.sandboxSpeedMult * injuredScale;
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
      if (this.isFakingOut) {
        this.fakeOutTimer -= dt;
        if (this.fakeOutTimer <= 0) {
          this.isFakingOut = false;
        }
        return;
      }

      this.searchTimer -= dt;
      this.head.rotation.y = Math.sin(this.walkCycleTimer * 2.5) * 0.9;
      if (this.searchTimer <= 0) {
        this.state = 'Patrol';
      }
      return;
    } else { // Patrol
      moveSpeed =
        this.getBasePatrolSpeed(chapter) *
        (this.stage === 1 ? 0.52 : 0.68) *
        (1.0 + this.rageTier * 0.08) *
        this.sandboxSpeedMult *
        injuredScale;
      if (chapter === 1 && !this.mineHoldoutFlankMode) {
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
            this.bashingDoorObj = door;
            this.bashingBarricadeTimer = 6.0;
            return;
          } else if (!door.extraData?.isLocked) {
            if (this.state === 'Chase') {
              // Burst unlocked doors open immediately during an active Chase
              if (door.extraData) {
                door.extraData.isOpen = true;
                const hinge = door.extraData.hingeGroup as THREE.Group;
                if (hinge) {
                  hinge.rotation.y = -Math.PI / 2;
                  hinge.updateMatrixWorld(true);
                }
              }
              this.doorColliders.delete(door.id);
              this.soundSynth.playBarricadeThud();
              if (this.onDoorForcedOpen) this.onDoorForcedOpen(door.id);
            } else {
              // #68 1.5-second audible door-listening pause before bursting in while stalking/patrolling
              this.isDoorListening = true;
              this.doorListeningTimer = 1.5;
              this.listeningDoorObj = door;
              this.onDoorListeningCue?.(door.position.clone());
              return;
            }
          }
        }
      }
    }

    // Cross-floor A* steering for 5-floor Act 1 estate (wall-aware direct pursuit when unobstructed!)
    let steerTarget = targetPos;
    if (chapter === 1) {
      const directChase =
        this.state === 'Chase' &&
        sameFloor &&
        (horizDistToPlayer < 3.2 ||
          (horizDistToPlayer < 14.0 && this.hasClearLineOfSight(this.group.position, targetPos)));
      if (directChase) {
        steerTarget = targetPos;
      } else {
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
      }
      const targetFloorY = directChase ? this.group.position.y : steerTarget.y;
      this.group.position.y = THREE.MathUtils.damp(this.group.position.y, targetFloorY, 10, dt);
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

      // Articulated stair-aware stride & neck-twitch head tracking toward noise (#4)
      const verticalDelta = Math.abs(this.group.position.y - this.prevStalkerY);
      this.prevStalkerY = this.group.position.y;
      const stairLift = verticalDelta > 0.005 ? 0.28 : 0;

      this.walkCycleTimer += dt * (moveSpeed * this.directorSpeedScale * 2.4);
      const limpAsym = this.injuredLimpTimer > 0 ? 0.35 : 0; // #63 Dragging leg asymmetry
      this.leftLeg.rotation.x = Math.sin(this.walkCycleTimer) * (0.45 + stairLift);
      this.rightLeg.rotation.x = -Math.sin(this.walkCycleTimer) * Math.max(0.12, 0.45 + stairLift - limpAsym);
      this.leftLeg.position.y = 0.9 + Math.max(0, Math.sin(this.walkCycleTimer)) * stairLift * 0.8;
      this.rightLeg.position.y = 0.9 + Math.max(0, -Math.sin(this.walkCycleTimer)) * stairLift * 0.8;

      this.leftArm.rotation.x = -Math.sin(this.walkCycleTimer) * 0.35;
      this.rightArm.rotation.x = Math.sin(this.walkCycleTimer) * 0.35;
      this.weapon.rotation.z = Math.sin(this.walkCycleTimer) * (0.2 + limpAsym * 0.5);
      this.torso.rotation.z = limpAsym > 0 ? Math.sin(this.walkCycleTimer) * 0.16 : 0;

      // Neck tracking toward latest noise or player + eerie twitch
      if (this.noiseLookTarget) {
        const toNoiseAngle = Math.atan2(
          this.noiseLookTarget.x - this.group.position.x,
          this.noiseLookTarget.z - this.group.position.z
        );
        const relYaw = THREE.MathUtils.clamp(toNoiseAngle - this.group.rotation.y, -0.75, 0.75);
        this.head.rotation.y = THREE.MathUtils.damp(this.head.rotation.y, relYaw, 6, dt);
      }
      this.head.rotation.z = Math.sin(this.walkCycleTimer * 3.5) * (0.15 * this.directorAggroScale);
      this.torso.position.y = 2.4 + Math.abs(Math.sin(this.walkCycleTimer)) * 0.12;
    }
  }
}
