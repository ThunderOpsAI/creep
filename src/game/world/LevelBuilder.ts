import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';
import { LevelExpansion } from './LevelExpansion';
import { buildLevel3AbyssalMine, createBatteryPackMesh } from './Level3MineBuilder';
import { CHAPTER_PALETTES, createStandardMaterial } from './LevelMaterials';
import { buildInstancedProps } from './InstancedPropBuilder';
import { EstateBuilder } from './EstateBuilder';
import type { StairRamp } from '../systems/CollisionSystem';
import { GameConfig } from '../config/GameConfig';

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
  | 'HeavyGateLever'
  | 'Gramophone'
  | 'BreakableWall'
  | 'GrandfatherClock'
  | 'CluePolaroid'
  | 'SumpPump'
  | 'EvidenceCorkboard'
  | 'MineCoalCart'
  | 'LockedMedicineCabinet';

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
  type: 'glass' | 'chains' | 'water' | 'centipedes' | 'steam' | 'bonechime' | 'gas';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  minY?: number;
  maxY?: number;
  center: THREE.Vector3;
  extraData?: Record<string, unknown>;
}

export interface CreepZone {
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
  creepZones: CreepZone[];
  floorSurfaces?: THREE.Box3[];
  stairRamps?: StairRamp[];
  subFloorDustEmitter?: THREE.Points;
  mannequinMeshes?: THREE.Mesh[];
  secretPassageGroup?: THREE.Group;
  dumbwaiterBox?: THREE.Group;
  stormShutters?: THREE.Mesh[];
  floorGroups?: Map<string, THREE.Group>;
  poweredSconces?: THREE.PointLight[];
  sconceBulbs?: THREE.MeshStandardMaterial[];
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

    const woodPbr = ProceduralTextures.getWoodPBRMaps();
    const stonePbr = ProceduralTextures.getStonePBRMaps(true);
    const wallpaperNorm = ProceduralTextures.getWallpaperNormal();
    woodPbr.normalMap.repeat.set(4, 4);
    woodPbr.roughnessMap.repeat.set(4, 4);
    stonePbr.normalMap.repeat.set(6, 6);
    stonePbr.roughnessMap.repeat.set(6, 6);
    wallpaperNorm.repeat.set(3, 2);

    const woodMat = new THREE.MeshStandardMaterial({
      map: woodPlankTex,
      normalMap: woodPbr.normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughnessMap: woodPbr.roughnessMap,
      roughness: 0.82,
      metalness: 0.05,
    });
    const wallpaperMat = new THREE.MeshStandardMaterial({
      map: wallpaperTex,
      normalMap: wallpaperNorm,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughness: 0.9,
      metalness: 0.02,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: stoneTex,
      normalMap: stonePbr.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: stonePbr.roughnessMap,
      roughness: 0.58,
      metalness: 0.14,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      map: metalTex,
      roughness: 0.55,
      metalness: 0.72,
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

    // Safe House CRT VHS Playback Desk & Trophy Shelf (#29, #40)
    const vhsDesk = new THREE.Group();
    const deskTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.9, 1.0), darkWoodMat);
    deskTop.position.y = 0.45;
    const crtBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.78, 0.75), metalMat);
    crtBox.position.set(0, 1.29, 0);
    const crtScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.76, 0.56),
      new THREE.MeshBasicMaterial({ map: crtTex })
    );
    crtScreen.position.set(0, 1.31, 0.39);
    vhsDesk.add(deskTop, crtBox, crtScreen);
    vhsDesk.position.set(-7.6, 0, 81.2);
    vhsDesk.rotation.y = 0.4;
    addStaticObstacle(vhsDesk);
    interactives.push({
      id: 'lobby_vhs_deck',
      name: '1974 Evidence CRT & VHS Deck',
      type: 'VHSTapeDeck',
      position: vhsDesk.position.clone().add(new THREE.Vector3(0, 1.2, 0)),
      mesh: crtBox,
      promptText: '[E] Play Recovered 1974 VHS Tapes',
    });

    // Trophy Shelf displaying unlockable Consecrated Blue Lantern (#29)
    const trophyShelf = new THREE.Group();
    const shelfBoard = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.12, 0.55), darkWoodMat);
    const trophyLantern = new THREE.Mesh(
      new THREE.CylinderGeometry(0.14, 0.16, 0.38, 10),
      new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0c4a6e, roughness: 0.25, metalness: 0.6 })
    );
    trophyLantern.position.set(-0.5, 0.25, 0);
    trophyShelf.add(shelfBoard, trophyLantern);
    trophyShelf.position.set(7.2, 1.75, 79.6);
    scene.add(trophyShelf);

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

    // ==================== 2. ACT I: 5-FLOOR 31-ROOM BLACKWOOD ESTATE ====================
    const estateOut = EstateBuilder.buildEstate(
      scene,
      interactives,
      hazardZones,
      wallColliders,
      doorColliders,
      lights,
      { woodMat, wallpaperMat, stoneMat, metalMat, darkWoodMat }
    );
    const porchLantern = estateOut.porchLantern;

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

    // Stun Flare Item in Crypt (gated behind WEAPONS_ENABLED)
    if (GameConfig.WEAPONS_ENABLED) {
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
    }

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
      lights,
      true
    );

    // Act II Ankle-Deep Flooded Crypt Walkway (#27) & Weeping Stone Ward (#8)
    const cryptWater = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 26),
      new THREE.MeshStandardMaterial({
        color: 0x08161c,
        roughness: 0.08,
        metalness: 0.55,
        transparent: true,
        opacity: 0.72,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      })
    );
    cryptWater.rotation.x = -Math.PI / 2;
    cryptWater.position.set(0, -4.44, -56);
    scene.add(cryptWater);
    hazardZones.push({
      id: 'hazard_crypt_flooded_walkway',
      type: 'water',
      minX: -8,
      maxX: 8,
      minZ: -69,
      maxZ: -43,
      minY: -5.5,
      maxY: -1.5,
      center: new THREE.Vector3(0, -4.4, -56),
      extraData: { slowsMovement: true },
    });

    // ==================== 6. ACT III: BLACKWOOD ABYSSAL COAL MINES ====================
    buildLevel3AbyssalMine(
      scene,
      interactives,
      hazardZones,
      wallColliders,
      doorColliders,
      expansion.creepZones,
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
      creepZones: expansion.creepZones,
      floorSurfaces: estateOut.floorSurfaces,
      stairRamps: estateOut.stairRamps,
      subFloorDustEmitter: expansion.subFloorDustEmitter,
      mannequinMeshes: expansion.mannequinMeshes,
      secretPassageGroup: expansion.secretPassageGroup,
      dumbwaiterBox: expansion.dumbwaiterBox,
      stormShutters: expansion.stormShutters,
      floorGroups: estateOut.floorGroups,
      poweredSconces: estateOut.poweredSconces,
      sconceBulbs: estateOut.sconceBulbs,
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
