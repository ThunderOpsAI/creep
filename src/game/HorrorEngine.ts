import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SoundSynthesizer } from './audio/SoundSynthesizer';
import { LevelBuilder, InteractiveObject, HazardZone } from './world/LevelBuilder';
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
  private rainSystem!: THREE.Points;
  private flashlight!: THREE.SpotLight;
  private flashlightTarget!: THREE.Object3D;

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
    // Initial spawn in Safe House Lobby
    this.camera.position.set(0, 1.7, 95);

    // Key & Ambient Lighting Rig
    const ambientLight = new THREE.AmbientLight(0x181a20, 0.4);
    this.scene.add(ambientLight);

    const moonLight = new THREE.DirectionalLight(0x28384d, 0.6);
    moonLight.position.set(20, 35, 10);
    moonLight.castShadow = !this.isSoftwareGl;
    this.scene.add(moonLight);

    // Dynamic Flashlight
    this.flashlight = new THREE.SpotLight(0xffecd1, 2.8, 38, Math.PI / 5, 0.35, 1.2);
    this.flashlight.position.copy(this.camera.position);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.visible = false;
    this.scene.add(this.flashlight);

    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Build World Geometry, Hazards & Collectibles
    const built = LevelBuilder.buildWorld(this.scene);
    this.interactiveObjects = built.interactiveObjects;
    this.rainSystem = built.rainSystem;
    this.hazardZones = built.hazardZones;

    // Create Stalker Monster
    this.stalker = new StalkerEntity(this.soundSynth);
    this.scene.add(this.stalker.group);
  }

  // --- Input & Controls Setup ---
  private setupEventListeners() {
    this.canvas.addEventListener('click', () => {
      if (!this.isPointerLocked && this.currentAct !== 'GameOver' && this.currentAct !== 'Victory') {
        this.canvas.requestPointerLock();
        this.soundSynth.activate();
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.isPointerLocked) return;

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
      this.keys[e.code] = true;

      // Key [F] - Toggle Flashlight
      if (e.code === 'KeyF') {
        this.toggleFlashlight();
      }

      // Key [E] - Interact
      if (e.code === 'KeyE') {
        this.handleInteraction();
      }

      // Key [G] - Stun Flare
      if (e.code === 'KeyG') {
        this.useStunFlare();
      }

      // Key [C] or [ControlLeft] - Toggle Crouch
      if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        this.isCrouching = !this.isCrouching;
      }

      // Shift - Sprint
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        this.isSprinting = true;
        this.isCrouching = false; // Sprinting cancels crouch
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

    // Stun Stalker if within 30 studs
    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    if (distToStalker < 25) {
      this.stalker.stun(this.stats.isSolo ? 7.5 : 6.0);
    }

    this.notifyState();
  }

  private handleInteraction() {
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
      this.stats.soloChallenges.ironLungsFailed = true; // Solo challenge fails if hiding!
      this.camera.position.set(obj.position.x, 1.6, obj.position.z + 0.3);
      this.yaw = 0;
      this.pitch = 0;
      this.soundSynth.playFootstep(true);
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
        // Lure Stalker to decoy position!
        this.stalker.notifyNoise(obj.position, 35, this.camera.position);
      }
      this.notifyState();
    } else if (obj.type === 'RotaryPhone') {
      this.soundSynth.playPhoneRing();
      obj.promptText = 'Rotary Line Dead (Static Only)';
      this.notifyState();
    } else if (obj.type === 'ShortcutLatch') {
      const doorId = obj.extraData?.doorId as string;
      const shortcutDoor = this.interactiveObjects.find((o) => o.id === doorId);
      if (shortcutDoor) {
        if (shortcutDoor.extraData) shortcutDoor.extraData.isLocked = false;
        shortcutDoor.promptText = 'Open Shortcut Door into Hallway';
        const chainMesh = shortcutDoor.extraData?.chainMesh as THREE.Object3D;
        if (chainMesh) this.scene.remove(chainMesh);
      }
      this.soundSynth.playBreakerClunk();
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.notifyState();
    } else if (obj.type === 'ItemPickup') {
      const itemType = obj.extraData?.itemType as string;
      if (itemType === 'Fuse') {
        this.stats.fusesCollected++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        // Stage 2 hunt triggers when first fuse is grabbed!
        this.stalker.advanceToStage2();
      } else if (itemType === 'Battery') {
        this.stats.battery = Math.min(100, this.stats.battery + 45);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'Flare') {
        this.stats.flaresCount++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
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
    } else if (obj.type === 'Door' && obj.id === 'door_cellar') {
      if (this.stats.isPadlockUnlocked && this.stats.isGeneratorRestored) {
        this.startAct2();
      }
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
        }
      }
      this.notifyState();
    } else if (obj.type === 'EscapeAltar') {
      this.currentAct = 'Victory';
      if (document.pointerLockElement) document.exitPointerLock();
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
    this.stats.isSolo = isSolo;
    this.stats.fusesRequired = isSolo ? 2 : 3;
    this.stats.sealsRequired = isSolo ? 2 : 4;
    this.currentAct = 'Act1_Appalachian';
    this.camera.position.set(0, 1.7, 14);
    this.yaw = Math.PI;
    this.soundSynth.playThunder();
    this.notifyState();
  }

  public startAct2() {
    this.currentAct = 'Act2_Gothic';
    this.camera.position.set(0, -3.5, -38);
    this.yaw = Math.PI;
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

  private update(dt: number) {
    if (this.currentAct === 'GameOver' || this.currentAct === 'Victory') return;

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
        this.soundSynth.playThunder();
      }
    }

    // 3. Player Movement & Physics (when not hiding)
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

      if (isMoving) {
        _moveDir.normalize();

        // Sprint & Stamina
        if (this.isSprinting && !this.isCrouching && this.stats.stamina > 10) {
          speed = 6.2;
          this.stats.stamina = Math.max(0, this.stats.stamina - 24 * dt);
          this.stalker.notifyNoise(this.camera.position, 22, this.camera.position);
        } else {
          this.stats.stamina = Math.min(100, this.stats.stamina + 14 * dt);
        }

        this.camera.position.addScaledVector(_moveDir, speed * dt);

        // Footstep audio timing
        this.footstepTimer += dt * (speed / 3.6);
        if (this.footstepTimer > 0.5) {
          this.footstepTimer = 0;
          this.soundSynth.playFootstep(this.currentAct === 'Act1_Appalachian', this.isCrouching);
        }

        // Camera Bobbing
        this.bobTimer += dt * (speed * 2.2);
        const baseCamY = this.currentAct === 'Act2_Gothic' ? -3.5 : (this.isCrouching ? 1.05 : 1.7);
        this.camera.position.y = baseCamY + Math.sin(this.bobTimer) * 0.05;

        // Check Environmental Hazards (Broken Glass & Hanging Chains)
        if (this.hazardCooldownTimer <= 0) {
          for (const h of this.hazardZones) {
            if (
              this.camera.position.x >= h.minX &&
              this.camera.position.x <= h.maxX &&
              this.camera.position.z >= h.minZ &&
              this.camera.position.z <= h.maxZ
            ) {
              if (h.type === 'glass') {
                if (!this.isCrouching) {
                  this.soundSynth.playGlassCrunch();
                  this.stalker.notifyNoise(this.camera.position, 26, this.camera.position);
                  this.hazardCooldownTimer = 0.8;
                }
              } else if (h.type === 'chains') {
                if (!this.isCrouching) {
                  this.soundSynth.playChainRattle();
                  this.stalker.notifyNoise(this.camera.position, 22, this.camera.position);
                  this.hazardCooldownTimer = 0.9;
                }
              }
            }
          }
        }
      } else {
        this.stats.stamina = Math.min(100, this.stats.stamina + 18 * dt);
        const baseCamY = this.currentAct === 'Act2_Gothic' ? -3.5 : (this.isCrouching ? 1.05 : 1.7);
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, baseCamY, 10, dt);
      }
    }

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
    let closestDist = 3.6;

    for (const obj of this.interactiveObjects) {
      const dist = this.camera.position.distanceTo(obj.position);
      if (dist < closestDist) {
        const toObj = new THREE.Vector3().subVectors(obj.position, this.camera.position).normalize();
        if (_rayDir.dot(toObj) > 0.72) {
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
    this.camera.position.set(0, 1.7, 95);
    this.yaw = 0;
    this.pitch = 0;
    this.stalker.group.position.set(0, 0, 40);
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
