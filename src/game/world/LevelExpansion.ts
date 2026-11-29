import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';
import {
  InteractiveObject,
  HazardZone,
  CrawlspaceZone,
} from './LevelBuilder';

export interface ExpansionBuildResult {
  crawlspaceZones: CrawlspaceZone[];
  subFloorDustEmitter: THREE.Points;
  mannequinMeshes: THREE.Mesh[];
  secretPassageGroup: THREE.Group;
  dumbwaiterBox: THREE.Group;
  stormShutters: THREE.Mesh[];
}

export class LevelExpansion {
  public static buildAllExpansions(
    scene: THREE.Scene,
    interactives: InteractiveObject[],
    hazardZones: HazardZone[],
    wallColliders: THREE.Box3[],
    doorColliders: Map<string, THREE.Box3>,
    lights: THREE.Light[],
    skipAct1: boolean = false
  ): ExpansionBuildResult {
    const addStatic = (mesh: THREE.Object3D) => {
      scene.add(mesh);
      mesh.updateMatrixWorld(true);
      wallColliders.push(new THREE.Box3().setFromObject(mesh));
    };

    // Shared materials
    const woodTex = ProceduralTextures.getWoodPlanks();
    const stoneTex = ProceduralTextures.getGothicCobblestone();
    const metalTex = ProceduralTextures.getRustedMetal();

    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x22170f, roughness: 0.88 });
    const lightWoodMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.82 });
    const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 });
    const rustedMetalMat = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.65, metalness: 0.7 });
    const ironMat = new THREE.MeshStandardMaterial({ color: 0x1f2326, roughness: 0.5, metalness: 0.85 });
    const murkyWaterMat = new THREE.MeshStandardMaterial({
      color: 0x1b2824,
      roughness: 0.1,
      metalness: 0.15,
      transparent: true,
      opacity: 0.78,
    });

    const crawlspaceZones: CrawlspaceZone[] = [];
    const mannequinMeshes: THREE.Mesh[] = [];
    const stormShutters: THREE.Mesh[] = [];

    if (skipAct1) {
      return {
        crawlspaceZones,
        subFloorDustEmitter: new THREE.Points(),
        mannequinMeshes,
        secretPassageGroup: new THREE.Group(),
        dumbwaiterBox: new THREE.Group(),
        stormShutters,
      };
    }

    // ==================== 1. CRAWLSPACE NETWORK (#1, #2, #4, #6, #7, #8, #10) ====================
    // Crawlway A: Foyer <-> Dining Parlor Wall-Stud Tunnel (width 1.2m, height 1.2m)
    const crawlAFoyerDining = new THREE.Group();
    crawlAFoyerDining.position.set(-5.0, 0.6, 4.0);

    // Floor & low ceiling
    const crawlAFloor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 8.0), darkWoodMat);
    crawlAFloor.position.set(0, -0.55, 0);
    crawlAFoyerDining.add(crawlAFloor);

    const crawlACeil = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 8.0), darkWoodMat);
    crawlACeil.position.set(0, 0.55, 0);
    crawlAFoyerDining.add(crawlACeil);

    // Wall 2x4 studs with horizontal slat peepholes looking into Dining Parlor & Foyer (#1)
    for (let z = -3.5; z <= 3.5; z += 1.2) {
      const studL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), darkWoodMat);
      studL.position.set(-0.55, 0, z);
      crawlAFoyerDining.add(studL);

      const studR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), darkWoodMat);
      studR.position.set(0.55, 0, z);
      crawlAFoyerDining.add(studR);

      // Horizontal slats with gaps for viewing
      for (let y = -0.4; y <= 0.4; y += 0.22) {
        const slatL = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 1.0), darkWoodMat);
        slatL.position.set(-0.58, y, z + 0.5);
        crawlAFoyerDining.add(slatL);

        const slatR = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.08, 1.0), darkWoodMat);
        slatR.position.set(0.58, y, z + 0.5);
        crawlAFoyerDining.add(slatR);
      }
    }
    scene.add(crawlAFoyerDining);

    crawlspaceZones.push({
      id: 'crawl_foyer_dining',
      name: 'Foyer-Dining Wall Crawlspace',
      box: new THREE.Box3(new THREE.Vector3(-5.7, 0, 0), new THREE.Vector3(-4.3, 1.25, 8.0)),
      ceilingY: 1.25,
      ventOpeningPos: new THREE.Vector3(-5.0, 0.6, 7.8),
    });

    // Vent Grates at ends (#4)
    const ventA1 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.1), ironMat);
    ventA1.position.set(-5.0, 0.6, 7.95);
    scene.add(ventA1);
    interactives.push({
      id: 'vent_foyer',
      name: 'Rusted Iron Vent Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(-5.0, 0.6, 7.95),
      mesh: ventA1,
      promptText: 'Unlatch Vent Quietly [E] / Kick Open [Shift+E]',
      extraData: { tunnelId: 'crawl_foyer_dining', isOpen: false },
    });

    const ventA2 = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.1, 0.1), ironMat);
    ventA2.position.set(-5.0, 0.6, 0.05);
    scene.add(ventA2);
    interactives.push({
      id: 'vent_dining',
      name: 'Rusted Iron Vent Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(-5.0, 0.6, 0.05),
      mesh: ventA2,
      promptText: 'Unlatch Vent Quietly [E] / Kick Open [Shift+E]',
      extraData: { tunnelId: 'crawl_foyer_dining', isOpen: false },
    });

    // Crawlway B: Kitchen <-> Master Study Wall Tunnel (along Z = -2.0, X: 12 to 24)
    const crawlBKitchenStudy = new THREE.Group();
    crawlBKitchenStudy.position.set(18.0, 0.6, -2.0);
    const crawlBFloor = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.1, 1.2), darkWoodMat);
    crawlBFloor.position.set(0, -0.55, 0);
    crawlBKitchenStudy.add(crawlBFloor);
    const crawlBCeil = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.1, 1.2), darkWoodMat);
    crawlBCeil.position.set(0, 0.55, 0);
    crawlBKitchenStudy.add(crawlBCeil);

    // Studs & Peepholes
    for (let x = -5.0; x <= 5.0; x += 1.5) {
      const studN = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), darkWoodMat);
      studN.position.set(x, 0, -0.55);
      crawlBKitchenStudy.add(studN);
      const studS = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 0.1), darkWoodMat);
      studS.position.set(x, 0, 0.55);
      crawlBKitchenStudy.add(studS);
    }
    scene.add(crawlBKitchenStudy);

    crawlspaceZones.push({
      id: 'crawl_kitchen_study',
      name: 'Kitchen-Study Wall Crawlspace',
      box: new THREE.Box3(new THREE.Vector3(12.2, 0, -2.7), new THREE.Vector3(23.8, 1.25, -1.3)),
      ceilingY: 1.25,
      ventOpeningPos: new THREE.Vector3(12.5, 0.6, -2.0),
    });

    const ventB1 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 1.1), ironMat);
    ventB1.position.set(12.4, 0.6, -2.0);
    scene.add(ventB1);
    interactives.push({
      id: 'vent_kitchen',
      name: 'Kitchen Vent Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(12.4, 0.6, -2.0),
      mesh: ventB1,
      promptText: 'Unlatch Vent Quietly [E] / Kick Open [Shift+E]',
      extraData: { tunnelId: 'crawl_kitchen_study', isOpen: false },
    });

    const ventB2 = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.1, 1.1), ironMat);
    ventB2.position.set(23.6, 0.6, -2.0);
    scene.add(ventB2);
    interactives.push({
      id: 'vent_study',
      name: 'Study Vent Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(23.6, 0.6, -2.0),
      mesh: ventB2,
      promptText: 'Unlatch Vent Quietly [E] / Kick Open [Shift+E]',
      extraData: { tunnelId: 'crawl_kitchen_study', isOpen: false },
    });

    // Crawlway C: Hallway <-> Utility Basement Deep Wall Tunnel (X = 3.0, Z: -26 to -14)
    const crawlCHallwayBasement = new THREE.Group();
    crawlCHallwayBasement.position.set(3.0, 0.6, -20.0);
    const crawlCFloor = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 12.0), darkWoodMat);
    crawlCFloor.position.set(0, -0.55, 0);
    crawlCHallwayBasement.add(crawlCFloor);
    const crawlCCeil = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.1, 12.0), darkWoodMat);
    crawlCCeil.position.set(0, 0.55, 0);
    crawlCHallwayBasement.add(crawlCCeil);
    scene.add(crawlCHallwayBasement);

    crawlspaceZones.push({
      id: 'crawl_hallway_basement',
      name: 'Basement Utility Crawlspace',
      box: new THREE.Box3(new THREE.Vector3(2.3, 0, -26.5), new THREE.Vector3(3.7, 1.25, -13.5)),
      ceilingY: 1.25,
      ventOpeningPos: new THREE.Vector3(3.0, 0.6, -14.0),
    });

    // Collapsed Timber Branch (#6) (Blocking side alcove)
    const timberDebris = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.8), darkWoodMat);
    timberDebris.position.set(3.0, 0.5, -23.5);
    timberDebris.rotation.set(0.2, 0.4, 0.1);
    addStatic(timberDebris);

    // Crawl Space Centipedes / Rats Hazard Zone (#7)
    hazardZones.push({
      id: 'hazard_crawl_vermin',
      type: 'centipedes',
      minX: 2.3,
      maxX: 3.7,
      minZ: -21.0,
      maxZ: -19.0,
      center: new THREE.Vector3(3.0, 0.4, -20.0),
    });

    // Scalding Steam Pipe & Steam Jet (#8)
    const steamPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2, 12), rustedMetalMat);
    steamPipe.rotation.z = Math.PI / 2;
    steamPipe.position.set(3.0, 0.95, -25.0);
    scene.add(steamPipe);

    const steamJetMesh = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.8, 8),
      new THREE.MeshBasicMaterial({ color: 0xddffff, transparent: true, opacity: 0.55 })
    );
    steamJetMesh.rotation.x = Math.PI;
    steamJetMesh.position.set(3.0, 0.55, -25.0);
    scene.add(steamJetMesh);

    hazardZones.push({
      id: 'hazard_steam_jet',
      type: 'steam',
      minX: 2.4,
      maxX: 3.6,
      minZ: -25.5,
      maxZ: -24.5,
      center: new THREE.Vector3(3.0, 0.6, -25.0),
      extraData: { active: true, mesh: steamJetMesh },
    });

    // Brass Boiler Valve in Utility Basement to turn off steam (#8)
    const boilerValve = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.05, 8, 16),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, metalness: 0.8, roughness: 0.3 })
    );
    boilerValve.position.set(-6.5, 2.0, -34.8);
    scene.add(boilerValve);
    interactives.push({
      id: 'valve_boiler_steam',
      name: 'Brass Boiler Steam Valve',
      type: 'SteamValve',
      position: new THREE.Vector3(-6.5, 2.0, -34.8),
      mesh: boilerValve,
      promptText: 'Turn Off Scalding Steam Valve [E]',
      extraData: { isShut: false, steamJetMesh },
    });

    // Sub-Floor Foundation Trench (#2) (Y: -1.2 to 0.0, beneath Grand Hallway & Dining)
    const trenchFloor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 22.0), stoneMat);
    trenchFloor.position.set(-5.0, -1.2, -11.0);
    trenchFloor.receiveShadow = true;
    scene.add(trenchFloor);

    // Gapped floorboards ceiling overhead (#2)
    for (let z = -22; z <= 0; z += 0.45) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.08, 0.38), darkWoodMat);
      plank.position.set(-5.0, -0.05, z);
      scene.add(plank);
    }

    crawlspaceZones.push({
      id: 'crawl_subfloor_trench',
      name: 'Sub-Floor Foundation Trench',
      box: new THREE.Box3(new THREE.Vector3(-13.0, -1.3, -22.0), new THREE.Vector3(3.0, 0.05, 0.0)),
      ceilingY: 0.05,
      ventOpeningPos: new THREE.Vector3(0.0, 0.0, -4.0),
    });

    // Floor Grates into Sub-Floor
    const floorGrateHall = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 1.4), ironMat);
    floorGrateHall.position.set(0.0, 0.02, -4.0);
    scene.add(floorGrateHall);
    interactives.push({
      id: 'grate_subfloor_hall',
      name: 'Iron Floor Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(0.0, 0.02, -4.0),
      mesh: floorGrateHall,
      promptText: 'Descend into Sub-Floor Trench [E]',
      extraData: { targetPos: new THREE.Vector3(0.0, -0.9, -4.0) },
    });

    const floorGrateDining = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 1.4), ironMat);
    floorGrateDining.position.set(-9.0, 0.02, -14.0);
    scene.add(floorGrateDining);
    interactives.push({
      id: 'grate_subfloor_dining',
      name: 'Dining Floor Grate',
      type: 'VentGrate',
      position: new THREE.Vector3(-9.0, 0.02, -14.0),
      mesh: floorGrateDining,
      promptText: 'Descend into Sub-Floor Trench [E]',
      extraData: { targetPos: new THREE.Vector3(-9.0, -0.9, -14.0) },
    });

    // Falling Dust Particle Emitter beneath Floorboards (#2)
    const dustCount = 450;
    const dustGeo = new THREE.BufferGeometry();
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount * 3; i += 3) {
      dustPos[i] = -5.0 + (Math.random() - 0.5) * 14;
      dustPos[i + 1] = -0.1 - Math.random() * 1.0;
      dustPos[i + 2] = -11.0 + (Math.random() - 0.5) * 20;
    }
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustMat = new THREE.PointsMaterial({
      color: 0x9c8874,
      size: 0.08,
      transparent: true,
      opacity: 0.4,
    });
    const subFloorDustEmitter = new THREE.Points(dustGeo, dustMat);
    scene.add(subFloorDustEmitter);

    // One-Way Drop Chute from Study down into Sub-Floor (#10)
    const chuteMouth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 0.8), ironMat);
    chuteMouth.position.set(24.5, 1.1, 5.0);
    scene.add(chuteMouth);
    interactives.push({
      id: 'chute_study',
      name: 'Laundry & Coal Chute',
      type: 'DropChute',
      position: new THREE.Vector3(24.5, 1.1, 5.0),
      mesh: chuteMouth,
      promptText: 'Slide Down Emergency Laundry Chute [E]',
      extraData: { dropTarget: new THREE.Vector3(-2.0, -0.9, -6.0) },
    });

    // ==================== 2. 2ND FLOOR & ATTIC WING (#11, #26) ====================
    // Wooden Staircase rising from Grand Hallway (Z: -10 to -2, Y: 0 to 5.0)
    const stepCount = 14;
    for (let i = 0; i < stepCount; i++) {
      const stepY = (i + 1) * (5.0 / stepCount);
      const stepZ = -10.0 + (i * (8.0 / stepCount));
      const step = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.36, 0.7), darkWoodMat);
      step.position.set(0.0, stepY - 0.18, stepZ);
      addStatic(step);
    }

    // 2nd Floor Gallery Platform & Railings (Y = 5.0)
    const galleryFloor = new THREE.Mesh(new THREE.BoxGeometry(34.0, 0.3, 24.0), lightWoodMat);
    galleryFloor.position.set(0.0, 4.85, -8.0);
    galleryFloor.receiveShadow = true;
    scene.add(galleryFloor);

    // Gallery Balustrade / Railing
    const railingW = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 14.0), darkWoodMat);
    railingW.position.set(-2.0, 5.5, -8.0);
    addStatic(railingW);
    const railingE = new THREE.Mesh(new THREE.BoxGeometry(0.2, 1.1, 14.0), darkWoodMat);
    railingE.position.set(2.0, 5.5, -8.0);
    addStatic(railingE);

    // Master Bedroom on 2nd Floor (X: -16 to -3, Z: -16 to 2, Y = 5.0)
    const bedFrame = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.2, 4.0), darkWoodMat);
    bedFrame.position.set(-10.0, 5.6, -6.0);
    addStatic(bedFrame);

    const bedroomDoor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.0, 0.3), darkWoodMat);
    bedroomDoor.position.set(-3.0, 6.8, -2.0);
    addStatic(bedroomDoor);
    doorColliders.set('door_bedroom', new THREE.Box3().setFromObject(bedroomDoor));

    interactives.push({
      id: 'door_bedroom',
      name: 'Master Bedroom Door',
      type: 'Door',
      position: new THREE.Vector3(-3.0, 6.8, -2.0),
      mesh: bedroomDoor,
      promptText: 'Locked by Brass Estate Key [E]',
      extraData: { isLocked: true, requiredKey: 'Brass Estate Key' },
    });

    // Vanity Dresser with Searchable Drawers (#38)
    const vanityDresser = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.2, 1.2), darkWoodMat);
    vanityDresser.position.set(-14.0, 6.1, -12.0);
    addStatic(vanityDresser);
    interactives.push({
      id: 'drawer_vanity',
      name: 'Antique Vanity Dresser',
      type: 'Drawer',
      position: new THREE.Vector3(-14.0, 6.1, -12.0),
      mesh: vanityDresser,
      promptText: 'Search Dresser Drawer [E]',
      extraData: { searched: false, containsItem: 'Bandage' },
    });

    // Sewing & Nursery Room on 2nd Floor (X: 3 to 16, Z: -16 to 2, Y = 5.0)
    const sewingTable = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 1.4), darkWoodMat);
    sewingTable.position.set(10.0, 5.9, -6.0);
    addStatic(sewingTable);

    // 3 Weeping Tailoring Mannequins (#26)
    const mannequinPositions = [
      new THREE.Vector3(7.0, 5.0, -10.0),
      new THREE.Vector3(12.0, 5.0, -12.0),
      new THREE.Vector3(13.0, 5.0, -4.0),
    ];
    for (let i = 0; i < mannequinPositions.length; i++) {
      const pos = mannequinPositions[i];
      const mGroup = new THREE.Group();
      mGroup.position.copy(pos);

      const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.6, 8), darkWoodMat);
      stand.position.y = 0.8;
      mGroup.add(stand);

      const torso = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.22, 1.4, 12),
        new THREE.MeshStandardMaterial({ color: 0xdec8a8, roughness: 0.9 })
      );
      torso.position.y = 1.9;
      mGroup.add(torso);

      scene.add(mGroup);
      mannequinMeshes.push(torso);
    }

    // Attic Rafters (Y = 8.5)
    const atticBeam1 = new THREE.Mesh(new THREE.BoxGeometry(34.0, 0.4, 0.4), darkWoodMat);
    atticBeam1.position.set(0.0, 8.5, -8.0);
    addStatic(atticBeam1);
    const atticBeam2 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 24.0), darkWoodMat);
    atticBeam2.position.set(0.0, 8.5, -8.0);
    addStatic(atticBeam2);

    // Attic Drop Ladder Trapdoor
    const atticHatch = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 1.4), darkWoodMat);
    atticHatch.position.set(8.0, 8.4, -2.0);
    scene.add(atticHatch);
    interactives.push({
      id: 'attic_hatch',
      name: 'Attic Drop Rafters Hatch',
      type: 'VentGrate',
      position: new THREE.Vector3(8.0, 8.4, -2.0),
      mesh: atticHatch,
      promptText: 'Drop Down from Attic Rafters [E]',
      extraData: { targetPos: new THREE.Vector3(8.0, 5.2, -2.0) },
    });

    // ==================== 3. EXTERIOR STORMY BACKWOODS YARD (#12, #15) ====================
    // Tool Shed (X: 16 to 22, Z: 28 to 34)
    const shedWalls = new THREE.Mesh(new THREE.BoxGeometry(6.0, 3.6, 6.0), darkWoodMat);
    shedWalls.position.set(19.0, 1.8, 31.0);
    addStatic(shedWalls);

    const shedDoor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.0, 0.2), rustedMetalMat);
    shedDoor.position.set(19.0, 1.5, 27.9);
    addStatic(shedDoor);
    doorColliders.set('door_shed', new THREE.Box3().setFromObject(shedDoor));

    interactives.push({
      id: 'door_shed',
      name: 'Weathered Tool Shed Door',
      type: 'Door',
      position: new THREE.Vector3(19.0, 1.5, 27.9),
      mesh: shedDoor,
      promptText: 'Locked by Rusted Shed Key [E]',
      extraData: { isLocked: true, requiredKey: 'Rusted Shed Key' },
    });

    // Heavy Bolt Cutters on Shed Workbench (#15)
    const boltCuttersMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.25, 0.8, 0.15),
      new THREE.MeshStandardMaterial({ color: 0xd90429, metalness: 0.8, roughness: 0.2 })
    );
    boltCuttersMesh.position.set(20.5, 1.8, 31.5);
    scene.add(boltCuttersMesh);
    interactives.push({
      id: 'item_bolt_cutters',
      name: 'Heavy Bolt Cutters',
      type: 'ItemPickup',
      position: new THREE.Vector3(20.5, 1.8, 31.5),
      mesh: boltCuttersMesh,
      promptText: 'Take Heavy Bolt Cutters [E]',
      extraData: { itemType: 'BoltCutters' },
    });

    // Old Stone Well (#12) (X = -12, Z = 28)
    const wellRim = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 1.2, 16), stoneMat);
    wellRim.position.set(-12.0, 0.6, 28.0);
    addStatic(wellRim);

    // Root Cellar Outer Storm Doors (#12) (X = -20, Z = 20)
    const rootDoors = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.3, 3.0), darkWoodMat);
    rootDoors.rotation.x = -Math.PI / 6;
    rootDoors.position.set(-20.0, 0.8, 20.0);
    addStatic(rootDoors);

    // Appalachian Pine Trees (8 trees)
    const treePositions = [
      [-22, 34], [-15, 42], [2, 38], [12, 44],
      [24, 24], [25, 40], [-26, 14], [-24, 25],
    ];
    for (const [tx, tz] of treePositions) {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.45, 4.0, 8), darkWoodMat);
      trunk.position.set(tx, 2.0, tz);
      addStatic(trunk);

      for (let s = 0; s < 3; s++) {
        const foliage = new THREE.Mesh(
          new THREE.ConeGeometry(2.2 - s * 0.4, 2.6, 8),
          new THREE.MeshStandardMaterial({ color: 0x0f2416, roughness: 0.95 })
        );
        foliage.position.set(tx, 3.6 + s * 1.8, tz);
        scene.add(foliage);
      }
    }

    // ==================== 4. FLOODED BASEMENT & SUMP (#13) ====================
    // Deep pool (X: -10 to 10, Z: -36 to -44, Y = -0.3)
    const waterPool = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.3, 8.0), murkyWaterMat);
    waterPool.position.set(0.0, -0.2, -40.0);
    scene.add(waterPool);

    hazardZones.push({
      id: 'hazard_flooded_basement',
      type: 'water',
      minX: -10.0,
      maxX: 10.0,
      minZ: -44.0,
      maxZ: -36.0,
      center: new THREE.Vector3(0.0, -0.2, -40.0),
    });

    // Dry elevated wooden pallets across the water (#13)
    for (let x = -8; x <= 8; x += 3.2) {
      const pallet = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.28, 2.4), lightWoodMat);
      pallet.position.set(x, -0.05, -40.0);
      addStatic(pallet);
    }

    // ==================== 5. DUMBWAITER SHAFT (#16) ====================
    // Vertical shaft connecting Kitchen (Y = 0), Sewing Room (Y = 5), Cellar (Y = -3)
    const dumbwaiterShaft = new THREE.Mesh(new THREE.BoxGeometry(1.6, 12.0, 1.6), darkWoodMat);
    dumbwaiterShaft.position.set(15.0, 2.5, -14.0);
    addStatic(dumbwaiterShaft);

    const dumbwaiterBox = new THREE.Group();
    dumbwaiterBox.position.set(15.0, 0.8, -14.0);

    const car = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.2), lightWoodMat);
    dumbwaiterBox.add(car);
    scene.add(dumbwaiterBox);

    interactives.push({
      id: 'dumbwaiter_pulley',
      name: 'Hand-Cranked Dumbwaiter Car',
      type: 'Dumbwaiter',
      position: new THREE.Vector3(15.0, 0.8, -14.0),
      mesh: dumbwaiterBox,
      promptText: 'Crank Dumbwaiter Pulley [E]',
      extraData: { currentFloor: 1, carMesh: dumbwaiterBox },
    });

    // ==================== 6. SECRET OCCULT PORTRAIT PASSAGE (#17) ====================
    const secretPassageGroup = new THREE.Group();
    secretPassageGroup.position.set(26.0, 2.5, 6.0);

    const falseBookshelf = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4.8, 3.2), darkWoodMat);
    falseBookshelf.position.set(0, 0, 0);
    secretPassageGroup.add(falseBookshelf);
    scene.add(secretPassageGroup);
    addStatic(falseBookshelf);

    // Occult Tome with glowing spine (#17)
    const occultBook = new THREE.Mesh(
      new THREE.BoxGeometry(0.35, 0.5, 0.15),
      new THREE.MeshStandardMaterial({ color: 0x9d0208, emissive: 0x540004 })
    );
    occultBook.position.set(25.6, 2.6, 6.0);
    scene.add(occultBook);

    interactives.push({
      id: 'book_occult_passage',
      name: 'Marked Occult Grimoire',
      type: 'OccultBook',
      position: new THREE.Vector3(25.6, 2.6, 6.0),
      mesh: occultBook,
      promptText: 'Pull Marked Occult Grimoire [E]',
      extraData: { secretDoorGroup: secretPassageGroup, isOpen: false },
    });

    // ==================== 7. MULTI-STAGE ACT II CATACOMBS (#18) ====================
    // Chamber 1: The Flooded Ossuary (Z: -45 to -60) - Skull niches along walls
    for (let z = -46; z >= -58; z -= 3.0) {
      const skullNicheL = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 1.2), stoneMat);
      skullNicheL.position.set(-9.4, -3.2, z);
      scene.add(skullNicheL);
      const skullNicheR = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.8, 1.2), stoneMat);
      skullNicheR.position.set(9.4, -3.2, z);
      scene.add(skullNicheR);
    }

    // Chamber 2: The Iron Bell-Tower Vault (Z: -60 to -78) - Hanging chains & bell ropes
    for (const bz of [-64, -72]) {
      const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 6.0, 6), rustedMetalMat);
      bellChain.position.set(0.0, -1.0, bz);
      scene.add(bellChain);
    }

    // Chamber 3: Sacrificial Nave (Z: -78 to -95) - Heavy Gate Lever (#41)
    const gateLever = new THREE.Mesh(new THREE.BoxGeometry(0.4, 1.2, 0.4), ironMat);
    gateLever.position.set(6.0, -4.2, -77.5);
    scene.add(gateLever);
    interactives.push({
      id: 'lever_heavy_gate',
      name: 'Heavy Portcullis Counterweight Lever',
      type: 'HeavyGateLever',
      position: new THREE.Vector3(6.0, -4.2, -77.5),
      mesh: gateLever,
      promptText: 'Hold Heavy Gate Lever [Hold E]',
      extraData: { isHeld: false },
    });

    // ==================== 8. WEATHER-REACTIVE STORM SHUTTERS (#19) ====================
    const shutterPositions = [
      new THREE.Vector3(-18.1, 2.5, -8.0),
      new THREE.Vector3(-18.1, 2.5, -20.0),
      new THREE.Vector3(18.1, 2.5, -8.0),
      new THREE.Vector3(18.1, 2.5, 4.0),
    ];
    for (let i = 0; i < shutterPositions.length; i++) {
      const sPos = shutterPositions[i];
      const shutter = new THREE.Mesh(new THREE.BoxGeometry(0.15, 2.8, 2.0), darkWoodMat);
      shutter.position.copy(sPos);
      scene.add(shutter);
      stormShutters.push(shutter);

      interactives.push({
        id: `shutter_${i + 1}`,
        name: 'Storm Window Shutter',
        type: 'StormShutter',
        position: sPos,
        mesh: shutter,
        promptText: 'Latch Storm Shutter Shut [E]',
        extraData: { isOpen: false, shutterMesh: shutter },
      });
    }

    // ==================== 9. SAFE HOUSE WORKBENCH & TROPHY WALL (#45, #46) ====================
    // Perk Workbench in Safe House Lobby (X = -5, Z = 87)
    const workbenchMesh = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.8, 1.6), darkWoodMat);
    workbenchMesh.position.set(-5.0, 0.9, 87.0);
    addStatic(workbenchMesh);

    const workbenchLamp = new THREE.PointLight(0x48cae4, 1.8, 8);
    workbenchLamp.position.set(-5.0, 2.2, 87.0);
    scene.add(workbenchLamp);
    lights.push(workbenchLamp);

    interactives.push({
      id: 'workbench_perks',
      name: 'Survival Perk Workbench',
      type: 'PerkWorkbench',
      position: new THREE.Vector3(-5.0, 0.9, 87.0),
      mesh: workbenchMesh,
      promptText: 'Equip Survival Perk [E]',
    });

    // Trophy Wall display shelves (Z = 79.5, X: -8 to 8)
    const shelfMesh = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.2, 0.8), darkWoodMat);
    shelfMesh.position.set(0.0, 3.8, 79.8);
    scene.add(shelfMesh);

    // 4 Displayed Trophies (#45)
    // 1. Cracked Porcelain Mask
    const maskTrophy = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xdec8a8, roughness: 0.6 })
    );
    maskTrophy.position.set(-3.5, 4.15, 79.8);
    scene.add(maskTrophy);

    // 2. Rusted Meat Hook
    const hookTrophy = new THREE.Mesh(
      new THREE.TorusGeometry(0.2, 0.05, 8, 16, Math.PI * 1.3),
      rustedMetalMat
    );
    hookTrophy.position.set(-1.2, 4.15, 79.8);
    scene.add(hookTrophy);

    // 3. Golden VHS Reel
    const vhsTrophy = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.08, 16),
      new THREE.MeshStandardMaterial({ color: 0xffb703, metalness: 0.9, roughness: 0.2 })
    );
    vhsTrophy.position.set(1.2, 4.15, 79.8);
    scene.add(vhsTrophy);

    // 4. Gothic Crypt Relic
    const relicTrophy = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22),
      new THREE.MeshStandardMaterial({ color: 0x7209b7, emissive: 0x3a0ca3, roughness: 0.3 })
    );
    relicTrophy.position.set(3.5, 4.15, 79.8);
    scene.add(relicTrophy);

    // ==================== 10. SURVIVAL PICKUPS & HAZARDS (#15, #30, #33, #34, #36, #39, #40) ====================
    // Rusted Shed Key (#15) in Dining Room Drawer
    const shedKeyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.35, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x8a5a36, metalness: 0.8, roughness: 0.4 })
    );
    shedKeyMesh.position.set(-10.0, 2.2, -6.0);
    scene.add(shedKeyMesh);
    interactives.push({
      id: 'key_rusted_shed',
      name: 'Rusted Shed Key',
      type: 'ItemPickup',
      position: new THREE.Vector3(-10.0, 2.2, -6.0),
      mesh: shedKeyMesh,
      promptText: 'Pick Up Rusted Shed Key [E]',
      extraData: { itemType: 'ShedKey' },
    });

    // Brass Estate Key (#15) in Study Hidden Alcove
    const estateKeyMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.35, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xd4a373, metalness: 0.9, roughness: 0.2 })
    );
    estateKeyMesh.position.set(28.0, 1.5, 6.0);
    scene.add(estateKeyMesh);
    interactives.push({
      id: 'key_brass_estate',
      name: 'Brass Estate Key',
      type: 'ItemPickup',
      position: new THREE.Vector3(28.0, 1.5, 6.0),
      mesh: estateKeyMesh,
      promptText: 'Pick Up Brass Estate Key [E]',
      extraData: { itemType: 'EstateKey' },
    });

    // 1974 Polaroid Flash Camera (#33) in Study Desk
    const cameraMesh = new THREE.Mesh(
      new THREE.BoxGeometry(0.5, 0.35, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x2b2d42, roughness: 0.5 })
    );
    cameraMesh.position.set(22.0, 2.6, 6.0);
    scene.add(cameraMesh);
    interactives.push({
      id: 'item_polaroid_camera',
      name: '1974 Polaroid Flash Camera',
      type: 'ItemPickup',
      position: new THREE.Vector3(22.0, 2.6, 6.0),
      mesh: cameraMesh,
      promptText: 'Pick Up 1974 Polaroid Camera [E] (Press [Q] to Flash)',
      extraData: { itemType: 'PolaroidCamera', flashBulbs: 3 },
    });

    // Throwable Glass Bottles (#34) (Kitchen & Basement)
    const bottle1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a9d8f, transparent: true, opacity: 0.75 })
    );
    bottle1.position.set(25.0, 2.4, -12.0);
    scene.add(bottle1);
    interactives.push({
      id: 'item_bottle_kitchen',
      name: 'Empty Glass Bottle',
      type: 'ItemPickup',
      position: new THREE.Vector3(25.0, 2.4, -12.0),
      mesh: bottle1,
      promptText: 'Pick Up Empty Glass Bottle [E] (Press [T] to Toss)',
      extraData: { itemType: 'GlassBottle' },
    });

    const bottle2 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8),
      new THREE.MeshStandardMaterial({ color: 0x2a9d8f, transparent: true, opacity: 0.75 })
    );
    bottle2.position.set(-6.0, 1.2, -32.0);
    scene.add(bottle2);
    interactives.push({
      id: 'item_bottle_basement',
      name: 'Empty Glass Bottle',
      type: 'ItemPickup',
      position: new THREE.Vector3(-6.0, 1.2, -32.0),
      mesh: bottle2,
      promptText: 'Pick Up Empty Glass Bottle [E] (Press [T] to Toss)',
      extraData: { itemType: 'GlassBottle' },
    });

    // Laudanum Vial & Bandages (#36)
    const laudanumMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.3, 8),
      new THREE.MeshStandardMaterial({ color: 0x9b5de5, roughness: 0.3 })
    );
    laudanumMesh.position.set(-16.0, 2.5, -4.0);
    scene.add(laudanumMesh);
    interactives.push({
      id: 'item_laudanum',
      name: 'Apothecary Laudanum Sedative',
      type: 'ItemPickup',
      position: new THREE.Vector3(-16.0, 2.5, -4.0),
      mesh: laudanumMesh,
      promptText: 'Take Laudanum Vial [E] (+45% Sanity)',
      extraData: { itemType: 'Laudanum' },
    });

    const bandageMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0xedf2f4, roughness: 0.9 })
    );
    bandageMesh.position.set(-12.0, 6.2, -12.0);
    scene.add(bandageMesh);
    interactives.push({
      id: 'item_bandage',
      name: 'Clean Medical Bandages',
      type: 'ItemPickup',
      position: new THREE.Vector3(-12.0, 6.2, -12.0),
      mesh: bandageMesh,
      promptText: 'Take Medical Bandages [E] (Treats Wounds)',
      extraData: { itemType: 'Bandage' },
    });

    // Overloaded Corroded Fuse Hazard (#39)
    const corrodedFuseMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12),
      new THREE.MeshStandardMaterial({ color: 0x588157, metalness: 0.5, roughness: 0.8 })
    );
    corrodedFuseMesh.rotation.z = Math.PI / 2;
    corrodedFuseMesh.position.set(4.0, 1.2, -34.0);
    scene.add(corrodedFuseMesh);
    interactives.push({
      id: 'fuse_corroded',
      name: 'Corroded 30A Fuse',
      type: 'ItemPickup',
      position: new THREE.Vector3(4.0, 1.2, -34.0),
      mesh: corrodedFuseMesh,
      promptText: 'Pick Up Corroded Fuse [E]',
      extraData: { itemType: 'Fuse', isCorroded: true },
    });

    // Found-Footage VHS Evidence Tapes (#40)
    const vhsTapeData = [
      { id: 'vhs_01', name: 'VHS Tape #01: The Harvest', pos: new THREE.Vector3(-8.0, 2.2, -10.0) },
      { id: 'vhs_02', name: 'VHS Tape #02: The Dig', pos: new THREE.Vector3(2.0, 1.2, -32.0) },
      { id: 'vhs_03', name: 'VHS Tape #03: The Ritual', pos: new THREE.Vector3(10.0, 6.1, -10.0) },
    ];
    for (const vt of vhsTapeData) {
      const vhsMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.3, 0.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })
      );
      vhsMesh.position.copy(vt.pos);
      scene.add(vhsMesh);
      interactives.push({
        id: vt.id,
        name: vt.name,
        type: 'ItemPickup',
        position: vt.pos,
        mesh: vhsMesh,
        promptText: `Pick Up ${vt.name} [E]`,
        extraData: { itemType: 'VHSTape', tapeTitle: vt.name },
      });
    }

    // Study VCR / TV Deck (#40)
    const vcrDeck = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.5, 0.9), rustedMetalMat);
    vcrDeck.position.set(18.0, 2.3, 8.0);
    scene.add(vcrDeck);
    interactives.push({
      id: 'vcr_tv_deck',
      name: '1970s CRT VCR Tape Deck',
      type: 'VHSTapeDeck',
      position: new THREE.Vector3(18.0, 2.3, 8.0),
      mesh: vcrDeck,
      promptText: 'Insert VHS Evidence Tape [E]',
    });

    // Bone-Chime Doorway Traps (#30) (Hallway & Kitchen Doorways)
    const chimePositions = [
      new THREE.Vector3(0.0, 3.2, 0.0),
      new THREE.Vector3(12.0, 3.2, -2.0),
    ];
    for (let i = 0; i < chimePositions.length; i++) {
      const cPos = chimePositions[i];
      const chimeMesh = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 0.8, 0.2),
        new THREE.MeshStandardMaterial({ color: 0xe9d8a6, roughness: 0.9 })
      );
      chimeMesh.position.copy(cPos);
      scene.add(chimeMesh);

      interactives.push({
        id: `trap_bone_chime_${i + 1}`,
        name: 'Bone-Chime Doorway Trap',
        type: 'BoneChime',
        position: cPos,
        mesh: chimeMesh,
        promptText: 'Carefully Disarm Bone-Chime Trap [E]',
        extraData: { isDisarmed: false },
      });

      hazardZones.push({
        id: `hazard_bonechime_${i + 1}`,
        type: 'bonechime',
        minX: cPos.x - 1.0,
        maxX: cPos.x + 1.0,
        minZ: cPos.z - 0.5,
        maxZ: cPos.z + 0.5,
        center: cPos,
        extraData: { isDisarmed: false },
      });
    }

    return {
      crawlspaceZones,
      subFloorDustEmitter,
      mannequinMeshes,
      secretPassageGroup,
      dumbwaiterBox,
      stormShutters,
    };
  }
}
