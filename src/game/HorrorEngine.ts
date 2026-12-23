import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { SoundSynthesizer } from './audio/SoundSynthesizer';
import { LevelBuilder, InteractiveObject, HazardZone, CreepZone } from './world/LevelBuilder';
import { StalkerEntity } from './entities/StalkerEntity';
import { GhostHallucinationManager } from './entities/GhostEntity';
import { GameStats, HideStyle, INITIAL_GAME_STATE, LevelAct } from './systems/GameState';
import { GameConfig } from './config/GameConfig';
import { NoiseSystem } from './systems/NoiseSystem';
import { InputSystem } from './systems/InputSystem';
import { RenderSystem } from './systems/RenderSystem';
import { CollisionSystem } from './systems/CollisionSystem';
import { UpdateSystem } from './systems/UpdateSystem';
import { AdaptiveAudioSystem } from './audio/AdaptiveAudioSystem';
import { CheckpointSystem } from './systems/CheckpointSystem';
import {
  CHAPTER_1_MANIFEST,
  CHAPTER_2_MANIFEST,
  createChapterPuzzleSession,
} from './world/ChapterDefinitions';
import { AtmosphereController } from './world/AtmosphereController';
import { PostProcessSystem } from './systems/PostProcessSystem';
import { GameSettings, SettingsStore } from './systems/SettingsStore';
import { HuntDirectorSystem } from './systems/HuntDirectorSystem';
import { FirstPersonViewmodel } from './systems/FirstPersonViewmodel';
import { WeatherAndDecalsSystem } from './systems/WeatherAndDecalsSystem';
import { AcousticEngine } from './audio/AcousticEngine';
import { HidingAndLeanController } from './controllers/HidingAndLeanController';
import { FlashlightAndToolsController } from './controllers/FlashlightAndToolsController';
import { ActTransitionController } from './controllers/ActTransitionController';
import { ESTATE_ROOMS } from './world/EstateLayout';
import type { CoopPingMessage, JournalEntry, QuickToolSlot, SurvivalPerk } from './systems/GameState';
import { PERK_DEFINITIONS } from './systems/GameState';
import { DossierStore } from './systems/SettingsStore';
import { Phase12DirectorAndHabits } from './systems/Phase12DirectorAndHabits';
import { Phase12WorldSystems } from './world/Phase12WorldSystems';
import { Phase12TacticalController } from './controllers/Phase12TacticalController';

export type GrabMinigameType = 'mash' | 'skillcheck' | 'sequence';

// Animated 16mm Celluloid Film Grain & Dynamic Horror Vignette Shader
const FilmGrain16mmShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uGrainIntensity: { value: 0.065 },
    uVignette: { value: 0.36 },
    uMonochrome: { value: 0.0 },
    uJitter: { value: 0.0 },
    uProximity: { value: 0.0 },
    uPulse: { value: 0.0 },
    uSanityGlitch: { value: 0.0 },
    uSanityVignette: { value: 0.0 },
    uHeartIntensity: { value: 0.0 },
    uHeartPulse: { value: 0.0 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uGrainIntensity;
    uniform float uVignette;
    uniform float uMonochrome;
    uniform float uJitter;
    uniform float uProximity;
    uniform float uPulse;
    uniform float uSanityGlitch;
    uniform float uSanityVignette;
    uniform float uHeartIntensity;
    uniform float uHeartPulse;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float hash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      // 24fps 16mm celluloid frame cadence
      float frameStep = floor(uTime * 24.0) / 24.0;

      vec2 uv = vUv;
      // Subtle VHS horizontal tracking micro-jitter under stress
      if (uJitter > 0.001) {
        float lineNoise = hash12(vec2(floor(uv.y * 180.0), frameStep * 13.7));
        float band = smoothstep(0.88, 1.0, sin(uv.y * 18.0 + uTime * 9.0) * 0.5 + 0.5);
        uv.x += (lineNoise - 0.5) * 0.0045 * uJitter * (0.4 + band);
      }

      // Sanity Glitch: VHS horizontal tape-shear bars & scanline displacement
      float sanityTearMask = 0.0;
      if (uSanityGlitch > 0.01) {
        float sliceY = floor(uv.y * 28.0);
        float sliceRand = hash12(vec2(sliceY, frameStep * 31.3));
        if (sliceRand > (0.86 - uSanityGlitch * 0.42)) {
          float dir = hash11(sliceY + frameStep * 7.1) - 0.5;
          uv.x += dir * 0.095 * uSanityGlitch;
          sanityTearMask = 1.0;
        }
        float waveTear = sin(uv.y * 42.0 + uTime * 26.0);
        uv.x += waveTear * 0.006 * uSanityGlitch;
      }

      vec4 texel = texture2D(tDiffuse, clamp(uv, 0.001, 0.999));
      vec3 color = texel.rgb;

      // Subtle chromatic bleed when panicked / grabbed
      if (uJitter > 0.01) {
        float shift = 0.0022 * uJitter;
        float r = texture2D(tDiffuse, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
        float b = texture2D(tDiffuse, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
        color.r = mix(color.r, r, 0.65);
        color.b = mix(color.b, b, 0.65);
      }

      // Sanity Glitch: Double-vision ghost echo, spectral cyan/magenta split & tape snow streaks
      if (uSanityGlitch > 0.01) {
        float ghostOffset = 0.014 * uSanityGlitch;
        vec3 echoSample = texture2D(tDiffuse, clamp(uv + vec2(ghostOffset, -ghostOffset * 0.35), 0.001, 0.999)).rgb;
        float rGlitch = texture2D(tDiffuse, clamp(uv - vec2(ghostOffset * 0.85, 0.0), 0.001, 0.999)).r;
        color = mix(color, echoSample, 0.34 * uSanityGlitch);
        color.r = mix(color.r, rGlitch, 0.6 * uSanityGlitch);
        color.b = mix(color.b, echoSample.b * 1.15, 0.45 * uSanityGlitch);

        if (sanityTearMask > 0.5) {
          float staticBand = hash12(vec2(uv.x * 240.0, frameStep * 19.7));
          color = mix(color, vec3(staticBand * 0.85), 0.28 * uSanityGlitch);
        }
      }

      // Proximity Radar: pulsing red chromatic aberration along viewport edges before fully spotted
      if (uProximity > 0.01) {
        vec2 centered = uv - 0.5;
        float radialDist = length(centered) * 1.4142;
        float edgeMask = smoothstep(0.38, 0.95, radialDist);
        float pulseWave = 0.42 + 0.58 * uPulse;
        float caStrength = edgeMask * uProximity * pulseWave;

        vec2 radialDir = radialDist > 0.0001 ? normalize(centered) : vec2(0.0);
        float redShift = 0.014 * caStrength;
        float rSample = texture2D(tDiffuse, clamp(uv + radialDir * redShift, 0.001, 0.999)).r;
        float bSample = texture2D(tDiffuse, clamp(uv - radialDir * (redShift * 0.45), 0.001, 0.999)).b;

        color.r = mix(color.r, max(color.r, rSample) + 0.24 * caStrength, edgeMask * 0.85);
        color.g *= 1.0 - caStrength * 0.22;
        color.b = mix(color.b, bSample * (1.0 - caStrength * 0.28), edgeMask * 0.75);
      }

      // Optional 1970s Monochrome VHS mutator
      float luma = dot(color, vec3(0.299, 0.587, 0.114));
      if (uMonochrome > 0.5) {
        color = vec3(luma * 0.96, luma * 1.0, luma * 0.93);
      }

      // Two-octave organic 16mm silver-halide film grain
      vec2 pixelCoord = uv * uResolution;
      vec2 coarseCoord = floor(pixelCoord / 1.45);
      float gCoarse = hash12(coarseCoord + vec2(frameStep * 137.3, frameStep * 293.1));
      float gFine = hash12(pixelCoord + vec2(uTime * 71.7, uTime * 19.3));
      float grainSample = (gCoarse * 0.68 + gFine * 0.32) - 0.5;

      // Photographic emulsion response: slightly stronger in shadows/midtones, softer in highlights
      float shadowWeight = 1.0 - smoothstep(0.45, 1.0, luma) * 0.55;
      color += grainSample * uGrainIntensity * shadowWeight;

      // Subtle 16mm projector gate-weave exposure flicker
      float gateFlicker = (hash11(frameStep * 17.3) - 0.5) * 0.022;
      color *= (1.0 + gateFlicker);

      // Rare tiny 16mm celluloid emulsion dust speck
      float dustCell = hash12(floor(pixelCoord / 3.0) + vec2(frameStep * 53.1, frameStep * 97.7));
      if (dustCell > 0.99978) {
        color *= 0.55;
      }

      // Dynamic Horror Vignette: edge darkness + hypothermic blue corner tint scaling with Sanity loss & Heart Rate
      vec2 vigUv = uv - 0.5;
      float cornerDist = length(vigUv) * 1.4142;
      float vigDist = dot(vigUv, vigUv);
      float cornerMask = smoothstep(0.28, 0.96, cornerDist);
      float edgeMask = smoothstep(0.18, 0.74, vigDist);

      float heartBeatBoost = uHeartIntensity * (0.35 + 0.42 * uHeartPulse);
      float vigDarkness = clamp(
        uVignette + uSanityVignette * (0.42 + heartBeatBoost * 0.65) + heartBeatBoost * 0.22,
        0.0,
        0.95
      );
      color *= (1.0 - edgeMask * vigDarkness);

      // Cold bruised blue-ish tint creeping into the corners as Sanity falls & pulse rises
      float blueStrength = clamp(
        uSanityVignette * (0.58 + 0.42 * uHeartIntensity) * (0.82 + 0.18 * uHeartPulse),
        0.0,
        0.85
      );
      if (blueStrength > 0.005) {
        vec3 cornerBlue = vec3(0.035, 0.115, 0.31);
        color = mix(color, color * vec3(0.68, 0.82, 1.18) + cornerBlue * 0.36, cornerMask * blueStrength * 0.75);
      }

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
    }
  `,
};

// 1970s Celluloid Film Degradation Post-Processing Pass (Scratches, Dust, Gate Hair, Flash Frames)
const FilmDegradationShader = {
  uniforms: {
    tDiffuse: { value: null },
    uTime: { value: 0 },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uScratchBurst: { value: 0.0 },
    uScratchSeed: { value: 0.37 },
    uDustBurst: { value: 0.0 },
    uHairArtifact: { value: 0.0 },
    uHairPos: { value: new THREE.Vector2(0.12, 0.84) },
    uHairSeed: { value: 1.4 },
    uFlashFrame: { value: 0.0 },
    uDamageLevel: { value: 0.25 },
  },
  vertexShader: `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform vec2 uResolution;
    uniform float uScratchBurst;
    uniform float uScratchSeed;
    uniform float uDustBurst;
    uniform float uHairArtifact;
    uniform vec2 uHairPos;
    uniform float uHairSeed;
    uniform float uFlashFrame;
    uniform float uDamageLevel;
    varying vec2 vUv;

    float degHash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    float degHash11(float p) {
      p = fract(p * 0.1031);
      p *= p + 33.33;
      p *= p + p;
      return fract(p);
    }

    void main() {
      vec2 uv = vUv;
      vec4 texel = texture2D(tDiffuse, uv);
      vec3 color = texel.rgb;

      float aspect = max(1.0, uResolution.x / max(1.0, uResolution.y));
      vec2 aspectUv = vec2(uv.x * aspect, uv.y);
      float frameStep = floor(uTime * 24.0) / 24.0;

      // 1. Vertical 16mm Emulsion Scratches (jittering thin streaks)
      float scratchActive = max(uScratchBurst, uDamageLevel * 0.14);
      if (scratchActive > 0.02) {
        for (int s = 0; s < 3; s++) {
          float idx = float(s);
          float baseX = fract(uScratchSeed * (1.7 + idx * 2.31) + idx * 0.29);
          float jitterX = (degHash11(frameStep * 19.3 + idx * 11.7) - 0.5) * 0.0032;
          float sx = baseX + jitterX;
          float pxDist = abs(uv.x - sx) * uResolution.x;
          float lineMask = 1.0 - smoothstep(0.6, 1.85, pxDist);

          // Intermittent vertical emulsion breaks
          float segNoise = degHash12(vec2(floor(uv.y * 7.5 + frameStep * 3.0), idx + uScratchSeed * 13.0));
          float vis = smoothstep(0.28, 0.55, segNoise);
          float isDarkScratch = step(0.45, degHash11(uScratchSeed * 9.1 + idx));
          float strength = lineMask * vis * scratchActive * (idx < 1.5 ? 0.55 : 0.34);

          color = mix(color, isDarkScratch > 0.5 ? color * 0.28 : color + vec3(0.32, 0.30, 0.27), strength);
        }
      }

      // 2. Organic Dust Specks & Emulsion Pinholes (24fps dirt flecks)
      float dustDensity = 0.0012 + uDustBurst * 0.009 + uDamageLevel * 0.0022;
      vec2 dustGrid = floor(aspectUv * 125.0);
      vec2 dustLocal = fract(aspectUv * 125.0) - 0.5;
      float dustCell = degHash12(dustGrid + vec2(frameStep * 41.7, frameStep * 73.9));
      if (dustCell > (1.0 - dustDensity)) {
        float speckRadius = 0.16 + degHash12(dustGrid * 2.3) * 0.28;
        float speckMask = 1.0 - smoothstep(speckRadius * 0.45, speckRadius, length(dustLocal));
        float speckPolarity = degHash11(dustCell * 97.3);
        vec3 speckColor = speckPolarity > 0.36 ? color * 0.18 : vec3(0.86, 0.83, 0.76);
        color = mix(color, speckColor, speckMask * (0.45 + uDustBurst * 0.4));
      }

      // 3. Curved Projector Gate Hair / Lint Fiber Artifact
      if (uHairArtifact > 0.02) {
        vec2 hp = vec2(uHairPos.x * aspect, uHairPos.y);
        float trem = (degHash11(frameStep * 29.1) - 0.5) * 0.0022;
        vec2 rel = aspectUv - (hp + vec2(trem, -trem * 0.6));
        float rot = uHairSeed * 2.4;
        float cs = cos(rot);
        float sn = sin(rot);
        vec2 rUv = vec2(rel.x * cs - rel.y * sn, rel.x * sn + rel.y * cs);

        // Curved strand arc (~0.11 length) with fine 1.6px thickness
        float arcSpan = 0.065;
        float clampedX = clamp(rUv.x, -arcSpan, arcSpan);
        float curveY = sin(clampedX * 28.0 + uHairSeed * 3.1) * 0.016 + (clampedX * clampedX) * 2.1;
        float distToHair = length(rUv - vec2(clampedX, curveY));
        float thickness = 2.0 / max(400.0, uResolution.y);
        float hairMask = 1.0 - smoothstep(thickness * 0.5, thickness * 1.45, distToHair);

        color *= (1.0 - hairMask * 0.78 * uHairArtifact);
      }

      // 4. Optical Flash Frames & Tape-Splice Overexposure
      if (uFlashFrame > 0.01) {
        float edgeFlare = smoothstep(0.25, 0.95, length(uv - 0.5) * 1.4142);
        vec3 flareTint = vec3(0.98, 0.86, 0.64);
        color = mix(color, flareTint, clamp(uFlashFrame * (0.38 + edgeFlare * 0.32), 0.0, 0.72));

        // Subtle dark physical splice line sweeping near lower gate edge
        float spliceY = 0.08 + fract(uScratchSeed) * 0.08;
        float spliceLine = 1.0 - smoothstep(0.002, 0.008, abs(uv.y - spliceY));
        color *= (1.0 - spliceLine * uFlashFrame * 0.55);
      }

      gl_FragColor = vec4(clamp(color, 0.0, 1.0), texel.a);
    }
  `,
};

// Reusable math scratchpads (Zero-GC discipline)
const _forward = new THREE.Vector3();
const _side = new THREE.Vector3();
const _moveDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDir = new THREE.Vector3();
const _camUp = new THREE.Vector3();
const _grabLookPos = new THREE.Vector3();
const _pushDir = new THREE.Vector3();
const _hideTargetPos = new THREE.Vector3();
const _flashlightBaseColor = new THREE.Color(0xffecd1);
const _flashlightBlueColor = new THREE.Color(0x48cae4);
const _flashlightDyingColor = new THREE.Color(0xff8c2b);
const _flashlightCurrentColor = new THREE.Color();

export class HorrorEngine {
  private container: HTMLElement;
  private canvas: HTMLCanvasElement;
  private renderer!: THREE.WebGLRenderer;
  private composer!: EffectComposer;
  private filmGrainPass!: ShaderPass;
  private filmDegradationPass!: ShaderPass;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private pmremGenerator!: THREE.PMREMGenerator;

  public soundSynth: SoundSynthesizer;
  public stalker!: StalkerEntity;
  private ghostManager!: GhostHallucinationManager;
  public stats: GameStats = { ...INITIAL_GAME_STATE };
  public currentAct: LevelAct = 'Lobby';

  private interactiveObjects: InteractiveObject[] = [];
  private hazardZones: HazardZone[] = [];
  private wallColliders: THREE.Box3[] = [];
  private doorColliders: Map<string, THREE.Box3> = new Map();
  private creepZones: CreepZone[] = [];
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
  private glitchNextTimer: number = 9.0;
  private glitchBurstTimer: number = 0;
  private glitchBurstPeak: number = 0;

  // Periodic 1970s Film Degradation Defect Timers
  private scratchNextTimer: number = 5.5;
  private scratchActiveTimer: number = 0;
  private dustNextTimer: number = 3.8;
  private dustActiveTimer: number = 0;
  private hairNextTimer: number = 8.5;
  private hairActiveTimer: number = 0;
  private flashNextTimer: number = 11.0;
  private flashActiveTimer: number = 0;

  // Cinematic Main Menu Backdrop Camera
  public isMenuCameraActive: boolean = true;
  private menuOrbitTimer: number = 0;
  private lightningTimer: number = 5;

  // Controls & Physics
  private isPointerLocked: boolean = false;
  private pitch: number = 0;
  private yaw: number = 0;
  private cameraRoll: number = 0;
  private keys: Record<string, boolean> = {};
  private isSprinting: boolean = false;
  public isCrouching: boolean = false;
  private noiseSpikeDb: number = 0;
  private noiseSystem: NoiseSystem = new NoiseSystem();

  private emitNoise(pos: THREE.Vector3, radius: number, spikeDb?: number) {
    this.noiseSystem.emit('custom', pos, radius);
    this.stalker.notifyNoise(pos, radius, this.camera.position);
    const db = spikeDb ?? Math.min(100, Math.round(radius * 2.5));
    if (db > this.noiseSpikeDb) {
      this.noiseSpikeDb = db;
    }
  }
  private bobTimer: number = 0;
  private footstepTimer: number = 0;
  private hazardCooldownTimer: number = 0;
  private thunderTimer: number = 12;
  private isSoftwareGl: boolean = false;
  private animationFrameId: number = 0;
  private softwareTimerId: number = 0;
  private isDisposed: boolean = false;
  private grabImmunityTimer: number = 0;
  private hudSyncTimer: number = 0;
  private radarPulsePhase: number = 0;
  private heartBeatPhase: number = 0;
  private dynamoWarnCooldown: number = 0;
  private preHidePosition: THREE.Vector3 = new THREE.Vector3();
  private hidingBaseYaw: number = 0;
  private hidePeekCreakArmed: boolean = true;
  private targetFov: number = 70;
  private lastTime: number = performance.now();

  // Modular Subsystems
  public readonly inputSystem = new InputSystem();
  private renderSystem?: RenderSystem;
  private readonly collisionSystem = new CollisionSystem();
  private readonly updateSystem = new UpdateSystem();
  private readonly adaptiveAudio = new AdaptiveAudioSystem();
  private readonly atmosphere = new AtmosphereController();
  private readonly postProcess = new PostProcessSystem();
  public readonly huntDirector = new HuntDirectorSystem();
  public readonly acousticEngine = new AcousticEngine();
  private readonly hidingLeanCtrl = new HidingAndLeanController();
  private readonly toolsCtrl = new FlashlightAndToolsController();
  private readonly actCtrl = new ActTransitionController();
  public readonly phase12Director = new Phase12DirectorAndHabits();
  public readonly phase12World = new Phase12WorldSystems();
  public readonly phase12Tactical = new Phase12TacticalController();
  private viewmodel?: FirstPersonViewmodel;
  private decalsSystem?: WeatherAndDecalsSystem;
  private floorGroups?: Map<string, THREE.Group>;
  private poweredSconces: THREE.PointLight[] = [];
  private sconceBulbs: THREE.MeshStandardMaterial[] = [];
  public settings: GameSettings = SettingsStore.load();
  public isPaused: boolean = false;
  private ambientLight: THREE.AmbientLight | null = null;
  private moonLight: THREE.DirectionalLight | null = null;
  private lanternBounceLight!: THREE.PointLight;
  private panicCaptionShown: boolean = false;
  public activeChapterSession: ReturnType<typeof createChapterPuzzleSession> | null = null;
  private prevOxygen: number = 100;
  private rotaryPhoneCallbackTimer: number = 48;
  private rotaryPhoneCallbackFired: boolean = false;
  private mineTimberGroanTimer: number = 14;
  private sanityWhisperTimer: number = 7;
  private pendingLockpickCabinetId: string | null = null;
  private lastPingWheelState: boolean = false;

  // Callbacks for UI
  public onStateChange?: (stats: GameStats, act: LevelAct) => void;
  public onPromptChange?: (prompt: string | null, targetObject: InteractiveObject | null) => void;
  public onReadNote?: (title: string, body: string) => void;
  public onOpenPadlockUI?: () => void;
  public onOpenBreakerUI?: () => void;
  public onToggleMapUI?: () => void;
  public onOpenVhsUI?: () => void;
  public onOpenJournalUI?: () => void;
  public onOpenLockpickUI?: (cabinetId: string) => void;
  public onPingWheelChange?: (open: boolean) => void;
  public onGrabStarted?: (minigameType: GrabMinigameType) => void;
  public onJumpscare?: () => void;
  public onPauseToggle?: (paused: boolean) => void;

  private currentTargetObject: InteractiveObject | null = null;
  private raycaster: THREE.Raycaster = new THREE.Raycaster();

  constructor(container: HTMLElement, canvas: HTMLCanvasElement) {
    this.container = container;
    this.canvas = canvas;
    this.soundSynth = new SoundSynthesizer();
    this.initWebGL();
    this.setupScene();
    this.initPostProcessing();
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

    this.renderSystem = new RenderSystem(this.container, this.settings.fov, this.canvas);
    this.renderer = this.renderSystem.renderer;
    this.camera = this.renderSystem.camera;
    if (this.isSoftwareGl) {
      this.renderSystem.setQuality('low');
    } else {
      this.applySettings(this.settings);
    }
  }

  private initPostProcessing() {
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    const pixelRatio = this.renderer.getPixelRatio();

    this.composer = new EffectComposer(this.renderer);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(this.scene, this.camera);
    this.composer.addPass(renderPass);

    // Tone mapping & SRGB conversion before final 16mm film grain overlay
    const outputPass = new OutputPass();
    this.composer.addPass(outputPass);

    this.filmGrainPass = new ShaderPass(FilmGrain16mmShader);
    this.filmGrainPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
    this.composer.addPass(this.filmGrainPass);

    this.filmDegradationPass = new ShaderPass(FilmDegradationShader);
    this.filmDegradationPass.uniforms.uResolution.value.set(width * pixelRatio, height * pixelRatio);
    this.composer.addPass(this.filmDegradationPass);
  }

  private setupScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x020305);
    this.scene.fog = new THREE.FogExp2(0x030406, 0.055);

    // Subtle specular environment reflection only — clamped very low so interior darkness stays truly dark
    this.pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = this.pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.08;
    this.pmremGenerator.dispose();

    // Initial camera position outside Act I front porch for Cinematic Main Menu
    this.camera.rotation.order = 'YXZ';
    this.camera.position.set(0, 2.2, 21);

    // Key & Ambient Lighting Rig (visible on exterior title screen, dropped sharply indoors)
    this.ambientLight = new THREE.AmbientLight(0x0b0e14, 0.16);
    this.scene.add(this.ambientLight);

    this.moonLight = new THREE.DirectionalLight(0x28384d, 0.35);
    this.moonLight.position.set(20, 35, 10);
    this.moonLight.castShadow = !this.isSoftwareGl;
    this.scene.add(this.moonLight);

    // Directional Lightning Flash Rig
    this.lightningLight = new THREE.DirectionalLight(0xb0d4ff, 0);
    this.lightningLight.position.set(10, 40, 20);
    this.scene.add(this.lightningLight);

    // Dynamic Flashlight — strong directional cone that cuts cleanly through near-total darkness
    this.flashlight = new THREE.SpotLight(0xffecd1, 6.8, 34, Math.PI / 4.8, 0.48, 1.35);
    this.flashlight.position.copy(this.camera.position);
    this.flashlight.castShadow = !this.isSoftwareGl;
    this.flashlight.visible = false;
    this.scene.add(this.flashlight);

    // Soft close-range warm bounce around the player ONLY while the lantern is on
    this.lanternBounceLight = new THREE.PointLight(0xffdfa8, 0, 5.2, 1.8);
    this.lanternBounceLight.position.copy(this.camera.position);
    this.scene.add(this.lanternBounceLight);

    this.flashlightTarget = new THREE.Object3D();
    this.scene.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;
    this.toolsCtrl.configureFlashlightCookie(this.flashlight, this.isSoftwareGl);

    // Attach camera to scene so first-person 3D viewmodel renders cleanly (#14)
    this.scene.add(this.camera);
    this.viewmodel = new FirstPersonViewmodel(this.camera);

    // Zippo Lighter Rig (Close warm flickering amber pool)
    this.zippoLight = new THREE.PointLight(0xff9f1c, 0, 7.0, 1.6);
    this.zippoLight.position.copy(this.camera.position);
    this.scene.add(this.zippoLight);

    // Build World Geometry, Colliders, Hazards & Collectibles
    const built = LevelBuilder.buildWorld(this.scene);
    this.interactiveObjects = built.interactiveObjects;
    this.rainSystem = built.rainSystem;
    this.hazardZones = built.hazardZones;
    this.wallColliders = built.wallColliders;
    this.collisionSystem.setColliders(this.wallColliders);
    this.collisionSystem.setFloorSurfaces(built.floorSurfaces || []);
    this.collisionSystem.setStairRamps(built.stairRamps || []);
    this.doorColliders = built.doorColliders;
    this.porchLantern = built.porchLantern;
    this.creepZones = built.creepZones;
    this.subFloorDustEmitter = built.subFloorDustEmitter;
    this.mannequinMeshes = built.mannequinMeshes || [];
    this.secretPassageGroup = built.secretPassageGroup;
    this.dumbwaiterBox = built.dumbwaiterBox;
    this.stormShutters = built.stormShutters || [];
    this.floorGroups = built.floorGroups;
    this.poweredSconces = built.poweredSconces || [];
    this.sconceBulbs = built.sconceBulbs || [];

    this.decalsSystem = new WeatherAndDecalsSystem(this.scene);
    this.decalsSystem.populateStorytellingDecals('Act1_Appalachian');

    // Create Stalker Monster
    this.stalker = new StalkerEntity(this.soundSynth);
    this.stalker.setWallColliders(this.wallColliders);
    this.stalker.setDoorColliders(this.doorColliders, this.interactiveObjects);
    // Initially position Stalker inside foyer doorway facing the porch for title screen silhouette
    this.stalker.group.position.set(0, 0, 4.5);
    this.stalker.group.rotation.y = 0;
    this.scene.add(this.stalker.group);

    // Sanity Ghost Apparitions Manager
    this.ghostManager = new GhostHallucinationManager(this.scene);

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
    this.inputSystem.attach(this.canvas);
    this.inputSystem.setSensitivity(this.settings.sensitivity);

    this.canvas.addEventListener('click', () => {
      if (this.isMenuCameraActive || this.stats.isGrabbed || this.isPaused) return;
      if (!this.isPointerLocked && this.currentAct !== 'GameOver' && this.currentAct !== 'Victory') {
        this.canvas.requestPointerLock();
        this.soundSynth.activate();
        const ctx = this.soundSynth.getContext();
        if (ctx) this.adaptiveAudio.init(ctx);
      }
    });

    document.addEventListener('pointerlockchange', () => {
      this.isPointerLocked = document.pointerLockElement === this.canvas;
    });

    window.addEventListener('keydown', (e) => {
      if (this.isMenuCameraActive || this.stats.isGrabbed) return;

      this.keys[e.code] = true;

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

      // Key [X] - CB Walkie-Talkie Tactical Ping (#42) (KeyV is reserved for Flashlight Focus Beam)
      if (e.code === 'KeyX') {
        this.sendWalkiePing();
      }

      // Key [B] - Barricade Interior Door (#14)
      if (e.code === 'KeyB') {
        this.barricadeDoor();
      }

      // Key [G] - Stun Flare (gated behind WEAPONS_ENABLED)
      if (e.code === 'KeyG' && GameConfig.WEAPONS_ENABLED) {
        this.useStunFlare();
      }

      // Key [H] - Drink Laudanum Sedative (+45% Sanity, clears hallucinations)
      if (e.code === 'KeyH') {
        this.useLaudanumVial();
      }

      // Key [C] or [ControlLeft] - Toggle Crouch (#3 forced ceiling lock)
      if (e.code === 'KeyC' || e.code === 'ControlLeft') {
        if (this.isCrouching && this.stats.inCreep && this.stats.ceilingHeight < 1.4) {
          // Blocked from uncrouching while under low creep ceiling!
          this.soundSynth.playWoodCreak();
        } else {
          this.isCrouching = !this.isCrouching;
          this.stats.isCrouched = this.isCrouching;
          this.notifyState();
        }
      }

      // Shift - Sprint (Blocked inside creeps)
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
        if (!this.stats.inCreep) {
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
    this.renderSystem?.resize(w, h);
    if (this.composer) {
      const pixelRatio = this.renderer.getPixelRatio();
      this.composer.setPixelRatio(pixelRatio);
      this.composer.setSize(w, h);
      if (this.filmGrainPass) {
        this.filmGrainPass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
      }
      if (this.filmDegradationPass) {
        this.filmDegradationPass.uniforms.uResolution.value.set(w * pixelRatio, h * pixelRatio);
      }
    }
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
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);
    this.notifyState();
  }

  public toggleFlashlight() {
    if (this.stats.soloMutators.zippoOnly) {
      if (this.onPromptChange) {
        this.onPromptChange('Zippo-Only Mutator Active — Flashlight Disabled ([L] Lighter)', null);
      }
      return;
    }
    if (this.stats.battery <= 0 && !this.stats.isFlashlightOn) {
      this.soundSynth.playFlashlightClick(false);
      this.stats.flashlightPowerState = 'Depleted';
      if (this.onPromptChange) {
        this.onPromptChange('Battery Depleted (0%) — Find D-Cell Batteries or Hold [R] Emergency Crank', null);
      }
      this.notifyState();
      return;
    }

    this.stats.isFlashlightOn = !this.stats.isFlashlightOn;
    this.flashlight.visible = this.stats.isFlashlightOn;
    if (!this.stats.isFlashlightOn) {
      this.lanternBounceLight.intensity = 0;
    }
    this.soundSynth.playFlashlightClick(this.stats.isFlashlightOn);
    this.emitNoise(this.camera.position, GameConfig.NOISE.FLASHLIGHT_CLICK_RADIUS, 34);
    this.notifyState();
  }

  public useStunFlare() {
    if (!GameConfig.WEAPONS_ENABLED) return;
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

    // Stun Stalker & banish hallucinations if within 25 units
    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    if (distToStalker < 25) {
      this.stalker.stun(this.stats.isSolo ? 7.5 : 6.0);
    }
    if (this.ghostManager.scatterAllOnFlash() > 0) {
      this.soundSynth.playGhostVanish(0);
    }

    this.notifyState();
  }

  public useLaudanumVial() {
    if (this.stats.laudanumVials <= 0) return;
    this.stats.laudanumVials--;
    this.stats.sanity = Math.min(100, this.stats.sanity + 45);
    this.glitchBurstTimer = 0;
    this.glitchBurstPeak = 0;
    this.stats.sanityGlitchIntensity = 0;
    this.ghostManager.clearAll();
    this.soundSynth.playFlashlightClick(true);
    if (this.onPromptChange) {
      this.onPromptChange(`Drank Laudanum Sedative (+45% Sanity · ${Math.round(this.stats.sanity)}%)`, null);
    }
    this.notifyState();
  }

  // --- Phase 9 Survival Action Handlers ---
  public toggleZippoLighter() {
    this.stats.isZippoOn = !this.stats.isZippoOn;
    this.zippoLight.intensity = this.stats.isZippoOn ? 2.8 : 0;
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

    if (GameConfig.WEAPONS_ENABLED) {
      const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
      this.camera.getWorldDirection(_rayDir);
      if (distToStalker < 24) {
        const toStalker = new THREE.Vector3().subVectors(this.stalker.group.position, this.camera.position).normalize();
        if (_rayDir.dot(toStalker) > 0.35) {
          this.stalker.stun(4.0);
        }
      }
      if (this.ghostManager.scatterAllOnFlash() > 0) {
        this.soundSynth.playGhostVanish(0);
      }
    } else {
      this.camera.getWorldDirection(_rayDir);
    }

    // #99 Photo Evidence Side-Quest capture check
    const evidence = this.phase12Tactical.evaluatePhotoEvidence(
      this.camera.position,
      _rayDir,
      this.stalker.group.position,
      [],
      this.currentAct,
      this.stats.currentFloor,
      this.stats.photoEvidence
    );
    if (evidence) {
      this.stats.photoEvidence = [...this.stats.photoEvidence, evidence];
      this.stats.runStats.sideQuestsCompleted = (this.stats.runStats.sideQuestsCompleted ?? 0) + 1;
      this.phase12Director.pushTimelinePoint(
        this.camera.position.x,
        this.camera.position.z,
        this.stats.currentFloor,
        'evidence'
      );
      this.acousticEngine.pushCaption(`Photo Evidence captured: ${evidence.label}`, undefined, 'info');
      if (this.onPromptChange) {
        this.onPromptChange(`PHOTO EVIDENCE RECORDED: ${evidence.label} (Press [J] for Journal)`, null);
      }
    }
    this.notifyState();
  }

  public throwGlassBottle() {
    if (this.stats.throwableBottles <= 0) return;
    this.stats.throwableBottles--;
    this.viewmodel?.triggerRecoil(0.16);
    this.camera.getWorldDirection(_rayDir);
    const floorY = this.camera.position.y - (this.isCrouching ? 1.05 : 1.7);
    const impactPos = this.toolsCtrl.computeBottleLanding(this.camera.position, _rayDir, floorY);

    setTimeout(() => {
      this.soundSynth.playBottleShatter();
      this.decalsSystem?.spawnBottleShards(impactPos);
      this.acousticEngine.pushCaption('Glass bottle shatters', 'Ahead', 'info');
      this.stalker.notifyNoise(impactPos, 36, this.camera.position);
    }, 360);

    this.notifyState();
  }

  // #91 Chalk Marking Tool
  public placeChalkMark() {
    if (this.stats.chalkMarksCount <= 0) return;
    this.camera.getWorldDirection(_rayDir);
    if (this.phase12Tactical.placeChalkMark(this.scene, this.camera.position, _rayDir)) {
      this.stats.chalkMarksCount--;
      this.stats.chalkMarksPlaced++;
      this.acousticEngine.pushCaption('Chalk trail mark drawn on surface', undefined, 'info');
      this.notifyState();
    }
  }

  // #92 Wind-Up Kitchen Timer Decoy
  public deployKitchenTimer() {
    if (this.stats.kitchenTimersCount <= 0) return;
    this.stats.kitchenTimersCount--;
    const dropPos = this.camera.position.clone();
    dropPos.y -= this.isCrouching ? 0.95 : 1.55;
    this.phase12Tactical.deployKitchenTimer(this.scene, dropPos);
    this.stats.activeTimerCountdown = 10;
    this.acousticEngine.pushCaption('Kitchen timer wound — 10s until ring!', undefined, 'info');
    this.notifyState();
  }

  // #93 Adrenaline Syringe Consumable
  public useAdrenalineSyringe() {
    if (this.stats.adrenalineSyringes <= 0) return;
    this.stats.adrenalineSyringes--;
    this.stats.adrenalineBuffTimer = 12.0;
    this.stats.stamina = this.stats.maxStamina;
    this.acousticEngine.pushCaption('Adrenaline surge! 12s unlimited stamina & pain suppression', undefined, 'info');
    this.notifyState();
  }

  // #95 Manual Flashlight Focus Ring
  public toggleFlashlightBeamMode() {
    const res = this.phase12Tactical.toggleFlashlightBeamMode(this.flashlight);
    this.stats.flashlightBeamMode = res.mode;
    this.stalker.setBeamFocusBlindMultiplier(res.blindMult);
    this.soundSynth.playFlashlightClick(true);
    this.acousticEngine.pushCaption(
      res.mode === 'tight' ? 'Flashlight focused: Tight Long-Throw Spotlight' : 'Flashlight focused: Wide Floodlight',
      undefined,
      'info'
    );
    this.notifyState();
  }

  // #114 Photo Mode Free-Cam Toggle
  public togglePhotoMode() {
    const active = this.phase12Tactical.togglePhotoMode(this.camera);
    this.stats.photoModeActive = active;
    this.notifyState();
  }

  // #118 Co-op Quick Ping Radial Wheel
  public triggerCoopPing(label: CoopPingMessage['label']) {
    this.stats.activeCoopPing = {
      id: `ping_${Date.now()}`,
      label,
      roomName: this.stats.currentRoomName,
      floor: this.stats.currentFloor,
      expiresAt: Date.now() + 4500,
    };
    this.soundSynth.playRadioPing();
    this.acousticEngine.pushCaption(`Squad Ping: "${label}" (${this.stats.currentRoomName})`, undefined, 'info');
    this.notifyState();
  }

  // #96 Complete Locked Medicine Cabinet after LockpickModal success
  public completeLockedMedicineCabinet(cabinetId: string) {
    const cab = this.interactiveObjects.find((o) => o.id === cabinetId);
    if (cab && cab.extraData && !cab.extraData.opened) {
      cab.extraData.opened = true;
      cab.promptText = 'Apothecary Cabinet Looted';
    }
    this.stats.lockedCabinetsOpened++;
    this.stats.laudanumVials++;
    this.stats.battery = Math.min(this.stats.maxBattery, this.stats.battery + 35);
    this.acousticEngine.playBatteryReloadClick();
    this.acousticEngine.pushCaption('Medicine cabinet picked! +1 Laudanum, +35% Battery', undefined, 'info');
    this.pendingLockpickCabinetId = null;
    this.notifyState();
  }

  public addJournalEntry(category: JournalEntry['category'], title: string, body: string) {
    if (this.stats.journalEntries.some((j) => j.title === title)) return;
    this.stats.journalEntries = [
      ...this.stats.journalEntries,
      {
        id: `j_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        category,
        title,
        body,
        timestamp: Date.now(),
      },
    ];
  }

  public playAudioCalibrationTest(dir: 'left' | 'right' | 'behind') {
    const ctx = this.soundSynth.getContext();
    if (ctx) this.acousticEngine.init(ctx);
    this.acousticEngine.playSpatialCalibrationTest(dir);
  }

  public selectToolSlot(slot: QuickToolSlot) {
    this.stats.activeToolSlot = slot;
    this.viewmodel?.setActiveSlot(slot);
    if (slot === 2 && !this.stats.isZippoOn) {
      this.toggleZippoLighter();
    } else if (slot === 1 && !this.stats.isFlashlightOn && !this.stats.soloMutators.zippoOnly) {
      this.toggleFlashlight();
    } else if (slot === 3) {
      this.fireCameraFlash();
    } else if (slot === 4) {
      this.throwGlassBottle();
    } else if (slot === 5) {
      // #94 Start 2.5s channeled Bandage wrap instead of instant heal
      if (this.stats.isWounded && this.stats.bandagesCount > 0 && !this.phase12Tactical.isChannelingBandage()) {
        this.phase12Tactical.startBandageChannel();
        this.acousticEngine.pushCaption('Wrapping cloth bandage... (do not sprint)', undefined, 'info');
      } else if (this.stats.laudanumVials > 0) {
        this.useLaudanumVial();
      }
    }
    this.notifyState();
  }

  public setEquippedPerk(perk: SurvivalPerk) {
    this.actCtrl.applyPerkLoadout(this.stats, perk);
    this.notifyState();
  }

  public playPadlockClick(jammed = false) {
    this.acousticEngine.playTumblerClick(jammed);
  }

  public useFlashbulbCounterEscape(): boolean {
    if (!GameConfig.WEAPONS_ENABLED) return false;
    if (!this.stats.isGrabbed || this.stats.cameraFlashBulbs <= 0) return false;
    this.stats.cameraFlashBulbs--;
    this.cameraFlashTimer = 0.25;
    this.soundSynth.playCameraFlash();
    this.stalker.stun(4.5);
    this.acousticEngine.pushCaption('Polaroid flash blinds Stalker!', undefined, 'info');
    this.resolveGrabEscape(true, true);
    return true;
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
    this.toolsCtrl.attachBarricadePlanksVisual(door.mesh);
    this.soundSynth.playWoodCreak();
    this.acousticEngine.pushCaption('Timber barricade nailed across doorway', undefined, 'info');
    this.notifyState();
  }

  private computeTargetCamY(): number {
    if (this.stats.inCreep) {
      return this.camera.position.y < -6.0 ? -11.15 : (this.camera.position.y < -0.2 ? -0.9 : 1.05);
    }
    const eyeHeight = this.isCrouching ? 1.05 : 1.7;
    if (this.currentAct === 'Act1_Appalachian' || this.currentAct === 'Lobby') {
      const groundY = this.collisionSystem.getGroundY(
        this.camera.position.x,
        this.camera.position.z,
        this.camera.position.y - eyeHeight
      );
      if (groundY !== null) {
        return groundY + eyeHeight;
      }
    }
    if (this.currentAct === 'Act3_AbyssalMine') {
      return this.isCrouching ? -11.0 : -10.3;
    }
    if (this.currentAct === 'Act2_Gothic') {
      return this.isCrouching ? -4.15 : -3.5;
    }
    return eyeHeight;
  }

  // --- AABB / Cylinder Sliding Collision Resolution ---
  private resolveCollisions(nextPos: THREE.Vector3, currentPos: THREE.Vector3, radius: number = 0.45): THREE.Vector3 {
    const combined: THREE.Box3[] = [...this.wallColliders];
    for (const box of this.doorColliders.values()) {
      combined.push(box);
    }
    this.collisionSystem.setColliders(combined);
    const resolved = this.collisionSystem.resolveMovement(currentPos, nextPos, radius);
    nextPos.x = resolved.x;
    nextPos.z = resolved.z;
    return nextPos;
  }

  private handleInteraction(isShiftDown: boolean = false) {
    if (this.stats.isHiding) {
      // Exit hiding spot back to exact pre-hide floor position
      this.stats.isHiding = false;
      this.stats.hidingSpotId = null;
      this.stats.hidingStyle = null;
      this.stats.hidingFurnitureName = null;
      this.stats.hidePeekAmount = 0;
      this.stats.hidePeekSide = 0;
      this.hidePeekCreakArmed = true;
      this.cameraRoll = 0;
      this.targetFov = this.settings.fov || 70;
      this.camera.position.copy(this.preHidePosition);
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
      // Slide under 1970s desk/table OR squeeze into narrow armoire/wardrobe/sarcophagus/locker
      const hideStyle: HideStyle = (obj.extraData?.hideStyle as HideStyle) || 'squeeze';
      const facingYaw = typeof obj.extraData?.facingYaw === 'number' ? (obj.extraData.facingYaw as number) : 0;

      this.preHidePosition.copy(this.camera.position);
      this.stats.isHiding = true;
      this.stats.hidingSpotId = obj.id;
      this.stats.hidingStyle = hideStyle;
      this.stats.hidingFurnitureName = obj.name;
      this.stats.soloChallenges.ironLungsFailed = true;

      this.hidingBaseYaw = facingYaw;
      this.yaw = facingYaw;
      this.pitch = hideStyle === 'slide-under' ? -0.04 : 0;

      if (hideStyle === 'slide-under') {
        this.isCrouching = true;
        this.stats.isCrouched = true;
        this.targetFov = 64;
        _hideTargetPos.set(obj.position.x, obj.position.y + 0.58, obj.position.z);
      } else {
        this.targetFov = 58;
        _hideTargetPos.set(obj.position.x, obj.position.y + 1.48, obj.position.z);
      }

      // Smooth animated hiding glide & Stalker heatmap tracking (#2, #18, #113)
      this.hidingLeanCtrl.startHideGlide(_hideTargetPos);
      this.huntDirector.recordHidingUse(obj.id);
      this.phase12Director.pushTimelinePoint(obj.position.x, obj.position.z, this.stats.currentFloor, 'hide');
      this.soundSynth.playDoorCreak();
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
          this.phase12World.triggerDoorLatchAnimation(obj.id); // #78 Brass handle animation
          const hinge = obj.extraData?.hingeGroup as THREE.Group;

          // #98 Quick-Peek Door Cracking (hold Alt + E cracks closed door 20% quietly)
          const quickPeek = Boolean(this.keys['AltLeft'] || this.keys['AltRight']);
          if (quickPeek && !obj.extraData?.isOpen && !obj.extraData?.isCracked) {
            if (obj.extraData) obj.extraData.isCracked = true;
            if (hinge) {
              const angle = (obj.extraData?.openAngle as number) ?? -Math.PI / 2;
              hinge.rotation.y = angle * 0.22;
              hinge.updateMatrixWorld(true);
            }
            this.acousticEngine.playMaterialDoorAudio('drawer');
            this.acousticEngine.pushCaption('Door cracked open silently to peek', undefined, 'info');
            obj.promptText = `Push Open ${obj.name} [E]`;
            this.notifyState();
            return;
          }

          const isOpen = !obj.extraData?.isOpen;
          if (obj.extraData) {
            obj.extraData.isOpen = isOpen;
            obj.extraData.isCracked = false;
          }

          if (hinge) {
            const angle = (obj.extraData?.openAngle as number) ?? -Math.PI / 2;
            hinge.rotation.y = isOpen ? angle : 0;
            hinge.updateMatrixWorld(true);
          }

          // #102 Material-aware door acoustics
          const matKind = obj.name.toLowerCase().includes('gate') || obj.name.toLowerCase().includes('grate')
            ? 'metal'
            : obj.name.toLowerCase().includes('hatch')
            ? 'hatch'
            : 'oak';
          this.acousticEngine.playMaterialDoorAudio(matKind);
          this.soundSynth.playDoorCreak();
          const doorRad =
            this.stats.equippedPerk === 'GreasedHinges'
              ? GameConfig.NOISE.DOOR_INTERACT_RADIUS * 0.5
              : GameConfig.NOISE.DOOR_INTERACT_RADIUS;
          this.emitNoise(obj.position, doorRad, 48);

          const leaf = (obj.extraData?.leafMesh as THREE.Object3D) || obj.mesh;
          leaf.updateMatrixWorld(true);
          leaf.getWorldPosition(obj.position);

          if (isOpen) {
            this.doorColliders.delete(obj.id);
            obj.promptText = `Close ${obj.name} [E]`;
          } else {
            this.doorColliders.set(obj.id, new THREE.Box3().setFromObject(leaf));
            obj.promptText = `Open ${obj.name} [E] (Alt+E Quick-Peek)`;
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
      this.stats.runStats.creepEscapes++;
      this.notifyState();
    } else if (obj.type === 'SteamValve') {
      // Feature #8: Boiler steam valve
      this.stats.steamValveShut = true;
      this.activeChapterSession?.puzzles.completeStep(obj.id);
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
      this.stats.inCreep = true;
      this.stats.ceilingHeight = 0.05;
      this.soundSynth.playWoodCreak();
      this.stats.runStats.creepEscapes++;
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
      // Feature #24/#38: Physical Drawer Searching with sliding mesh feedback
      this.soundSynth.playDrawerSlide();
      if (!obj.extraData?.isOpened) {
        if (obj.extraData) obj.extraData.isOpened = true;
        obj.mesh.position.z += 0.28;
      }
      const loot = (obj.extraData?.containsItem || obj.extraData?.lootType) as string | null;
      if (loot && !obj.extraData?.lootTaken) {
        if (obj.extraData) {
          obj.extraData.lootTaken = true;
          obj.extraData.containsItem = null;
        }
        if (loot === 'Bandage') this.stats.bandagesCount++;
        else if (loot === 'Laudanum') this.stats.laudanumVials++;
        else if (loot === 'Battery') {
          const maxBat = this.stats.equippedPerk === 'Eveready' ? 140 : 100;
          this.stats.battery = Math.min(maxBat, this.stats.battery + 45);
          this.stats.batteriesCollected++;
        } else if (loot === 'Bottle') this.stats.throwableBottles++;
        obj.promptText = `Found ${loot}! Drawer Empty`;
        this.acousticEngine.pushCaption(`Searched drawer — recovered ${loot}`, undefined, 'info');
      } else {
        obj.promptText = 'Drawer Empty';
      }
      this.notifyState();
    } else if (obj.type === 'BoneChime') {
      // Feature #30: Bone-chime doorway trap disarm
      this.soundSynth.playBoneChime();
      this.emitNoise(obj.position, 14, 42);
      for (const h of this.hazardZones) {
        if (h.type === 'bonechime' && h.center.distanceTo(obj.position) < 3.5) {
          h.extraData = { ...h.extraData, disarmed: true };
        }
      }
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
      // Feature #40: Open grainy 1974 CRT VHS Playback Modal
      this.soundSynth.playRadioMimic();
      if (this.onOpenVhsUI) {
        this.onOpenVhsUI();
      }
      this.notifyState();
    } else if (obj.type === 'PerkWorkbench') {
      // Feature #39/#46: Safe House Perk Workbench cycling all 8 perks
      const perks = PERK_DEFINITIONS.map((p) => p.id);
      const idx = perks.indexOf(this.stats.equippedPerk);
      const nextPerk = perks[(idx + 1) % perks.length];
      this.actCtrl.applyPerkLoadout(this.stats, nextPerk);
      this.soundSynth.playBreakerClunk();
      obj.promptText = `Perk Equipped: ${this.stats.equippedPerk} [E to cycle]`;
      this.notifyState();
    } else if (obj.type === 'ShortcutLatch') {
      if (obj.extraData?.targetPos) {
        // Estate escape drop-hatch shortcut loop (#23)
        this.stats.unlockedShortcuts.push(obj.id);
        this.camera.position.copy(obj.extraData.targetPos as THREE.Vector3);
        this.soundSynth.playBreakerClunk();
        this.acousticEngine.pushCaption('Dropped through floor shortcut hatch', 'Below', 'info');
      } else {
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
      }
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
        this.activeChapterSession?.puzzles.completeStep(obj.id);
        if (obj.extraData?.isCorroded) {
          this.stats.corrodedFuseInstalled = true;
          this.corrodedFuseTimer = 60.0;
          this.activeChapterSession?.puzzles.completeStep(obj.id);
          if (this.activeChapterSession?.manifest.hasMidChapterSetPiece) {
            this.triggerLightningFlash();
            this.soundSynth.playStalkerScreech();
            this.stalker.notifyNoise(obj.position, 45, this.camera.position);
            if (this.onPromptChange) {
              this.onPromptChange(
                `SET PIECE: ${this.activeChapterSession.manifest.setPieceLabel ?? 'Breaker Surge!'}`,
                null
              );
            }
          }
        }
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        this.stalker.advanceToStage2();
        this.stats.rageTier = Math.min(3, this.stats.rageTier + 1);
        this.stalker.setRageTier(this.stats.rageTier);
      } else if (itemType === 'Battery') {
        const maxBat = this.stats.equippedPerk === 'Eveready' ? 140 : 100;
        this.stats.battery = Math.min(maxBat, this.stats.battery + 50);
        this.stats.batteriesCollected++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        if (this.onPromptChange) {
          this.onPromptChange(`Installed D-Cell Battery (+50% Power · ${Math.round(this.stats.battery)}%)`, null);
        }
      } else if (itemType === 'Flare' && GameConfig.WEAPONS_ENABLED) {
        this.stats.flaresCount++;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
      } else if (itemType === 'ShedKey' || itemType === 'ServantsKey') {
        this.stats.hasShedKey = true;
        this.activeChapterSession?.puzzles.completeStep(obj.id);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'BrassSafeKey') {
        this.stats.hasEstateKey = true;
        this.activeChapterSession?.puzzles.completeStep(obj.id);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'MasterSafe') {
        const check = this.activeChapterSession?.puzzles.canComplete(obj.id);
        if (check && !check.allowed) {
          if (this.onPromptChange) {
            this.onPromptChange('Locked: Requires Brass Safe Key (Trophy Hall, F2)', null);
          }
          return;
        }
        this.activeChapterSession?.puzzles.completeStep(obj.id);
        if (GameConfig.WEAPONS_ENABLED) {
          this.stats.flaresCount++;
        }
        this.stats.battery = Math.min(100, this.stats.battery + 50);
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playBreakerClunk();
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
      } else if (itemType === 'Blueprint') {
        this.stats.hasEstateBlueprint = true;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        if (this.onPromptChange) {
          this.onPromptChange('1974 Estate Floorplan acquired! Press [M] anytime to inspect.', null);
        }
      } else if (itemType === 'VHSTape') {
        this.stats.vhsTapesCollected++;
        const tapeTitle = (obj.extraData?.tapeTitle as string) || `Archive Tape #${this.stats.vhsTapesCollected}`;
        this.stats.vhsTapesRecovered.push(tapeTitle);
        this.addJournalEntry('vhs', tapeTitle, 'Recovered magnetic VHS cassette from Blackwood Estate. Insert at Lobby or Study deck to review transcript.');
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(false);
      } else if (itemType === 'VinylRecord') {
        this.stats.hasVinylRecord = true;
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playFlashlightClick(true);
        this.acousticEngine.pushCaption('78rpm Vinyl Record collected — play on F1 Gramophone', undefined, 'info');
      } else if (itemType === 'AtticStashCache') {
        this.stats.cameraFlashBulbs += 2;
        this.stats.kitchenTimersCount += 1;
        this.stats.adrenalineSyringes += 1;
        this.stats.runStats.sideQuestsCompleted = (this.stats.runStats.sideQuestsCompleted ?? 0) + 1;
        this.addJournalEntry('clue', 'Secret Attic Rafter Stash', 'Harlan survey team hid extra flashbulbs, a kitchen timer decoy, and an adrenaline ampoule behind the F3 beams.');
        this.scene.remove(obj.mesh);
        this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
        this.soundSynth.playBreakerClunk();
      }
      this.notifyState();
    } else if (obj.type === 'LoreNote') {
      this.activeChapterSession?.puzzles.completeStep(obj.id);
      const title = (obj.extraData?.title as string) || 'Lore Note';
      const body = (obj.extraData?.noteBody as string) || (obj.extraData?.body as string) || '';
      this.addJournalEntry('lore', title, body);
      if (this.onReadNote) this.onReadNote(title, body);
      this.notifyState();
    } else if (obj.type === 'Gramophone') {
      if (!this.stats.hasVinylRecord) {
        if (this.onPromptChange) this.onPromptChange('Requires 78rpm Vinyl Record (Found on F2 Bedroom)', null);
        return;
      }
      this.phase12World.startGramophonePlayback();
      this.stats.gramophonePlaying = true;
      this.emitNoise(obj.position, 44, 78);
      this.acousticEngine.pushCaption('Scratchy Appalachian hymn blares from Gramophone — Stalker lured!', undefined, 'info');
      this.notifyState();
    } else if (obj.type === 'BreakableWall') {
      if (!this.stats.hasBoltCutters) {
        this.soundSynth.playLockedRattle();
        if (this.onPromptChange) this.onPromptChange('Requires Bolt Cutters to pry open planked shortcut!', null);
        return;
      }
      this.scene.remove(obj.mesh);
      this.interactiveObjects = this.interactiveObjects.filter((o) => o.id !== obj.id);
      this.stats.unlockedShortcuts = [...this.stats.unlockedShortcuts, obj.id];
      this.soundSynth.playVentKick();
      this.emitNoise(obj.position, 26, 66);
      this.acousticEngine.pushCaption('Planked shortcut wall pried open!', undefined, 'info');
      this.notifyState();
    } else if (obj.type === 'GrandfatherClock') {
      this.stats.clockMaskTimer = 10.0;
      this.soundSynth.playBreakerClunk();
      this.acousticEngine.pushCaption('Grandfather clock tolls — footsteps masked for 10s!', undefined, 'info');
      this.notifyState();
    } else if (obj.type === 'CluePolaroid') {
      const title = (obj.extraData?.title as string) || obj.name;
      const body = (obj.extraData?.body as string) || '';
      this.addJournalEntry('clue', title, body);
      this.stats.runStats.sideQuestsCompleted = (this.stats.runStats.sideQuestsCompleted ?? 0) + 1;
      if (this.onReadNote) this.onReadNote(title, body);
      this.notifyState();
    } else if (obj.type === 'SumpPump') {
      if (this.stats.sumpPumpDrained) return;
      this.stats.sumpPumpDrained = true;
      this.hazardZones = this.hazardZones.filter((h) => h.type !== 'water');
      this.soundSynth.playBreakerClunk();
      this.emitNoise(obj.position, 24, 62);
      obj.promptText = 'Sump Pump Running — Flooded Corridors Drained';
      this.acousticEngine.pushCaption('Basement sump pump engaged — floodwater drained!', undefined, 'info');
      this.notifyState();
    } else if (obj.type === 'EvidenceCorkboard') {
      this.onOpenJournalUI?.();
    } else if (obj.type === 'MineCoalCart') {
      const dest = this.phase12World.pushCoalCart(obj.id);
      if (dest) {
        this.soundSynth.playBreakerClunk();
        this.emitNoise(dest, 48, 86);
        this.acousticEngine.pushCaption('Heavy coal cart crashes down mine tracks — Stalker distracted!', 'Ahead', 'info');
        this.notifyState();
      }
    } else if (obj.type === 'LockedMedicineCabinet') {
      if (obj.extraData?.opened) return;
      this.pendingLockpickCabinetId = obj.id;
      if (this.onOpenLockpickUI) {
        this.onOpenLockpickUI(obj.id);
      } else {
        this.completeLockedMedicineCabinet(obj.id);
      }
    } else if (obj.type === 'Fusebox') {
      const check = this.activeChapterSession?.puzzles.canComplete(obj.id);
      if (check && !check.allowed) {
        if (this.onPromptChange) {
          this.onPromptChange(`Breaker Locked: ${check.missingPrerequisites.join(', ')}`, null);
        }
        return;
      }
      if (this.stats.fusesCollected >= this.stats.fusesRequired && !this.stats.isGeneratorRestored) {
        if (this.onOpenBreakerUI) {
          this.onOpenBreakerUI();
        } else {
          this.completeBreakerRestoration();
        }
      }
    } else if (obj.type === 'Padlock') {
      if (this.onOpenPadlockUI) this.onOpenPadlockUI();
    } else if (obj.type === 'RitualSeal') {
      this.stats.sealsBroken++;
      this.activeChapterSession?.puzzles.completeStep(obj.id);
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
    } else if (obj.type === 'ActTransition') {
      const targetAct = obj.extraData?.targetAct as LevelAct | undefined;
      if (targetAct === 'Act3_AbyssalMine') {
        this.activeChapterSession?.puzzles.completeStep('crypt_descent_gate');
        this.startAct3();
      }
    } else if (obj.type === 'MineRelay') {
      if (obj.extraData?.activated) return;
      if (obj.extraData) obj.extraData.activated = true;
      this.stats.mineRelaysActivated++;
      obj.promptText = `${obj.name} — ENERGIZED`;

      const relayLight = obj.extraData?.light as THREE.PointLight | undefined;
      if (relayLight) relayLight.color.setHex(0x22c55e);

      const relayBulb = obj.extraData?.bulb as THREE.Mesh | undefined;
      if (relayBulb && relayBulb.material instanceof THREE.MeshStandardMaterial) {
        relayBulb.material.color.setHex(0x22c55e);
        relayBulb.material.emissive.setHex(0x15803d);
      }

      this.soundSynth.playBreakerClunk();
      this.stalker.notifyNoise(obj.position, 28, this.camera.position);

      if (this.stats.mineRelaysActivated >= this.stats.mineRelaysRequired) {
        // Start Act III timed Surface Extraction Lift holdout (#28)
        this.actCtrl.startMineHoldout(this.stats, 22);
        const gate = this.interactiveObjects.find((o) => o.id === 'gate_mine_blast');
        if (gate) {
          gate.mesh.position.y += 6.0;
          this.doorColliders.delete('gate_mine_blast');
          gate.promptText = 'Blast Gate Raised — Holdout Active';
        }
        this.stalker.notifyNoise(new THREE.Vector3(0, -12, -168), 65, this.camera.position);
        this.acousticEngine.pushCaption('Surface lift cables grinding — survive until arrival!', 'Ahead', 'danger');
        if (this.onPromptChange) {
          this.onPromptChange('ALL RELAYS ONLINE! Lift descending — survive the 22s holdout!', null);
        }
      } else if (this.onPromptChange) {
        this.onPromptChange(
          `Power Relay Online (${this.stats.mineRelaysActivated}/${this.stats.mineRelaysRequired})`,
          null
        );
      }
      this.notifyState();
    } else if (obj.type === 'EscapeAltar') {
      if (this.stats.mineHoldoutActive) {
        if (this.onPromptChange) {
          this.onPromptChange(`Extraction Lift descending... ${Math.ceil(this.stats.mineHoldoutTimer)}s remaining!`, null);
        }
        return;
      }
      this.currentAct = 'Victory';
      this.soundSynth.updateHuntRadioBed(false, 0, 0);
      this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);
      if (document.pointerLockElement) document.exitPointerLock();
      this.actCtrl.finalizeVictoryDossier(this.stats);
      this.notifyState();
    }
  }

  public completeBreakerRestoration() {
    if (this.stats.isGeneratorRestored) return;
    this.stats.isGeneratorRestored = true;
    this.activeChapterSession?.puzzles.completeStep('fusebox_main');
    this.soundSynth.playBreakerClunk();
    this.toolsCtrl.activatePoweredSconces(this.poweredSconces, this.sconceBulbs);
    this.acousticEngine.pushCaption('Estate breaker restored — sconces energized', undefined, 'info');
    this.stalker.notifyNoise(this.camera.position, 42, this.camera.position);
    this.saveCheckpoint();
    this.notifyState();
  }

  public submitPadlockCode(enteredCode: string): boolean {
    if (!this.stats.isGeneratorRestored) return false;

    if (enteredCode === this.stats.padlockCode) {
      this.stats.isPadlockUnlocked = true;
      this.phase12World.triggerPadlockPopAnimation(); // #78 Padlock shackle pop
      this.activeChapterSession?.puzzles.completeStep('padlock_cellar', enteredCode);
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

  public applySettings(next: GameSettings): void {
    this.settings = next;
    SettingsStore.save(next);
    this.inputSystem.setSensitivity(next.sensitivity);
    this.inputSystem.configureOptions({
      invertY: next.invertY,
      toggleCrouch: next.toggleCrouch,
      toggleSprint: next.toggleSprint,
      keybinds: next.keybinds,
    });
    this.soundSynth.setMasterVolume(next.volume);
    this.adaptiveAudio.setMasterVolume(next.volume);
    this.acousticEngine.setMasterVolume(next.volume);
    this.acousticEngine.setNightMode(next.nightAudioMode); // #110 Night Mode Compressor
    this.targetFov = next.fov;
    this.renderSystem?.setFov(next.fov);
    this.renderSystem?.setQuality(next.quality);
    // #112 Apply Custom Difficulty Sandbox multipliers if enabled
    if (this.stalker) {
      if (next.sandboxDifficulty?.enabled) {
        this.stalker.setSandboxMultipliers(
          next.sandboxDifficulty.stalkerSpeedMult,
          next.sandboxDifficulty.stalkerHearingMult
        );
      } else {
        this.stalker.setSandboxMultipliers(1.0, 1.0);
      }
    }
    if (this.flashlight && this.renderer) {
      this.toolsCtrl.applyQualityPreset({
        preset: next.quality,
        renderer: this.renderer,
        flashlight: this.flashlight,
        isSoftwareGl: this.isSoftwareGl,
      });
    }
  }

  public setPaused(paused: boolean): void {
    this.isPaused = paused;
    if (paused && document.pointerLockElement) {
      document.exitPointerLock();
    }
    this.onPauseToggle?.(paused);
  }

  public setVirtualKey(code: string, pressed: boolean): void {
    this.keys[code] = pressed;
    this.inputSystem.setVirtualKey(code, pressed);
  }

  public addLookDelta(dx: number, dy: number): void {
    const sens = this.inputSystem.getSensitivity();
    this.yaw -= dx * sens;
    this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch - dy * sens));
  }

  public saveCheckpoint(): boolean {
    return CheckpointSystem.save({
      act: this.currentAct,
      position: {
        x: this.camera.position.x,
        y: this.camera.position.y,
        z: this.camera.position.z,
      },
      health: this.stats.health,
      sanity: this.stats.sanity,
      battery: this.stats.battery,
      stamina: this.stats.stamina,
      completedPuzzles: this.activeChapterSession?.puzzles.getCompletedIds() ?? [],
      collectedItems: [],
    });
  }

  public resumeFromCheckpoint(): { resumed: boolean; error?: string } {
    const res = CheckpointSystem.load();
    if (!res.data) return { resumed: false, error: res.error };
    const cp = res.data;
    if (cp.act === 'Act2_Gothic') this.startAct2();
    else if (cp.act === 'Act3_AbyssalMine') this.startAct3();
    else this.startAct1(true);
    this.camera.position.set(cp.position.x, cp.position.y, cp.position.z);
    this.stats.health = cp.health;
    this.stats.sanity = cp.sanity;
    this.stats.battery = cp.battery;
    this.stats.stamina = cp.stamina;
    this.notifyState();
    return { resumed: true };
  }

  private applyChapterSession(manifest: typeof CHAPTER_1_MANIFEST) {
    this.activeChapterSession = createChapterPuzzleSession(manifest);
    const placements = this.activeChapterSession.placements;
    for (const obj of this.interactiveObjects) {
      const anchor = placements[obj.id];
      if (anchor) {
        obj.position.set(anchor.x, anchor.y, anchor.z);
        obj.mesh.position.copy(obj.position);
        obj.mesh.updateMatrixWorld(true);
      }
    }
    if (this.onPromptChange) {
      this.onPromptChange(`${manifest.title} — ${manifest.introSubtitle}`, null);
    }
  }

  // #100 Start Deterministic Daily Seeded Challenge Run
  public startDailyChallenge() {
    const spec = DossierStore.getDailyChallengeSpec();
    this.stats.isDailyChallenge = true;
    this.stats.dailySeedDate = spec.dateKey;
    this.stats.runSeed = spec.seed;
    this.stats.soloMutators = { ...spec.mutators };
    this.startAct1(true);
    this.addJournalEntry(
      'clue',
      `Daily Challenge: ${spec.title} (${spec.dateKey})`,
      `Deterministic seed #${spec.seed} active with preset Nightmare mutators.`
    );
    this.notifyState();
  }

  public startAct1(isSolo: boolean) {
    this.isMenuCameraActive = false;
    this.isPaused = false;
    this.keys = {};
    this.isSprinting = false;
    this.isCrouching = false;
    this.grabImmunityTimer = 2.0;

    // Reset vitals, flags, and post-process glitch timers cleanly for a fresh run
    this.stats.isSolo = isSolo;
    this.stats.fusesRequired = 4;
    this.stats.sealsRequired = isSolo ? 2 : 4;
    this.stats.mineRelaysRequired = isSolo ? 2 : 3;
    this.stats.maxBattery = this.stats.equippedPerk === 'Eveready' ? 140 : GameConfig.PLAYER.BATTERY_MAX;
    this.stats.health = this.stats.maxHealth;
    this.stats.sanity = this.stats.maxSanity;
    this.stats.stamina = this.stats.maxStamina;
    this.stats.battery = this.stats.maxBattery;
    this.stats.oxygen = 100;
    this.stats.isGrabbed = false;
    this.stats.isHiding = false;
    this.stats.isCrouched = false;
    this.stats.isWounded = false;
    this.stats.inCreep = false;
    this.stats.rageTier = 0;
    this.stats.sanityGlitchIntensity = 0;
    this.stats.stalkerProximity = 0;
    this.stats.stalkerDistance = 30;
    this.stats.heartRateBpm = 65;
    this.stats.stressLevel = 0;
    this.stats.detectionMeter = 0;
    this.stats.runStats.startTime = Date.now();

    // Reset glitch & film degradation timers so gameplay starts crisp
    this.glitchBurstTimer = 0;
    this.glitchBurstPeak = 0;
    this.glitchNextTimer = 18.0;
    this.scratchActiveTimer = 0;
    this.dustActiveTimer = 0;
    this.hairActiveTimer = 0;
    this.flashActiveTimer = 0;

    // Plunge indoor lighting into true survival-horror darkness so the lantern/zippo actually matters
    this.scene.environmentIntensity = 0.015;
    if (this.moonLight) this.moonLight.intensity = 0.02;
    if (this.ambientLight) this.ambientLight.intensity = 0.03;
    this.panicCaptionShown = false;

    // Turn on player's light source on spawn (Flashlight or Zippo if Zippo-Only mutator)
    this.flashlight.color.setHex(this.stats.isBlueLantern ? 0x48cae4 : 0xffecd1);
    if (this.stats.soloMutators.zippoOnly) {
      this.stats.isFlashlightOn = false;
      this.flashlight.visible = false;
      this.lanternBounceLight.intensity = 0;
      this.stats.isZippoOn = true;
      this.zippoLight.intensity = 2.8;
    } else {
      this.stats.isFlashlightOn = true;
      this.flashlight.visible = true;
      this.flashlight.intensity = 6.8;
      this.lanternBounceLight.intensity = 0.55;
      this.stats.isZippoOn = false;
      this.zippoLight.intensity = 0;
    }

    this.currentAct = 'Act1_Appalachian';
    // Spawn on front porch facing -Z straight toward the lit Estate Foyer doorway (yaw = 0)
    this.camera.position.set(0, 1.7, 14);
    this.yaw = 0;
    this.pitch = 0;
    this.cameraRoll = 0;
    this.camera.quaternion.setFromEuler(new THREE.Euler(0, 0, 0, 'YXZ'));

    // Spawn Stalker far away on Floor 2 (Linen Room, 2 floors up & >44m away) and patrol F2 first
    this.stalker.group.position.set(-12, 9.0, -24);
    this.stalker.group.rotation.set(0, 0, 0);
    this.stalker.state = 'Patrol';
    this.stalker.stage = 1;
    this.stalker.stageTimer = 0;
    this.stalker.isStunned = false;
    this.stalker.stunTimer = 0;
    this.stalker.lastKnownPosition = null;
    this.stalker.setInitialPatrolTarget(new THREE.Vector3(12, 9.0, -18));
    this.stalker.setRageTier(0);
    this.ghostManager.clearAll();
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);

    this.huntDirector.reset();
    this.hidingLeanCtrl.reset();
    this.phase12Director.reset();
    this.phase12Director.registerMannequins(this.mannequinMeshes);
    this.rotaryPhoneCallbackFired = false;
    this.rotaryPhoneCallbackTimer = 46;
    this.actCtrl.applyRunSeedAndCode(this.stats, this.interactiveObjects);
    this.addJournalEntry(
      'cipher',
      'Cellar Padlock Cipher Lead',
      `Field dossier note: Look for the 4-digit harvest ledger code across the Estate notes to unlock the B1 Cellar.`
    );
    const ctx = this.soundSynth.getContext();
    if (ctx) this.acousticEngine.init(ctx);
    this.acousticEngine.setAcousticZone('estate');
    this.acousticEngine.setNightMode(this.settings.nightAudioMode);
    this.applyChapterSession(CHAPTER_1_MANIFEST);
    this.phase12World.populateForAct(this.scene, 'Act1_Appalachian', this.interactiveObjects, DossierStore.load());
    this.phase12Director.spawnDoppelganger(this.scene, Boolean(this.stats.soloMutators.doppelgangerPhantom));

    // Wire Stalker Phase 12 vocalization & door-listening hooks (#68, #106)
    this.stalker.onStateVocalization = (st, pos) => {
      this.acousticEngine.playStalkerVocalization(st, pos.x, pos.y, pos.z);
    };
    this.stalker.onDoorListeningCue = () => {
      this.acousticEngine.pushCaption('Heavy raspy breathing right outside the closed door...', 'Ahead', 'danger');
    };
    if (this.settings.sandboxDifficulty?.enabled) {
      this.stalker.setSandboxMultipliers(
        this.settings.sandboxDifficulty.stalkerSpeedMult,
        this.settings.sandboxDifficulty.stalkerHearingMult
      );
    }

    this.saveCheckpoint();
    this.soundSynth.playThunder();
    this.notifyState();
  }

  public startAct2() {
    this.isMenuCameraActive = false;
    this.currentAct = 'Act2_Gothic';
    this.camera.position.set(0, -3.5, -38);
    this.yaw = 0;
    this.pitch = 0;
    this.cameraRoll = 0;
    this.camera.quaternion.setFromEuler(new THREE.Euler(0, 0, 0, 'YXZ'));
    this.scene.fog = new THREE.FogExp2(0x040509, 0.068);
    this.scene.environmentIntensity = 0.012;
    if (this.moonLight) this.moonLight.intensity = 0.01;
    if (this.ambientLight) this.ambientLight.intensity = 0.025;
    this.stalker.group.position.set(0, -5.0, -82);
    // #70 Apply Adaptive Habit Counter learned from Act I
    const counter = this.phase12Director.getAdaptiveCounter();
    this.stats.dominantHabit = counter.dominantHabit;
    this.stalker.setAdaptiveHabitCounters(counter.hidingCheckBoost, counter.creepAmbushBoost);
    this.addJournalEntry('clue', `Adaptive Stalker Report (${counter.dominantHabit.toUpperCase()})`, counter.counterDescription);
    this.stalker.setWaypoints([
      new THREE.Vector3(0, -5.0, -45),
      new THREE.Vector3(-6, -5.0, -55),
      new THREE.Vector3(6, -5.0, -55),
      new THREE.Vector3(0, -5.0, -70),
    ]);
    this.applyChapterSession(CHAPTER_2_MANIFEST);
    this.phase12World.populateForAct(this.scene, 'Act2_Gothic', this.interactiveObjects, DossierStore.load());
    this.acousticEngine.setAcousticZone('crypt');
    this.decalsSystem?.populateStorytellingDecals('Act2_Gothic');
    this.saveCheckpoint();
    this.ghostManager.clearAll();
    this.soundSynth.playDoorCreak();
    this.notifyState();
  }

  public startAct3() {
    this.isMenuCameraActive = false;
    this.currentAct = 'Act3_AbyssalMine';
    this.camera.position.set(0, -10.3, -106);
    this.yaw = 0;
    this.pitch = 0;
    this.isCrouching = false;
    this.stats.isCrouched = false;
    this.scene.fog = new THREE.FogExp2(0x020304, 0.082);
    this.scene.environmentIntensity = 0.01;
    if (this.moonLight) this.moonLight.intensity = 0.008;
    if (this.ambientLight) this.ambientLight.intensity = 0.02;
    this.stalker.group.position.set(0, -12.0, -158);
    this.stalker.advanceToStage2();
    this.stats.rageTier = Math.min(3, this.stats.rageTier + 1);
    this.stalker.setRageTier(this.stats.rageTier);
    this.stalker.setWaypoints([
      new THREE.Vector3(0, -12.0, -124),
      new THREE.Vector3(-13, -12.0, -128),
      new THREE.Vector3(-15.5, -12.0, -140),
      new THREE.Vector3(0, -12.0, -135),
      new THREE.Vector3(13, -12.0, -128),
      new THREE.Vector3(15, -12.0, -142),
      new THREE.Vector3(0, -12.0, -152),
      new THREE.Vector3(-12, -12.0, -158),
      new THREE.Vector3(12, -12.0, -158),
    ]);
    this.phase12World.populateForAct(this.scene, 'Act3_AbyssalMine', this.interactiveObjects, DossierStore.load());
    this.acousticEngine.setAcousticZone('mine');
    this.decalsSystem?.populateStorytellingDecals('Act3_AbyssalMine');
    this.saveCheckpoint();
    this.ghostManager.clearAll();
    this.soundSynth.playThunder();
    if (this.onPromptChange) {
      this.onPromptChange('ACT III: BLACKWOOD COAL MINES — Throw Power Relays & Reach Extraction Lift', null);
    }
    this.notifyState();
  }

  // --- Primary 60FPS Game Loop ---
  private afterDraw(cb: () => void) {
    if (this.isDisposed) return;
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (!gl || typeof gl.fenceSync !== 'function') {
      this.softwareTimerId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.isDisposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.softwareTimerId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.softwareTimerId = window.setTimeout(cb, 80);
      }
    };
    this.softwareTimerId = window.setTimeout(poll, 5);
  }

  private startLoop() {
    const tick = () => {
      if (this.isDisposed) return;
      const now = performance.now();
      const dt = Math.min((now - this.lastTime) / 1000, 0.05);
      this.lastTime = now;

      this.update(dt);
      this.updatePostProcessing(dt);

      if (this.composer) {
        this.composer.render(dt);
      } else {
        this.renderer.render(this.scene, this.camera);
      }

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.animationFrameId = requestAnimationFrame(tick);
      }
    };
    this.animationFrameId = requestAnimationFrame(tick);
  }

  private updatePostProcessing(dt: number) {
    if (!this.filmGrainPass) return;
    const uniforms = this.filmGrainPass.uniforms;
    uniforms.uTime.value += dt;
    uniforms.uMonochrome.value = this.stats.soloMutators.monochromeVHS ? 1.0 : 0.0;

    const dist = this.stalker ? this.camera.position.distanceTo(this.stalker.group.position) : 50;
    const sanityFactor = Math.max(0, (60 - this.stats.sanity) / 60);
    const activeGameplay = this.currentAct !== 'Lobby' && !this.isMenuCameraActive;
    const proximityFactor = activeGameplay ? Math.max(0, Math.min(1, (28 - dist) / 25)) : 0;

    const pp = this.postProcess.compute(
      this.stats.sanity,
      this.stats.stressLevel,
      this.stats.isGrabbed,
      this.settings.jumpscareIntensity
    );
    let targetGrain = Math.min(0.11, pp.grainOpacity * 0.55 + proximityFactor * 0.02);
    let targetVignette = Math.min(0.56, pp.vignetteStrength * 0.72 + proximityFactor * 0.1);
    let targetJitter = proximityFactor > 0.65 ? (proximityFactor - 0.65) * 0.35 : 0.0;

    if (this.stats.isGrabbed) {
      targetGrain = Math.max(0.135, pp.grainOpacity * 0.65);
      targetVignette = Math.max(0.62, pp.vignetteStrength);
      targetJitter = 0.85;
    }

    // Dynamic Horror Vignette: scales edge darkness & cold blue corner tint with Sanity loss + Heart Rate
    const sanityLoss = activeGameplay ? THREE.MathUtils.clamp((100 - this.stats.sanity) / 100, 0, 1) : 0;
    const heartIntensity = activeGameplay
      ? THREE.MathUtils.clamp((this.stats.heartRateBpm - 64) / 116, 0, 1)
      : 0;
    const bpmFreq = (Math.max(60, this.stats.heartRateBpm) / 60) * Math.PI * 2;
    this.heartBeatPhase += dt * bpmFreq;
    const heartPulse = Math.pow(0.5 + 0.5 * Math.sin(this.heartBeatPhase), 2.0);

    // Advance Proximity Radar pulse speed based on closeness
    const pulseSpeed = 5.5 + proximityFactor * 11.5;
    this.radarPulsePhase += dt * pulseSpeed;
    const pulseWave = 0.5 + 0.5 * Math.sin(this.radarPulsePhase);

    uniforms.uGrainIntensity.value = THREE.MathUtils.damp(uniforms.uGrainIntensity.value, targetGrain, 6, dt);
    uniforms.uVignette.value = THREE.MathUtils.damp(uniforms.uVignette.value, targetVignette, 6, dt);
    uniforms.uJitter.value = THREE.MathUtils.damp(uniforms.uJitter.value, targetJitter, 8, dt);
    uniforms.uProximity.value = THREE.MathUtils.damp(
      uniforms.uProximity.value,
      this.stats.isGrabbed ? 1.0 : proximityFactor,
      7,
      dt
    );
    uniforms.uPulse.value = pulseWave;
    uniforms.uSanityGlitch.value = THREE.MathUtils.damp(
      uniforms.uSanityGlitch.value,
      activeGameplay ? this.stats.sanityGlitchIntensity : 0.0,
      14,
      dt
    );
    uniforms.uSanityVignette.value = THREE.MathUtils.damp(
      uniforms.uSanityVignette.value,
      this.stats.isGrabbed ? Math.max(0.8, sanityLoss) : sanityLoss,
      4.5,
      dt
    );
    uniforms.uHeartIntensity.value = THREE.MathUtils.damp(
      uniforms.uHeartIntensity.value,
      this.stats.isGrabbed ? 1.0 : heartIntensity,
      5,
      dt
    );
    uniforms.uHeartPulse.value = heartPulse;

    // 1970s Physical Film Degradation Pass (periodic scratches, dust bursts, gate hair, splice flash frames)
    if (this.filmDegradationPass) {
      const deg = this.filmDegradationPass.uniforms;
      deg.uTime.value += dt;

      const stressDrive = activeGameplay ? Math.min(1, sanityLoss * 0.65 + proximityFactor * 0.45) : 0.08;
      deg.uDamageLevel.value = THREE.MathUtils.damp(deg.uDamageLevel.value, 0.08 + stressDrive * 0.32, 4, dt);

      // Periodic Vertical Emulsion Scratches
      if (this.scratchActiveTimer > 0) {
        this.scratchActiveTimer = Math.max(0, this.scratchActiveTimer - dt);
        deg.uScratchBurst.value = Math.min(0.65, this.scratchActiveTimer * 2.4);
      } else {
        deg.uScratchBurst.value = 0;
        this.scratchNextTimer -= dt * (0.7 + stressDrive * 0.8);
        if (this.scratchNextTimer <= 0) {
          this.scratchActiveTimer = 0.45 + Math.random() * 0.65;
          deg.uScratchSeed.value = Math.random();
          this.scratchNextTimer = 7.5 + Math.random() * 9.0;
        }
      }

      // Periodic Dust Clusters & Pinhole Pops
      if (this.dustActiveTimer > 0) {
        this.dustActiveTimer = Math.max(0, this.dustActiveTimer - dt);
        deg.uDustBurst.value = Math.min(0.55, this.dustActiveTimer * 2.0);
      } else {
        deg.uDustBurst.value = 0;
        this.dustNextTimer -= dt * (0.7 + stressDrive * 0.6);
        if (this.dustNextTimer <= 0) {
          this.dustActiveTimer = 0.4 + Math.random() * 0.6;
          this.dustNextTimer = 6.0 + Math.random() * 7.5;
        }
      }

      // Periodic Projector Gate Hair / Lint Fiber
      if (this.hairActiveTimer > 0) {
        this.hairActiveTimer = Math.max(0, this.hairActiveTimer - dt);
        deg.uHairArtifact.value = Math.min(0.6, this.hairActiveTimer * 3.0);
      } else {
        deg.uHairArtifact.value = 0;
        this.hairNextTimer -= dt;
        if (this.hairNextTimer <= 0) {
          this.hairActiveTimer = 0.6 + Math.random() * 0.8;
          const leftSide = Math.random() > 0.5;
          const topSide = Math.random() > 0.5;
          deg.uHairPos.value.set(
            leftSide ? 0.06 + Math.random() * 0.14 : 0.8 + Math.random() * 0.14,
            topSide ? 0.78 + Math.random() * 0.16 : 0.06 + Math.random() * 0.16
          );
          deg.uHairSeed.value = Math.random() * 6.28;
          this.hairNextTimer = 14.0 + Math.random() * 14.0;
        }
      }

      // Optical Flash Frames only during extreme panic (grabbed or critically low sanity)
      const allowFlashFrame = activeGameplay && (this.stats.isGrabbed || this.stats.sanity < 25);
      if (allowFlashFrame && this.flashActiveTimer > 0) {
        this.flashActiveTimer = Math.max(0, this.flashActiveTimer - dt);
        deg.uFlashFrame.value = Math.min(0.45, this.flashActiveTimer * 12.0);
      } else {
        deg.uFlashFrame.value = 0;
        if (allowFlashFrame) {
          this.flashNextTimer -= dt;
          if (this.flashNextTimer <= 0) {
            this.flashActiveTimer = 0.045 + Math.random() * 0.035;
            this.flashNextTimer = 9.0 + Math.random() * 10.0;
          }
        }
      }
    }
  }

  private triggerLightningFlash() {
    if (!this.lightningLight) return;
    this.lightningLight.intensity = 4.2;
    this.decalsSystem?.onLightningStrike();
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
    const polled = this.inputSystem.poll();
    if (polled.pausePressed && !this.isMenuCameraActive && this.currentAct !== 'GameOver' && this.currentAct !== 'Victory') {
      if (this.phase12Tactical.isPhotoModeActive()) {
        this.togglePhotoMode();
      } else {
        this.setPaused(!this.isPaused);
      }
    }
    // #114 Photo Mode Free-Cam short-circuit (pauses simulation while letting camera fly freely)
    if (polled.photoModePressed && !this.isMenuCameraActive && this.currentAct !== 'GameOver' && this.currentAct !== 'Victory') {
      this.togglePhotoMode();
    }
    if (this.phase12Tactical.isPhotoModeActive()) {
      this.phase12Tactical.updatePhotoModeCamera(dt, polled, this.camera);
      return;
    }

    if (this.isPaused) return;
    if (this.currentAct === 'GameOver' || this.currentAct === 'Victory') return;

    if (!this.isMenuCameraActive && !this.stats.isGrabbed) {
      if (polled.interactPressed) {
        this.handleInteraction(polled.sprint);
      }
      if (polled.flashlightPressed) {
        this.toggleFlashlight();
      }
      if (polled.mapPressed && this.onToggleMapUI) {
        this.onToggleMapUI();
      }
      if (polled.journalPressed && this.onOpenJournalUI) {
        this.onOpenJournalUI();
      }
      if (polled.chalkPressed) {
        this.placeChalkMark();
      }
      if (polled.timerPressed) {
        this.deployKitchenTimer();
      }
      if (polled.syringePressed) {
        this.useAdrenalineSyringe();
      }
      if (polled.focusBeamPressed) {
        this.toggleFlashlightBeamMode();
      }
      if (polled.pingWheelHeld !== this.lastPingWheelState) {
        this.lastPingWheelState = polled.pingWheelHeld;
        this.onPingWheelChange?.(polled.pingWheelHeld);
      }
      if (polled.quickSlotPressed) {
        this.selectToolSlot(polled.quickSlotPressed);
      }
      if (Math.abs(polled.lookDeltaX) > 0 || Math.abs(polled.lookDeltaY) > 0) {
        this.yaw -= polled.lookDeltaX;
        if (this.stats.isHiding) {
          const peekSpan = this.stats.hidePeekAmount;
          const maxPitch = 0.25 + peekSpan * 0.22;
          const maxYaw = 0.65 + peekSpan * 0.62;
          this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch - polled.lookDeltaY));
          this.yaw = Math.max(this.hidingBaseYaw - maxYaw, Math.min(this.hidingBaseYaw + maxYaw, this.yaw));
        } else {
          this.pitch = Math.max(-Math.PI / 2.2, Math.min(Math.PI / 2.2, this.pitch - polled.lookDeltaY));
        }
      }
    }

    const hasActivePlayerLight =
      (this.stats.isFlashlightOn && this.stats.battery > 0) || this.stats.isZippoOn;
    const darknessFogBoost =
      this.currentAct !== 'Lobby' && !hasActivePlayerLight && !this.stats.isGeneratorRestored
        ? 0.058
        : this.currentAct !== 'Lobby' && !hasActivePlayerLight
          ? 0.028
          : 0;

    if (this.activeChapterSession) {
      this.atmosphere.update(
        dt,
        this.scene,
        this.ambientLight,
        [],
        this.activeChapterSession.manifest.rooms,
        this.camera.position,
        darknessFogBoost
      );
    }
    if (this.currentAct !== 'Lobby' && this.ambientLight) {
      const targetAmbient = hasActivePlayerLight
        ? (this.stats.isGeneratorRestored ? 0.075 : 0.038)
        : (this.stats.isGeneratorRestored ? 0.048 : 0.018);
      this.ambientLight.intensity = THREE.MathUtils.damp(this.ambientLight.intensity, targetAmbient, 4.0, dt);
    }
    this.adaptiveAudio.updateThreatProximity(dt, this.stats.stalkerDistance, this.stats.sanity);

    this.grabImmunityTimer = Math.max(0, this.grabImmunityTimer - dt);

    // --- GRABBED STRUGGLE CAMERA SHAKE ---
    if (this.stats.isGrabbed) {
      this.stats.stalkerDistance = 1.2;
      this.stats.stalkerProximity = 1.0;
      this.stats.heartRateBpm = Math.round(THREE.MathUtils.damp(this.stats.heartRateBpm, 184, 6, dt));

      _grabLookPos.copy(this.stalker.group.position);
      _grabLookPos.y += 3.55;
      this.camera.lookAt(_grabLookPos);
      // Violent struggle tremor
      this.camera.rotation.z += (Math.random() - 0.5) * 0.07;
      this.camera.rotation.x += (Math.random() - 0.5) * 0.04;
      this.camera.rotation.y += (Math.random() - 0.5) * 0.04;
      if (this.stats.isFlashlightOn) {
        this.flashlight.position.copy(this.camera.position);
        this.camera.getWorldDirection(_rayDir);
        this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_rayDir, 10);
      }

      this.hudSyncTimer -= dt;
      if (this.hudSyncTimer <= 0) {
        this.hudSyncTimer = 0.08;
        this.notifyState();
      }
      return;
    }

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

      // Stalker stands ominous in the foyer doorway, breathing & swaying menacingly
      const lurkTime = performance.now() * 0.0021;
      this.stalker.group.position.set(Math.sin(lurkTime * 0.5) * 0.25, Math.sin(lurkTime * 1.4) * 0.04, 4.6);
      this.stalker.group.rotation.y = Math.sin(lurkTime * 0.8) * 0.14;
      this.stalker.group.rotation.z = Math.sin(lurkTime * 1.3) * 0.03;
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
    // Check creep zone bounds & forced crouch (#1, #2, #3)
    let inAnyCrawl = false;
    for (const zone of this.creepZones) {
      if (zone.box.containsPoint(this.camera.position)) {
        inAnyCrawl = true;
        this.stats.inCreep = true;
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
      this.stats.inCreep = false;
      this.stats.ceilingHeight = 3.5;
    }

    if (!this.stats.isHiding) {
      _forward.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      _side.set(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.yaw);
      _moveDir.set(0, 0, 0);

      if (polled.forward) _moveDir.add(_forward);
      if (polled.backward) _moveDir.sub(_forward);
      if (polled.right) _moveDir.add(_side);
      if (polled.left) _moveDir.sub(_side);

      const isMoving = _moveDir.lengthSq() > 0.001;
      let speed = this.isCrouching ? 1.8 : 3.6;

      // Perk: Tunnel Rat (+30% crouch & crawl speed) (#46)
      if (this.stats.equippedPerk === 'TunnelRat' && (this.isCrouching || this.stats.inCreep)) {
        speed *= 1.3;
      }

      if (isMoving) {
        _moveDir.normalize();

        // Sprint, Stamina & Noise via UpdateSystem
        const sysUpdate = this.updateSystem.updatePlayer({
          dt,
          input: {
            ...polled,
            sprint: this.isSprinting || polled.sprint,
            crouch: this.isCrouching || polled.crouch,
          },
          position: this.camera.position,
          yaw: this.yaw,
          stamina: this.stats.stamina,
          sanity: this.stats.sanity,
          battery: this.stats.battery,
          flashlightOn: this.stats.isFlashlightOn,
          isHiding: this.stats.isHiding,
          isInLitArea: false,
          nearestEnemyDistance: this.stats.stalkerDistance,
          exhaustionTimer: 0,
          collision: this.collisionSystem,
        });
        if (this.isSprinting && !this.isCrouching && !this.stats.inCreep && this.stats.stamina > 10) {
          speed = GameConfig.PLAYER.SPRINT_WALK_SPEED;
          this.stats.stamina = sysUpdate.stamina;
          this.emitNoise(this.camera.position, GameConfig.NOISE.SPRINT_RADIUS + 8, 92);
        } else {
          this.stats.stamina = sysUpdate.stamina;
          if (_moveDir.lengthSq() > 0.001 && sysUpdate.noiseRadius > 0) {
            this.emitNoise(this.camera.position, sysUpdate.noiseRadius, this.isCrouching ? 18 : 42);
          }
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
        const baseCamY = this.computeTargetCamY();
        this.camera.position.y = baseCamY + Math.sin(this.bobTimer) * 0.04;

        // Check Environmental Hazards (#8: Rot traps, flooded crypt walkway, mine methane gas)
        let inWaterNow = false;
        let inGasNow = false;
        for (const h of this.hazardZones) {
          if (
            this.camera.position.x >= h.minX &&
            this.camera.position.x <= h.maxX &&
            this.camera.position.z >= h.minZ &&
            this.camera.position.z <= h.maxZ &&
            (h.minY === undefined || this.camera.position.y >= h.minY) &&
            (h.maxY === undefined || this.camera.position.y <= h.maxY)
          ) {
            if (h.type === 'water') {
              inWaterNow = true;
              if (this.hazardCooldownTimer <= 0) {
                this.soundSynth.playWaterSplash();
                this.stalker.notifyNoise(this.camera.position, this.isCrouching ? 10 : 20, this.camera.position);
                this.acousticEngine.pushCaption('Water sloshing beneath your boots', undefined, 'warning');
                this.hazardCooldownTimer = 0.75;
              }
            } else if (h.type === 'gas') {
              inGasNow = true;
              if (!this.stats.isHoldingBreath) {
                this.stats.oxygen = Math.max(0, this.stats.oxygen - 28 * dt);
                this.stats.health = Math.max(0, this.stats.health - 12 * dt);
                if (this.hazardCooldownTimer <= 0) {
                  this.acousticEngine.playOxygenGasp();
                  this.acousticEngine.pushCaption('Toxic mine gas! Hold [Space] to hold breath', undefined, 'danger');
                  this.hazardCooldownTimer = 2.0;
                }
              }
            } else if (this.hazardCooldownTimer <= 0) {
              if (h.type === 'glass' && !this.isCrouching) {
                this.soundSynth.playGlassCrunch();
                this.stalker.notifyNoise(this.camera.position, 26, this.camera.position);
                this.acousticEngine.pushCaption('Broken glass crunches loud', undefined, 'warning');
                this.hazardCooldownTimer = 0.8;
              } else if (h.type === 'chains' && !this.isCrouching) {
                this.soundSynth.playChainRattle();
                this.stalker.notifyNoise(this.camera.position, 22, this.camera.position);
                this.hazardCooldownTimer = 0.9;
              } else if (h.type === 'centipedes') {
                this.soundSynth.playPipeClang();
                this.stalker.notifyNoise(this.camera.position, 20, this.camera.position);
                this.hazardCooldownTimer = 3.0;
              } else if (h.type === 'steam' && !this.stats.steamValveShut) {
                this.stats.health = Math.max(0, this.stats.health - 24 * dt);
                this.soundSynth.playPipeSteam();
                this.hazardCooldownTimer = 0.5;
              } else if (h.type === 'bonechime' && !this.isCrouching && !h.extraData?.disarmed) {
                this.soundSynth.playBoneChime();
                this.emitNoise(this.camera.position, 26, 72);
                this.hazardCooldownTimer = 1.5;
              }
            }
          }
        }
        this.stats.inFloodedWater = inWaterNow;
        this.stats.inGasPocket = inGasNow;
      } else {
        this.stats.stamina = Math.min(100, this.stats.stamina + 18 * dt);
        const baseCamY = this.computeTargetCamY();
        this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, baseCamY, 10, dt);
      }
    } else {
      // Tactile Peeking While Hiding: Hold [W] to lean out / crack door, [A]/[D] to peek left or right
      const hidePeek = this.hidingLeanCtrl.updateHidePeek({
        dt,
        isHiding: true,
        peekForward: polled.forward || polled.sprint,
        peekLeft: polled.left || polled.leanLeft,
        peekRight: polled.right || polled.leanRight,
      });
      this.stats.hidePeekAmount = Number(hidePeek.peekAmount.toFixed(3));
      this.stats.hidePeekSide = Number(hidePeek.peekSide.toFixed(3));

      if (hidePeek.peekAmount > 0.25 && this.hidePeekCreakArmed) {
        this.hidePeekCreakArmed = false;
        this.soundSynth.playWoodCreak();
      } else if (hidePeek.peekAmount < 0.08) {
        this.hidePeekCreakArmed = true;
      }

      const baseHideFov = this.stats.hidingStyle === 'slide-under' ? 64 : 58;
      this.targetFov = baseHideFov + hidePeek.fovBoost;

      _forward.set(0, 0, -1).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.hidingBaseYaw);
      _side.set(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), this.hidingBaseYaw);
      const peekX = _hideTargetPos.x + _forward.x * hidePeek.forwardOffset + _side.x * hidePeek.lateralOffset;
      const peekZ = _hideTargetPos.z + _forward.z * hidePeek.forwardOffset + _side.z * hidePeek.lateralOffset;

      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, peekX, 11, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _hideTargetPos.y, 11, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, peekZ, 11, dt);
    }

    // Lethal health check from any hazard or attack
    if (this.stats.health <= 0 && this.currentAct !== 'Lobby') {
      this.triggerGameOver();
      return;
    }

    // Smooth FOV contraction while hidden inside tight spaces
    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 9, dt);
      this.camera.updateProjectionMatrix();
    }

    // Sub-Floor Creak & Muffled Audio (#9) & Dust (#2)
    if (this.stats.inCreep && this.camera.position.y < -0.2) {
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
    if (this.keys['Space'] && (this.stats.isHiding || this.stats.inCreep)) {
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

    // Hand-Crank Emergency Dynamo (Capped at 30% reserve — find D-Cell Batteries for full beam)
    this.dynamoWarnCooldown = Math.max(0, this.dynamoWarnCooldown - dt);
    if (this.keys['KeyR'] && !this.stats.soloMutators.zippoOnly) {
      const emergencyCap = 30;
      if (this.stats.battery < emergencyCap) {
        this.stats.battery = Math.min(emergencyCap, this.stats.battery + 5.0 * dt);
        this.soundSynth.playDynamoCrank();
        const noiseRad = this.stats.equippedPerk === 'Eveready' ? 10 : 18;
        this.stalker.notifyNoise(this.camera.position, noiseRad, this.camera.position);
      } else if (this.dynamoWarnCooldown <= 0) {
        this.dynamoWarnCooldown = 2.0;
        if (this.onPromptChange) {
          this.onPromptChange('Emergency Dynamo Capped (30%) — Find D-Cell Batteries for Full Power', null);
        }
      }
    }

    // Zippo Lighter Position & Warm Flame Flicker (#37)
    if (this.stats.isZippoOn) {
      this.zippoLight.position.copy(this.camera.position);
      const t = performance.now() * 0.012;
      this.zippoLight.intensity = 2.55 + Math.sin(t) * 0.22 + Math.sin(t * 2.7) * 0.14;
    } else {
      this.zippoLight.intensity = 0;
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
    this.noiseSystem.update(dt);
    this.noiseSpikeDb = Math.max(0, this.noiseSpikeDb - 45 * dt);
    let decibels = 10;
    let currentNoiseRadius: number = GameConfig.NOISE.CROUCH_RADIUS;
    if (this.keys['KeyR']) {
      decibels = 60;
      currentNoiseRadius = GameConfig.NOISE.FLASHLIGHT_CLICK_RADIUS;
    } else if (this.isSprinting) {
      decibels = 92;
      currentNoiseRadius = GameConfig.NOISE.SPRINT_RADIUS;
    } else if (this.isCrouching) {
      decibels = 18;
      currentNoiseRadius = GameConfig.NOISE.CROUCH_RADIUS;
    } else if (_moveDir.lengthSq() > 0.001) {
      decibels = 42;
      currentNoiseRadius = GameConfig.NOISE.WALK_RADIUS;
    }
    this.stats.noiseLevelDb = Math.max(decibels, Math.round(this.noiseSpikeDb));
    const effectiveHearingRadius = NoiseSystem.getAttenuatedRadius(
      this.camera.position.y,
      this.stalker.group.position.y,
      Math.max(currentNoiseRadius, this.noiseSpikeDb / 2.5)
    );
    this.stats.monsterCanHear =
      this.camera.position.distanceTo(this.stalker.group.position) <= effectiveHearingRadius;

    // Camera Orientation (single YXZ Euler including damped lean roll — prevents XYZ gimbal flip glitch!)
    const euler = new THREE.Euler(this.pitch, this.yaw, this.cameraRoll, 'YXZ');
    this.camera.quaternion.setFromEuler(euler);

    // 4. Update Flashlight Alignment, Progressive Battery Dimming & Depletion
    this.flashlight.position.copy(this.camera.position);
    this.lanternBounceLight.position.copy(this.camera.position);
    this.camera.getWorldDirection(_rayDir);
    this.flashlightTarget.position.copy(this.camera.position).addScaledVector(_rayDir, 10);

    const drainRate = this.stats.equippedPerk === 'Eveready' ? 1.5 : 2.2;
    if (this.stats.isFlashlightOn) {
      this.stats.battery = Math.max(0, this.stats.battery - drainRate * dt);
      this.stats.soloChallenges.blackoutUsedBattery += drainRate * dt;

      if (this.stats.battery <= 0) {
        this.stats.isFlashlightOn = false;
        this.flashlight.visible = false;
        this.flashlight.intensity = 0;
        this.lanternBounceLight.intensity = 0;
        this.soundSynth.playFlashlightClick(false);
        if (this.onPromptChange) {
          this.onPromptChange('TOTAL DARKNESS — Battery Depleted (Find D-Cell Batteries or Hold [R])', null);
        }
      } else {
        const powerRatio = THREE.MathUtils.clamp(this.stats.battery / 100, 0, 1);
        // Strong warm beam when charged, continuous dimming as power drops
        let targetIntensity = 0.45 + Math.pow(powerRatio, 1.3) * 6.35;
        this.flashlight.distance = 10 + powerRatio * 26;
        this.flashlight.angle = (Math.PI / 7.5) + powerRatio * (Math.PI / 4.8 - Math.PI / 7.5);

        // Shift beam color from crisp tungsten/blue to dying amber filament below 35%
        const baseColor = this.stats.isBlueLantern ? _flashlightBlueColor : _flashlightBaseColor;
        if (powerRatio < 0.35) {
          const amberBlend = 1 - powerRatio / 0.35;
          _flashlightCurrentColor.copy(baseColor).lerp(_flashlightDyingColor, amberBlend * 0.72);
          this.flashlight.color.copy(_flashlightCurrentColor);
        } else {
          this.flashlight.color.copy(baseColor);
        }

        // Sputtering below 22%, critical strobe below 10%
        if (this.stats.battery < 10) {
          const roll = Math.random();
          if (roll < 0.42) targetIntensity *= 0.08;
          else if (roll < 0.72) targetIntensity *= 0.48;
        } else if (this.stats.battery < 22) {
          if (Math.random() < 0.24) targetIntensity *= 0.32;
        }

        this.flashlight.intensity = targetIntensity;
        this.lanternBounceLight.intensity = Math.min(0.6, targetIntensity * 0.085);
      }
    } else {
      this.lanternBounceLight.intensity = 0;
    }

    if (this.stats.battery <= 0) {
      this.stats.flashlightPowerState = 'Depleted';
    } else if (this.stats.battery < 22) {
      this.stats.flashlightPowerState = 'Critical';
    } else if (this.stats.battery < 55) {
      this.stats.flashlightPowerState = 'Dimming';
    } else {
      this.stats.flashlightPowerState = 'Full';
    }

    // 5. Sync 3D Spatial Audio Listener & Update Stalker Entity
    if (this.currentAct !== 'Lobby') {
      this.camera.getWorldDirection(_rayDir);
      _camUp.set(0, 1, 0).applyQuaternion(this.camera.quaternion);
      this.soundSynth.updateSpatialListener(
        this.camera.position.x,
        this.camera.position.y,
        this.camera.position.z,
        _rayDir.x,
        _rayDir.y,
        _rayDir.z,
        _camUp.x,
        _camUp.y,
        _camUp.z
      );

      const chapterNum: 1 | 2 | 3 =
        this.currentAct === 'Act2_Gothic' ? 2 : this.currentAct === 'Act3_AbyssalMine' ? 3 : 1;
      const prevStalkerState = this.stalker.state;
      this.stalker.update(
        dt,
        this.camera.position,
        this.stats.isHiding,
        this.stats.isFlashlightOn,
        _rayDir,
        () => this.handlePlayerCaught(),
        chapterNum,
        this.stats.isHoldingBreath,
        this.stats.isHiding && this.stats.hidePeekAmount > 0.35
      );
      if (prevStalkerState !== 'Chase' && this.stalker.state === 'Chase') {
        this.stats.runStats.timesSpotted++;
        this.phase12Director.pushTimelinePoint(
          this.camera.position.x,
          this.camera.position.z,
          this.stats.currentFloor,
          'spotted'
        );
        this.acousticEngine.pushCaption('The Stalker spotted you — RUN or HIDE!', undefined, 'danger');
      }
    }

    // 6. Update Biometrics (Sanity, Stress, Visual Glitches, Ghost Hallucinations, Heart Rate BPM & Proximity Radar)
    const distToStalker = this.camera.position.distanceTo(this.stalker.group.position);
    const sanityDrainMult =
      (this.stats.soloMutators.fragileSanity ? 1.65 : 1.0) *
      (this.stats.equippedPerk === 'IronNerves' ? 0.55 : 1.0);

    if (this.currentAct !== 'Lobby' && distToStalker < 25) {
      this.stats.sanity = Math.max(0, this.stats.sanity - 10.5 * sanityDrainMult * dt);
    } else if (this.stats.battery <= 0 || !this.stats.isFlashlightOn) {
      const darkRate = this.stats.isZippoOn ? 1.1 : 4.2;
      this.stats.sanity = Math.max(0, this.stats.sanity - darkRate * sanityDrainMult * dt);
    } else if (this.stats.battery < 22) {
      // Dying flickering flashlight fails to calm nerves
      this.stats.sanity = Math.max(0, this.stats.sanity - 1.4 * sanityDrainMult * dt);
    } else {
      this.stats.sanity = Math.min(100, this.stats.sanity + 3.8 * dt);
    }

    // Total sanity collapse in the dark causes cardiac panic damage (can be fatal!)
    if (this.currentAct !== 'Lobby' && this.stats.sanity <= 0.1) {
      this.stats.health = Math.max(0, this.stats.health - 2.8 * dt);
      if (!this.panicCaptionShown) {
        this.panicCaptionShown = true;
        this.acousticEngine.pushCaption('Your mind breaks in the dark — turn on a light or drink Laudanum!', undefined, 'danger');
      }
    } else if (this.stats.sanity > 15) {
      this.panicCaptionShown = false;
    }

    const proximityRadar = this.currentAct !== 'Lobby'
      ? Math.max(0, Math.min(1, (28 - distToStalker) / 25))
      : 0;
    this.stats.stalkerDistance = Math.round(distToStalker * 10) / 10;
    this.stats.stalkerProximity = proximityRadar;

    // Calculate dynamic Heart Rate BPM from Stalker proximity + player stress factors
    let targetBpm = this.stats.isWounded ? 76 : 64;
    if (this.currentAct !== 'Lobby') {
      targetBpm += proximityRadar * 92;
      if (this.stalker.state === 'Chase') targetBpm += 18;
      else if (this.stalker.state === 'Stalk' || this.stalker.state === 'SearchLastKnown') targetBpm += 10;
    }
    if (this.stats.sanity < 65) {
      targetBpm += ((65 - this.stats.sanity) / 65) * 44;
    }
    if (this.stats.isHoldingBreath && this.stats.oxygen < 60) {
      targetBpm += ((60 - this.stats.oxygen) / 60) * 18;
    }
    if (this.isSprinting) {
      targetBpm += 12;
    }
    targetBpm = Math.min(192, Math.max(62, targetBpm));
    this.stats.heartRateBpm = Math.round(THREE.MathUtils.damp(this.stats.heartRateBpm, targetBpm, 3.8, dt));

    // Normalized Stress Level (0..1) + Low Flashlight Battery Trigger Drive
    const sanityStress = THREE.MathUtils.clamp((100 - this.stats.sanity) / 85, 0, 1);
    const bpmStress = THREE.MathUtils.clamp((this.stats.heartRateBpm - 75) / 100, 0, 1);
    const batteryRatio = THREE.MathUtils.clamp(this.stats.battery / 100, 0, 1);
    const lowBatteryStress = batteryRatio < 0.35 ? (0.35 - batteryRatio) / 0.35 : 0;
    const stressLevel = THREE.MathUtils.clamp(
      sanityStress * 0.52 + bpmStress * 0.38 + proximityRadar * 0.25,
      0,
      1
    );
    this.stats.stressLevel = stressLevel;

    // Periodic Visual Glitch Bursts — strictly gated to genuine low sanity, critical battery, or imminent danger
    if (this.currentAct !== 'Lobby') {
      const inGlitchDanger = this.stats.sanity < 45 || this.stats.battery < 18 || proximityRadar > 0.78;
      const triggerDrive = inGlitchDanger
        ? THREE.MathUtils.clamp(stressLevel * 0.7 + lowBatteryStress * 0.55, 0, 1)
        : 0;
      if (this.glitchBurstTimer > 0) {
        this.glitchBurstTimer = Math.max(0, this.glitchBurstTimer - dt);
        this.stats.sanityGlitchIntensity = this.glitchBurstPeak * Math.min(1, this.glitchBurstTimer * 3.0);
      } else {
        this.stats.sanityGlitchIntensity = 0;
        if (inGlitchDanger) {
          this.glitchNextTimer -= dt * (0.75 + triggerDrive * 1.8);
          if (this.glitchNextTimer <= 0) {
            if (Math.random() <= 0.25 + triggerDrive * 0.55) {
              this.glitchBurstTimer = 0.22 + triggerDrive * 0.28;
              this.glitchBurstPeak = 0.16 + triggerDrive * 0.30;
              this.stats.sanityGlitchIntensity = this.glitchBurstPeak;
              this.soundSynth.playSanityGlitchSound(this.glitchBurstPeak);
            }
            this.glitchNextTimer = THREE.MathUtils.lerp(16.0, 5.5, triggerDrive) + Math.random() * 4.0;
          }
        } else {
          this.glitchNextTimer = Math.max(this.glitchNextTimer, 8.0);
        }
      }

      // 3D Ghost Hallucination Entities that vanish when approached
      this.camera.getWorldDirection(_rayDir);
      const ghostResult = this.ghostManager.update(
        dt,
        this.currentAct,
        this.camera.position,
        _rayDir,
        stressLevel,
        batteryRatio,
        this.stats.isFlashlightOn,
        this.stats.isHiding,
        this.wallColliders
      );
      this.stats.activeGhostCount = ghostResult.activeCount;

      if (ghostResult.spawnedPan !== null) {
        this.soundSynth.playGhostWhisper(ghostResult.spawnedPan);
      }
      if (ghostResult.vanishedOnApproachPan !== null) {
        // Approaching a phantom makes it dissolve into static shock
        this.soundSynth.playGhostVanish(ghostResult.vanishedOnApproachPan);
        this.soundSynth.playSanityGlitchSound(0.85);
        this.stats.sanity = Math.max(0, this.stats.sanity - 5);
        this.glitchBurstTimer = Math.max(this.glitchBurstTimer, 0.55);
        this.glitchBurstPeak = Math.max(this.glitchBurstPeak, 0.9);
        this.stats.sanityGlitchIntensity = this.glitchBurstPeak;
      }
      if (ghostResult.mimicDoorKnock) {
        this.soundSynth.playDoorCreak();
        this.acousticEngine.pushCaption('Hollow knocking behind a nearby door...', undefined, 'warning');
      }
    } else {
      this.stats.sanityGlitchIntensity = 0;
      this.stats.activeGhostCount = 0;
    }

    // 6b. Phase 11 Integrated Subsystems: HuntDirector, Floor Culling, Viewmodel, AcousticEngine, Decals, Lean, Holdout
    const nowSec = performance.now() / 1000;
    this.decalsSystem?.update(dt);
    this.toolsCtrl.updatePoweredSconces(dt, this.poweredSconces);

    if (this.currentAct === 'Act1_Appalachian') {
      const activeFloor = this.toolsCtrl.updateFloorCulling(this.camera.position.y, this.floorGroups);
      this.stats.currentFloor = activeFloor;
      this.actCtrl.recordFloorTime(this.stats, activeFloor, dt);

      // Track current Estate room for Blueprint Map & Stalker Heatmap (#2, #52)
      for (const rm of ESTATE_ROOMS) {
        if (
          rm.floor === activeFloor &&
          this.camera.position.x >= rm.minX &&
          this.camera.position.x <= rm.maxX &&
          this.camera.position.z >= rm.minZ &&
          this.camera.position.z <= rm.maxZ
        ) {
          this.stats.currentRoomId = rm.id;
          this.stats.currentRoomName = rm.name;
          if (!this.stats.visitedRooms.includes(rm.id)) {
            this.stats.visitedRooms.push(rm.id);
          }
          this.huntDirector.recordRoomPresence(rm.id, dt);
          break;
        }
      }
    }

    if (this.currentAct !== 'Lobby') {
      // Dynamic Hunt Director pacing (#1)
      const dirOut = this.huntDirector.tick({
        dt,
        stalkerDistance: distToStalker,
        playerStress: stressLevel,
        playerNoiseDb: this.stats.noiseLevelDb,
        isPlayerHiding: this.stats.isHiding,
        isRelentless: this.stats.soloMutators.relentlessStalker,
      });
      this.stats.directorPhase = dirOut.phase;
      this.stalker.setDirectorMultipliers(dirOut.patrolSpeedMultiplier, dirOut.aggressionMultiplier);

      // Soft line-of-sight detection meter (#6)
      const det = this.huntDirector.tickDetection({
        dt,
        hasLineOfSight: this.stalker.state === 'Chase' || (distToStalker < 14 && !this.stats.isHiding),
        distance: distToStalker,
        isCrouching: this.isCrouching,
        isFlashlightOn: this.stats.isFlashlightOn,
        isZippoOn: this.stats.isZippoOn,
        isHiding: this.stats.isHiding,
        bloodhoundPenalty: this.stats.equippedPerk === 'Bloodhound',
      });
      this.stats.detectionMeter = Math.round(det.meter);

      // Blood trail drops & Stalker tracking when wounded (#7)
      if (this.stats.isWounded) {
        this.bloodTrailTimer -= dt;
        if (this.bloodTrailTimer <= 0) {
          this.bloodTrailTimer = 2.8;
          this.decalsSystem?.dropBloodTrail(
            new THREE.Vector3(this.camera.position.x, this.camera.position.y - 1.65, this.camera.position.z),
            nowSec
          );
          const fresh = this.decalsSystem?.getLatestBloodTrail(nowSec);
          if (fresh) this.stalker.investigateBloodTrail(fresh);
        }
      }

      // Check thrown bottle glass shard footsteps (#34)
      if (this.decalsSystem?.isOnBottleShards(this.camera.position) && !this.isCrouching && this.hazardCooldownTimer <= 0) {
        this.hazardCooldownTimer = 1.4;
        this.soundSynth.playGlassCrunch();
        this.emitNoise(this.camera.position, 22, 68);
        this.acousticEngine.pushCaption('Shattered bottle glass crunches underfoot', undefined, 'warning');
      }

      // Interactive Door Bracing (#10) when holding interact near closed door while Stalker is close
      const nearClosedDoor =
        this.currentTargetObject?.type === 'Door' && !this.currentTargetObject.extraData?.isOpen;
      const brace = this.hidingLeanCtrl.tickDoorBrace({
        dt,
        holding: Boolean(nearClosedDoor && polled.interactHeld && distToStalker < 5.5),
        stamina: this.stats.stamina,
      });
      this.stats.isHoldingDoor = brace.active;
      this.stats.doorBraceProgress = brace.progress;
      if (brace.active) {
        this.stats.stamina = Math.max(0, this.stats.stamina - brace.staminaDrain);
        this.stalker.applyDoorBraceDelay(dt);
      }

      // Steam Valve tactile hold-to-turn progress (#32)
      if (this.currentTargetObject?.type === 'SteamValve' && !this.stats.steamValveShut) {
        const vRes = this.hidingLeanCtrl.tickSteamValve({
          dt,
          holdingInteract: polled.interactHeld,
          steadyHandsPerk: this.stats.equippedPerk === 'SteadyHands',
        });
        this.stats.valveTurnProgress = vRes.progress;
        if (vRes.noiseDb > 0) this.emitNoise(this.camera.position, 24, vRes.noiseDb);
        if (vRes.completed) {
          this.handleInteraction(false);
        }
      } else {
        this.stats.valveTurnProgress = 0;
      }

      // Oxygen gasp alert if oxygen drops to 0 while holding breath (#46)
      if (this.prevOxygen > 1 && this.stats.oxygen <= 0.5 && this.stats.isHoldingBreath) {
        this.acousticEngine.playOxygenGasp();
        this.emitNoise(this.camera.position, 18, 62);
      }
      this.prevOxygen = this.stats.oxygen;

      // Act III Surface Extraction Lift holdout tick (#28)
      if (this.stats.mineHoldoutActive) {
        const arrived = this.actCtrl.tickMineHoldout(this.stats, dt);
        if (arrived) {
          this.soundSynth.playBreakerClunk();
          this.acousticEngine.pushCaption('Surface Extraction Lift has arrived!', 'Ahead', 'info');
          if (this.onPromptChange) {
            this.onPromptChange('EXTRACTION LIFT READY! Activate Lift Switch [E] to Escape!', null);
          }
        }
      }

      // Creep Rage Tier 2+ Ambush (#3)
      if (this.stats.inCreep && this.stats.rageTier >= 2) {
        this.stalker.triggerCreepAmbush(this.camera.position);
      }

      // AcousticEngine update (reverb zone, overhead creaks, 3-stem music, tinnitus, radio floor static, captions)
      const pFloorIdx = StalkerEntity.getFloorIndex(this.camera.position.y);
      const sFloorIdx = StalkerEntity.getFloorIndex(this.stalker.group.position.y);
      const floorDelta = sFloorIdx - pFloorIdx;
      this.stats.stalkerSameFloor = floorDelta === 0 && distToStalker < 28;
      this.acousticEngine.setAcousticZone(
        this.stats.inCreep
          ? 'creep'
          : this.currentAct === 'Act2_Gothic'
          ? 'crypt'
          : this.currentAct === 'Act3_AbyssalMine'
          ? 'mine'
          : 'estate'
      );
      this.acousticEngine.update({
        dt,
        stalkerState: this.stalker.stateMachine.getState(),
        stalkerDistance: distToStalker,
        stalkerFloorDelta: floorDelta,
        stalkerPan: 0,
        isHoldingBreath: this.stats.isHoldingBreath,
        oxygenRatio: this.stats.oxygen / 100,
        inEstate: this.currentAct === 'Act1_Appalachian',
      });
      this.acousticEngine.setHidingInteriorMuffle(this.stats.isHiding); // #108
      this.acousticEngine.updateBatteryWhine(this.stats.battery, this.stats.isFlashlightOn); // #109

      // #103 Window & Attic Roof Rain Proximity Gain
      const nearWindow = Math.abs(this.camera.position.x) > 12.5 || this.stats.currentFloor === 'F3';
      const weatherSpec = Phase12DirectorAndHabits.getWeatherStage(this.stats.fusesCollected);
      this.stats.weatherStage = weatherSpec.stage;
      this.acousticEngine.setRainProximityGain(
        this.currentAct === 'Act1_Appalachian' && nearWindow ? weatherSpec.rainDensity : 0
      );

      // #101 Low-sanity binaural whisper pulse
      this.sanityWhisperTimer -= dt;
      if (this.sanityWhisperTimer <= 0) {
        this.sanityWhisperTimer = 8.5;
        this.acousticEngine.playBinauralSanityWhisper(this.stats.sanity);
      }

      // #105 Interactive Rotary Phone Eerie Callback once per Act I run
      if (this.currentAct === 'Act1_Appalachian' && !this.rotaryPhoneCallbackFired) {
        this.rotaryPhoneCallbackTimer -= dt;
        if (this.rotaryPhoneCallbackTimer <= 0) {
          this.rotaryPhoneCallbackFired = true;
          this.stats.rotaryPhoneRinging = true;
          this.acousticEngine.playRotaryPhoneRing();
          this.emitNoise(new THREE.Vector3(0, 1.2, -6), 22, 64);
        }
      }

      // #107 Act III Mine Timber Stress Groans
      if (this.currentAct === 'Act3_AbyssalMine') {
        this.mineTimberGroanTimer -= dt;
        if (this.mineTimberGroanTimer <= 0) {
          this.mineTimberGroanTimer = this.stats.mineHoldoutActive ? 5.5 : 15;
          this.acousticEngine.playMineTimberGroan(this.stats.mineHoldoutActive ? 1.0 : 0.6);
        }
        if (this.stats.mineHoldoutActive) {
          this.stalker.setMineHoldoutFlanking(true); // #66
        }
      }

      // #61, #62, #67, #69, #70, #113 Phase 12 Director & Habits
      this.camera.getWorldDirection(_rayDir);
      this.phase12Director.recordHabitTick(dt, this.stats.isHiding, this.isSprinting, this.stats.inCreep);
      this.phase12Director.recordBreadcrumb(dt, this.camera.position.x, this.camera.position.z, this.stats.currentFloor);
      this.stats.runTimeline = this.phase12Director.getTimeline();
      this.stats.dominantHabit = this.phase12Director.getAdaptiveCounter().dominantHabit;
      this.stats.stalkerInjuredTimer = Number(this.stalker.injuredLimpTimer.toFixed(1));
      this.stats.stalkerDoorListening = this.stalker.isDoorListening;

      this.phase12Director.updateLightSabotage(dt, this.stats.rageTier, this.stalker.group.position, this.scene, () => {
        this.soundSynth.playBreakerClunk();
        this.acousticEngine.pushCaption('Hallway lights tripped out by Stalker!', undefined, 'danger');
      });
      this.phase12Director.updateAcousticMimicry(dt, this.stats.sanity, this.stalker.group.position, (kind) => {
        if (kind === 'radio') this.soundSynth.playRadioMimic();
        else this.soundSynth.playBarricadeThud();
        this.acousticEngine.pushCaption(
          kind === 'radio' ? 'Distant static mimicking safe-house radio...' : 'Muffled knocking behind nearby wall...',
          undefined,
          'warning'
        );
      });
      this.phase12Director.updateMannequins(dt, this.camera.position, _rayDir, this.lightningLight.intensity > 0.5);
      const dop = this.phase12Director.updateDoppelganger(dt, this.camera.position, this.stats.currentFloor, _rayDir);
      this.stats.doppelgangerActive = dop.active;
      this.stats.doppelgangerFloor = dop.floor;
      if (dop.sanityDrain > 0) {
        this.stats.sanity = Math.max(0, this.stats.sanity - dop.sanityDrain);
      }

      // #71-#89 Phase 12 World Systems tick
      const worldRes = this.phase12World.update(
        dt,
        nowSec,
        this.camera.position,
        this.isSprinting,
        this.stalker.group.position,
        weatherSpec.rainDensity,
        Math.min(1, this.lightningLight.intensity / 4),
        {
          onClutterTipped: (pos) => {
            this.soundSynth.playBottleShatter();
            this.emitNoise(pos, 26, 70);
            this.acousticEngine.pushCaption('Knocked over wooden clutter — loud clatter!', undefined, 'warning');
          },
          onClockChime: () => {
            this.stats.clockMaskTimer = 10.0;
            this.acousticEngine.pushCaption('Grandfather clock chimes — footsteps masked 10s', undefined, 'info');
          },
          onGramophoneTick: (pos) => {
            this.stalker.notifyNoise(pos, 48, this.camera.position);
          },
        }
      );
      this.stats.gramophonePlaying = worldRes.gramophonePlaying;
      this.stats.clockMaskTimer = Math.max(0, this.stats.clockMaskTimer - dt);

      // #92 Kitchen Timer countdown
      this.stats.activeTimerCountdown = Number(
        this.phase12Tactical
          .updateKitchenTimer(
            dt,
            this.scene,
            () => this.acousticEngine.playTumblerClick(false),
            (pos) => {
              this.acousticEngine.playRotaryPhoneRing();
              this.emitNoise(pos, 52, 92);
              this.acousticEngine.pushCaption('Wind-up Kitchen Timer rings violently — Stalker drawn!', undefined, 'info');
            }
          )
          .toFixed(1)
      );

      // #93 Adrenaline Syringe Buff
      if (this.stats.adrenalineBuffTimer > 0) {
        this.stats.adrenalineBuffTimer = Math.max(0, this.stats.adrenalineBuffTimer - dt);
        this.stats.stamina = this.stats.maxStamina;
      }

      // #94 Bandage 2.5s Channeled Wrap
      const bRes = this.phase12Tactical.updateBandageChannel(dt, this.isSprinting);
      this.stats.bandageChannelProgress = Number(bRes.progress.toFixed(2));
      if (bRes.completed && this.stats.bandagesCount > 0) {
        this.stats.bandagesCount--;
        this.stats.isWounded = false;
        this.stats.health = Math.min(100, this.stats.health + 45);
        this.acousticEngine.pushCaption('Bandage wrap complete — bleeding stopped', undefined, 'info');
      } else if (bRes.cancelled) {
        this.acousticEngine.pushCaption('Bandage wrap cancelled by sprinting!', undefined, 'warning');
      }

      // #97 Inventory Weight Noise Penalty + #75 Lens Glare + #77 Mud Vignette
      this.stats.inventoryWeightDb = Phase12TacticalController.computeInventoryWeightDb({
        bottles: this.stats.throwableBottles,
        flares: this.stats.flaresCount,
        planks: this.stats.barricadePlanks,
        timers: this.stats.kitchenTimersCount,
      });
      if (this.stats.inFloodedWater && !this.stats.sumpPumpDrained) {
        this.stats.mudVignetteTimer = Math.min(3.5, this.stats.mudVignetteTimer + dt * 2.0);
      } else {
        this.stats.mudVignetteTimer = Math.max(0, this.stats.mudVignetteTimer - dt * 0.65);
      }
      this.stats.lensGlareIntensity =
        this.stats.isFlashlightOn && (this.stats.inFloodedWater || this.stats.flashlightBeamMode === 'tight')
          ? 0.42
          : 0.08;

      // Clear expired Co-op ping (#118)
      if (this.stats.activeCoopPing && Date.now() > this.stats.activeCoopPing.expiresAt) {
        this.stats.activeCoopPing = null;
      }

      // #116 WebGL FPS & Draw-Call Performance Monitor + Auto-Adaptive DPR
      if (this.renderer) {
        const perf = this.phase12Tactical.updatePerformanceMetrics(
          dt,
          this.renderer,
          this.settings.autoAdaptiveQuality && !this.isSoftwareGl
        );
        this.stats.perfFps = perf.fps;
        this.stats.perfDrawCalls = perf.drawCalls;
      }

      this.stats.soundCaptions = this.acousticEngine.getActiveCaptions();
    }

    // Corner Leaning (#38) & Hiding Peek Roll
    const lean = this.hidingLeanCtrl.updateLean({
      dt,
      leanLeft: polled.leanLeft,
      leanRight: polled.leanRight,
      isHiding: this.stats.isHiding,
    });
    this.stats.leanAmount = lean.leanAmount;
    if (!this.stats.isHiding) {
      this.stats.hidePeekAmount = 0;
      this.stats.hidePeekSide = 0;
    }
    if (!this.stats.isGrabbed && !this.isMenuCameraActive) {
      const targetRoll = this.stats.isHiding ? -this.stats.hidePeekSide * 0.14 : lean.rollRad;
      this.cameraRoll = THREE.MathUtils.damp(this.cameraRoll, targetRoll, 10, dt);
      const leanEuler = new THREE.Euler(this.pitch, this.yaw, this.cameraRoll, 'YXZ');
      this.camera.quaternion.setFromEuler(leanEuler);
    }

    // Update 3D First-Person Viewmodel (#11, #14, #20)
    const isColdZone =
      this.currentAct === 'Act2_Gothic' ||
      (this.currentAct === 'Act1_Appalachian' && this.camera.position.y < -1.5);
    this.viewmodel?.update({
      dt,
      time: nowSec,
      lookDeltaX: polled.lookDeltaX,
      lookDeltaY: polled.lookDeltaY,
      isMoving: polled.forward || polled.backward || polled.left || polled.right,
      isSprinting: this.isSprinting,
      isCrouching: this.isCrouching,
      isHiding: this.stats.isHiding,
      isFlashlightOn: this.stats.isFlashlightOn,
      isZippoOn: this.stats.isZippoOn,
      isBlueLantern: this.stats.isBlueLantern,
      batteryRatio,
      isColdZone,
      isHoldingBreath: this.stats.isHoldingBreath,
      qualityLow: this.isSoftwareGl || this.settings.quality === 'low',
    });

    this.soundSynth.updateSanityAudio(this.stats.sanity, distToStalker, dt);

    // 7. Raycasting for Contextual Prompt
    this.updateInteractionRaycast();

    // 8. Throttled Live HUD Telemetry Sync (~12.5 Hz)
    this.hudSyncTimer -= dt;
    if (this.hudSyncTimer <= 0) {
      this.hudSyncTimer = 0.08;
      this.notifyState();
    }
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
    if (
      this.stats.isGrabbed ||
      this.grabImmunityTimer > 0 ||
      this.currentAct === 'GameOver' ||
      this.currentAct === 'Victory'
    ) {
      return;
    }

    // Pull player out of hiding if caught peeking or gasping
    if (this.stats.isHiding) {
      this.stats.isHiding = false;
      this.stats.hidingSpotId = null;
      this.stats.hidingStyle = null;
      this.stats.hidingFurnitureName = null;
      this.stats.hidePeekAmount = 0;
      this.stats.hidePeekSide = 0;
      this.camera.position.copy(this.preHidePosition);
      this.targetFov = this.settings.fov || 70;
    }

    // Enter interactive Grab Struggle Minigame
    this.stats.isGrabbed = true;
    this.keys = {};
    this.isSprinting = false;
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);
    this.soundSynth.playJumpscareStinger();
    if (document.pointerLockElement) document.exitPointerLock();

    const minigamePool: GrabMinigameType[] = ['mash', 'skillcheck', 'sequence'];
    const selected = minigamePool[Math.floor(Math.random() * minigamePool.length)];

    if (this.onGrabStarted) {
      this.onGrabStarted(selected);
    }
    this.notifyState();
  }

  public playGrabStruggleFeedback(kind: 'hit' | 'miss' | 'progress') {
    if (kind === 'hit') {
      this.soundSynth.playPipeClang();
    } else if (kind === 'miss') {
      this.soundSynth.playLockedRattle();
    } else {
      this.soundSynth.playWoodCreak();
    }
  }

  public resolveGrabEscape(escaped: boolean, unharmed: boolean = false) {
    this.stats.isGrabbed = false;

    // Push player back from the Stalker using wall collision resolution
    const pushAwayFromStalker = (pushDist: number) => {
      _pushDir.subVectors(this.camera.position, this.stalker.group.position);
      _pushDir.y = 0;
      if (_pushDir.lengthSq() < 0.001) {
        _pushDir.set(0, 0, 1);
      } else {
        _pushDir.normalize();
      }
      const currentPos = this.camera.position.clone();
      const desiredPos = currentPos.clone().addScaledVector(_pushDir, pushDist);
      this.resolveCollisions(desiredPos, currentPos, 0.45);
      this.camera.position.x = desiredPos.x;
      this.camera.position.z = desiredPos.z;
      this.pitch = 0;
    };

    if (escaped) {
      const dmg = unharmed ? 0 : 15;
      if (dmg > 0) {
        this.stats.health = Math.max(0, this.stats.health - dmg);
        this.stats.runStats.damageTaken += dmg;
        if (this.stats.health <= 0) {
          this.triggerGameOver();
          return;
        }
      }

      this.soundSynth.playStalkerStunRecoil();
      this.stalker.stun(4.5);
      pushAwayFromStalker(5.5);

      this.stats.sanity = Math.max(0, this.stats.sanity - (unharmed ? 4 : 12));
      this.grabImmunityTimer = 2.4;

      if (this.onPromptChange) {
        this.onPromptChange(
          unharmed
            ? 'FLASH COUNTER! Stalker Blinded — RUN!'
            : `BROKE FREE! (-15 HP · ${Math.round(this.stats.health)} HP left) — RUN!`,
          null
        );
      }
      this.notifyState();
      return;
    }

    // Lost the grab struggle: Stalker mauls you for 50 HP — kills you if HP hits 0!
    const lossDamage = 50;
    this.stats.health = Math.max(0, this.stats.health - lossDamage);
    this.stats.runStats.damageTaken += lossDamage;
    this.stats.isWounded = true;
    this.stats.sanity = Math.max(0, this.stats.sanity - 24);
    this.soundSynth.playJumpscareStinger();

    if (this.stats.health <= 0) {
      this.triggerGameOver();
      return;
    }

    // Survive the mauling badly wounded — brief recoil so you can desperately sprint or hide
    this.stalker.stun(3.0);
    pushAwayFromStalker(5.8);
    this.grabImmunityTimer = 2.5;
    if (this.onPromptChange) {
      this.onPromptChange(
        `MAULED! -50 HP (${Math.round(this.stats.health)} HP left) — RUN OR HIDE!`,
        null
      );
    }
    this.notifyState();
  }

  private triggerGameOver() {
    this.stats.isGrabbed = false;
    this.currentAct = 'GameOver';
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);
    if (document.pointerLockElement) document.exitPointerLock();
    this.soundSynth.playJumpscareStinger();
    const elapsedSec = (Date.now() - (this.stats.runStats.startTime || Date.now())) / 1000;
    this.stats.runStats.completionTime = Math.round(elapsedSec);
    this.stats.runStats.finalRank = 'C';
    if (this.onJumpscare) this.onJumpscare();
    this.notifyState();
  }

  private notifyState() {
    if (this.activeChapterSession) {
      this.stats.activeQuests = this.activeChapterSession.puzzles.getAllSteps().map((s) => ({
        id: s.id,
        label: s.label,
        optional: s.optional,
        completed: s.completed,
      }));
    }
    if (this.onStateChange) {
      this.onStateChange({ ...this.stats }, this.currentAct);
    }
  }

  public restartGame() {
    this.stats = { ...INITIAL_GAME_STATE };
    this.currentAct = 'Lobby';
    this.isMenuCameraActive = true;
    this.grabImmunityTimer = 0;
    this.camera.position.set(0, 2.2, 21);
    this.yaw = 0;
    this.pitch = 0;
    this.scene.fog = new THREE.FogExp2(0x030406, 0.055);
    this.scene.environmentIntensity = 0.08;
    if (this.moonLight) this.moonLight.intensity = 0.35;
    if (this.ambientLight) this.ambientLight.intensity = 0.16;
    this.flashlight.visible = false;
    this.flashlight.intensity = 6.8;
    this.flashlight.distance = 34;
    this.flashlight.angle = Math.PI / 4.8;
    this.flashlight.color.setHex(0xffecd1);
    this.lanternBounceLight.intensity = 0;
    this.zippoLight.intensity = 0;
    this.panicCaptionShown = false;
    this.stalker.group.position.set(0, 0, 4.5);
    this.stalker.group.rotation.y = 0;
    this.stalker.state = 'Patrol';
    this.stalker.stage = 1;
    this.stalker.stageTimer = 0;
    this.stalker.setRageTier(0);
    this.isCrouching = false;
    this.hidingBaseYaw = 0;
    this.targetFov = 70;
    if (this.camera.fov !== 70) {
      this.camera.fov = 70;
      this.camera.updateProjectionMatrix();
    }
    this.glitchBurstTimer = 0;
    this.glitchBurstPeak = 0;
    this.glitchNextTimer = 9.0;
    this.ghostManager.clearAll();
    this.soundSynth.setSinkRunning(false);
    this.soundSynth.setTVStatic(false);
    this.soundSynth.updateHuntRadioBed(false, 0, 0);
    this.soundSynth.updateWhisperProximity(false, 0, 0, 0, 0);
    this.scratchActiveTimer = 0;
    this.dustActiveTimer = 0;
    this.hairActiveTimer = 0;
    this.flashActiveTimer = 0;
    this.phase12World.dispose(this.scene);
    this.phase12Director.disposeDoppelganger(this.scene);
    this.phase12Director.reset();
    this.phase12Tactical.dispose(this.scene);
    this.notifyState();
  }

  public dispose() {
    this.isDisposed = true;
    cancelAnimationFrame(this.animationFrameId);
    if (this.softwareTimerId) clearTimeout(this.softwareTimerId);
    window.removeEventListener('resize', this.onResize);
    this.inputSystem.detach();
    this.phase12World.dispose(this.scene);
    this.phase12Director.disposeDoppelganger(this.scene);
    this.phase12Tactical.dispose(this.scene);
    this.renderSystem?.dispose();
    this.ghostManager?.dispose();
    this.viewmodel?.dispose();
    this.soundSynth.dispose();
    if (this.filmGrainPass) this.filmGrainPass.dispose();
    if (this.filmDegradationPass) this.filmDegradationPass.dispose();
    if (this.composer) this.composer.dispose();
    this.renderer.dispose();
  }
}
