import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';
import { InteractiveObject, HazardZone, CreepZone } from './LevelBuilder';
import { GameConfig } from '../config/GameConfig';

export function createBatteryPackMesh(): THREE.Group {
  const group = new THREE.Group();

  // Dark steel cylinder body
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.42, 12),
    new THREE.MeshStandardMaterial({ color: 0x1b1e23, metalness: 0.75, roughness: 0.35 })
  );
  body.position.y = 0.21;
  group.add(body);

  // Vintage 1970s amber label band
  const label = new THREE.Mesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.24, 12),
    new THREE.MeshStandardMaterial({
      color: 0xfb8500,
      emissive: 0x5c2c00,
      metalness: 0.35,
      roughness: 0.45,
    })
  );
  label.position.y = 0.21;
  group.add(label);

  // Brass positive terminal cap
  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(0.06, 0.06, 0.06, 10),
    new THREE.MeshStandardMaterial({ color: 0xd4a373, metalness: 0.9, roughness: 0.25 })
  );
  cap.position.y = 0.44;
  group.add(cap);

  return group;
}

function createMineLockerMesh(mat: THREE.Material, accentMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const body = new THREE.Mesh(new THREE.BoxGeometry(2.2, 4.4, 1.6), mat);
  body.position.y = 2.2;
  body.castShadow = true;
  group.add(body);

  const ventSlit = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.12, 0.06), accentMat);
  ventSlit.position.set(0, 2.75, 0.82);
  group.add(ventSlit);
  return group;
}

function createRelayConsoleMesh(metalMat: THREE.Material): { group: THREE.Group; light: THREE.PointLight; bulb: THREE.Mesh } {
  const group = new THREE.Group();

  const housing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.4, 0.8), metalMat);
  housing.position.y = 1.2;
  housing.castShadow = true;
  group.add(housing);

  const lever = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, 0.7, 8),
    new THREE.MeshStandardMaterial({ color: 0xc8963e, metalness: 0.8, roughness: 0.3 })
  );
  lever.rotation.x = Math.PI / 4;
  lever.position.set(0.4, 1.5, 0.45);
  group.add(lever);

  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xff2a2a,
    emissive: 0xaa0000,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), bulbMat);
  bulb.position.set(0, 2.15, 0.42);
  group.add(bulb);

  const light = new THREE.PointLight(0xff2a2a, 1.8, 7);
  light.position.set(0, 2.2, 0.7);
  group.add(light);

  return { group, light, bulb };
}

function createOreCartMesh(metalMat: THREE.Material, darkWoodMat: THREE.Material): THREE.Group {
  const group = new THREE.Group();

  const tub = new THREE.Mesh(new THREE.BoxGeometry(1.7, 1.1, 2.4), metalMat);
  tub.position.y = 0.85;
  tub.rotation.z = 0.28; // tilted/derailed
  tub.castShadow = true;
  group.add(tub);

  const coal = new THREE.Mesh(
    new THREE.DodecahedronGeometry(0.75),
    new THREE.MeshStandardMaterial({ color: 0x0d0e11, roughness: 0.95 })
  );
  coal.position.set(-0.1, 1.25, 0);
  group.add(coal);

  const wheelGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 10);
  for (const [wx, wz] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) {
    const wheel = new THREE.Mesh(wheelGeo, darkWoodMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(wx, 0.25, wz);
    group.add(wheel);
  }

  return group;
}

export function buildLevel3AbyssalMine(
  scene: THREE.Scene,
  interactives: InteractiveObject[],
  hazardZones: HazardZone[],
  wallColliders: THREE.Box3[],
  doorColliders: Map<string, THREE.Box3>,
  creepZones: CreepZone[],
  lights: THREE.Light[]
) {
  const addStatic = (mesh: THREE.Object3D) => {
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
    wallColliders.push(new THREE.Box3().setFromObject(mesh));
  };

  const stoneTex = ProceduralTextures.getGothicCobblestone();
  const woodTex = ProceduralTextures.getWoodPlanks();
  const metalTex = ProceduralTextures.getRustedMetal();

  const rockMat = new THREE.MeshStandardMaterial({ map: stoneTex, color: 0x4b4f58, roughness: 0.92, metalness: 0.08 });
  const timberMat = new THREE.MeshStandardMaterial({ map: woodTex, color: 0x5c422c, roughness: 0.88 });
  const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x1e140d, roughness: 0.9 });
  const metalMat = new THREE.MeshStandardMaterial({ map: metalTex, roughness: 0.6, metalness: 0.75 });
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x13201d,
    roughness: 0.12,
    metalness: 0.2,
    transparent: true,
    opacity: 0.82,
  });

  const Y_FLOOR = -12.0;

  // ==================== 1. MAIN MINE CAVERN SHELL (X: -22 to 22, Z: -102 to -172) ====================
  const mineFloor = new THREE.Mesh(new THREE.BoxGeometry(44, 0.4, 70), rockMat);
  mineFloor.position.set(0, Y_FLOOR - 0.2, -137);
  mineFloor.receiveShadow = true;
  scene.add(mineFloor);

  const mineCeil = new THREE.Mesh(new THREE.BoxGeometry(44, 0.4, 70), rockMat);
  mineCeil.position.set(0, -6.0, -137);
  scene.add(mineCeil);

  // Outer perimeter rock walls
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(44, 6.2, 0.6), rockMat);
  wallN.position.set(0, -9.0, -102);
  addStatic(wallN);

  const wallS = new THREE.Mesh(new THREE.BoxGeometry(44, 6.2, 0.6), rockMat);
  wallS.position.set(0, -9.0, -172);
  addStatic(wallS);

  const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 70), rockMat);
  wallW.position.set(-22, -9.0, -137);
  addStatic(wallW);

  const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 70), rockMat);
  wallE.position.set(22, -9.0, -137);
  addStatic(wallE);

  // ==================== 2. ZONE 1: MINE SHAFT AIRLOCK (Z: -102 to -118, X: -8 to 8) ====================
  const airlockWallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 16), rockMat);
  airlockWallW.position.set(-8, -9.0, -110);
  addStatic(airlockWallW);

  const airlockWallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 16), rockMat);
  airlockWallE.position.set(8, -9.0, -110);
  addStatic(airlockWallE);

  // Airlock south divider at Z = -118 with central rail tunnel (X: -2.8 to 2.8)
  const airlockDivW = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 0.5), rockMat);
  airlockDivW.position.set(-5.4, -9.0, -118);
  addStatic(airlockDivW);

  const airlockDivE = new THREE.Mesh(new THREE.BoxGeometry(5.2, 6.2, 0.5), rockMat);
  airlockDivE.position.set(5.4, -9.0, -118);
  addStatic(airlockDivE);

  const airlockLintel = new THREE.Mesh(new THREE.BoxGeometry(5.6, 2.0, 0.5), timberMat);
  airlockLintel.position.set(0, -7.0, -118);
  addStatic(airlockLintel);

  // Caged Mining Work-Lamp
  const airlockLamp = new THREE.PointLight(0xff9e2c, 2.1, 16);
  airlockLamp.position.set(0, -7.2, -108);
  scene.add(airlockLamp);
  lights.push(airlockLamp);

  // Supply crates with Lore Note #4 & Battery
  const crateL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), timberMat);
  crateL.position.set(-4.8, Y_FLOOR + 0.7, -109);
  addStatic(crateL);

  const note4 = new THREE.Mesh(
    new THREE.PlaneGeometry(0.65, 0.85),
    new THREE.MeshStandardMaterial({ color: 0xe5dcc3, roughness: 0.9 })
  );
  note4.rotation.x = -Math.PI / 2;
  note4.position.set(-4.8, Y_FLOOR + 1.42, -109);
  scene.add(note4);
  interactives.push({
    id: 'note_mine_ledger',
    name: '1971 Foreman Collapse Ledger',
    type: 'LoreNote',
    position: new THREE.Vector3(-4.8, Y_FLOOR + 1.42, -109),
    mesh: note4,
    promptText: 'Read Foreman Collapse Ledger [E]',
    extraData: {
      title: 'Blackwood Shaft #3 — Collapse Ledger (1971)',
      body: 'Seam 4 broke into a limestone hollow older than the county. The creature followed the air return shaft down here. To raise the blast gate and energize the Extraction Lift, throw all 3 Power Relays: West Sump Pump, East Foreman Lockup, and Deep Hollow Niche. Watch your flashlight cells—the dark down here eats batteries fast.',
    },
  });

  const crateR = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.6), timberMat);
  crateR.position.set(4.8, Y_FLOOR + 0.7, -110);
  addStatic(crateR);

  const batAirlock = createBatteryPackMesh();
  batAirlock.position.set(4.8, Y_FLOOR + 1.4, -110);
  scene.add(batAirlock);
  interactives.push({
    id: 'battery_l3_airlock',
    name: 'Heavy-Duty D-Cell Battery',
    type: 'ItemPickup',
    position: new THREE.Vector3(4.8, Y_FLOOR + 1.5, -110),
    mesh: batAirlock,
    promptText: 'Pick Up D-Cell Battery (+50%) [E]',
    extraData: { itemType: 'Battery' },
  });

  // ==================== 3. ZONE 2: CENTRAL RAIL JUNCTION (Z: -118 to -148, X: -8 to 8) ====================
  // Narrow-gauge iron mine rails
  for (const rx of [-0.75, 0.75]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 60), metalMat);
    rail.position.set(rx, Y_FLOOR + 0.05, -135);
    scene.add(rail);
  }
  for (let rz = -105; rz >= -164; rz -= 1.8) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.08, 0.25), darkWoodMat);
    tie.position.set(0, Y_FLOOR + 0.02, rz);
    scene.add(tie);
  }

  // Timber Support Bents along drift
  for (const bz of [-122, -134, -144]) {
    const postL = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.8, 0.4), timberMat);
    postL.position.set(-3.1, -9.1, bz);
    addStatic(postL);
    const postR = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.8, 0.4), timberMat);
    postR.position.set(3.1, -9.1, bz);
    addStatic(postR);
    const beam = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.4, 0.4), timberMat);
    beam.position.set(0, -6.4, bz);
    scene.add(beam);
  }

  // Overturned Ore Cart obstacle
  const oreCart = createOreCartMesh(metalMat, darkWoodMat);
  oreCart.position.set(1.8, Y_FLOOR, -133);
  oreCart.rotation.y = 0.25;
  addStatic(oreCart);

  // West Junction Partition (X = -8, Z: -118 to -148) with doorway at Z: -126 to -130
  const juncWallWN = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 8), rockMat);
  juncWallWN.position.set(-8, -9.0, -122);
  addStatic(juncWallWN);

  const juncWallWS = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 18), rockMat);
  juncWallWS.position.set(-8, -9.0, -139);
  addStatic(juncWallWS);

  const juncLintelW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 4.0), timberMat);
  juncLintelW.position.set(-8, -7.0, -128);
  addStatic(juncLintelW);

  // East Junction Partition (X = 8, Z: -118 to -148) with doorway at Z: -126 to -130
  const juncWallEN = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 8), rockMat);
  juncWallEN.position.set(8, -9.0, -122);
  addStatic(juncWallEN);

  const juncWallES = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 18), rockMat);
  juncWallES.position.set(8, -9.0, -139);
  addStatic(juncWallES);

  const juncLintelE = new THREE.Mesh(new THREE.BoxGeometry(0.5, 2.0, 4.0), timberMat);
  juncLintelE.position.set(8, -7.0, -128);
  addStatic(juncLintelE);

  // Hinged Iron Foreman Door at East Junction Doorway (X = 8, Z = -130 -> -126)
  const foremanDoorHinge = new THREE.Group();
  foremanDoorHinge.position.set(8.0, Y_FLOOR, -130);
  const foremanDoorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.2, 4.0, 3.9), metalMat);
  foremanDoorLeaf.position.set(0, 2.0, 1.95);
  foremanDoorHinge.add(foremanDoorLeaf);
  scene.add(foremanDoorHinge);
  foremanDoorHinge.updateMatrixWorld(true);
  doorColliders.set('door_mine_foreman', new THREE.Box3().setFromObject(foremanDoorLeaf));

  interactives.push({
    id: 'door_mine_foreman',
    name: "Foreman's Iron Drift Door",
    type: 'Door',
    position: new THREE.Vector3(8.0, Y_FLOOR + 2.0, -128),
    mesh: foremanDoorHinge,
    promptText: "Open Foreman's Iron Drift Door [E]",
    extraData: {
      isLocked: false,
      isOpen: false,
      hingeGroup: foremanDoorHinge,
      leafMesh: foremanDoorLeaf,
      openAngle: -Math.PI / 2,
    },
  });

  // Junction Hiding Mine Locker
  const junctionLocker = createMineLockerMesh(metalMat, darkWoodMat);
  junctionLocker.position.set(-6.5, Y_FLOOR, -122);
  addStatic(junctionLocker);
  interactives.push({
    id: 'locker_mine_junction',
    name: 'Narrow Steel Mine Locker',
    type: 'HidingSpot',
    position: new THREE.Vector3(-6.5, Y_FLOOR, -122),
    mesh: junctionLocker,
    promptText: 'Squeeze Into Steel Mine Locker [E]',
    extraData: { hideStyle: 'squeeze', facingYaw: Math.PI },
  });

  // Low Creep Under-Timber Bypass in Junction (X: -7.5 to -4.2, Z: -135 to -146)
  const crawlBypassRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.25, 11.0), timberMat);
  crawlBypassRoof.position.set(-5.8, Y_FLOOR + 1.4, -140.5);
  scene.add(crawlBypassRoof);
  creepZones.push({
    id: 'crawl_mine_bypass',
    name: 'Collapsed Timber Crawl Bypass',
    box: new THREE.Box3(
      new THREE.Vector3(-7.6, Y_FLOOR - 0.2, -146.0),
      new THREE.Vector3(-4.0, Y_FLOOR + 1.35, -135.0)
    ),
    ceilingY: Y_FLOOR + 1.35,
    ventOpeningPos: new THREE.Vector3(-5.8, Y_FLOOR + 0.6, -135.2),
  });

  // ==================== 4. ZONE 3: WEST PUMP STATION & FLOODED SUMP (X: -22 to -8) ====================
  const sumpPool = new THREE.Mesh(new THREE.BoxGeometry(11.5, 0.25, 13.0), waterMat);
  sumpPool.position.set(-15.0, Y_FLOOR + 0.12, -139.0);
  scene.add(sumpPool);

  hazardZones.push({
    id: 'hazard_mine_sump',
    type: 'water',
    minX: -20.8,
    maxX: -9.2,
    minZ: -145.5,
    maxZ: -132.5,
    center: new THREE.Vector3(-15.0, Y_FLOOR, -139.0),
  });

  // Dry wooden catwalk planks across sump
  for (let pz = -133; pz >= -144; pz -= 2.8) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.28, 2.0), timberMat);
    plank.position.set(-15.5, Y_FLOOR + 0.16, pz);
    scene.add(plank);
  }

  // Tool shelf + Battery in West Pump Station
  const pumpBench = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.4, 1.4), timberMat);
  pumpBench.position.set(-19.0, Y_FLOOR + 0.7, -122);
  addStatic(pumpBench);

  const batPump = createBatteryPackMesh();
  batPump.position.set(-19.0, Y_FLOOR + 1.4, -122);
  scene.add(batPump);
  interactives.push({
    id: 'battery_l3_pump',
    name: 'Heavy-Duty D-Cell Battery',
    type: 'ItemPickup',
    position: new THREE.Vector3(-19.0, Y_FLOOR + 1.5, -122),
    mesh: batPump,
    promptText: 'Pick Up D-Cell Battery (+50%) [E]',
    extraData: { itemType: 'Battery' },
  });

  // Stun Flare in Pump Room (gated behind WEAPONS_ENABLED)
  if (GameConfig.WEAPONS_ENABLED) {
    const flarePump = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12, 0.12, 0.75, 10),
      new THREE.MeshStandardMaterial({ color: 0xd90429, metalness: 0.5, roughness: 0.3 })
    );
    flarePump.position.set(-12.0, Y_FLOOR + 0.4, -121);
    scene.add(flarePump);
    interactives.push({
      id: 'flare_l3_pump',
      name: 'Military Phosphor Flare',
      type: 'ItemPickup',
      position: new THREE.Vector3(-12.0, Y_FLOOR + 0.4, -121),
      mesh: flarePump,
      promptText: 'Pick Up Stun Flare [E]',
      extraData: { itemType: 'Flare' },
    });
  }

  // Abyssal Power Relay #1
  const relay1 = createRelayConsoleMesh(metalMat);
  relay1.group.position.set(-19.2, Y_FLOOR, -143);
  relay1.group.rotation.y = Math.PI / 2;
  addStatic(relay1.group);
  lights.push(relay1.light);
  interactives.push({
    id: 'mine_relay_1',
    name: 'West Sump Power Relay #1',
    type: 'MineRelay',
    position: new THREE.Vector3(-19.2, Y_FLOOR + 1.4, -143),
    mesh: relay1.group,
    promptText: 'Throw Sump Power Relay #1 [E]',
    extraData: { activated: false, light: relay1.light, bulb: relay1.bulb },
  });

  // ==================== 5. ZONE 4: EAST FOREMAN'S LOCKUP (X: 8 to 22) ====================
  const foremanDesk = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.4, 1.4), timberMat);
  foremanDesk.position.set(18.5, Y_FLOOR + 0.7, -122);
  addStatic(foremanDesk);
  interactives.push({
    id: 'desk_foreman_hide',
    name: "1970s Foreman's Heavy Desk",
    type: 'HidingSpot',
    position: new THREE.Vector3(18.5, Y_FLOOR, -122),
    mesh: foremanDesk,
    promptText: "Slide Under Foreman's Desk [E]",
    extraData: { hideStyle: 'slide-under', facingYaw: Math.PI / 2 },
  });

  const batForeman = createBatteryPackMesh();
  batForeman.position.set(18.0, Y_FLOOR + 1.4, -122);
  scene.add(batForeman);
  interactives.push({
    id: 'battery_l3_foreman',
    name: 'Heavy-Duty D-Cell Battery',
    type: 'ItemPickup',
    position: new THREE.Vector3(18.0, Y_FLOOR + 1.5, -122),
    mesh: batForeman,
    promptText: 'Pick Up D-Cell Battery (+50%) [E]',
    extraData: { itemType: 'Battery' },
  });

  const bandageL3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0xedf2f4, roughness: 0.9 })
  );
  bandageL3.position.set(19.2, Y_FLOOR + 1.5, -122);
  scene.add(bandageL3);
  interactives.push({
    id: 'bandage_l3_foreman',
    name: 'First-Aid Field Bandage',
    type: 'ItemPickup',
    position: new THREE.Vector3(19.2, Y_FLOOR + 1.5, -122),
    mesh: bandageL3,
    promptText: 'Take Medical Bandage [E]',
    extraData: { itemType: 'Bandage' },
  });

  const bottleL3 = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8),
    new THREE.MeshStandardMaterial({ color: 0x2a9d8f, transparent: true, opacity: 0.75 })
  );
  bottleL3.position.set(14.0, Y_FLOOR + 0.25, -132);
  scene.add(bottleL3);
  interactives.push({
    id: 'bottle_l3_foreman',
    name: 'Empty Glass Bottle',
    type: 'ItemPickup',
    position: new THREE.Vector3(14.0, Y_FLOOR + 0.25, -132),
    mesh: bottleL3,
    promptText: 'Pick Up Glass Bottle [E]',
    extraData: { itemType: 'GlassBottle' },
  });

  const eastLocker = createMineLockerMesh(metalMat, darkWoodMat);
  eastLocker.position.set(11.0, Y_FLOOR, -144);
  eastLocker.rotation.y = Math.PI;
  addStatic(eastLocker);
  interactives.push({
    id: 'locker_mine_east',
    name: 'Narrow Foreman Steel Locker',
    type: 'HidingSpot',
    position: new THREE.Vector3(11.0, Y_FLOOR, -144),
    mesh: eastLocker,
    promptText: 'Squeeze Into Foreman Locker [E]',
    extraData: { hideStyle: 'squeeze', facingYaw: 0 },
  });

  // Abyssal Power Relay #2
  const relay2 = createRelayConsoleMesh(metalMat);
  relay2.group.position.set(19.2, Y_FLOOR, -142);
  relay2.group.rotation.y = -Math.PI / 2;
  addStatic(relay2.group);
  lights.push(relay2.light);
  interactives.push({
    id: 'mine_relay_2',
    name: 'Foreman Power Relay #2',
    type: 'MineRelay',
    position: new THREE.Vector3(19.2, Y_FLOOR + 1.4, -142),
    mesh: relay2.group,
    promptText: 'Throw Foreman Power Relay #2 [E]',
    extraData: { activated: false, light: relay2.light, bulb: relay2.bulb },
  });

  // ==================== 6. ZONE 5: DEEP RITUAL HOLLOW & EXTRACTION LIFT (Z: -148 to -172) ====================
  // Divider at Z = -148 with central drift entry (X: -3.0 to 3.0)
  const hollowDivW = new THREE.Mesh(new THREE.BoxGeometry(19.0, 6.2, 0.5), rockMat);
  hollowDivW.position.set(-12.5, -9.0, -148);
  addStatic(hollowDivW);

  const hollowDivE = new THREE.Mesh(new THREE.BoxGeometry(19.0, 6.2, 0.5), rockMat);
  hollowDivE.position.set(12.5, -9.0, -148);
  addStatic(hollowDivE);

  const hollowLintel = new THREE.Mesh(new THREE.BoxGeometry(6.0, 2.0, 0.5), timberMat);
  hollowLintel.position.set(0, -7.0, -148);
  addStatic(hollowLintel);

  // Basalt stone pillars
  for (const [px, pz] of [[-6.5, -153], [6.5, -153], [-6.5, -160], [6.5, -160], [-12.0, -163], [12.0, -163]]) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 6.0, 7), rockMat);
    pillar.position.set(px, -9.0, pz);
    addStatic(pillar);
  }

  // Hollow Oil Brazier
  const hollowBrazier = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.45, 1.1, 8), metalMat);
  hollowBrazier.position.set(0, Y_FLOOR + 0.55, -156);
  addStatic(hollowBrazier);

  const hollowBrazierLight = new THREE.PointLight(0xff6b00, 2.2, 18);
  hollowBrazierLight.position.set(0, Y_FLOOR + 1.8, -156);
  scene.add(hollowBrazierLight);
  lights.push(hollowBrazierLight);

  // Hanging chains hazard
  for (let c = 0; c < 4; c++) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), metalMat);
    chain.position.set(-1.5 + c, -7.8, -152.5);
    scene.add(chain);
  }
  hazardZones.push({
    id: 'hazard_mine_chains',
    type: 'chains',
    minX: -2.2,
    maxX: 2.2,
    minZ: -153.5,
    maxZ: -151.5,
    center: new THREE.Vector3(0, Y_FLOOR, -152.5),
  });

  // Toxic Methane Gas Pocket Hazard (#8) - holding breath prevents oxygen/health drain
  const gasCloud = new THREE.Mesh(
    new THREE.SphereGeometry(3.4, 12, 10),
    new THREE.MeshBasicMaterial({
      color: 0x6b8f3c,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    })
  );
  gasCloud.scale.set(1.6, 0.65, 1.6);
  gasCloud.position.set(0, Y_FLOOR + 1.4, -138);
  scene.add(gasCloud);
  hazardZones.push({
    id: 'hazard_mine_gas_1',
    type: 'gas',
    minX: -5.2,
    maxX: 5.2,
    minZ: -143.2,
    maxZ: -132.8,
    minY: Y_FLOOR - 1,
    maxY: Y_FLOOR + 4.5,
    center: new THREE.Vector3(0, Y_FLOOR + 1.2, -138),
  });

  // Abyssal Power Relay #3 in West Hollow Niche
  const relay3 = createRelayConsoleMesh(metalMat);
  relay3.group.position.set(-17.5, Y_FLOOR, -158);
  relay3.group.rotation.y = Math.PI / 2;
  addStatic(relay3.group);
  lights.push(relay3.light);
  interactives.push({
    id: 'mine_relay_3',
    name: 'Deep Hollow Power Relay #3',
    type: 'MineRelay',
    position: new THREE.Vector3(-17.5, Y_FLOOR + 1.4, -158),
    mesh: relay3.group,
    promptText: 'Throw Deep Hollow Power Relay #3 [E]',
    extraData: { activated: false, light: relay3.light, bulb: relay3.bulb },
  });

  // D-Cell Battery in East Hollow Niche
  const hollowPedestal = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 1.4), rockMat);
  hollowPedestal.position.set(17.5, Y_FLOOR + 0.6, -158);
  addStatic(hollowPedestal);

  const batHollow = createBatteryPackMesh();
  batHollow.position.set(17.5, Y_FLOOR + 1.2, -158);
  scene.add(batHollow);
  interactives.push({
    id: 'battery_l3_hollow',
    name: 'Heavy-Duty D-Cell Battery',
    type: 'ItemPickup',
    position: new THREE.Vector3(17.5, Y_FLOOR + 1.3, -158),
    mesh: batHollow,
    promptText: 'Pick Up D-Cell Battery (+50%) [E]',
    extraData: { itemType: 'Battery' },
  });

  // Lift Alcove Side Walls (X = -4.5 and X = 4.5, Z: -163 to -172)
  const liftWallW = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 9.0), rockMat);
  liftWallW.position.set(-4.5, -9.0, -167.5);
  addStatic(liftWallW);

  const liftWallE = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6.2, 9.0), rockMat);
  liftWallE.position.set(4.5, -9.0, -167.5);
  addStatic(liftWallE);

  // Heavy Blast Portcullis Gate blocking Lift until 3 Relays are powered
  const blastGateMesh = new THREE.Mesh(
    new THREE.BoxGeometry(8.4, 5.8, 0.45),
    new THREE.MeshStandardMaterial({ color: 0x222629, metalness: 0.9, roughness: 0.45 })
  );
  blastGateMesh.position.set(0, -9.1, -163);
  scene.add(blastGateMesh);
  blastGateMesh.updateMatrixWorld(true);
  doorColliders.set('gate_mine_blast', new THREE.Box3().setFromObject(blastGateMesh));

  interactives.push({
    id: 'gate_mine_blast',
    name: 'Mine Extraction Blast Gate',
    type: 'Door',
    position: new THREE.Vector3(0, -9.1, -163),
    mesh: blastGateMesh,
    promptText: 'Blast Gate Offline (Power 3 Abyssal Relays)',
    extraData: { isLocked: true },
  });

  // Consecrated Extraction Lift (Final Escape Altar completing all 3 Levels!)
  const liftPlatform = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.6, 4.4), metalMat);
  liftPlatform.position.set(0, Y_FLOOR + 0.3, -168.5);
  addStatic(liftPlatform);

  const liftSwitch = new THREE.Mesh(
    new THREE.BoxGeometry(0.8, 1.4, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x1b4332, metalness: 0.6, roughness: 0.4 })
  );
  liftSwitch.position.set(0, Y_FLOOR + 1.3, -169.8);
  scene.add(liftSwitch);

  const liftLight = new THREE.PointLight(0x70d6ff, 2.8, 15);
  liftLight.position.set(0, -8.5, -168.5);
  scene.add(liftLight);
  lights.push(liftLight);

  interactives.push({
    id: 'escape_altar',
    name: 'Consecrated Surface Extraction Lift',
    type: 'EscapeAltar',
    position: new THREE.Vector3(0, Y_FLOOR + 1.3, -169.8),
    mesh: liftSwitch,
    promptText: 'Activate Surface Extraction Lift & Escape [E]',
  });
}
