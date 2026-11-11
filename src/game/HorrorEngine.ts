import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundSynthesizer } from './audio/SoundSynthesizer';
import { LevelBuilder, InteractiveObject, HazardZone, CrawlspaceZone } from './world/LevelBuilder';
import { StalkerEntity } from './entities/StalkerEntity';
import { GameStats, INITIAL_GAME_STATE, LevelAct } from './systems/GameState';

// Reusable math scratchpads (Zero-GC discipline)
const _forward = new THREE.Vector3();
const _side = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();

export class HorrorEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pmremGenerator!: THREE.PMREMGenerator;

  public soundSynth: SoundSynthesizer;
  public stalker!: StalkerEntity;
  public stats: GameStats = { ...INITIAL_GAME_STATE };
  public currentAct: LevelAct = 'Lobby';

  private interactiveObjects: InteractiveObject[] = [];
  private hazardZones: HazardZone[] = [];
  private wallColliders: THREE.Box3[] = [];
  private doorColliders: Map<string, THREE.Box3> = new Map();
  private crawlspaceZones: CrawlspaceZone[] = [];
  private subFloorDustEmitter?: THREE.Points;
  private mannequinMeshes: THREE.Mesh[] = [];
  private secretPassageGroup?: THREE.Group;
  private dumbwaiterBox?: THREE.Group;
  private stormShutters: THREE.Mesh[] = [];

  private rainSystem!: THREE.Points;
  private porchLantern?: THREE.PointLight;
  private lightningLight!: THREE.DirectionalLight;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;
  private zippoLight!: THREE.PointLight;

  // Phase 8-10 Timers & Secondary Entities
  private cameraFlashTimer: number = 0;
  private corrodedFuseTimer: number = 0;
  private bloodTrailTimer: number = 0;
  private woodCreakTimer: number = 0;
  private crawlVerminTimer: number = 0;
  private crawlerMesh?: THREE.Mesh;
  private hallucinationTimer: number = 0;

  // Cinematic Main Menu Backdrop Camera
  public isMenuCameraActive: boolean = true;
  private menuOrbitTimer: number = 0;
  private lightningTimer: number = 5;

  // Controls & Physics
  private isPointerLocked: boolean = false;
  private pitch: number = 0;
  private yaw: number = 0;
  private keys: Record<string, boolean> = {};
  private isSprinting: boolean = false;
  public isCrouching: boolean = false;
  private bobTimer: number = 0;
  private footstepTimer: number = 0;
  private hazardCooldownTimer: number = 0;
  private thunderTimer: number = 12;
  private isSoftwareGl: boolean = false;
  private animationFrameId: number = 0;
  private lastTime: number = performance.now();

  // Callbacks for UI
  public onStateChange?: (stats: GameStats, act: LevelAct) => void;
  public onPromptChange?: (prompt: string | null, targetObject: InteractiveObject | null) => void;
  public onReadNote?: (title: string, body: string) => void;
  public onOpenPadlockUI?: () => void;
  public onJumpscare?: () => void;

  private currentTargetObject: InteractiveObject | null = null;
  private raycaster: THREE.Raycaster = new THREE.Raycaster();

  constructor(container: HTMLElement, canvas: HTMLCanvasElement) {
    this.container = container;
    this.canvas = canvas;
    this.soundSynth = new SoundSynthesizer();
    this.initWebGL();
    this.setupScene();
    this.setupEventListeners();
    this.startLoop();
  }

  private initWebGL() {
    this.isSoftwareGl = (() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });

    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth, this.container.clientHeight);
  }

  private setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x06080b);
    this.scene.fog = new THREE.FogExp2(0x06080b, 0.045);

    // Studio Environment Reflections
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.pmremGenerator.dispose();

    // Camera setup
    this.camera = new THREE.PerspectiveCamera(
      70,
      this.container.clientWidth / this.container.clientHeight,
      0.1,
      150
    );
    // Initial camera position outside Act I front porch for Cinematic Main Menu
    this.camera.position.set(0, 2.2, 21);

    // Key & Ambient Lighting Rig
    const ambientLight = new THREE.AmbientLight(0x181a20, 0.4);
    this.scene.add(ambientLight);

    const moonLight = new THREE.DirectionalLight(0x28384d, 0.6);
    moonLight.position.set(20, 35, 10);
    moonLight.castShadow = !this.isSoftwareGl;
    this.scene.add(moonLight);

    // Directional Lightning Flash Rig
    this.lightningLight = new THREE.DirectionalLight(0xb0d4ff, 0);
    this.lightningLight.position.set(10, 40, 20);
    this.scene.add(this.lightningLight);

    // Dynamic Flashlight
    this.flashlight = new THREE.SpotLight(0xffecd1, 2.8, 38, Math.PI / 5, 0.35, 1.2);
    this.flashlight.position.copy(this.camera.position);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.visible = false;
    this.scene.add(this.flashlight);

    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Zippo Lighter Rig (Warm 3.5m point light)
    this.zippoLight = new THREE.PointLight(0xff9f1c, 0, 4.0);
    this.zippoLight.position.copy(this.camera.position);
    this.scene.add(this.zippoLight);

    // Build World Geometry, Colliders, Hazards & Collectibles
    const built = LevelBuilder.buildWorld(this.scene);
    this.interactiveObjects = built.interactiveObjects;
    this.rainSystem = built.rainSystem;
    this.hazardZones = built.hazardZones;
    this.wallColliders = built.wallColliders;
    this.doorColliders = built.doorColliders;
    this.porchLantern = built.porchLantern;
    this.crawlspaceZones = built.crawlspaceZones;
    this.subFloorDustEmitter = built.subFloorDustEmitter;
    this.mannequinMeshes = built.mannequinMeshes || [];
    this.secretPassageGroup = built.secretPassageGroup;
    this.dumbwaiterBox = built.dumbwaiterBox;
    this.stormShutters = built.stormShutters || [];

    // Create Stalker Monster
    this.stalker = new StalkerEntity(this.soundSynth);
    this.stalker.setWallColliders(this.wallColliders);
    this.stalker.setDoorColliders(this.doorColliders, this.interactiveObjects);
    // Initially position Stalker inside foyer doorway facing the porch for title screen silhouette
    this.stalker.group.position.set(0, 0, 4.5);
    this.stalker.group.rotation.y = 0;
    this.scene.add(this.stalker.group);

    // Secondary Threat: "The Crawler" in Act II Crypts (#25)
    const crawlerGeo = new THREE.CylinderGeometry(0.35, 0.45, 0.6, 6);
    const crawlerMat = new THREE.MeshStandardMaterial({ color: 0x1a1c22, roughness: 0.95 });
    this.crawlerMesh = new THREE.Mesh(crawlerGeo, crawlerMat);
    this.crawlerMesh.position.set(0, -5.0, -55);
    this.crawlerMesh.visible = false;
    this.scene.add(this.crawlerMesh);
  }

  // --- Input & Controls Setup ---
  private setupEventListeners() {
    this.canvas.addEventListener('click', () => {
      if (this.isMenuCameraActive) return;
      if (!this.isPointerLocked && this.currentAct !== 'GameOver' && this.currentAct !== 'Victory') {
        this.canvas.requestPointerLock();
        this.soundSynth.activate();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isPointerLocked || this.isMenuCameraActive) return;

      const sensitivity = 0.0022;
      this.yaw -= e.movementX * sensitivity;

      // In wardrobe hiding, clamp pitch & yaw peek
      if (this.stats.isHiding) {
        this.pitch = Math.max(-0.25, Math.min(0.25, this.pitch - e.movementY * sensitivity));
        this.yaw = Math.max(-0.6, Math.min(0.6, this.yaw));
      } else {
        this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch - e.movementY * sensitivity));
      }
    });

    window.addEventListener('keydown', (e) => {
      if (this.isMenuCameraActive) return;

      this.keys[e.code] = true;

      // Key [F] - Toggle Flashlight
      if (e.code === 'KeyF') {
        this.toggleFlashlight();
      }

      // Key [L] - Toggle Zippo Lighter (#37)
      if (e.code === 'KeyL') {
        this.toggleZippoLighter();
      }

      // Key [Q] - Polaroid Flash Camera (#33)
      if (e.code === 'KeyQ') {
        this.fireCameraFlash();
      }

      // Key [T] - Throwable Glass Bottle (#34)
      if (e.code === 'KeyT') {
        this.throwGlassBottle();
      }

      // Key [V] - CB Walkie-Talkie Tactical Ping (#42)
      if (e.code === 'KeyV') {
        this.sendWalkiePing();
      }

      // Key [B] - Barricade Interior Door (#14)
      if (e.code === 'KeyB') {
        this.barricadeDoor();
      }

      // Key [E] - Interact
      if (e.code === 'KeyE') {
        this.handleInteraction(e.shiftKey);
      }

      // Key [G] - Stun Flare
      if (e.code === 'KeyG') {
        this.useStunFlare();
      }

      // Key [C] or [ControlLeft] - Toggle Crouch (#3 forced ceiling lock)
      if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        if (this.isCrouching && this.stats.inCrawlspace && this.stats.ceilingHeight < 1.4) {
          // Blocked from uncrouching while under low crawlspace ceiling!
          this.soundSynth.playWoodCreak();
        } else {
          this.isCrouching = !this.isCrouching;
          this.stats.isCrouched = this.isCrouching;
          this.notifyState();
        }
      }

      // Shift - Sprint (Blocked inside crawlspaces)
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!this.stats.inCrawlspace) {
          this.isSprinting = true;
          this.isCrouching = false;
          this.stats.isCrouched = false;
        }
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.isSprinting = false;
      }
    });

    window.addEventListener('resize', this.onResize);
  }

  private onResize = () => {
    if (!this.container || !this.renderer || !this.camera) return;
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  };

  public setMenuCameraActive(active: boolean) {
    this.isMenuCameraActive = active;
  }

  public enterLobby() {
    this.isMenuCameraActive = false;
    this.currentAct = 'Lobby';
    this.camera.position.set(0, 1.7, 95);
    this.yaw = 0;
    this.pitch = 0;
    this.soundSynth.activate();
    this.notifyState();
  }

  public toggleFlashlight() {
    if (this.stats.battery <= 0 && !this.stats.isFlashlightOn) return;

    this.stats.isFlashlightOn = !this.stats.isFlashlightOn;
    this.flashlight.visible = this.stats.isFlashlightOn;
    this.soundSynth.playFlashlightClick(this.stats.isFlashlightOn);
    this.notifyState();
  }

  public useStunFlare() {
    if (this.stats.flaresCount <= 0) return;

    this.stats.flaresCount--;
    this.soundSynth.playFlareIgnite();

    // White blinding light burst in scene
    const flareBurst = new THREE.PointLight(0xff5533, 8.0, 25);
    flareBurst.position.copy(this.camera.position);
    this.scene.add(flareBurst);

    setTimeout(() => {
      this.scene.remove(flareBurst);
      flareBurst.dispose();
    }, 1200);

    // Stun Stalker if within 25 units
    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    if (distToStalker < 25) {
      this.stalker.stun(this.stats.isSolo ? 7.5 : 6.0);
    }

    this.notifyState();
  }

  // --- Phase 9 Survival Action Handlers ---
  public toggleZippoLighter() {
    this.stats.isZippoOn = !this.stats.isZippoOn;
    this.zippoLight.intensity = this.stats.isZippoOn ? 2.4 : 0;
    this.soundSynth.playZippoClick();
    this.notifyState();
  }

  public fireCameraFlash() {
    if (this.stats.cameraFlashBulbs <= 0) return;
    this.stats.cameraFlashBulbs--;
    this.soundSynth.playCameraFlash();
    const flash = new THREE.PointLight(0xffffff, 16.0, 32);
    flash.position.copy(this.camera.position);
    this.scene.add(flash);
    this.cameraFlashTimer = 6.0;

    setTimeout(() => {
      this.scene.remove(flash);
      flash.dispose();
    }, 280);

    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    if (distToStalker < 24) {
      this.camera.getWorldDirection(_rayDir);
      const toStalker = new THREE.Vector3().subVectors(this.stalker.group.position, this.camera.position).normalize();
      if (_rayDir.dot(toStalker) > 0.35) {
        this.stalker.stun(4.0);
      }
    }
    this.notifyState();
  }

  public throwGlassBottle() {
    if (this.stats.throwableBottles <= 0) return;
    this.stats.throwableBottles--;
    this.camera.getWorldDirection(_rayDir);
    const impactPos = this.camera.position.clone().addScaledVector(_rayDir, 14);

    setTimeout(() => {
      this.soundSynth.playBottleShatter();
      this.stalker.notifyNoise(impactPos, 36, this.camera.position);
    }, 400);

    this.notifyState();
  }

  public sendWalkiePing() {
    this.soundSynth.playRadioPing();
    const dist = Math.round(this.camera.position.distanceTo(this.stalker.group.position));
    if (Math.random() > 0.45) {
      this.stalker.notifyNoise(this.camera.position, 16, this.camera.position);
    }
    if (this.onPromptChange) {
      this.onPromptChange(`[CB WALKIE-TALKIE ECHO]: MONSTER LOCATED ~${dist} METERS`, null);
    }
  }

  public barricadeDoor() {
    if (this.stats.barricadePlanks <= 0) return;
    if (!this.currentTargetObject || this.currentTargetObject.type !== 'Door') return;
    const door = this.currentTargetObject;
    if (door.extraData?.isOpen) return;

    this.stats.barricadePlanks--;
    if (door.extraData) {
      door.extraData.isBarricaded = true;
      door.promptText = `${door.name} (Barricaded with Timber Planks)`;
    }
    this.soundSynth.playWoodCreak();
    this.notifyState();
  }

  // --- AABB / Cylinder Sliding Collision Resolution ---
  private resolveCollisions(nextPos: THREE.Vector3, currentPos: THREE.Vector3, radius: number = 0.45): THREE.Vector3 {
    const minY = nextPos.y - 1.5;
    const maxY = nextPos.y + 0.3;
    let nextX = nextPos.x;
    let nextZ = nextPos.z;
    const curX = currentPos.x;
    const curZ = currentPos.z;

    const allColliders: THREE.Box3[] = [...this.wallColliders];
    for (const box of this.doorColliders.values()) {
      allColliders.push(box);
    }

    // Resolve X axis independently
    for (const box of allColliders) {
      if (box.min.y <= maxY && box.max.y >= minY) {
        if (
          box.min.x - radius < nextX && nextX < box.max.x + radius &&
          box.min.z - radius < curZ && curZ < box.max.z + radius
        ) {
          if (curX <= box.min.x) {
            nextX = Math.min(nextX, box.min.x - radius);
          } else if (curX >= box.max.x) {
            nextX = Math.max(nextX, box.max.x + radius);
          } else {
            nextX = curX;
          }
        }
      }
    }

    // Resolve Z axis independently with updated X
    for (const box of allColliders) {
      if (box.min.y <= maxY && box.max.y >= minY) {
        if (
          box.min.x - radius < nextX && nextX < box.max.x + radius &&
          box.min.z - radius < nextZ && nextZ < box.max.z + radius
        ) {
          if (curZ <= box.min.z) {
            nextZ = Math.min(nextZ, box.min.z - radius);
          } else if (curZ >= box.max.z) {
            nextZ = Math.max(nextZ, box.max.z + radius);
          } else {
            nextZ = curZ;
          }
        }
      }
    }

    nextPos.x = nextX;
    nextPos.z = nextZ;
    return nextPos;
  }

  private handleInteraction(isShiftDown: boolean = false) {
    if (this.stats.isHiding) {
      // Exit wardrobe
      this.stats.isHiding = false;
      this.stats.hidingSpotId = null;
      this.camera.position.z += 1.8;
      this.soundSynth.playFootstep(true);
      this.notifyState();
      return;
    }

    if (!this.currentTargetObject) return;
    const obj = this.currentTargetObject;

    if (obj.type === 'QueuePod') {
      const mode = (obj.extraData?.mode as 'coop' | 'solo') || 'solo';
      this.startAct1(mode === 'solo');
    } else if (obj.type === 'HidingSpot') {
      // Enter wardrobe
      this.stats.isHiding = true;
      this.stats.hidingSpotId = obj.id;
      this.stats.soloChallenges.ironLungsFailed = true; // Solo challenge fails if hiding
      this.camera.position.set(obj.position.x, 1.6, obj.position.z + 0.3);
      this.yaw = 0;
      this.pitch = 0;
      this.soundSynth.playFootstep(true);
      this.notifyState();
    } else if (obj.type === 'Door') {
      if (obj.id === 'door_cellar') {
        if (this.stats.isPadlockUnlocked && this.stats.isGeneratorRestored) {
          this.startAct2();
        } else {
          this.soundSynth.playLockedRattle();
          obj.promptText = 'Locked by Padlock & Generator (Restore Breaker first)';
          this.notifyState();
        }
      } else if (obj.id === 'gate_gothic') {
        if (!this.stats.isGateUnlocked) {
          this.soundSynth.playLockedRattle();
          obj.promptText = 'Locked by 4 Ritual Blood Seals';
          this.notifyState();
        }
      } else {
        // Check tiered keys (#15)
        if (obj.extraData?.requiredKey) {
          const req = obj.extraData.requiredKey as string;
          if (req === 'Rusted Shed Key' && this.stats.hasShedKey) {
            obj.extraData.isLocked = false;
          } else if (req === 'Brass Estate Key' && this.stats.hasEstateKey) {
            obj.extraData.isLocked = false;
          }
        }

        if (obj.extraData?.isLocked) {
          this.soundSynth.playLockedRattle();
          this.notifyState();
        } else {
          const isOpen = !obj.extraData?.isOpen;
          if (obj.extraData) obj.extraData.isOpen = isOpen;

          const hinge = obj.extraData?.hingeGroup as THREE.Group;
          if (hinge) {
            const angle = (obj.extraData?.openAngle as number) ?? -Math.PI / 2;
            hinge.rotation.y = isOpen ? angle : 0;
            hinge.updateMatrixWorld(true);
          }

          this.soundSynth.playDoorCreak();

          const leaf = (obj.extraData?.leafMesh as THREE.Object3D) || obj.mesh;
          leaf.updateMatrixWorld(true);
          // Pre-Flight #3: Dynamically update obj.position to leaf world position!
          leaf.getWorldPosition(obj.position);

          if (isOpen) {
            this.doorColliders.delete(obj.id);
            obj.promptText = `Close ${obj.name} [E]`;
          } else {
            this.doorColliders.set(obj.id, new THREE.Box3().setFromObject(leaf));
            obj.promptText = `Open ${obj.name} [E]`;
          }
          this.notifyState();
        }
      }
    } else if (obj.type === 'VentGrate') {
      // Feature #4: Crawl space vent grate unlatch vs kick
      if (isShiftDown) {
        this.soundSynth.playVentKick();
        this.stalker.notifyNoise(obj.position, 34, this.camera.position);
      } else {
        this.soundSynth.playVentQuiet();
      }

      if (obj.extraData?.targetPos) {
        this.camera.position.copy(obj.extraData.targetPos as THREE.Vector3);
        this.isCrouching = true;
        this.stats.isCrouched = true;
      }
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.stats.runStats.crawlspaceEscapes++;
      this.notifyState();
    } else if (obj.type === 'SteamValve') {
      // Feature #8: Boiler steam valve
      this.stats.steamValveShut = true;
      const jet = obj.extraData?.steamJetMesh as THREE.Object3D;
      if (jet) this.scene.remove(jet);
      this.soundSynth.playBreakerClunk();
      obj.promptText = 'Steam Valve Shut (Deep Utility Passage Safe)';
      this.notifyState();
    } else if (obj.type === 'DropChute') {
      // Feature #10: Emergency laundry drop chute
      const target = (obj.extraData?.dropTarget as THREE.Vector3) || new THREE.Vector3(-2.0, -0.9, -6.0);
      this.camera.position.copy(target);
      this.isCrouching = true;
      this.stats.isCrouched = true;
      this.stats.inCrawlspace = true;
      this.stats.ceilingHeight = 0.05;
      this.soundSynth.playWoodCreak();
      this.stats.runStats.crawlspaceEscapes++;
      this.notifyState();
    } else if (obj.type === 'Dumbwaiter') {
      // Feature #16: Dumbwaiter shaft traversal
      const cur = (obj.extraData?.currentFloor as number) || 1;
      const nextFloor = cur === 1 ? 2 : (cur === 2 ? 3 : 1);
      if (obj.extraData) obj.extraData.currentFloor = nextFloor;
      const car = obj.extraData?.carMesh as THREE.Group;
      const targetY = nextFloor === 2 ? 5.2 : (nextFloor === 3 ? -3.2 : 0.8);
      if (car) car.position.y = targetY;

      if (this.camera.position.distanceTo(obj.position) < 2.0 && this.isCrouching) {
        this.camera.position.y = nextFloor === 2 ? 5.4 : (nextFloor === 3 ? -3.0 : 1.05);
      }
      this.soundSynth.playWoodCreak();
      this.notifyState();
    } else if (obj.type === 'OccultBook') {
      // Feature #17: Secret occult passage
      const doorGroup = obj.extraData?.secretDoorGroup as THREE.Group;
      if (doorGroup) {
        doorGroup.rotation.y = -Math.PI / 2;
        doorGroup.updateMatrixWorld(true);
      }
      this.soundSynth.playDoorCreak();
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.notifyState();
    } else if (obj.type === 'StormShutter') {
      // Feature #19: Storm window shutters
      this.soundSynth.playDoorCreak();
      obj.promptText = 'Storm Shutter Latched';
      this.notifyState();
    } else if (obj.type === 'Drawer') {
      // Feature #38: Physical Drawer Searching
      this.soundSynth.playDrawerSlide();
      if (obj.extraData?.containsItem) {
        const item = obj.extraData.containsItem as string;
        if (item === 'Bandage') this.stats.bandagesCount++;
        else if (item === 'Laudanum') this.stats.laudanumVials++;
        obj.extraData.containsItem = null;
        obj.promptText = `Found ${item}! Drawer Empty`;
      } else {
        obj.promptText = 'Drawer Empty';
      }
      this.notifyState();
    } else if (obj.type === 'BoneChime') {
      // Feature #30: Bone-chime doorway trap disarm
      this.soundSynth.playBoneChime();
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.notifyState();
    } else if (obj.type === 'HeavyGateLever') {
      // Feature #41: Heavy Gate Hold
      this.stats.isGateUnlocked = true;
      const gate = this.interactiveObjects.find((o) => o.id === 'gate_gothic');
      if (gate) {
        gate.mesh.position.y += 6.0;
        this.doorColliders.delete('gate_gothic');
      }
      this.soundSynth.playBreakerClunk();
      this.notifyState();
    } else if (obj.type === 'VHSTapeDeck') {
      // Feature #40: Found-Footage VHS Tape Decks
      if (this.stats.vhsTapesCollected > 0) {
        this.soundSynth.playRadioMimic();
        if (this.onPromptChange) {
          this.onPromptChange('VHS AUDIO LOG PLAYING: "THEY DRUG THE SEED BEHIND THE TOOL SHED..."', null);
        }
      } else {
        if (this.onPromptChange) {
          this.onPromptChange('VCR Empty (Find VHS Evidence Tapes #01-#03)', null);
        }
      }
      this.notifyState();
    } else if (obj.type === 'PerkWorkbench') {
      // Feature #46: Safe House Perk Workbench
      const perks: ('None' | 'TunnelRat' | 'GreasedHinges' | 'Eveready' | 'IronNerves')[] = [
        'None',
        'TunnelRat',
        'GreasedHinges',
        'Eveready',
        'IronNerves',
      ];
      const idx = perks.indexOf(this.stats.equippedPerk);
      this.stats.equippedPerk = perks[(idx + 1) % perks.length];
      this.soundSynth.playBreakerClunk();
      obj.promptText = `Perk Equipped: ${this.stats.equippedPerk} [E to cycle]`;
      this.notifyState();
    } else if (obj.type === 'ShortcutLatch') {
      const doorId = obj.extraData?.doorId as string;
      const shortcutDoor = this.interactiveObjects.find((o) => o.id === doorId);
      if (shortcutDoor) {
        if (shortcutDoor.extraData) shortcutDoor.extraData.isLocked = false;
        shortcutDoor.promptText = 'Open Shortcut Door into Hallway [E]';
        const chainMesh = shortcutDoor.extraData?.chainMesh as THREE.Object3D;
        if (chainMesh) this.scene.remove(chainMesh);
      }
      this.soundSynth.playBreakerClunk();
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.notifyState();
    } else if (obj.type === 'SoundDecoy') {
      const decoyType = obj.extraData?.decoyType as 'sink' | 'tv';
      const isNowActive = !obj.extraData?.isActive;
      if (obj.extraData) obj.extraData.isActive = isNowActive;

      if (decoyType === 'sink') {
        this.soundSynth.setSinkRunning(isNowActive);
        obj.promptText = isNowActive ? 'Turn Off Water Decoy [E]' : 'Turn On Water Decoy [E] (Lures Stalker)';
      } else if (decoyType === 'tv') {
        this.soundSynth.setTVStatic(isNowActive);
        obj.promptText = isNowActive ? 'Turn Off CRT Static Decoy [E]' : 'Power On CRT Static Decoy [E] (Lures Stalker)';
      }

      if (isNowActive) {
        this.stalker.notifyNoise(obj.position, 35, this.camera.position);
      }
      this.notifyState();
    } else if (obj.type === 'RotaryPhone') {
      this.soundSynth.playPhoneRing();
      obj.promptText = 'Rotary Line Dead (Static Only)';
      this.notifyState();
    } else if (obj.type === 'ItemPickup') {
      const itemType = obj.extraData?.itemType as string;
      if (itemType === 'Fuse') {
        this.stats.fusesCollected++;
        if (obj.extraData?.isCorroded) {
          this.stats.corrodedFuseInstalled = true;
          this.corrodedFuseTimer = 60.0;
        }
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        this.stalker.advanceToStage2();
        this.stats.rageTier = Math.min(3, this.stats.rageTier + 1);
        this.stalker.setRageTier(this.stats.rageTier);
      } else if (itemType === 'Battery') {
        this.stats.battery = Math.min(this.stats.equippedPerk === 'Eveready' ? 140 : 100, this.stats.battery + 45);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'Flare') {
        this.stats.flaresCount++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
      } else if (itemType === 'ShedKey') {
        this.stats.hasShedKey = true;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'EstateKey') {
        this.stats.hasEstateKey = true;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'BoltCutters') {
        this.stats.hasBoltCutters = true;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playBreakerClunk();
      } else if (itemType === 'PolaroidCamera') {
        this.stats.cameraFlashBulbs = 3;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'GlassBottle') {
        this.stats.throwableBottles++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'Laudanum') {
        this.stats.laudanumVials++;
        this.stats.sanity = Math.min(100, this.stats.sanity + 45);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'Bandage') {
        this.stats.bandagesCount++;
        this.stats.isWounded = false;
        this.stats.health = Math.min(100, this.stats.health + 50);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'VHSTape') {
        this.stats.vhsTapesCollected++;
        if (obj.extraData?.tapeTitle) this.stats.vhsTapesRecovered.push(obj.extraData.tapeTitle as string);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      }
      this.notifyState();
    } else if (obj.type === 'LoreNote') {
      const title = (obj.extraData?.title as string) || 'Lore Note';
      const body = (obj.extraData?.body as string) || '';
      if (this.onReadNote) this.onReadNote(title, body);
    } else if (obj.type === 'Fusebox') {
      if (this.stats.fusesCollected >= this.stats.fusesRequired && !this.stats.isGeneratorRestored) {
        this.stats.isGeneratorRestored = true;
        this.soundSynth.playBreakerClunk();
        const boxLight = obj.extraData?.light as THREE.PointLight;
        if (boxLight) boxLight.color.setHex(0x22c55e);
        this.notifyState();
      }
    } else if (obj.type === 'Padlock') {
      if (this.onOpenPadlockUI) this.onOpenPadlockUI();
    } else if (obj.type === 'RitualSeal') {
      this.stats.sealsBroken++;
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.soundSynth.playBreakerClunk();
      if (this.stats.sealsBroken >= this.stats.sealsRequired) {
        this.stats.isGateUnlocked = true;
        const gate = this.interactiveObjects.find((o) => o.id === 'gate_gothic');
        if (gate) {
          gate.mesh.position.y += 6.0;
          this.doorColliders.delete('gate_gothic');
        }
      }
      this.notifyState();
    } else if (obj.type === 'EscapeAltar') {
      this.currentAct = 'Victory';
      if (document.pointerLockElement) document.exitPointerLock();
      const elapsedSec = (Date.now() - (this.stats.runStats.startTime || Date.now())) / 1000;
      this.stats.runStats.completionTime = Math.round(elapsedSec);
      let rank: 'S' | 'A' | 'B' | 'C' = 'C';
      if (elapsedSec < 360 && this.stats.soloChallenges.ghostChasesTriggered === 0) {
        rank = 'S';
        this.stats.lanternSkinUnlocked = true;
      } else if (elapsedSec < 540) {
        rank = 'A';
        this.stats.lanternSkinUnlocked = true;
      } else if (elapsedSec < 720) {
        rank = 'B';
      }
      this.stats.runStats.finalRank = rank;
      this.notifyState();
    }
  }

  public submitPadlockCode(enteredCode: string): boolean {
    if (!this.stats.isGeneratorRestored) return false;

    if (enteredCode === this.stats.padlockCode) {
      this.stats.isPadlockUnlocked = true;
      this.soundSynth.playBreakerClunk();
      const padlockObj = this.interactiveObjects.find((o) => o.id === 'padlock_cellar');
      if (padlockObj) {
        this.scene.remove(padlockObj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== 'padlock_cellar');
      }
      this.notifyState();
      return true;
    } else {
      this.stalker.notifyNoise(this.camera.position, 28, this.camera.position);
      return false;
    }
  }

  public startAct1(isSolo: boolean) {
    this.isMenuCameraActive = false;
    this.stats.isSolo = isSolo;
    this.stats.fusesRequired = isSolo ? 2 : 3;
    this.stats.sealsRequired = isSolo ? 2 : 4;
    this.stats.runStats.startTime = Date.now();
    this.flashlight.color.setHex(this.stats.isBlueLantern ? 0x48cae4 : 0xffecd1);
    this.currentAct = 'Act1_Appalachian';
    this.camera.position.set(0, 1.7, 14);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.soundSynth.playThunder();
    this.notifyState();
  }

  public startAct2() {
    this.isMenuCameraActive = false;
    this.currentAct = 'Act2_Gothic';
    this.camera.position.set(0, -3.5, -38);
    this.yaw = Math.PI;
    this.pitch = 0;
    this.scene.fog = new THREE.FogExp2(0x0a0c14, 0.055);
    this.stalker.group.position.set(0, -3.5, -60);
    this.stalker.setWaypoints([
      new THREE.Vector3(0, -3.5, -45),
      new THREE.Vector3(-6, -3.5, -55),
      new THREE.Vector3(6, -3.5, -55),
      new THREE.Vector3(0, -3.5, -70),
    ]);
    this.notifyState();
  }

  // --- Primary 60FPS Game Loop ---
  private startLoop() {
    const tick = () => {
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt);
      this.renderer.render(this.scene, this.camera);

      this.animationFrameId = requestAnimationFrame(tick);
    };
    this.animationFrameId = requestAnimationFrame(tick);
  }

  private triggerLightningFlash() {
    if (!this.lightningLight) return;
    this.lightningLight.intensity = 4.2;
    this.soundSynth.playThunder();

    setTimeout(() => {
      if (this.lightningLight) this.lightningLight.intensity = 0.8;
      setTimeout(() => {
        if (this.lightningLight) this.lightningLight.intensity = 4.8;
        setTimeout(() => {
          if (this.lightningLight) this.lightningLight.intensity = 0;
        }, 120);
      }, 70);
    }, 90);
  }

  private update(dt: number) {
    if (this.currentAct === 'GameOver' || this.currentAct === 'Victory') return;

    // --- CINEMATIC MAIN MENU CAMERA BACKDROP ---
    if (this.isMenuCameraActive) {
      this.menuOrbitTimer += dt * 0.18;
      const camX = Math.sin(this.menuOrbitTimer) * 3.8;
      const camY = 2.1 + Math.sin(this.menuOrbitTimer * 0.7) * 0.22;
      const camZ = 20.8 - Math.cos(this.menuOrbitTimer * 0.5) * 1.8;
      this.camera.position.set(camX, camY, camZ);
      this.camera.lookAt(0, 2.2, 7.9);

      // Flickering tungsten porch light
      if (this.porchLantern) {
        this.porchLantern.intensity = 2.2 + Math.sin(performance.now() * 0.015) * 0.5 + (Math.random() > 0.93 ? 1.0 : 0);
      }

      // Rain animation during title backdrop
      if (this.rainSystem) {
        const pos = this.rainSystem.geometry.attributes.position as THREE.BufferAttribute;
        for (let i = 1; i < pos.count * 3; i += 3) {
          pos.array[i] -= 22 * dt;
          if (pos.array[i] < 0) {
            pos.array[i] = 20;
          }
        }
        pos.needsUpdate = true;
      }

      // Periodic lightning flashes that illuminate the Stalker inside the foyer
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 8 + Math.random() * 10;
        this.triggerLightningFlash();
      }

      // Stalker stands ominous in the foyer window/doorway facing porch
      this.stalker.group.position.set(0, 0, 4.5);
      this.stalker.group.rotation.y = 0;
      return;
    }

    this.hazardCooldownTimer = Math.max(0, this.hazardCooldownTimer - dt);

    // 1. Animate Rain Particles
    if (this.rainSystem && this.currentAct === 'Act1_Appalachian') {
      const pos = this.rainSystem.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 1; i < pos.count * 3; i += 3) {
        pos.array[i] -= 22 * dt;
        if (pos.array[i] < 0) {
          pos.array[i] = 20;
        }
      }
      pos.needsUpdate = true;
    }

    // 2. Thunderstorm Ambience Trigger
    this.thunderTimer -= dt;
    if (this.thunderTimer <= 0) {
      this.thunderTimer = 20 + Math.random() * 25;
      if (this.currentAct === 'Act1_Appalachian') {
        this.triggerLightningFlash();
      }
    }

    // 3. Player Movement & Physics (when not hiding)
    // Check crawlspace zone bounds & forced crouch (#1, #2, #3)
    let inAnyCrawl = false;
    for (const zone of this.crawlspaceZones) {
      if (zone.box.containsPoint(this.camera.position)) {
        inAnyCrawl = true;
        this.stats.inCrawlspace = true;
        this.stats.ceilingHeight = zone.ceilingY;
        if (zone.ceilingY < 1.4) {
          this.isCrouching = true;
          this.stats.isCrouched = true;
        }

        // The Reach-In Grab (#5)
        if (this.camera.position.distanceTo(zone.ventOpeningPos) < 2.5) {
          const stalkerDist = this.stalker.group.position.distanceTo(zone.ventOpeningPos);
          if (stalkerDist < 8.0 && (this.stalker.state === 'Chase' || this.stats.isFlashlightOn)) {
            this.stalker.triggerReachInGrab(zone.ventOpeningPos, this.camera.position, () => this.handlePlayerCaught());
          }
        }
        break;
      }
    }
    if (!inAnyCrawl) {
      this.stats.inCrawlspace = false;
      this.stats.ceilingHeight = 3.5;
    }

    if (!this.stats.isHiding) {
      _forward.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      _side.set(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      _moveDir.set(0, 0, 0);

      if (this.keys['KeyW'] || this.keys['ArrowUp']) _moveDir.add(_forward);
      if (this.keys['KeyS'] || this.keys['ArrowDown']) _moveDir.sub(_forward);
      if (this.keys['KeyD'] || this.keys['ArrowRight']) _moveDir.add(_side);
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) _moveDir.sub(_side);

      const isMoving = _moveDir.lengthSq() > 0.001;
      let speed = this.isCrouching ? 1.8 : 3.6;

      // Perk: Tunnel Rat (+30% crouch & crawl speed) (#46)
      if (this.stats.equippedPerk === 'TunnelRat' && (this.isCrouching || this.stats.inCrawlspace)) {
        speed *= 1.3;
      }

      if (isMoving) {
        _moveDir.normalize();

        // Sprint & Stamina
        if (this.isSprinting && !this.isCrouching && !this.stats.inCrawlspace && this.stats.stamina > 10) {
          speed = 6.2;
          this.stats.stamina = Math.max(0, this.stats.stamina - 24 * dt);
          this.stalker.notifyNoise(this.camera.position, 22, this.camera.position);
        } else {
          this.stats.stamina = Math.min(100, this.stats.stamina + 14 * dt);
        }

        // Apply AABB Sliding Collision Resolution against walls, furniture & closed doors
        const currentPos = this.camera.position.clone();
        const desiredPos = currentPos.clone().addScaledVector(_moveDir, speed * dt);
        this.resolveCollisions(desiredPos, currentPos, 0.45);
        this.camera.position.x = desiredPos.x;
        this.camera.position.z = desiredPos.z;

        // Footstep audio timing & material
        this.footstepTimer += dt * (speed / 3.6);
        if (this.footstepTimer > 0.5) {
          this.footstepTimer = 0;
          this.soundSynth.playFootstep(this.currentAct === 'Act1_Appalachian', this.isCrouching);
        }

        // Camera Bobbing
        this.bobTimer += dt * (speed * 2.2);
        const baseCamY = this.stats.inCrawlspace
          ? (this.camera.position.y < -0.2 ? -0.9 : 1.05)
          : (this.currentAct === 'Act2_Gothic' ? -3.5 : (this.isCrouching ? 1.05 : 1.7));
        this.camera.position.y = baseCamY + Math.sin(this.bobTimer) * 0.04;

        // Check Environmental Hazards
        if (this.hazardCooldownTimer <= 0) {
          for (const h of this.hazardZones) {
            if (
              this.camera.position.x >= h.minX &&
              this.camera.position.x <= h.maxX &&
              this.camera.position.z >= h.minZ &&
              this.camera.position.z <= h.maxZ
            ) {
              if (h.type === 'glass' && !this.isCrouching) {
                this.soundSynth.playGlassCrunch();
                this.stalker.notifyNoise(this.camera.position, 26, this.camera.position);
                this.hazardCooldownTimer = 0.8;
              } else if (h.type === 'chains' && !this.isCrouching) {
                this.soundSynth.playChainRattle();
                this.stalker.notifyNoise(this.camera.position, 22, this.camera.position);
                this.hazardCooldownTimer = 0.9;
              } else if (h.type === 'water') {
                // Flooded basement slowing & splashing (#13)
                speed *= 0.75;
                this.soundSynth.playWaterSplash();
                this.stalker.notifyNoise(this.camera.position, 18, this.camera.position);
                this.hazardCooldownTimer = 0.7;
              } else if (h.type === 'centipedes') {
                // Scurrying Vermin pipe bang (#7)
                this.soundSynth.playPipeClang();
                this.stalker.notifyNoise(this.camera.position, 20, this.camera.position);
                this.hazardCooldownTimer = 3.0;
              } else if (h.type === 'steam' && !this.stats.steamValveShut) {
                // Scalding steam jet (#8)
                this.stats.health = Math.max(0, this.stats.health - 20 * dt);
                this.soundSynth.playPipeSteam();
                this.hazardCooldownTimer = 0.5;
              } else if (h.type === 'bonechime' && !this.isCrouching) {
                // Bone-chime doorway trap (#30)
                this.soundSynth.playBoneChime();
                this.stalker.notifyNoise(this.camera.position, 26, this.camera.position);
                this.hazardCooldownTimer = 1.5;
              }
            }
          }
        }
      } else {
        this.stats.stamina = Math.min(100, this.stats.stamina + 18 * dt);
        const baseCamY = this.stats.inCrawlspace
          ? (this.camera.position.y < -0.2 ? -0.9 : 1.05)
          : (this.currentAct === 'Act2_Gothic' ? -3.5 : (this.isCrouching ? 1.05 : 1.7));
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, baseCamY, 10, dt);
      }
    }

    // Sub-Floor Creak & Muffled Audio (#9) & Dust (#2)
    if (this.stats.inCrawlspace && this.camera.position.y < -0.2) {
      const stalkerDist = this.camera.position.distanceTo(this.stalker.group.position);
      if (stalkerDist < 10.0) {
        this.woodCreakTimer -= dt;
        if (this.woodCreakTimer <= 0) {
          this.woodCreakTimer = 2.5 + Math.random() * 2.0;
          this.soundSynth.playWoodCreak();
        }
      }
    }

    // Hold-Your-Breath Mechanic (#31)
    if (this.keys['Space'] && (this.stats.isHiding || this.stats.inCrawlspace)) {
      this.stats.isHoldingBreath = true;
      this.stats.oxygen = Math.max(0, this.stats.oxygen - 18 * dt);
      if (this.stats.oxygen <= 0) {
        this.soundSynth.playGasp();
        this.stats.isHoldingBreath = false;
        this.stalker.notifyNoise(this.camera.position, 24, this.camera.position);
      }
    } else {
      this.stats.isHoldingBreath = false;
      this.stats.oxygen = Math.min(100, this.stats.oxygen + 24 * dt);
    }

    // Hand-Crank Dynamo Flashlight Charger (#32)
    if (this.keys['KeyR']) {
      const maxBat = this.stats.equippedPerk === 'Eveready' ? 140 : 100;
      this.stats.battery = Math.min(maxBat, this.stats.battery + 8 * dt);
      this.soundSynth.playDynamoCrank();
      const noiseRad = this.stats.equippedPerk === 'Eveready' ? 10 : 18;
      this.stalker.notifyNoise(this.camera.position, noiseRad, this.camera.position);
    }

    // Zippo Lighter Position (#37)
    if (this.stats.isZippoOn) {
      this.zippoLight.position.copy(this.camera.position);
    }

    // Weeping Tailoring Mannequins AI (#26)
    if (this.currentAct === 'Act1_Appalachian') {
      this.camera.getWorldDirection(_rayDir);
      for (const m of this.mannequinMeshes) {
        const mPos = m.getWorldPosition(new THREE.Vector3());
        const toM = new THREE.Vector3().subVectors(mPos, this.camera.position).normalize();
        const dot = _rayDir.dot(toM);
        const dist = this.camera.position.distanceTo(mPos);

        if (dot < -0.15 && dist < 18.0 && dist > 1.2) {
          const moveDir = new THREE.Vector3().subVectors(this.camera.position, mPos).normalize();
          moveDir.y = 0;
          m.parent?.position.addScaledVector(moveDir, 1.8 * dt);
          this.soundSynth.playMannequinScrape();

          if (dist < 1.4) {
            this.stats.sanity = Math.max(0, this.stats.sanity - 25);
            this.soundSynth.playJumpscareStinger();
          }
        }
      }
    }

    // Corroded Fuse Surge (#39)
    if (this.stats.corrodedFuseInstalled && this.stats.isGeneratorRestored && !this.stats.breakerSurged) {
      this.corrodedFuseTimer -= dt;
      if (this.corrodedFuseTimer <= 0) {
        this.stats.breakerSurged = true;
        this.stats.isGeneratorRestored = false;
        this.soundSynth.playBreakerClunk();
      }
    }

    // Sanity Hallucinations (< 30%) (#35)
    if (this.stats.sanity < 30) {
      this.hallucinationTimer -= dt;
      if (this.hallucinationTimer <= 0) {
        this.hallucinationTimer = 7 + Math.random() * 8;
        this.soundSynth.playFootstep(true, false);
      }
    }

    // Wounded Blood-Trail (#24)
    if (this.stats.isWounded) {
      this.bloodTrailTimer -= dt;
      if (this.bloodTrailTimer <= 0) {
        this.bloodTrailTimer = 4.0;
        this.stalker.notifyNoise(this.camera.position, 14, this.camera.position);
      }
    }

    // Analog VU Decibel Noise Meter (#48)
    let decibels = 10;
    if (this.keys['KeyR']) decibels = 60;
    else if (this.isSprinting) decibels = 92;
    else if (this.isCrouching) decibels = 18;
    else if (_moveDir.lengthSq() > 0.001) decibels = 42;
    this.stats.noiseLevelDb = decibels;

    // Camera Orientation
    const euler = new THREE.Euler(this.pitch, this.yaw, 0, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // 4. Update Flashlight Alignment & Battery Drain
    this.flashlight.position.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_rayDir, 10);

    if (this.stats.isFlashlightOn) {
      this.stats.battery = Math.max(0, this.stats.battery - 1.25 * dt);
      this.stats.soloChallenges.blackoutUsedBattery += 1.25 * dt;

      if (this.stats.battery <= 0) {
        this.stats.isFlashlightOn = false;
        this.flashlight.visible = false;
      } else if (this.stats.battery < 20) {
        this.flashlight.intensity = Math.random() > 0.35 ? 2.8 : 0.4;
      }
    }

    // 5. Update Stalker Entity (with Flashlight Blinding Detection)
    if (this.currentAct !== 'Lobby') {
      this.camera.getWorldDirection(_rayDir);
      this.stalker.update(
        dt,
        this.camera.position,
        this.stats.isHiding,
        this.stats.isFlashlightOn,
        _rayDir,
        () => this.handlePlayerCaught()
      );
    }

    // 6. Update Biometrics (Sanity, Layered Audio & Dynamic Heartbeat)
    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    if (this.currentAct !== 'Lobby' && distToStalker < 25) {
      this.stats.sanity = Math.max(0, this.stats.sanity - 12 * dt);
    } else if (this.stats.isFlashlightOn) {
      this.stats.sanity = Math.min(100, this.stats.sanity + 4 * dt);
    } else {
      this.stats.sanity = Math.max(0, this.stats.sanity - 2 * dt);
    }

    this.soundSynth.updateSanityAudio(this.stats.sanity, distToStalker, dt);

    // 7. Raycasting for Contextual Prompt
    this.updateInteractionRaycast();
  }

  private updateInteractionRaycast() {
    _rayOrigin.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);
    this.raycaster.set(_rayOrigin, _rayDir);

    let closestObj: InteractiveObject | null = null;
    let closestDist = 3.8;

    for (const obj of this.interactiveObjects) {
      let targetPos = obj.position;
      if (obj.extraData?.leafMesh) {
        targetPos = (obj.extraData.leafMesh as THREE.Object3D).getWorldPosition(new THREE.Vector3());
      }
      const dist = this.camera.position.distanceTo(targetPos);
      if (dist < closestDist) {
        const toObj = new THREE.Vector3().subVectors(targetPos, this.camera.position).normalize();
        if (_rayDir.dot(toObj) > 0.65) {
          closestDist = dist;
          closestObj = obj;
        }
      }
    }

    if (closestObj !== this.currentTargetObject) {
      this.currentTargetObject = closestObj;
      if (this.onPromptChange) {
        this.onPromptChange(closestObj ? closestObj.promptText : null, closestObj);
      }
    }
  }

  private handlePlayerCaught() {
    if (this.stats.isSolo && !this.stats.adrenalineUsed) {
      this.stats.adrenalineUsed = true;
      this.soundSynth.playJumpscareStinger();
      this.camera.position.addScaledVector(new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw), -12);
      this.stalker.stun(3.5);
      this.notifyState();
      return;
    }

    this.currentAct = 'GameOver';
    if (document.pointerLockElement) document.exitPointerLock();
    this.soundSynth.playJumpscareStinger();
    const elapsedSec = (Date.now() - (this.stats.runStats.startTime || Date.now())) / 1000;
    this.stats.runStats.completionTime = Math.round(elapsedSec);
    this.stats.runStats.finalRank = 'C';
    if (this.onJumpscare) this.onJumpscare();
    this.notifyState();
  }

  private notifyState() {
    if (this.onStateChange) {
      this.onStateChange({ ...this.stats }, this.currentAct);
    }
  }

  public restartGame() {
    this.stats = { ...INITIAL_GAME_STATE };
    this.currentAct = 'Lobby';
    this.isMenuCameraActive = true;
    this.camera.position.set(0, 2.2, 21);
    this.yaw = 0;
    this.pitch = 0;
    this.stalker.group.position.set(0, 0, 4.5);
    this.stalker.group.rotation.y = 0;
    this.stalker.state = 'Patrol';
    this.stalker.stage = 1;
    this.stalker.stageTimer = 0;
    this.isCrouching = false;
    this.soundSynth.setSinkRunning(false);
    this.soundSynth.setTVStatic(false);
    this.notifyState();
  }

  public dispose() {
    cancelAnimationFrame(this.animationFrameId);
    window.removeEventListener('resize', this.onResize);
    this.soundSynth.dispose();
    this.renderer.dispose();
  }
}
