/**
 * Phase12WorldSystems.ts
 * Implements 3D shaders, physics props, and interactive world upgrades:
 * - #71 Real-Time Planar Rain Streaks on Estate Windows (ShaderMaterial)
 * - #72 Dynamic Wall Mold & Grime Baseboard Gradients
 * - #73 Flickering Candle & Oil Lamp Heat Shimmer & Embers
 * - #76 Volumetric Shaft Fog in Act III Coal Mines
 * - #78 3D Animated Door Latches & Padlock Shackle Pop
 * - #79 Physically Swaying Hanging Chains & Lamp Fixtures
 * - #81 Interactive Gramophone & Vinyl Records
 * - #82 Breakable Planked Shortcut Walls (Bolt Cutters)
 * - #83 Working Synchronized Grandfather Clocks (Chime Footstep Masking)
 * - #84 Environmental Polaroid Clue Photos
 * - #85 Interactive Basement Sump Pump (drains flooded corridors)
 * - #86 Safe House 3D Trophy & Evidence Corkboard
 * - #87 Secret F3 Attic Crawlspace Stash Room
 * - #88 Interactive Pushable Coal Carts on Act III Mine Tracks
 * - #89 Destructible Clutter Props (Chairs/Crates/Cans) with Clatter Physics
 * - #96 Locked Medicine Cabinets (triggers LockpickModal minigame)
 */
import * as THREE from 'three';
import { LevelAct } from '../systems/GameState';
import { ESTATE_FLOOR_Y } from './EstateLayout';
import { InteractiveObject } from './LevelBuilder';
import { RunDossierRecord } from '../systems/SettingsStore';

interface SwayingFixture {
  pivot: THREE.Group;
  angleX: number;
  angleZ: number;
  velX: number;
  velZ: number;
  phase: number;
}

interface ClutterProp {
  mesh: THREE.Mesh;
  tipped: boolean;
  tipProgress: number;
  tipAxis: THREE.Vector3;
  basePos: THREE.Vector3;
}

interface CoalCartState {
  obj: InteractiveObject;
  group: THREE.Group;
  pushed: boolean;
  targetZ: number;
  rolling: boolean;
}

interface DoorLatchState {
  doorId: string;
  handleMesh: THREE.Mesh;
  animTimer: number;
}

export class Phase12WorldSystems {
  private rootGroup: THREE.Group | null = null;
  private rainWindowUniforms: { uTime: { value: number }; uLightning: { value: number }; uIntensity: { value: number } }[] = [];
  private shimmerMeshes: THREE.Mesh[] = [];
  private mineFogPlanes: THREE.Mesh[] = [];
  private swayingFixtures: SwayingFixture[] = [];
  private clutterProps: ClutterProp[] = [];
  private coalCarts: CoalCartState[] = [];
  private doorLatches: DoorLatchState[] = [];
  private clockPendulums: THREE.Object3D[] = [];
  private clockMinuteHands: THREE.Object3D[] = [];
  private padlockShackleMesh: THREE.Mesh | null = null;
  private padlockPopProgress = -1;
  private gramophoneTurntable: THREE.Object3D | null = null;
  private gramophonePlaying = false;
  private gramophoneTimer = 0;
  private lastChimeBucket = -1;

  public dispose(scene: THREE.Scene): void {
    if (this.rootGroup) {
      scene.remove(this.rootGroup);
      this.rootGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mat) => mat.dispose());
          else m.material.dispose();
        }
      });
      this.rootGroup = null;
    }
    this.rainWindowUniforms = [];
    this.shimmerMeshes = [];
    this.mineFogPlanes = [];
    this.swayingFixtures = [];
    this.clutterProps = [];
    this.coalCarts = [];
    this.doorLatches = [];
    this.clockPendulums = [];
    this.clockMinuteHands = [];
    this.padlockShackleMesh = null;
    this.padlockPopProgress = -1;
    this.gramophoneTurntable = null;
    this.gramophonePlaying = false;
    this.gramophoneTimer = 0;
  }

  public populateForAct(
    scene: THREE.Scene,
    act: LevelAct,
    interactiveObjects: InteractiveObject[],
    dossier: RunDossierRecord | null
  ): void {
    this.dispose(scene);
    // Prune any dynamic Phase 12 interactives from prior runs/acts so IDs never duplicate
    const prevLen = interactiveObjects.length;
    for (let i = prevLen - 1; i >= 0; i--) {
      if (interactiveObjects[i].extraData?.phase12Dynamic) {
        interactiveObjects.splice(i, 1);
      }
    }
    const startIdx = interactiveObjects.length;

    const root = new THREE.Group();
    root.name = 'Phase12WorldGroup';
    scene.add(root);
    this.rootGroup = root;

    // #78 Attach 3D animated brass door handles to all existing Door interactives
    this.attachAnimatedDoorHandles(interactiveObjects);

    if (act === 'Lobby') {
      this.buildEvidenceCorkboard(root, interactiveObjects, dossier);
      this.spawnHeatShimmer(root, new THREE.Vector3(0, 1.5, -2.5));
      this.spawnSwayingFixture(root, new THREE.Vector3(0, 3.6, -2), 'lamp');
      for (let i = startIdx; i < interactiveObjects.length; i++) {
        interactiveObjects[i].extraData = { ...(interactiveObjects[i].extraData ?? {}), phase12Dynamic: true };
      }
      return;
    }

    if (act === 'Act1_Appalachian') {
      this.buildRainWindowStreaks(root);
      this.buildMoldDecals(root, [
        new THREE.Vector3(-12, ESTATE_FLOOR_Y.B1 + 0.55, -10),
        new THREE.Vector3(10, ESTATE_FLOOR_Y.B1 + 0.55, -14),
        new THREE.Vector3(-8, ESTATE_FLOOR_Y.GF + 0.5, -16),
        new THREE.Vector3(11, ESTATE_FLOOR_Y.F1 + 0.5, -8),
      ]);
      this.spawnHeatShimmer(root, new THREE.Vector3(0, ESTATE_FLOOR_Y.GF + 1.4, -3));
      this.spawnHeatShimmer(root, new THREE.Vector3(-10, ESTATE_FLOOR_Y.F1 + 1.3, -10));

      // #79 Swaying hanging bulbs & basement chains
      this.spawnSwayingFixture(root, new THREE.Vector3(0, ESTATE_FLOOR_Y.GF + 3.8, -6), 'lamp');
      this.spawnSwayingFixture(root, new THREE.Vector3(-4, ESTATE_FLOOR_Y.B1 + 3.4, -10), 'chain');
      this.spawnSwayingFixture(root, new THREE.Vector3(4, ESTATE_FLOOR_Y.B1 + 3.4, -14), 'chain');
      this.spawnSwayingFixture(root, new THREE.Vector3(0, ESTATE_FLOOR_Y.F2 + 3.7, -8), 'lamp');

      // #81 Gramophone (F1 Parlor) & Vinyl Record Pickup (F2 Bedroom)
      this.buildGramophoneAndVinyl(root, interactiveObjects);

      // #82 Breakable Planked Shortcut Wall (F1 to Side Hall)
      this.buildBreakableWall(root, interactiveObjects, new THREE.Vector3(6.5, ESTATE_FLOOR_Y.F1 + 1.5, -12));

      // #83 Synchronized Grandfather Clock (GF Grand Foyer)
      this.buildGrandfatherClock(root, interactiveObjects, new THREE.Vector3(-4.2, ESTATE_FLOOR_Y.GF, -2.2));

      // #84 Environmental Polaroid Clue Photos
      this.buildCluePolaroid(
        root,
        interactiveObjects,
        'clue_photo_fuses',
        new THREE.Vector3(3.4, ESTATE_FLOOR_Y.GF + 1.55, -1.8),
        'Polaroid Clue: Breaker & Fuses',
        'Scrawled on the white Polaroid border: "Fuse #2 sits by the B1 Boiler. Watch the flooded sump corridor."'
      );
      this.buildCluePolaroid(
        root,
        interactiveObjects,
        'clue_photo_attic',
        new THREE.Vector3(-3.5, ESTATE_FLOOR_Y.F2 + 1.55, -11.5),
        'Polaroid Clue: F3 Rafter Stash',
        'A flash photo of the Attic Crawlspace beams: "Crawl behind the east rafters on F3 for spare bulbs and Tape #4."'
      );

      // #85 Interactive Basement Sump Pump (B1)
      this.buildSumpPump(root, interactiveObjects, new THREE.Vector3(-9.5, ESTATE_FLOOR_Y.B1 + 0.85, -12.5));

      // #87 Secret F3 Attic Crawlspace Stash Room Supplies
      this.buildAtticStashSupplies(root, interactiveObjects);

      // #96 Locked Medicine Cabinet (F1 Bathroom / Utility)
      this.buildLockedMedicineCabinet(root, interactiveObjects, new THREE.Vector3(8.2, ESTATE_FLOOR_Y.F1 + 1.45, -6.2));

      // #89 Destructible Clutter Props (Chairs, Crates, Tin Cans)
      this.spawnClutter(root, new THREE.Vector3(2.8, ESTATE_FLOOR_Y.GF, -7.2));
      this.spawnClutter(root, new THREE.Vector3(-3.6, ESTATE_FLOOR_Y.GF, -11.4));
      this.spawnClutter(root, new THREE.Vector3(4.2, ESTATE_FLOOR_Y.F1, -9.5));
      this.spawnClutter(root, new THREE.Vector3(-5.1, ESTATE_FLOOR_Y.B1, -9.0));

      // #78 Padlock Shackle Prop near cellar hatch
      this.buildPadlockShackle(root, new THREE.Vector3(0.4, ESTATE_FLOOR_Y.GF + 1.2, -17.5));
    } else if (act === 'Act2_Gothic') {
      this.buildMoldDecals(root, [
        new THREE.Vector3(-6, 0.55, -8),
        new THREE.Vector3(6, 0.55, -16),
        new THREE.Vector3(0, 0.55, -24),
      ]);
      this.spawnHeatShimmer(root, new THREE.Vector3(-5, 1.4, -10));
      this.spawnHeatShimmer(root, new THREE.Vector3(5, 1.4, -18));
      this.spawnSwayingFixture(root, new THREE.Vector3(0, 4.2, -12), 'chain');
      this.spawnSwayingFixture(root, new THREE.Vector3(0, 4.2, -22), 'chain');
      this.buildSumpPump(root, interactiveObjects, new THREE.Vector3(-7.5, 0.85, -14));
      this.buildLockedMedicineCabinet(root, interactiveObjects, new THREE.Vector3(7.2, 1.4, -12));
      this.spawnClutter(root, new THREE.Vector3(-3, 0, -14));
      this.spawnClutter(root, new THREE.Vector3(3.5, 0, -20));
    } else if (act === 'Act3_AbyssalMine') {
      // #76 Volumetric Shaft Fog Layers in Coal Mine
      this.buildVolumetricMineFog(root);
      this.spawnSwayingFixture(root, new THREE.Vector3(0, 3.8, -10), 'chain');
      this.spawnSwayingFixture(root, new THREE.Vector3(-6, 3.8, -20), 'lamp');
      this.spawnSwayingFixture(root, new THREE.Vector3(6, 3.8, -24), 'chain');
      // #88 Pushable Coal Carts on Mine Rails
      this.buildMineCoalCart(root, interactiveObjects, 'coal_cart_west', new THREE.Vector3(-5.5, 0, -10), -22);
      this.buildMineCoalCart(root, interactiveObjects, 'coal_cart_east', new THREE.Vector3(5.5, 0, -16), -28);
      this.buildBreakableWall(root, interactiveObjects, new THREE.Vector3(0, 1.5, -18));
      this.spawnClutter(root, new THREE.Vector3(-2.5, 0, -12));
      this.spawnClutter(root, new THREE.Vector3(3.2, 0, -22));
    }

    for (let i = startIdx; i < interactiveObjects.length; i++) {
      interactiveObjects[i].extraData = { ...(interactiveObjects[i].extraData ?? {}), phase12Dynamic: true };
    }
  }

  // #71 Real-Time Planar Rain Streaks Shader on Exterior Windows
  private buildRainWindowStreaks(root: THREE.Group): void {
    const windowPositions = [
      new THREE.Vector3(-15.5, ESTATE_FLOOR_Y.GF + 2.0, -6),
      new THREE.Vector3(15.5, ESTATE_FLOOR_Y.GF + 2.0, -6),
      new THREE.Vector3(-15.5, ESTATE_FLOOR_Y.F1 + 2.0, -10),
      new THREE.Vector3(15.5, ESTATE_FLOOR_Y.F1 + 2.0, -10),
      new THREE.Vector3(-15.5, ESTATE_FLOOR_Y.F2 + 2.0, -8),
    ];

    const vShader = `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `;
    const fShader = `
      uniform float uTime;
      uniform float uLightning;
      uniform float uIntensity;
      varying vec2 vUv;
      float hash(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float cols = 14.0;
        float colId = floor(vUv.x * cols);
        float speed = 0.45 + hash(colId) * 0.75;
        float dropY = fract(vUv.y + uTime * speed + hash(colId * 13.7));
        float streak = smoothstep(0.18, 0.0, abs(fract(vUv.x * cols) - 0.5)) * smoothstep(0.0, 0.35, dropY) * smoothstep(1.0, 0.55, dropY);
        float alpha = clamp(streak * (0.35 + uIntensity * 0.45) + uLightning * 0.35, 0.0, 0.85);
        vec3 col = mix(vec3(0.42, 0.52, 0.62), vec3(0.85, 0.92, 1.0), uLightning);
        gl_FragColor = vec4(col, alpha);
      }
    `;

    for (const pos of windowPositions) {
      const uniforms = {
        uTime: { value: 0 },
        uLightning: { value: 0 },
        uIntensity: { value: 0.6 },
      };
      this.rainWindowUniforms.push(uniforms);
      const mat = new THREE.ShaderMaterial({
        uniforms,
        vertexShader: vShader,
        fragmentShader: fShader,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 2.2), mat);
      pane.position.copy(pos);
      pane.rotation.y = pos.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(pane);
    }
  }

  // #72 Dynamic Wall Mold & Grime Baseboard Planes
  private buildMoldDecals(root: THREE.Group, positions: THREE.Vector3[]): void {
    const mat = new THREE.MeshStandardMaterial({
      color: 0x1a2117,
      roughness: 0.98,
      metalness: 0.02,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
    });
    for (const p of positions) {
      const patch = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 1.1), mat.clone());
      patch.position.copy(p);
      patch.rotation.y = p.x < 0 ? Math.PI / 2 : -Math.PI / 2;
      root.add(patch);
    }
  }

  // #73 Flickering Candle & Oil Lamp Heat Shimmer
  private spawnHeatShimmer(root: THREE.Group, pos: THREE.Vector3): void {
    const shimmerMat = new THREE.MeshBasicMaterial({
      color: 0xffb35c,
      transparent: true,
      opacity: 0.22,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.85, 8, 1, true), shimmerMat);
    cone.position.copy(pos);
    root.add(cone);
    this.shimmerMeshes.push(cone);
  }

  // #76 Volumetric Shaft Fog in Act III Coal Mines
  private buildVolumetricMineFog(root: THREE.Group): void {
    const fogMat = new THREE.MeshBasicMaterial({
      color: 0x29333d,
      transparent: true,
      opacity: 0.16,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 6; i++) {
      const layer = new THREE.Mesh(new THREE.PlaneGeometry(24, 18), fogMat.clone());
      layer.rotation.x = -Math.PI / 2;
      layer.position.set(0, 0.35 + i * 0.28, -8 - i * 4.5);
      root.add(layer);
      this.mineFogPlanes.push(layer);
    }
  }

  // #78 Attach 3D Animated Door Handles & Padlock Shackle
  private attachAnimatedDoorHandles(interactiveObjects: InteractiveObject[]): void {
    const handleMat = new THREE.MeshStandardMaterial({ color: 0xb68d40, roughness: 0.35, metalness: 0.85 });
    for (const obj of interactiveObjects) {
      if (obj.type !== 'Door') continue;
      const existing = obj.mesh.getObjectByName('Phase12DoorHandle') as THREE.Mesh | undefined;
      if (existing) {
        this.doorLatches.push({ doorId: obj.id, handleMesh: existing, animTimer: 0 });
        continue;
      }
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.08), handleMat);
      handle.name = 'Phase12DoorHandle';
      handle.position.set(0.32, 0.0, 0.08);
      obj.mesh.add(handle);
      this.doorLatches.push({ doorId: obj.id, handleMesh: handle, animTimer: 0 });
    }
  }

  private buildPadlockShackle(root: THREE.Group, pos: THREE.Vector3): void {
    const mat = new THREE.MeshStandardMaterial({ color: 0x8e867c, roughness: 0.4, metalness: 0.85 });
    const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.025, 8, 12, Math.PI), mat);
    shackle.position.copy(pos);
    root.add(shackle);
    this.padlockShackleMesh = shackle;
  }

  public triggerDoorLatchAnimation(doorId: string): void {
    const entry = this.doorLatches.find((d) => d.doorId === doorId);
    if (entry) entry.animTimer = 0.45;
  }

  public triggerPadlockPopAnimation(): void {
    this.padlockPopProgress = 0;
  }

  // #79 Physically Swaying Hanging Chains & Lamp Fixtures
  private spawnSwayingFixture(root: THREE.Group, anchorPos: THREE.Vector3, kind: 'chain' | 'lamp'): void {
    const pivot = new THREE.Group();
    pivot.position.copy(anchorPos);

    const cordMat = new THREE.MeshStandardMaterial({ color: 0x2c2927, roughness: 0.7, metalness: 0.6 });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.35, 6), cordMat);
    rod.position.y = -0.68;
    pivot.add(rod);

    if (kind === 'lamp') {
      const shade = new THREE.Mesh(
        new THREE.ConeGeometry(0.26, 0.2, 8, 1, true),
        new THREE.MeshStandardMaterial({ color: 0x1c2520, roughness: 0.5, metalness: 0.7, side: THREE.DoubleSide })
      );
      shade.position.y = -1.35;
      pivot.add(shade);
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 6, 6),
        new THREE.MeshBasicMaterial({ color: 0xffd584 })
      );
      bulb.position.y = -1.42;
      pivot.add(bulb);
    } else {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 6, 10, Math.PI * 1.4), cordMat);
      hook.position.y = -1.42;
      pivot.add(hook);
    }

    root.add(pivot);
    this.swayingFixtures.push({
      pivot,
      angleX: 0,
      angleZ: 0,
      velX: 0,
      velZ: 0,
      phase: Math.random() * Math.PI * 2,
    });
  }

  // #81 Interactive Gramophone & Vinyl Record
  private buildGramophoneAndVinyl(root: THREE.Group, interactives: InteractiveObject[]): void {
    const gPos = new THREE.Vector3(-7.8, ESTATE_FLOOR_Y.F1 + 0.85, -8.5);
    const group = new THREE.Group();
    group.position.copy(gPos);

    const base = new THREE.Mesh(
      new THREE.BoxGeometry(0.55, 0.25, 0.55),
      new THREE.MeshStandardMaterial({ color: 0x4b2a19, roughness: 0.75 })
    );
    group.add(base);

    const platter = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.35 })
    );
    platter.position.y = 0.15;
    group.add(platter);
    this.gramophoneTurntable = platter;

    const horn = new THREE.Mesh(
      new THREE.ConeGeometry(0.24, 0.48, 12, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xc2983b, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide })
    );
    horn.position.set(0, 0.42, -0.08);
    horn.rotation.x = 0.85;
    group.add(horn);

    root.add(group);
    interactives.push({
      id: 'act1_gramophone',
      name: '1974 Appalachian Gramophone',
      type: 'Gramophone',
      position: gPos.clone(),
      mesh: group,
      promptText: '[E] Play Vinyl Record on Gramophone (Lures Stalker)',
      extraData: { playing: false },
    });

    // Vinyl Record pickup on F2
    const vPos = new THREE.Vector3(6.5, ESTATE_FLOOR_Y.F2 + 0.9, -9.2);
    const vinyl = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.02, 16),
      new THREE.MeshStandardMaterial({ color: 0x18151c, roughness: 0.25, metalness: 0.4 })
    );
    vinyl.position.copy(vPos);
    root.add(vinyl);
    interactives.push({
      id: 'pickup_vinyl_record',
      name: 'Appalachian Hymn 78rpm Vinyl',
      type: 'ItemPickup',
      position: vPos.clone(),
      mesh: vinyl,
      promptText: '[E] Pick up 78rpm Vinyl Record',
      extraData: { itemType: 'VinylRecord', pickedUp: false },
    });
  }

  public startGramophonePlayback(): void {
    this.gramophonePlaying = true;
    this.gramophoneTimer = 24.0;
  }

  // #82 Breakable Planked Shortcut Wall
  private buildBreakableWall(root: THREE.Group, interactives: InteractiveObject[], pos: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const mat = new THREE.MeshStandardMaterial({ color: 0x5c3c24, roughness: 0.9 });
    for (let i = -1; i <= 1; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.24, 0.08), mat);
      plank.position.set(0, i * 0.55, 0);
      plank.rotation.z = i * 0.08;
      group.add(plank);
    }
    root.add(group);
    interactives.push({
      id: `breakable_wall_${Math.round(pos.x)}_${Math.round(pos.y)}`,
      name: 'Cracked Planked Shortcut Wall',
      type: 'BreakableWall',
      position: pos.clone(),
      mesh: group,
      promptText: '[E] Pry Open Planked Shortcut (Requires Bolt Cutters)',
      extraData: { broken: false },
    });
  }

  // #83 Synchronized Grandfather Clock
  private buildGrandfatherClock(root: THREE.Group, interactives: InteractiveObject[], pos: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2214, roughness: 0.78 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd4a942, roughness: 0.35, metalness: 0.85 });

    const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.8, 2.5, 0.45), woodMat);
    cabinet.position.y = 1.25;
    group.add(cabinet);

    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.28, 16), new THREE.MeshStandardMaterial({ color: 0xe6dac1, roughness: 0.6 }));
    dial.position.set(0, 2.05, 0.24);
    group.add(dial);

    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.2, 0.02), new THREE.MeshBasicMaterial({ color: 0x111111 }));
    hand.position.set(0, 2.05, 0.26);
    group.add(hand);
    this.clockMinuteHands.push(hand);

    const pend = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), brassMat);
    pend.rotation.x = Math.PI / 2;
    pend.position.set(0, 1.05, 0.24);
    group.add(pend);
    this.clockPendulums.push(pend);

    root.add(group);
    interactives.push({
      id: 'gf_grandfather_clock',
      name: '1922 Blackwood Grandfather Clock',
      type: 'GrandfatherClock',
      position: pos.clone().add(new THREE.Vector3(0, 1.2, 0)),
      mesh: group,
      promptText: '[E] Strike Grandfather Clock Chime (Masks footsteps 10s)',
      extraData: { cooldown: 0 },
    });
  }

  // #84 Environmental Polaroid Clue Photos
  private buildCluePolaroid(
    root: THREE.Group,
    interactives: InteractiveObject[],
    id: string,
    pos: THREE.Vector3,
    title: string,
    body: string
  ): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const frame = new THREE.Mesh(
      new THREE.PlaneGeometry(0.32, 0.38),
      new THREE.MeshStandardMaterial({ color: 0xf0ead6, roughness: 0.8, side: THREE.DoubleSide })
    );
    const photo = new THREE.Mesh(
      new THREE.PlaneGeometry(0.26, 0.25),
      new THREE.MeshBasicMaterial({ color: 0x2b3632, side: THREE.DoubleSide })
    );
    photo.position.set(0, 0.03, 0.01);
    group.add(frame, photo);
    root.add(group);

    interactives.push({
      id,
      name: title,
      type: 'CluePolaroid',
      position: pos.clone(),
      mesh: group,
      promptText: `[E] Inspect ${title}`,
      extraData: { title, body, collected: false },
    });
  }

  // #85 Basement Sump Pump
  private buildSumpPump(root: THREE.Group, interactives: InteractiveObject[], pos: THREE.Vector3): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const housing = new THREE.Mesh(
      new THREE.CylinderGeometry(0.35, 0.42, 0.85, 10),
      new THREE.MeshStandardMaterial({ color: 0x2f5342, roughness: 0.5, metalness: 0.7 })
    );
    const lever = new THREE.Mesh(
      new THREE.BoxGeometry(0.1, 0.45, 0.1),
      new THREE.MeshStandardMaterial({ color: 0xb92b27, roughness: 0.4, metalness: 0.5 })
    );
    lever.position.set(0.35, 0.25, 0);
    group.add(housing, lever);
    root.add(group);

    interactives.push({
      id: 'basement_sump_pump',
      name: 'Industrial Sump Pump',
      type: 'SumpPump',
      position: pos.clone(),
      mesh: group,
      promptText: '[E] Engage Sump Pump (Drains Flooded Corridors)',
      extraData: { drained: false, leverMesh: lever },
    });
  }

  // #86 Safe House 3D Trophy & Evidence Corkboard
  private buildEvidenceCorkboard(
    root: THREE.Group,
    interactives: InteractiveObject[],
    dossier: RunDossierRecord | null
  ): void {
    const pos = new THREE.Vector3(-4.2, 1.7, -3.8);
    const group = new THREE.Group();
    group.position.copy(pos);
    group.rotation.y = Math.PI / 4;

    const board = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 1.35, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x7b5230, roughness: 0.92 })
    );
    group.add(board);

    // Pin unlocked badges / VHS labels onto the 3D corkboard
    const badges = Math.max(1, (dossier?.unlockedSkins.length ?? 0) + (dossier?.vhsRecoveredIds.length ?? 0));
    const cardMat = new THREE.MeshBasicMaterial({ color: 0xe9dec8 });
    for (let i = 0; i < Math.min(6, badges); i++) {
      const card = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.34), cardMat);
      card.position.set(-0.7 + (i % 3) * 0.65, 0.28 - Math.floor(i / 3) * 0.52, 0.05);
      card.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.07;
      group.add(card);
    }

    root.add(group);
    interactives.push({
      id: 'lobby_evidence_corkboard',
      name: 'Harlan County Evidence Corkboard',
      type: 'EvidenceCorkboard',
      position: pos.clone(),
      mesh: group,
      promptText: '[E] Inspect Case Evidence Corkboard & Journal',
    });
  }

  // #87 Secret F3 Attic Crawlspace Stash Room Supplies
  private buildAtticStashSupplies(root: THREE.Group, interactives: InteractiveObject[]): void {
    const stashPos = new THREE.Vector3(10.5, ESTATE_FLOOR_Y.F3 + 0.5, -14.5);
    const crate = new THREE.Mesh(
      new THREE.BoxGeometry(0.9, 0.55, 0.6),
      new THREE.MeshStandardMaterial({ color: 0x4e3620, roughness: 0.88 })
    );
    crate.position.copy(stashPos);
    root.add(crate);

    interactives.push({
      id: 'f3_attic_stash_cache',
      name: 'Secret Attic Rafter Stash',
      type: 'ItemPickup',
      position: stashPos.clone(),
      mesh: crate,
      promptText: '[E] Loot Secret Attic Stash (+2 Flash Bulbs, +1 Timer, +1 Syringe)',
      extraData: { itemType: 'AtticStashCache', pickedUp: false },
    });
  }

  // #88 Pushable Act III Coal Carts
  private buildMineCoalCart(
    root: THREE.Group,
    interactives: InteractiveObject[],
    id: string,
    pos: THREE.Vector3,
    targetZ: number
  ): void {
    const group = new THREE.Group();
    group.position.copy(pos);
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x3a3b3e, roughness: 0.65, metalness: 0.78 });
    const coalMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.95 });

    const tub = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.75, 1.55), ironMat);
    tub.position.y = 0.6;
    const coal = new THREE.Mesh(new THREE.DodecahedronGeometry(0.45), coalMat);
    coal.scale.set(1.1, 0.5, 1.3);
    coal.position.y = 1.0;
    group.add(tub, coal);
    root.add(group);

    const obj: InteractiveObject = {
      id,
      name: 'Mine Rail Coal Cart',
      type: 'MineCoalCart',
      position: pos.clone(),
      mesh: group,
      promptText: '[E] Shove Coal Cart Down Rail (Loud Distraction / Tunnel Blocker)',
      extraData: { pushed: false },
    };
    interactives.push(obj);
    this.coalCarts.push({ obj, group, pushed: false, targetZ, rolling: false });
  }

  public pushCoalCart(id: string): THREE.Vector3 | null {
    const cart = this.coalCarts.find((c) => c.obj.id === id);
    if (!cart || cart.pushed) return null;
    cart.pushed = true;
    cart.rolling = true;
    if (cart.obj.extraData) cart.obj.extraData.pushed = true;
    cart.obj.promptText = 'Coal Cart Wedged Further Down Shaft';
    return new THREE.Vector3(cart.group.position.x, cart.group.position.y, cart.targetZ);
  }

  // #96 Locked Medicine Cabinet
  private buildLockedMedicineCabinet(root: THREE.Group, interactives: InteractiveObject[], pos: THREE.Vector3): void {
    const cab = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.85, 0.25),
      new THREE.MeshStandardMaterial({ color: 0xbac4c0, roughness: 0.5, metalness: 0.4 })
    );
    cab.position.copy(pos);
    root.add(cab);
    interactives.push({
      id: `locked_med_cab_${Math.round(pos.x)}_${Math.round(pos.y)}`,
      name: 'Padlocked Apothecary Cabinet',
      type: 'LockedMedicineCabinet',
      position: pos.clone(),
      mesh: cab,
      promptText: '[E] Pick Lock on Medicine Cabinet (Laudanum + Battery)',
      extraData: { opened: false },
    });
  }

  // #89 Destructible Clutter Props
  private spawnClutter(root: THREE.Group, pos: THREE.Vector3): void {
    const prop = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.26, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0x62452b, roughness: 0.85 })
    );
    prop.position.set(pos.x, pos.y + 0.34, pos.z);
    root.add(prop);
    this.clutterProps.push({
      mesh: prop,
      tipped: false,
      tipProgress: 0,
      tipAxis: new THREE.Vector3(1, 0, 0),
      basePos: prop.position.clone(),
    });
  }

  public update(
    dt: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    isPlayerSprinting: boolean,
    stalkerPos: THREE.Vector3,
    weatherIntensity: number,
    lightningFlash: number,
    callbacks: {
      onClutterTipped: (pos: THREE.Vector3) => void;
      onClockChime: (pos: THREE.Vector3) => void;
      onGramophoneTick: (pos: THREE.Vector3) => void;
    }
  ): { gramophonePlaying: boolean; clockMaskTriggered: boolean } {
    // #71 Rain streaks shader uniform update
    for (const u of this.rainWindowUniforms) {
      u.uTime.value = elapsed;
      u.uLightning.value = lightningFlash;
      u.uIntensity.value = weatherIntensity;
    }

    // #73 Candle & lamp heat shimmer animation
    for (let i = 0; i < this.shimmerMeshes.length; i++) {
      const m = this.shimmerMeshes[i];
      m.scale.set(
        1 + Math.sin(elapsed * 9 + i) * 0.14,
        1 + Math.cos(elapsed * 12 + i) * 0.18,
        1 + Math.sin(elapsed * 9 + i) * 0.14
      );
      m.rotation.y += dt * 1.4;
    }

    // #76 Volumetric shaft fog drift
    for (let i = 0; i < this.mineFogPlanes.length; i++) {
      const p = this.mineFogPlanes[i];
      p.position.x = Math.sin(elapsed * 0.25 + i) * 1.4;
    }

    // #78 Door handle & padlock shackle animations
    for (const d of this.doorLatches) {
      if (d.animTimer > 0) {
        d.animTimer = Math.max(0, d.animTimer - dt);
        d.handleMesh.rotation.z = -Math.sin((d.animTimer / 0.45) * Math.PI) * 0.65;
      } else {
        d.handleMesh.rotation.z = 0;
      }
    }
    if (this.padlockShackleMesh && this.padlockPopProgress >= 0 && this.padlockPopProgress < 1) {
      this.padlockPopProgress = Math.min(1, this.padlockPopProgress + dt * 2.2);
      this.padlockShackleMesh.position.y += dt * 0.25;
      this.padlockShackleMesh.rotation.z += dt * 4.5;
    }

    // #79 Pendulum physics on hanging chains & lamps
    for (const f of this.swayingFixtures) {
      const wp = f.pivot.position;
      const dPlayer = wp.distanceTo(playerPos);
      const dStalker = wp.distanceTo(stalkerPos);
      if (dPlayer < 2.6) {
        f.velX += (Math.random() - 0.5) * 2.5 * dt;
        f.velZ += 2.2 * dt;
      }
      if (dStalker < 3.0) {
        f.velX += 2.8 * dt;
      }
      // Natural breeze + damped spring restoring torque
      const breeze = Math.sin(elapsed * 1.3 + f.phase) * 0.08 * (0.5 + weatherIntensity);
      f.velX += (-f.angleX * 6.0 - f.velX * 1.6 + breeze) * dt;
      f.velZ += (-f.angleZ * 6.0 - f.velZ * 1.6) * dt;
      f.angleX = THREE.MathUtils.clamp(f.angleX + f.velX * dt, -0.45, 0.45);
      f.angleZ = THREE.MathUtils.clamp(f.angleZ + f.velZ * dt, -0.45, 0.45);
      f.pivot.rotation.x = f.angleX;
      f.pivot.rotation.z = f.angleZ;
    }

    // #81 Gramophone rotation & lure pulse
    if (this.gramophonePlaying) {
      this.gramophoneTimer -= dt;
      if (this.gramophoneTurntable) {
        this.gramophoneTurntable.rotation.y += dt * 4.5;
      }
      if (Math.floor(this.gramophoneTimer / 3) !== Math.floor((this.gramophoneTimer + dt) / 3)) {
        const pos = this.gramophoneTurntable?.parent?.position ?? new THREE.Vector3();
        callbacks.onGramophoneTick(pos.clone());
      }
      if (this.gramophoneTimer <= 0) {
        this.gramophonePlaying = false;
      }
    }

    // #83 Grandfather clock swing + automatic chime every 60 seconds
    for (const pend of this.clockPendulums) {
      pend.position.x = Math.sin(elapsed * 3.14) * 0.14;
    }
    for (const hand of this.clockMinuteHands) {
      hand.rotation.z = -(elapsed / 60) * Math.PI * 2;
    }
    let clockMaskTriggered = false;
    const chimeBucket = Math.floor(elapsed / 60);
    if (chimeBucket > 0 && chimeBucket !== this.lastChimeBucket && this.clockPendulums.length > 0) {
      this.lastChimeBucket = chimeBucket;
      clockMaskTriggered = true;
      const clockPos = this.clockPendulums[0].parent?.position ?? new THREE.Vector3();
      callbacks.onClockChime(clockPos.clone());
    }

    // #88 Rolling coal carts
    for (const c of this.coalCarts) {
      if (c.rolling) {
        const dz = c.targetZ - c.group.position.z;
        const step = Math.sign(dz) * Math.min(Math.abs(dz), 6.5 * dt);
        c.group.position.z += step;
        c.obj.position.copy(c.group.position);
        if (Math.abs(dz) <= 0.1) {
          c.rolling = false;
        }
      }
    }

    // #89 Destructible Clutter Physics when sprinting past
    for (const prop of this.clutterProps) {
      if (!prop.tipped && isPlayerSprinting && prop.basePos.distanceTo(playerPos) < 1.85) {
        prop.tipped = true;
        callbacks.onClutterTipped(prop.basePos.clone());
      }
      if (prop.tipped && prop.tipProgress < 1) {
        prop.tipProgress = Math.min(1, prop.tipProgress + dt * 4.5);
        prop.mesh.rotation.z = prop.tipProgress * (Math.PI / 2);
        prop.mesh.position.y = prop.basePos.y - prop.tipProgress * 0.16;
      }
    }

    return {
      gramophonePlaying: this.gramophonePlaying,
      clockMaskTriggered,
    };
  }
}
