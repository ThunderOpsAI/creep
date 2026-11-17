import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';
import { LevelExpansion } from './LevelExpansion';
import { buildLevel3AbyssalMine, createBatteryPackMesh } from './Level3MineBuilder';
import { CHAPTER_PALETTES, createStandardMaterial } from './LevelMaterials';
import { buildInstancedProps } from './InstancedPropBuilder';

export type InteractiveType =
  | 'Door'
  | 'HidingSpot'
  | 'Fusebox'
  | 'Padlock'
  | 'ItemPickup'
  | 'LoreNote'
  | 'RitualSeal'
  | 'QueuePod'
  | 'EscapeAltar'
  | 'ActTransition'
  | 'MineRelay'
  | 'SoundDecoy'
  | 'RotaryPhone'
  | 'ShortcutLatch'
  | 'VentGrate'
  | 'SteamValve'
  | 'DropChute'
  | 'Dumbwaiter'
  | 'OccultBook'
  | 'StormShutter'
  | 'Drawer'
  | 'BoneChime'
  | 'PerkWorkbench'
  | 'VHSTapeDeck'
  | 'HeavyGateLever';

export interface InteractiveObject {
  id: string;
  name: string;
  type: InteractiveType;
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  promptText: string;
  extraData?: Record<string, unknown>;
}

export interface HazardZone {
  id: string;
  type: 'glass' | 'chains' | 'water' | 'centipedes' | 'steam' | 'bonechime';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  center: THREE.Vector3;
  extraData?: Record<string, unknown>;
}

export interface CrawlspaceZone {
  id: string;
  name: string;
  box: THREE.Box3;
  ceilingY: number;
  ventOpeningPos: THREE.Vector3;
}

export interface LevelBuildResult {
  interactiveObjects: InteractiveObject[];
  lights: THREE.Light[];
  rainSystem: THREE.Points;
  hazardZones: HazardZone[];
  wallColliders: THREE.Box3[];
  doorColliders: Map<string, THREE.Box3>;
  porchLantern: THREE.PointLight;
  crawlspaceZones: CrawlspaceZone[];
  subFloorDustEmitter?: THREE.Points;
  mannequinMeshes?: THREE.Mesh[];
  secretPassageGroup?: THREE.Group;
  dumbwaiterBox?: THREE.Group;
  stormShutters?: THREE.Mesh[];
}

export class LevelBuilder {
  public static buildWorld(scene: THREE.Scene): LevelBuildResult {
    const interactives: InteractiveObject[] = [];
    const lights: THREE.Light[] = [];
    const hazardZones: HazardZone[] = [];
    const wallColliders: THREE.Box3[] = [];
    const doorColliders: Map<string, THREE.Box3> = new Map();

    // Helper to add a mesh and its Box3 collider
    const addStaticObstacle = (mesh: THREE.Object3D) => {
      scene.add(mesh);
      mesh.updateMatrixWorld(true);
      wallColliders.push(new THREE.Box3().setFromObject(mesh));
    };

    // Procedural PBR Textures
    const woodPlankTex = ProceduralTextures.getWoodPlanks();
    const wallpaperTex = ProceduralTextures.getDecayingWallpaper();
    const stoneTex = ProceduralTextures.getGothicCobblestone();
    const metalTex = ProceduralTextures.getRustedMetal();
    const glassTex = ProceduralTextures.getShatteredGlass();
    const runnerTex = ProceduralTextures.getPersianRunner();
    const crtTex = ProceduralTextures.getCRTStatic();

    woodPlankTex.repeat.set(4, 4);
    wallpaperTex.repeat.set(3, 2);
    stoneTex.repeat.set(6, 6);
    runnerTex.repeat.set(1, 4);

    // Instanced structural support beams (frustum-culled for performance)
    const beamGeo = new THREE.BoxGeometry(0.35, 3.6, 0.35);
    const beamMat = createStandardMaterial(CHAPTER_PALETTES[1].wallColor, 0.9, 0.05);
    const instancedBeams = buildInstancedProps(beamGeo, beamMat, [
      { position: new THREE.Vector3(-11.5, 1.8, -5.5) },
      { position: new THREE.Vector3(11.5, 1.8, -5.5) },
      { position: new THREE.Vector3(-11.5, 1.8, 11.5) },
      { position: new THREE.Vector3(11.5, 1.8, 11.5) },
    ]);
    scene.add(instancedBeams);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodPlankTex,
      roughness: 0.8,
      metalness: 0.05,
    });
    const wallpaperMat = new THREE.MeshStandardMaterial({
      map: wallpaperTex,
      roughness: 0.9,
      metalness: 0.02,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      roughness: 0.85,
      metalness: 0.1,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      roughness: 0.6,
      metalness: 0.7,
    });
    const darkWoodMat = new THREE.MeshStandardMaterial({
      color: 0x1e140d,
      roughness: 0.9,
    });
    const runnerMat = new THREE.MeshStandardMaterial({
      map: runnerTex,
      roughness: 0.85,
    });

    // ==================== 1. SAFE HOUSE BUNKER LOBBY (Z: 79 to 101, X: -11 to 11) ====================
    const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 22), woodMat);
    lobbyFloor.position.set(0, -0.2, 90);
    lobbyFloor.receiveShadow = true;
    scene.add(lobbyFloor);

    const lobbyCeil = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 22), darkWoodMat);
    lobbyCeil.position.set(0, 5, 90);
    scene.add(lobbyCeil);

    // Bunker Exterior Boundaries
    const lobbyWallMat = new THREE.MeshStandardMaterial({ color: 0x2e1f15, roughness: 0.9 });
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 0.6), lobbyWallMat);
    wallN.position.set(0, 2.5, 79);
    addStaticObstacle(wallN);

    const wallS = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 0.6), lobbyWallMat);
    wallS.position.set(0, 2.5, 101);
    addStaticObstacle(wallS);

    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 22), lobbyWallMat);
    wallW.position.set(-11, 2.5, 90);
    addStaticObstacle(wallW);

    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 5, 22), lobbyWallMat);
    wallE.position.set(11, 2.5, 90);
    addStaticObstacle(wallE);

    // Heavy Timber Corner Support Pillars
    for (const [px, pz] of [[-9.8, 81], [9.8, 81], [-9.8, 99], [9.8, 99], [-9.8, 90], [9.8, 90]]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.9, 5.0, 0.9), darkWoodMat);
      pillar.position.set(px, 2.5, pz);
      pillar.castShadow = true;
      addStaticObstacle(pillar);
    }

    // Warm Hanging Lantern in Lobby
    const lobbyLantern = new THREE.PointLight(0xffaa40, 2.6, 22);
    lobbyLantern.position.set(0, 4.3, 90);
    lobbyLantern.castShadow = true;
    scene.add(lobbyLantern);
    lights.push(lobbyLantern);

    // Wall-Mounted Tactical Map & Investigation Corkboard
    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.2, 0.2), darkWoodMat);
    boardMesh.position.set(0, 2.6, 79.4);
    boardMesh.castShadow = true;
    scene.add(boardMesh);

    const mapPaper = new THREE.Mesh(
      new THREE.PlaneGeometry(5.4, 2.7),
      new THREE.MeshStandardMaterial({ color: 0xd8caa8, roughness: 0.95 })
    );
    mapPaper.position.set(0, 2.6, 79.52);
    scene.add(mapPaper);

    // Supply & Ammo Crates Stacked Along Walls
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x3d2c1d, roughness: 0.85 });
    const cratePositions = [
      [8.5, 0.6, 96, 1.4, 1.2, 1.4],
      [8.5, 0.6, 94, 1.3, 1.2, 1.3],
      [8.5, 1.7, 95, 1.2, 1.0, 1.2],
      [-8.5, 0.6, 97, 1.5, 1.2, 1.5],
      [-8.5, 0.6, 95, 1.4, 1.2, 1.3],
    ];
    for (const [cx, cy, cz, w, h, d] of cratePositions) {
      const crate = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), crateMat);
      crate.position.set(cx, cy, cz);
      crate.castShadow = true;
      addStaticObstacle(crate);
    }

    // Co-op Survival Staging Pod (Alcove with Iron & Timber Frame + Blue Beacon)
    const coopPodGroup = new THREE.Group();
    coopPodGroup.position.set(-5, 0, 87);

    // Threshold platform pad
    const coopPad = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.15, 24), new THREE.MeshStandardMaterial({ color: 0x14213d, roughness: 0.3, metalness: 0.5 }));
    coopPad.position.y = 0.08;
    coopPad.receiveShadow = true;
    coopPodGroup.add(coopPad);

    const coopRing = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0x00b4d8 }));
    coopRing.rotation.x = Math.PI / 2;
    coopRing.position.y = 0.15;
    coopPodGroup.add(coopRing);

    // Staging Frame Arch Posts
    const archPostL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), metalMat);
    archPostL.position.set(-2.2, 2.1, 0);
    coopPodGroup.add(archPostL);

    const archPostR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), metalMat);
    archPostR.position.set(2.2, 2.1, 0);
    coopPodGroup.add(archPostR);

    const archTop = new THREE.Mesh(new THREE.BoxGeometry(4.7, 0.3, 0.3), metalMat);
    archTop.position.set(0, 4.2, 0);
    coopPodGroup.add(archTop);

    // Cyan beacon bulb atop frame
    const coopBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), new THREE.MeshStandardMaterial({ color: 0x00f5d4, emissive: 0x00b4d8, roughness: 0.2 }));
    coopBeacon.position.set(0, 4.45, 0);
    coopPodGroup.add(coopBeacon);

    const coopBeaconLight = new THREE.PointLight(0x00b4d8, 1.8, 8);
    coopBeaconLight.position.set(0, 4.45, 0);
    coopPodGroup.add(coopBeaconLight);
    lights.push(coopBeaconLight);

    scene.add(coopPodGroup);

    interactives.push({
      id: 'pod_coop',
      name: 'Co-op Survival Pod',
      type: 'QueuePod',
      position: new THREE.Vector3(-5, 0, 87),
      mesh: coopPodGroup,
      promptText: 'Step into Co-op Queue (1-4 Players)',
      extraData: { mode: 'coop' },
    });

    // Solo Challenge Staging Pod (Alcove with Iron & Timber Frame + Crimson Beacon)
    const soloPodGroup = new THREE.Group();
    soloPodGroup.position.set(5, 0, 87);

    // Threshold platform pad
    const soloPad = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 0.15, 24), new THREE.MeshStandardMaterial({ color: 0x4a0e17, roughness: 0.3, metalness: 0.5 }));
    soloPad.position.y = 0.08;
    soloPad.receiveShadow = true;
    soloPodGroup.add(soloPad);

    const soloRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0xff0054 }));
    soloRing.rotation.x = Math.PI / 2;
    soloRing.position.y = 0.15;
    soloPodGroup.add(soloRing);

    // Staging Frame Arch Posts
    const soloArchL = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), metalMat);
    soloArchL.position.set(-2.0, 2.1, 0);
    soloPodGroup.add(soloArchL);

    const soloArchR = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 0.3), metalMat);
    soloArchR.position.set(2.0, 2.1, 0);
    soloPodGroup.add(soloArchR);

    const soloArchTop = new THREE.Mesh(new THREE.BoxGeometry(4.3, 0.3, 0.3), metalMat);
    soloArchTop.position.set(0, 4.2, 0);
    soloPodGroup.add(soloArchTop);

    // Crimson beacon bulb atop frame
    const soloBeacon = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 12), new THREE.MeshStandardMaterial({ color: 0xff0054, emissive: 0xd90429, roughness: 0.2 }));
    soloBeacon.position.set(0, 4.45, 0);
    soloPodGroup.add(soloBeacon);

    const soloBeaconLight = new THREE.PointLight(0xff0054, 1.8, 8);
    soloBeaconLight.position.set(0, 4.45, 0);
    soloPodGroup.add(soloBeaconLight);
    lights.push(soloBeaconLight);

    scene.add(soloPodGroup);

    interactives.push({
      id: 'pod_solo',
      name: 'Solo Challenge Pod',
      type: 'QueuePod',
      position: new THREE.Vector3(5, 0, 87),
      mesh: soloPodGroup,
      promptText: 'Start Solo Challenge Run (Lone Survivor Perks)',
      extraData: { mode: 'solo' },
    });

    // ==================== 2. ACT I: 1970s BLACKWOOD APPALACHIAN ESTATE ====================
    // Forest Mud Exterior
    const groundGeo = new THREE.PlaneGeometry(130, 130);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x14100c, roughness: 0.98 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.05, 0);
    ground.receiveShadow = true;
    scene.add(ground);

    // Front Porch & Weathered Roof (Z: 8 to 16, X: -9 to 9)
    const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 8), woodMat);
    porchFloor.position.set(0, 0.15, 12);
    porchFloor.receiveShadow = true;
    scene.add(porchFloor);

    // Front Porch Steps Descending into Backwoods Mud
    const stepsMesh = new THREE.Mesh(new THREE.BoxGeometry(8, 0.2, 2.5), woodMat);
    stepsMesh.position.set(0, 0.05, 17.2);
    scene.add(stepsMesh);

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.4, 8.5), darkWoodMat);
    porchRoof.position.set(0, 4.8, 12);
    scene.add(porchRoof);

    for (const x of [-8, 8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, 0.5), darkWoodMat);
      pillar.position.set(x, 2.4, 15.5);
      addStaticObstacle(pillar);
    }

    // Porch Tungsten Lantern (Flickers in thunderstorm and menu camera)
    const porchLantern = new THREE.PointLight(0xffa834, 2.4, 18);
    porchLantern.position.set(0, 4.2, 13);
    porchLantern.castShadow = true;
    scene.add(porchLantern);
    lights.push(porchLantern);

    const porchLanternMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.25, 0.45, 8), metalMat);
    porchLanternMesh.position.set(0, 4.35, 13);
    scene.add(porchLanternMesh);

    // Estate Outer Perimeter (36w x 44l, X: -18 to 18, Z: 8 to -36)
    const estateFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 44), woodMat);
    estateFloor.position.set(0, 0.1, -14);
    estateFloor.receiveShadow = true;
    scene.add(estateFloor);

    const estateCeil = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 44), darkWoodMat);
    estateCeil.position.set(0, 5.0, -14);
    scene.add(estateCeil);

    // Outer Back Wall (Z = -36)
    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(36, 5.0, 0.5), wallpaperMat);
    wallBack.position.set(0, 2.5, -36);
    addStaticObstacle(wallBack);

    // Outer Left Wall (X = -18)
    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.0, 44), wallpaperMat);
    wallLeft.position.set(-18, 2.5, -14);
    addStaticObstacle(wallLeft);

    // Outer Right Wall (X = 18)
    const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.0, 44), wallpaperMat);
    wallRight.position.set(18, 2.5, -14);
    addStaticObstacle(wallRight);

    // Outer Front Wall (Z = 8) Split with Real Framed Doorway Opening
    // Left Wall: x: -18 to -1.2 (width = 16.8, center = -9.6)
    const wallFrontL = new THREE.Mesh(new THREE.BoxGeometry(16.8, 5.0, 0.5), wallpaperMat);
    wallFrontL.position.set(-9.6, 2.5, 8);
    addStaticObstacle(wallFrontL);

    // Right Wall: x: 1.2 to 18 (width = 16.8, center = 9.6)
    const wallFrontR = new THREE.Mesh(new THREE.BoxGeometry(16.8, 5.0, 0.5), wallpaperMat);
    wallFrontR.position.set(9.6, 2.5, 8);
    addStaticObstacle(wallFrontR);

    // Top Doorway Lintel: x: -1.2 to 1.2, y: 3.9 to 5.0 (width = 2.4, height = 1.1, center y = 4.45)
    const wallFrontLintel = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.1, 0.5), darkWoodMat);
    wallFrontLintel.position.set(0, 4.45, 8);
    addStaticObstacle(wallFrontLintel);

    // Front Screen Door with 90-Degree Swing Hinge Pivot (Opening x: -1.2 to 1.2, y: 0 to 3.9)
    const frontDoorHinge = new THREE.Group();
    frontDoorHinge.position.set(-1.2, 0, 8.0);

    const frontDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 0.15), woodMat);
    frontDoorLeaf.position.set(1.2, 1.9, 0);
    frontDoorLeaf.castShadow = true;
    frontDoorHinge.add(frontDoorLeaf);
    scene.add(frontDoorHinge);

    // Register active door collider
    frontDoorHinge.updateMatrixWorld(true);
    doorColliders.set('door_front', new THREE.Box3().setFromObject(frontDoorLeaf));

    interactives.push({
      id: 'door_front',
      name: 'Screen Door',
      type: 'Door',
      position: new THREE.Vector3(0, 2.0, 8.0),
      mesh: frontDoorHinge,
      promptText: 'Open Screen Door [E]',
      extraData: {
        isLocked: false,
        isOpen: false,
        hingeGroup: frontDoorHinge,
        leafMesh: frontDoorLeaf,
        openAngle: -Math.PI / 2,
      },
    });

    // ---------------- ROOM 1: ENTRANCE FOYER & MUDROOM (Z: 0 to 8) ----------------
    // Hanging Flickering Tungsten Light Bulb
    const foyerBulb = new THREE.PointLight(0xffb550, 1.4, 15);
    foyerBulb.position.set(0, 4.3, 3);
    foyerBulb.castShadow = true;
    scene.add(foyerBulb);
    lights.push(foyerBulb);

    // Partition at Z = 0 between Room 1 (Foyer) and Room 2 (Grand Hallway) with framed archway
    // Left Foyer Partition: x: -18 to -2.5 (width 15.5, center -10.25, z = 0)
    const foyerPartitionL = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.0, 0.4), wallpaperMat);
    foyerPartitionL.position.set(-10.25, 2.5, 0);
    addStaticObstacle(foyerPartitionL);

    // Right Foyer Partition: x: 2.5 to 18 (width 15.5, center 10.25, z = 0)
    const foyerPartitionR = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.0, 0.4), wallpaperMat);
    foyerPartitionR.position.set(10.25, 2.5, 0);
    addStaticObstacle(foyerPartitionR);

    // Grand Entrance Archway Top Lintel: x: -2.5 to 2.5, y: 3.8 to 5.0 (width 5.0, height 1.2, center y = 4.4, z = 0)
    const foyerArchLintel = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.2, 0.4), darkWoodMat);
    foyerArchLintel.position.set(0, 4.4, 0);
    addStaticObstacle(foyerArchLintel);

    // Telephone Table with Vintage Rotary Phone
    const phoneTable = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.2), darkWoodMat);
    phoneTable.position.set(4.5, 0.8, 5);
    phoneTable.castShadow = true;
    addStaticObstacle(phoneTable);

    const rotaryPhoneGroup = new THREE.Group();
    const phoneBase = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.5), metalMat);
    phoneBase.position.y = 0.12;
    rotaryPhoneGroup.add(phoneBase);
    const handset = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.6, 8), darkWoodMat);
    handset.rotation.z = Math.PI / 2;
    handset.position.set(0, 0.3, 0);
    rotaryPhoneGroup.add(handset);
    rotaryPhoneGroup.position.set(4.5, 1.65, 5);
    scene.add(rotaryPhoneGroup);

    interactives.push({
      id: 'phone_rotary',
      name: 'Ringing Rotary Telephone',
      type: 'RotaryPhone',
      position: new THREE.Vector3(4.5, 1.65, 5),
      mesh: rotaryPhoneGroup,
      promptText: 'Answer Ringing Telephone [E]',
      extraData: { isRinging: true },
    });

    // D-Cell Battery #1 on Foyer Telephone Table
    const batteryFoyer = createBatteryPackMesh();
    batteryFoyer.position.set(4.1, 1.62, 4.4);
    scene.add(batteryFoyer);
    interactives.push({
      id: 'battery_l1_foyer',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(4.1, 1.62, 4.4),
      mesh: batteryFoyer,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    // Wardrobe #1 in Foyer
    const wardrobe1 = createWardrobeMesh(darkWoodMat);
    wardrobe1.position.set(-6, 0, 4);
    addStaticObstacle(wardrobe1);
    interactives.push({
      id: 'wardrobe_foyer',
      name: '1970s Pine Wardrobe',
      type: 'HidingSpot',
      position: new THREE.Vector3(-6, 0, 4),
      mesh: wardrobe1,
      promptText: 'Squeeze Into 1970s Pine Wardrobe [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: Math.PI },
    });

    // ---------------- ROOM 2: GRAND HALLWAY (Z: 0 to -27, X: -5 to 5) ----------------
    // Persian Rug Runner
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 25), runnerMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.12, -13.5);
    carpet.receiveShadow = true;
    scene.add(carpet);

    // West Partition separating Room 2 (Hallway) and Room 3 (Dining Parlor) at X = -5
    // North section: Z: 0 to -8 (length 8, center z = -4)
    const westPartitionN = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 8.0), wallpaperMat);
    westPartitionN.position.set(-5, 2.5, -4);
    addStaticObstacle(westPartitionN);

    // Doorway Opening into Dining Room: Z: -8 to -11 (length 3, y: 0 to 3.8)
    // Top Doorway Lintel: Z: -8 to -11, y: 3.8 to 5.0 (length 3, height 1.2, center y = 4.4, z = -9.5)
    const westDoorwayLintel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 3.0), darkWoodMat);
    westDoorwayLintel.position.set(-5, 4.4, -9.5);
    addStaticObstacle(westDoorwayLintel);

    // South section: Z: -11 to -27 (length 16, center z = -19)
    const westPartitionS = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 16.0), wallpaperMat);
    westPartitionS.position.set(-5, 2.5, -19);
    addStaticObstacle(westPartitionS);

    // East Partition separating Room 2 (Hallway) from Room 4 (Kitchen) & Room 5 (Study) at X = 5
    // North section into Kitchen: Z: 0 to -4 (length 4, center z = -2)
    const eastPartitionN = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 4.0), wallpaperMat);
    eastPartitionN.position.set(5, 2.5, -2);
    addStaticObstacle(eastPartitionN);

    // Doorway Opening into Kitchen: Z: -4 to -7 (length 3, y: 0 to 3.8)
    // Top Doorway Lintel into Kitchen: Z: -4 to -7, y: 3.8 to 5.0 (length 3, height 1.2, center z = -5.5, y = 4.4)
    const eastKitchenLintel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 3.0), darkWoodMat);
    eastKitchenLintel.position.set(5, 4.4, -5.5);
    addStaticObstacle(eastKitchenLintel);

    // Mid section: Z: -7 to -11.8 (length 4.8, center z = -9.4)
    const eastPartitionMid = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 4.8), wallpaperMat);
    eastPartitionMid.position.set(5, 2.5, -9.4);
    addStaticObstacle(eastPartitionMid);

    // One-Way Chained Shortcut Doorway at X: 5, Z: -11.8 to -14.2 (length 2.4, y: 0 to 3.8)
    const eastShortcutLintel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 2.4), darkWoodMat);
    eastShortcutLintel.position.set(5, 4.4, -13);
    addStaticObstacle(eastShortcutLintel);

    // South section: Z: -14.2 to -27 (length 12.8, center z = -20.6)
    const eastPartitionS = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 12.8), wallpaperMat);
    eastPartitionS.position.set(5, 2.5, -20.6);
    addStaticObstacle(eastPartitionS);

    // Shortcut Door with Hinge Group at X: 5, Z: -14.2 (swings into Master Study)
    const shortcutHinge = new THREE.Group();
    shortcutHinge.position.set(5.0, 0, -14.2);

    const shortcutLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.8, 2.4), darkWoodMat);
    shortcutLeaf.position.set(0, 1.9, 1.2);
    shortcutLeaf.castShadow = true;
    shortcutHinge.add(shortcutLeaf);
    scene.add(shortcutHinge);

    const shortcutChain = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 12), metalMat);
    shortcutChain.position.set(5.15, 2.0, -13);
    scene.add(shortcutChain);

    shortcutHinge.updateMatrixWorld(true);
    doorColliders.set('door_shortcut', new THREE.Box3().setFromObject(shortcutLeaf));

    interactives.push({
      id: 'door_shortcut',
      name: 'Heavy Chained Door',
      type: 'Door',
      position: new THREE.Vector3(5, 1.9, -13),
      mesh: shortcutHinge,
      promptText: 'Door is chained from the inside (Master Study)',
      extraData: {
        isLocked: true,
        isOpen: false,
        hingeGroup: shortcutHinge,
        leafMesh: shortcutLeaf,
        chainMesh: shortcutChain,
        openAngle: Math.PI / 2,
      },
    });

    // Narrow 1970s Louvered Walnut Armoire in Grand Hallway (Squeeze-in Hiding Spot)
    const hallwayArmoire = create1970sArmoireMesh(darkWoodMat, metalMat);
    hallwayArmoire.position.set(-3.9, 0, -18);
    hallwayArmoire.rotation.y = Math.PI / 2;
    addStaticObstacle(hallwayArmoire);
    interactives.push({
      id: 'armoire_hallway',
      name: 'Narrow 1970s Walnut Armoire',
      type: 'HidingSpot',
      position: new THREE.Vector3(-3.9, 0, -18),
      mesh: hallwayArmoire,
      promptText: 'Squeeze Into Narrow 1970s Armoire [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: -Math.PI / 2 },
    });

    // ---------------- ROOM 3: OVERGROWN DINING PARLOR (X: -18 to -5, Z: 0 to -27) ----------------
    // 1970s Banquet Table with Under-Table Slide Clearance
    const banquetTable = create1970sDeskOrTableMesh(4.4, 1.3, 11, darkWoodMat);
    banquetTable.position.set(-11.5, 0, -13);
    addStaticObstacle(banquetTable);
    interactives.push({
      id: 'table_dining_hide',
      name: '1970s Dining Table',
      type: 'HidingSpot',
      position: new THREE.Vector3(-11.5, 0, -13),
      mesh: banquetTable,
      promptText: 'Slide Under Dining Table [E]',
      extraData: { hideStyle: 'slide-under', facingYaw: -Math.PI / 2 },
    });

    // Dining Chairs
    for (const z of [-17, -14, -11, -8]) {
      const chairL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), darkWoodMat);
      chairL.position.set(-14.4, 0.8, z);
      addStaticObstacle(chairL);

      const chairR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), darkWoodMat);
      chairR.position.set(-8.6, 0.8, z);
      addStaticObstacle(chairR);
    }

    // Broken Glass Hazard Zone Around Shattered China Cabinet
    const chinaCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 3.2), darkWoodMat);
    chinaCabinet.position.set(-17.2, 2.0, -8);
    chinaCabinet.castShadow = true;
    addStaticObstacle(chinaCabinet);

    const glassHazardMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(5.0, 4.5),
      new THREE.MeshStandardMaterial({ map: glassTex, transparent: true, opacity: 0.85 })
    );
    glassHazardMesh.rotation.x = -Math.PI / 2;
    glassHazardMesh.position.set(-14.5, 0.13, -8);
    scene.add(glassHazardMesh);

    hazardZones.push({
      id: 'hazard_glass_dining',
      type: 'glass',
      minX: -17.5,
      maxX: -12.0,
      minZ: -10.5,
      maxZ: -5.5,
      center: new THREE.Vector3(-14.5, 0, -8),
    });

    // Fuse #1 on Sideboard
    const sideboard = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 4.0), darkWoodMat);
    sideboard.position.set(-17.0, 0.8, -19);
    sideboard.castShadow = true;
    addStaticObstacle(sideboard);

    const fuse1Mesh = createFuseMesh();
    fuse1Mesh.position.set(-16.8, 1.7, -19);
    scene.add(fuse1Mesh);
    interactives.push({
      id: 'fuse_1',
      name: '30A Ceramic Fuse',
      type: 'ItemPickup',
      position: new THREE.Vector3(-16.8, 1.7, -19),
      mesh: fuse1Mesh,
      promptText: 'Pick Up 30A Fuse [E]',
      extraData: { itemType: 'Fuse' },
    });

    // Lore Note #1 on Dining Table
    const note1 = createLoreNoteMesh();
    note1.position.set(-11, 1.35, -12);
    scene.add(note1);
    interactives.push({
      id: 'note_dining',
      name: 'Torn Bible Page',
      type: 'LoreNote',
      position: new THREE.Vector3(-11, 1.35, -12),
      mesh: note1,
      promptText: 'Read Torn Bible Page [E]',
      extraData: {
        title: 'Torn Bible Page (1974)',
        body: 'August 14 - God help us. The noise beneath the floorboards grew louder every evening. Father locked the cellar door and etched the first two digits into my bible: [ 1 9 _ _ ]. Do not venture down without power restored to the pumps.',
      },
    });

    // Wardrobe #2 in Dining Parlor
    const wardrobe2 = createWardrobeMesh(darkWoodMat);
    wardrobe2.position.set(-16, 0, -23);
    addStaticObstacle(wardrobe2);
    interactives.push({
      id: 'wardrobe_dining',
      name: '1970s Oak Armoire',
      type: 'HidingSpot',
      position: new THREE.Vector3(-16, 0, -23),
      mesh: wardrobe2,
      promptText: 'Squeeze Into 1970s Armoire [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: Math.PI },
    });

    // ---------------- ROOM 4: BUTCHER'S KITCHEN & PANTRY (X: 5 to 18, Z: 0 to -14) ----------------
    // Kitchen Partition Wall at Z = -14 separating Kitchen from Master Study
    // West section: X: 5 to 9.5 (width 4.5, center x = 7.25, z = -14)
    const kitchenStudyWallW = new THREE.Mesh(new THREE.BoxGeometry(4.5, 5.0, 0.4), wallpaperMat);
    kitchenStudyWallW.position.set(7.25, 2.5, -14);
    addStaticObstacle(kitchenStudyWallW);

    // Doorway Top Lintel between Kitchen and Study: X: 9.5 to 12.5, y: 3.8 to 5.0 (width 3, height 1.2, center x = 11, y = 4.4, z = -14)
    const kitchenStudyLintel = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.2, 0.4), darkWoodMat);
    kitchenStudyLintel.position.set(11, 4.4, -14);
    addStaticObstacle(kitchenStudyLintel);

    // East section: X: 12.5 to 18 (width 5.5, center x = 15.25, z = -14)
    const kitchenStudyWallE = new THREE.Mesh(new THREE.BoxGeometry(5.5, 5.0, 0.4), wallpaperMat);
    kitchenStudyWallE.position.set(15.25, 2.5, -14);
    addStaticObstacle(kitchenStudyWallE);

    // Kitchen Counter & Sink
    const counterMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 6.0), metalMat);
    counterMesh.position.set(16.8, 0.8, -6);
    counterMesh.castShadow = true;
    addStaticObstacle(counterMesh);

    // Interactive Running Sink Sound Decoy
    const faucetMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 8), metalMat);
    faucetMesh.position.set(16.5, 1.8, -6);
    scene.add(faucetMesh);

    interactives.push({
      id: 'decoy_sink',
      name: 'Kitchen Sink Water Decoy',
      type: 'SoundDecoy',
      position: new THREE.Vector3(16.5, 1.8, -6),
      mesh: faucetMesh,
      promptText: 'Turn On Water Decoy [E] (Lures Stalker)',
      extraData: { decoyType: 'sink', isActive: false },
    });

    // Hanging Meat Chains Hazard Zone
    for (let c = 0; c < 5; c++) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.6, 6), metalMat);
      chain.position.set(9 + (c % 2) * 2, 3.6, -7 - c * 1.2);
      scene.add(chain);
    }

    hazardZones.push({
      id: 'hazard_chains_kitchen',
      type: 'chains',
      minX: 7.5,
      maxX: 12.5,
      minZ: -12.5,
      maxZ: -5.5,
      center: new THREE.Vector3(10, 0, -9),
    });

    // Rusted Stove Oven containing Fuse #2
    const stoveMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 2.0), metalMat);
    stoveMesh.position.set(11, 0.9, -2);
    stoveMesh.castShadow = true;
    addStaticObstacle(stoveMesh);

    const fuse2Mesh = createFuseMesh();
    fuse2Mesh.position.set(11, 1.9, -2);
    scene.add(fuse2Mesh);
    interactives.push({
      id: 'fuse_2',
      name: '30A Industrial Fuse',
      type: 'ItemPickup',
      position: new THREE.Vector3(11, 1.9, -2),
      mesh: fuse2Mesh,
      promptText: 'Pick Up 30A Fuse [E]',
      extraData: { itemType: 'Fuse' },
    });

    // Battery Pickup in Pantry
    const battery1Mesh = createBatteryPackMesh();
    battery1Mesh.position.set(16.5, 1.6, -11);
    scene.add(battery1Mesh);
    interactives.push({
      id: 'battery_1',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(16.5, 1.7, -11),
      mesh: battery1Mesh,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    // ---------------- ROOM 5: MASTER STUDY & OCCULT DEN (X: 5 to 18, Z: -14 to -27) ----------------
    // 1970s Master Study Oak Desk with Under-Desk Slide-In Knee-Well
    const studyDesk = create1970sDeskOrTableMesh(4.0, 1.4, 2.2, darkWoodMat);
    studyDesk.position.set(14, 0, -21);
    addStaticObstacle(studyDesk);
    interactives.push({
      id: 'desk_study_hide',
      name: '1970s Executive Oak Desk',
      type: 'HidingSpot',
      position: new THREE.Vector3(14, 0, -21),
      mesh: studyDesk,
      promptText: 'Slide Under 1970s Oak Desk [E]',
      extraData: { hideStyle: 'slide-under', facingYaw: Math.PI / 2 },
    });

    // Interactive CRT TV Sound Decoy
    const tvGroup = new THREE.Group();
    const tvCase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.2), darkWoodMat);
    tvCase.position.y = 0.7;
    tvCase.castShadow = true;
    tvGroup.add(tvCase);

    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.9),
      new THREE.MeshBasicMaterial({ map: crtTex })
    );
    tvScreen.position.set(0, 0.7, 0.61);
    tvGroup.add(tvScreen);

    tvGroup.position.set(8, 0, -24);
    addStaticObstacle(tvCase);
    scene.add(tvGroup);

    interactives.push({
      id: 'decoy_tv',
      name: 'CRT Television Decoy',
      type: 'SoundDecoy',
      position: new THREE.Vector3(8, 0.7, -24),
      mesh: tvGroup,
      promptText: 'Power On CRT Static Decoy [E] (Lures Stalker)',
      extraData: { decoyType: 'tv', isActive: false },
    });

    // Shortcut Door Slide Latch (unlatches the shortcut into Grand Hallway)
    const latchMesh = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.6, 0.3), metalMat);
    latchMesh.position.set(5.2, 1.9, -13);
    scene.add(latchMesh);

    interactives.push({
      id: 'latch_shortcut',
      name: 'Heavy Iron Slide Latch',
      type: 'ShortcutLatch',
      position: new THREE.Vector3(5.2, 1.9, -13),
      mesh: latchMesh,
      promptText: 'Unlatch Shortcut Door to Hallway [E]',
      extraData: { doorId: 'door_shortcut' },
    });

    // Lore Note #2 on Desk
    const note2 = createLoreNoteMesh();
    note2.position.set(14, 1.45, -21);
    scene.add(note2);
    interactives.push({
      id: 'note_study',
      name: 'Maintenance Log',
      type: 'LoreNote',
      position: new THREE.Vector3(14, 1.45, -21),
      mesh: note2,
      promptText: 'Read Maintenance Log [E]',
      extraData: {
        title: 'Maintenance Log (1974)',
        body: 'The breaker was tripped intentionally. The lock mechanism won\'t disengage until all 30A fuses are seated and current is live. Padlock trailing code is [ _ _ 7 4 ]. If the lights flicker amber, RUN.',
      },
    });

    // Spare D-Cell Battery on Study Desk
    const batteryStudy = createBatteryPackMesh();
    batteryStudy.position.set(12.6, 1.42, -21);
    scene.add(batteryStudy);
    interactives.push({
      id: 'battery_l1_study',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(12.6, 1.45, -21),
      mesh: batteryStudy,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    // Fuse #3 for Co-op
    const fuse3Mesh = createFuseMesh();
    fuse3Mesh.position.set(17, 1.5, -25);
    scene.add(fuse3Mesh);
    interactives.push({
      id: 'fuse_3',
      name: '30A Backup Fuse',
      type: 'ItemPickup',
      position: new THREE.Vector3(17, 1.5, -25),
      mesh: fuse3Mesh,
      promptText: 'Pick Up 30A Fuse [E]',
      extraData: { itemType: 'Fuse' },
    });

    // Wardrobe #3 in Master Study
    const wardrobe3 = createWardrobeMesh(darkWoodMat);
    wardrobe3.position.set(16, 0, -17);
    addStaticObstacle(wardrobe3);
    interactives.push({
      id: 'wardrobe_study',
      name: 'Narrow Study Armoire',
      type: 'HidingSpot',
      position: new THREE.Vector3(16, 0, -17),
      mesh: wardrobe3,
      promptText: 'Squeeze Into Study Armoire [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: Math.PI },
    });

    // ---------------- ROOM 6: UTILITY BASEMENT & GENERATOR ROOM (Z: -27 to -36) ----------------
    // Partition separating Room 2 (Hallway) from Utility Corridor at Z = -27 with framed opening
    // West Divider: X: -18 to -2.5 (width 15.5, center x = -10.25, z = -27)
    const cellarDividerL = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.0, 0.4), wallpaperMat);
    cellarDividerL.position.set(-10.25, 2.5, -27);
    addStaticObstacle(cellarDividerL);

    // Doorway Top Lintel into Utility Corridor: X: -2.5 to 2.5, y: 3.8 to 5.0 (width 5, height 1.2, center x = 0, y = 4.4, z = -27)
    const cellarArchLintel = new THREE.Mesh(new THREE.BoxGeometry(5.0, 1.2, 0.4), darkWoodMat);
    cellarArchLintel.position.set(0, 4.4, -27);
    addStaticObstacle(cellarArchLintel);

    // East Divider: X: 2.5 to 18 (width 15.5, center x = 10.25, z = -27)
    const cellarDividerR = new THREE.Mesh(new THREE.BoxGeometry(15.5, 5.0, 0.4), wallpaperMat);
    cellarDividerR.position.set(10.25, 2.5, -27);
    addStaticObstacle(cellarDividerR);

    // Fusebox Breaker Panel in Generator Room
    const fuseboxGeo = new THREE.BoxGeometry(1.8, 2.4, 0.6);
    const fuseboxMesh = new THREE.Mesh(fuseboxGeo, metalMat);
    fuseboxMesh.position.set(-8, 2.4, -35.2);
    fuseboxMesh.castShadow = true;
    addStaticObstacle(fuseboxMesh);

    const fuseboxLight = new THREE.PointLight(0xff2222, 1.6, 5);
    fuseboxLight.position.set(-8, 2.8, -34.8);
    scene.add(fuseboxLight);
    lights.push(fuseboxLight);

    interactives.push({
      id: 'fusebox_main',
      name: 'Master Breaker Panel',
      type: 'Fusebox',
      position: new THREE.Vector3(-8, 2.4, -35.2),
      mesh: fuseboxMesh,
      promptText: 'Inspect Master Breaker (Requires 30A Fuses)',
      extraData: { light: fuseboxLight },
    });

    // Cellar Heavy Door with Padlock
    const cellarDoor = new THREE.Mesh(new THREE.BoxGeometry(3.2, 4.4, 0.4), darkWoodMat);
    cellarDoor.position.set(0, 2.2, -35.6);
    cellarDoor.castShadow = true;
    scene.add(cellarDoor);

    cellarDoor.updateMatrixWorld(true);
    doorColliders.set('door_cellar', new THREE.Box3().setFromObject(cellarDoor));

    const padlockGeo = new THREE.BoxGeometry(0.5, 0.7, 0.3);
    const padlockMesh = new THREE.Mesh(padlockGeo, new THREE.MeshStandardMaterial({ color: 0xc8963e, metalness: 0.8, roughness: 0.3 }));
    padlockMesh.position.set(0.8, 2.3, -35.3);
    scene.add(padlockMesh);

    interactives.push({
      id: 'padlock_cellar',
      name: 'Cellar Padlock',
      type: 'Padlock',
      position: new THREE.Vector3(0.8, 2.3, -35.3),
      mesh: padlockMesh,
      promptText: 'Unlock 4-Digit Combination Padlock',
    });

    interactives.push({
      id: 'door_cellar',
      name: 'Cellar Heavy Door',
      type: 'Door',
      position: new THREE.Vector3(0, 2.2, -35.6),
      mesh: cellarDoor,
      promptText: 'Descend into Subterranean Crypt [E]',
      extraData: { isLocked: true },
    });

    // ==================== 3. ACT II: SUBTERRANEAN GOTHIC CRYPT (Z: -95 to -45, X: -10 to 10) ====================
    const cryptFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 60), stoneMat);
    cryptFloor.position.set(0, -5.2, -65);
    cryptFloor.receiveShadow = true;
    scene.add(cryptFloor);

    const cryptCeil = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 60), stoneMat);
    cryptCeil.position.set(0, 1.0, -65);
    scene.add(cryptCeil);

    const cryptWallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 60), stoneMat);
    cryptWallW.position.set(-10, -2.1, -65);
    addStaticObstacle(cryptWallW);

    const cryptWallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 60), stoneMat);
    cryptWallE.position.set(10, -2.1, -65);
    addStaticObstacle(cryptWallE);

    // Crypt North Wall (Entrance Stairs Wall)
    const cryptWallN = new THREE.Mesh(new THREE.BoxGeometry(20, 6.2, 0.6), stoneMat);
    cryptWallN.position.set(0, -2.1, -35);
    addStaticObstacle(cryptWallN);

    // Crypt South Wall (Behind Altar)
    const cryptWallS = new THREE.Mesh(new THREE.BoxGeometry(20, 6.2, 0.6), stoneMat);
    cryptWallS.position.set(0, -2.1, -95);
    addStaticObstacle(cryptWallS);

    // Vaulted Arches
    for (let z = -45; z >= -85; z -= 12) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.6, 8, 16, Math.PI), stoneMat);
      arch.position.set(0, -0.6, z);
      scene.add(arch);
    }

    // Oil Brazier
    const brazierMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.4, 1.2, 8), metalMat);
    brazierMesh.position.set(0, -4.4, -55);
    addStaticObstacle(brazierMesh);

    const brazierLight = new THREE.PointLight(0xff7b00, 2.4, 18);
    brazierLight.position.set(0, -3.2, -55);
    scene.add(brazierLight);
    lights.push(brazierLight);

    // Stun Flare Item in Crypt
    const flareMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.8, 12),
      new THREE.MeshStandardMaterial({ color: 0xd90429, metalness: 0.5, roughness: 0.3 })
    );
    flareMesh.position.set(-3, -4.7, -48);
    scene.add(flareMesh);

    interactives.push({
      id: 'flare_crypt',
      name: 'Military Phosphor Flare',
      type: 'ItemPickup',
      position: new THREE.Vector3(-3, -4.7, -48),
      mesh: flareMesh,
      promptText: 'Pick Up Stun Flare [E] (Press [G] to Stun Stalker)',
      extraData: { itemType: 'Flare' },
    });

    // 4 Ritual Seals
    const sealPositions = [
      { id: 'seal_1', pos: new THREE.Vector3(-9.7, -2.5, -45) },
      { id: 'seal_2', pos: new THREE.Vector3(9.7, -2.5, -45) },
      { id: 'seal_3', pos: new THREE.Vector3(-9.7, -2.5, -68) },
      { id: 'seal_4', pos: new THREE.Vector3(9.7, -2.5, -68) },
    ];

    for (const s of sealPositions) {
      const sealMesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.6, 0.6, 0.1, 16),
        new THREE.MeshStandardMaterial({ color: 0x9d0208, emissive: 0x5a0004 })
      );
      sealMesh.rotation.z = Math.PI / 2;
      sealMesh.position.copy(s.pos);
      scene.add(sealMesh);

      interactives.push({
        id: s.id,
        name: 'Occult Blood Seal',
        type: 'RitualSeal',
        position: s.pos,
        mesh: sealMesh,
        promptText: 'Shatter Occult Seal [E]',
      });
    }

    // Gothic Portcullis Gate & Flanking Stone Wing Walls (Z = -78)
    const gateWingW = new THREE.Mesh(new THREE.BoxGeometry(4, 6.2, 0.6), stoneMat);
    gateWingW.position.set(-8, -2.1, -78);
    addStaticObstacle(gateWingW);

    const gateWingE = new THREE.Mesh(new THREE.BoxGeometry(4, 6.2, 0.6), stoneMat);
    gateWingE.position.set(8, -2.1, -78);
    addStaticObstacle(gateWingE);

    const gateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(12, 5.8, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x1f2421, metalness: 0.9, roughness: 0.4 })
    );
    gateMesh.position.set(0, -2.1, -78);
    scene.add(gateMesh);

    gateMesh.updateMatrixWorld(true);
    doorColliders.set('gate_gothic', new THREE.Box3().setFromObject(gateMesh));

    interactives.push({
      id: 'gate_gothic',
      name: 'Gothic Portcullis Gate',
      type: 'Door',
      position: new THREE.Vector3(0, -2.1, -78),
      mesh: gateMesh,
      promptText: 'Heavy Iron Gate (Locked by 4 Ritual Seals)',
      extraData: { isLocked: true },
    });

    // Crypt Hiding Sarcophagus #1 (West Ossuary)
    const sarcophagusW = createWardrobeMesh(stoneMat);
    sarcophagusW.position.set(-8.0, -5.0, -52);
    sarcophagusW.rotation.y = Math.PI / 2;
    addStaticObstacle(sarcophagusW);
    interactives.push({
      id: 'sarcophagus_crypt_w',
      name: 'Hollow Stone Sarcophagus',
      type: 'HidingSpot',
      position: new THREE.Vector3(-8.0, -5.0, -52),
      mesh: sarcophagusW,
      promptText: 'Squeeze Into Stone Sarcophagus [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: -Math.PI / 2 },
    });

    // Crypt Hiding Sarcophagus #2 (East Bell Vault)
    const sarcophagusE = createWardrobeMesh(stoneMat);
    sarcophagusE.position.set(8.0, -5.0, -70);
    sarcophagusE.rotation.y = -Math.PI / 2;
    addStaticObstacle(sarcophagusE);
    interactives.push({
      id: 'sarcophagus_crypt_e',
      name: 'Hollow Stone Sarcophagus',
      type: 'HidingSpot',
      position: new THREE.Vector3(8.0, -5.0, -70),
      mesh: sarcophagusE,
      promptText: 'Squeeze Into Stone Sarcophagus [E]',
      extraData: { hideStyle: 'squeeze', facingYaw: Math.PI / 2 },
    });

    // Crypt Lore Note #3 & D-Cell Batteries
    const cryptNote = createLoreNoteMesh();
    cryptNote.position.set(3.5, -4.95, -55);
    scene.add(cryptNote);
    interactives.push({
      id: 'note_crypt_survey',
      name: 'Coal Surveyor Wax Note',
      type: 'LoreNote',
      position: new THREE.Vector3(3.5, -4.95, -55),
      mesh: cryptNote,
      promptText: 'Read Coal Surveyor Note [E]',
      extraData: {
        title: 'Appalachian Coal Survey (1969)',
        body: 'Beyond the Iron Portcullis lies the shaft elevator to Blackwood Seam #3. Shatter the crimson Blood Seals embedded along the crypt walls to drop the counterweights, then descend into the coal mine below.',
      },
    });

    const batCryptW = createBatteryPackMesh();
    batCryptW.position.set(-7.6, -5.0, -49);
    scene.add(batCryptW);
    interactives.push({
      id: 'battery_l2_ossuary',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(-7.6, -4.9, -49),
      mesh: batCryptW,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    const batCryptE = createBatteryPackMesh();
    batCryptE.position.set(7.6, -5.0, -64);
    scene.add(batCryptE);
    interactives.push({
      id: 'battery_l2_bellvault',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(7.6, -4.9, -64),
      mesh: batCryptE,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    const batCryptNave = createBatteryPackMesh();
    batCryptNave.position.set(-6.0, -5.0, -84);
    scene.add(batCryptNave);
    interactives.push({
      id: 'battery_l2_nave',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(-6.0, -4.9, -84),
      mesh: batCryptNave,
      promptText: 'Pick Up D-Cell Battery (+50%) [E]',
      extraData: { itemType: 'Battery' },
    });

    // Shaft Descent Gate (Transitions from Act II Crypt -> Act III Coal Mines)
    const altarMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 1.4, 2.5), stoneMat);
    altarMesh.position.set(0, -4.3, -90);
    addStaticObstacle(altarMesh);

    const altarLight = new THREE.PointLight(0xffaa33, 2.5, 14);
    altarLight.position.set(0, -2.5, -90);
    scene.add(altarLight);
    lights.push(altarLight);

    interactives.push({
      id: 'crypt_descent_gate',
      name: 'Blackwood Mine Shaft Hatch',
      type: 'ActTransition',
      position: new THREE.Vector3(0, -4.3, -90),
      mesh: altarMesh,
      promptText: 'Descend Iron Shaft into Act III: Blackwood Coal Mines [E]',
      extraData: { targetAct: 'Act3_AbyssalMine' },
    });

    // ==================== 4. PROCEDURAL RAIN PARTICLES ====================
    const rainCount = 1200;
    const rainGeo = new THREE.BufferGeometry();
    const rainPos = new Float32Array(rainCount * 3);
    for (let i = 0; i < rainCount * 3; i += 3) {
      rainPos[i] = (Math.random() - 0.5) * 80;
      rainPos[i + 1] = Math.random() * 20;
      rainPos[i + 2] = (Math.random() - 0.5) * 80 + 20;
    }
    rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
    const rainMat = new THREE.PointsMaterial({
      color: 0x8a9ba8,
      size: 0.12,
      transparent: true,
      opacity: 0.45,
    });
    const rainSystem = new THREE.Points(rainGeo, rainMat);
    scene.add(rainSystem);

    // ==================== 5. PHASES 6 & 7 LEVEL EXPANSIONS ====================
    const expansion = LevelExpansion.buildAllExpansions(
      scene,
      interactives,
      hazardZones,
      wallColliders,
      doorColliders,
      lights
    );

    // ==================== 6. ACT III: BLACKWOOD ABYSSAL COAL MINES ====================
    buildLevel3AbyssalMine(
      scene,
      interactives,
      hazardZones,
      wallColliders,
      doorColliders,
      expansion.crawlspaceZones,
      lights
    );

    return {
      interactiveObjects: interactives,
      lights,
      rainSystem,
      hazardZones,
      wallColliders,
      doorColliders,
      porchLantern,
      crawlspaceZones: expansion.crawlspaceZones,
      subFloorDustEmitter: expansion.subFloorDustEmitter,
      mannequinMeshes: expansion.mannequinMeshes,
      secretPassageGroup: expansion.secretPassageGroup,
      dumbwaiterBox: expansion.dumbwaiterBox,
      stormShutters: expansion.stormShutters,
    };
  }
}

// Helpers
function createWardrobeMesh(mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 4.6, 1.8), mat);
  body.position.y = 2.3;
  body.castShadow = true;
  group.add(body);

  const slit = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.1, 0.05), new THREE.MeshBasicMaterial({ color: 0x0a0705 }));
  slit.position.set(0, 2.8, 0.92);
  group.add(slit);
  return group;
}

function create1970sArmoireMesh(woodMat: THREE.Material, hardwareMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  // Narrow tall cabinet carcass
  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 4.3, 1.3), woodMat);
  cabinet.position.y = 2.15;
  cabinet.castShadow = true;
  group.add(cabinet);

  // Carved 1970s crown molding
  const crown = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.24, 1.45), woodMat);
  crown.position.y = 4.38;
  group.add(crown);

  // Louvered peek slats & brass handles on front (+Z)
  for (let i = 0; i < 4; i++) {
    const slat = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 0.07, 0.04),
      new THREE.MeshBasicMaterial({ color: 0x070504 })
    );
    slat.position.set(0, 2.55 + i * 0.18, 0.66);
    group.add(slat);
  }
  const handleL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.08), hardwareMat);
  handleL.position.set(-0.14, 2.1, 0.68);
  group.add(handleL);
  const handleR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.28, 0.08), hardwareMat);
  handleR.position.set(0.14, 2.1, 0.68);
  group.add(handleR);

  return group;
}

function create1970sDeskOrTableMesh(width: number, height: number, depth: number, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  // Desktop / tabletop slab
  const topSlab = new THREE.Mesh(new THREE.BoxGeometry(width, 0.18, depth), mat);
  topSlab.position.y = height - 0.09;
  topSlab.castShadow = true;
  group.add(topSlab);

  // End pedestals / corner legs leaving open under-desk crawl pocket
  const legW = Math.min(0.45, width * 0.2);
  const legD = Math.min(0.55, depth * 0.18);
  const legH = height - 0.18;
  for (const lx of [-width / 2 + legW / 2, width / 2 - legW / 2]) {
    for (const lz of [-depth / 2 + legD / 2, depth / 2 - legD / 2]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(legW, legH, legD), mat);
      leg.position.set(lx, legH / 2, lz);
      leg.castShadow = true;
      group.add(leg);
    }
  }

  return group;
}

function createFuseMesh(): THREE.Mesh {
  const fuseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a86ff, metalness: 0.8, roughness: 0.2 })
  );
  fuseMesh.rotation.z = Math.PI / 2;
  return fuseMesh;
}

// End mesh helpers

function createLoreNoteMesh(): THREE.Mesh {
  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xe5dcc3, roughness: 0.9 })
  );
  noteMesh.rotation.x = -Math.PI / 2;
  return noteMesh;
}
