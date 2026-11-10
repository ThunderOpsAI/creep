import * as THREE from 'three';
import { ProceduralTextures } from '../textures/ProceduralTextures';

export interface InteractiveObject {
  id: string;
  name: string;
  type: 'Door' | 'HidingSpot' | 'Fusebox' | 'Padlock' | 'ItemPickup' | 'LoreNote' | 'RitualSeal' | 'QueuePod' | 'EscapeAltar' | 'SoundDecoy' | 'RotaryPhone' | 'ShortcutLatch';
  position: THREE.Vector3;
  mesh: THREE.Object3D;
  promptText: string;
  extraData?: Record<string, unknown>;
}

export interface HazardZone {
  id: string;
  type: 'glass' | 'chains';
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  center: THREE.Vector3;
}

export class LevelBuilder {
  public static buildWorld(scene: THREE.Scene): {
    interactiveObjects: InteractiveObject[];
    lights: THREE.Light[];
    rainSystem: THREE.Points;
    hazardZones: HazardZone[];
  } {
    const interactives: InteractiveObject[] = [];
    const lights: THREE.Light[] = [];
    const hazardZones: HazardZone[] = [];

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

    // ==================== 1. SAFE HOUSE LOBBY (Z: 70 to 110) ====================
    const lobbyFloor = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 22), woodMat);
    lobbyFloor.position.set(0, -0.2, 90);
    lobbyFloor.receiveShadow = true;
    scene.add(lobbyFloor);

    const lobbyCeil = new THREE.Mesh(new THREE.BoxGeometry(22, 0.4, 22), darkWoodMat);
    lobbyCeil.position.set(0, 5, 90);
    scene.add(lobbyCeil);

    // Lobby Walls
    const lobbyWallMat = new THREE.MeshStandardMaterial({ color: 0x342318, roughness: 0.9 });
    const wallN = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 0.4), lobbyWallMat);
    wallN.position.set(0, 2.5, 79);
    scene.add(wallN);

    const wallS = new THREE.Mesh(new THREE.BoxGeometry(22, 5, 0.4), lobbyWallMat);
    wallS.position.set(0, 2.5, 101);
    scene.add(wallS);

    const wallW = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 22), lobbyWallMat);
    wallW.position.set(-11, 2.5, 90);
    scene.add(wallW);

    const wallE = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5, 22), lobbyWallMat);
    wallE.position.set(11, 2.5, 90);
    scene.add(wallE);

    // Warm Hanging Lantern in Lobby
    const lobbyLantern = new THREE.PointLight(0xffb040, 2.2, 20);
    lobbyLantern.position.set(0, 4.2, 90);
    lobbyLantern.castShadow = true;
    scene.add(lobbyLantern);
    lights.push(lobbyLantern);

    // Mission Board Plaque
    const boardMesh = new THREE.Mesh(new THREE.BoxGeometry(5.0, 3.0, 0.2), darkWoodMat);
    boardMesh.position.set(0, 2.6, 79.3);
    scene.add(boardMesh);

    // Co-op Pod (Blue border pad)
    const coopPodGeo = new THREE.CylinderGeometry(2.5, 2.5, 0.1, 24);
    const coopPodMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.4, metalness: 0.3 });
    const coopPodMesh = new THREE.Mesh(coopPodGeo, coopPodMat);
    coopPodMesh.position.set(-5, 0.05, 87);
    scene.add(coopPodMesh);

    const coopRing = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: 0x457b9d }));
    coopRing.rotation.x = Math.PI / 2;
    coopRing.position.set(-5, 0.1, 87);
    scene.add(coopRing);

    interactives.push({
      id: 'pod_coop',
      name: 'Co-op Survival Pod',
      type: 'QueuePod',
      position: new THREE.Vector3(-5, 0, 87),
      mesh: coopPodMesh,
      promptText: 'Step into Co-op Queue (1-4 Players)',
      extraData: { mode: 'coop' },
    });

    // Solo Challenge Pod (Red border pad)
    const soloPodGeo = new THREE.CylinderGeometry(2.2, 2.2, 0.1, 24);
    const soloPodMat = new THREE.MeshStandardMaterial({ color: 0x5e1515, roughness: 0.4, metalness: 0.3 });
    const soloPodMesh = new THREE.Mesh(soloPodGeo, soloPodMat);
    soloPodMesh.position.set(5, 0.05, 87);
    scene.add(soloPodMesh);

    const soloRing = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.08, 8, 32), new THREE.MeshBasicMaterial({ color: 0xe63946 }));
    soloRing.rotation.x = Math.PI / 2;
    soloRing.position.set(5, 0.1, 87);
    scene.add(soloRing);

    interactives.push({
      id: 'pod_solo',
      name: 'Solo Challenge Pod',
      type: 'QueuePod',
      position: new THREE.Vector3(5, 0, 87),
      mesh: soloPodMesh,
      promptText: 'Start Solo Challenge Run (Lone Survivor Perks)',
      extraData: { mode: 'solo' },
    });

    // ==================== 2. ACT I: 1970s BLACKWOOD APPALACHIAN ESTATE ====================
    // Forest Mud Exterior
    const groundGeo = new THREE.PlaneGeometry(130, 130);
    const groundMat = new THREE.MeshStandardMaterial({ color: 0x16120e, roughness: 0.98 });
    const ground = new THREE.Mesh(groundGeo, groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.05, 0);
    ground.receiveShadow = true;
    scene.add(ground);

    // Front Porch & Weathered Roof
    const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(18, 0.3, 8), woodMat);
    porchFloor.position.set(0, 0.15, 12);
    porchFloor.receiveShadow = true;
    scene.add(porchFloor);

    const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(18.5, 0.4, 8.5), darkWoodMat);
    porchRoof.position.set(0, 4.8, 12);
    scene.add(porchRoof);

    for (const x of [-8, 8]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.5, 4.6, 0.5), darkWoodMat);
      pillar.position.set(x, 2.4, 15.5);
      scene.add(pillar);
    }

    // Estate Outer Perimeter (36w x 44l)
    const estateFloor = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 44), woodMat);
    estateFloor.position.set(0, 0.1, -14);
    estateFloor.receiveShadow = true;
    scene.add(estateFloor);

    const estateCeil = new THREE.Mesh(new THREE.BoxGeometry(36, 0.4, 44), darkWoodMat);
    estateCeil.position.set(0, 5.0, -14);
    scene.add(estateCeil);

    // Outer Walls
    const wallFront = new THREE.Mesh(new THREE.BoxGeometry(36, 5.0, 0.5), wallpaperMat);
    wallFront.position.set(0, 2.5, 8);
    scene.add(wallFront);

    const wallBack = new THREE.Mesh(new THREE.BoxGeometry(36, 5.0, 0.5), wallpaperMat);
    wallBack.position.set(0, 2.5, -36);
    scene.add(wallBack);

    const wallLeft = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.0, 44), wallpaperMat);
    wallLeft.position.set(-18, 2.5, -14);
    scene.add(wallLeft);

    const wallRight = new THREE.Mesh(new THREE.BoxGeometry(0.5, 5.0, 44), wallpaperMat);
    wallRight.position.set(18, 2.5, -14);
    scene.add(wallRight);

    // Front Screen Door
    const frontDoor = new THREE.Mesh(new THREE.BoxGeometry(2.4, 3.8, 0.2), woodMat);
    frontDoor.position.set(0, 2.0, 7.9);
    scene.add(frontDoor);
    interactives.push({
      id: 'door_front',
      name: 'Screen Door',
      type: 'Door',
      position: new THREE.Vector3(0, 2.0, 7.9),
      mesh: frontDoor,
      promptText: 'Open Screen Door',
    });

    // ---------------- ROOM 1: ENTRANCE FOYER & MUDROOM (Z: 0 to 8) ----------------
    // Hanging Flickering Tungsten Light Bulb
    const foyerBulb = new THREE.PointLight(0xffb550, 1.4, 15);
    foyerBulb.position.set(0, 4.3, 3);
    foyerBulb.castShadow = true;
    scene.add(foyerBulb);
    lights.push(foyerBulb);

    // Telephone Table with Vintage Rotary Phone
    const phoneTable = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.6, 1.2), darkWoodMat);
    phoneTable.position.set(4.5, 0.8, 5);
    scene.add(phoneTable);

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

    // Wardrobe #1 in Foyer
    const wardrobe1 = createWardrobeMesh(darkWoodMat);
    wardrobe1.position.set(-6, 0, 4);
    scene.add(wardrobe1);
    interactives.push({
      id: 'wardrobe_foyer',
      name: 'Hiding Wardrobe',
      type: 'HidingSpot',
      position: new THREE.Vector3(-6, 0, 4),
      mesh: wardrobe1,
      promptText: 'Hide Inside Wardrobe [E]',
    });

    // ---------------- ROOM 2: GRAND HALLWAY & PEEPHOLE CORRIDOR (Z: -2 to -26, X: -4 to 4) ----------------
    // Persian Rug Runner
    const carpet = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 24), runnerMat);
    carpet.rotation.x = -Math.PI / 2;
    carpet.position.set(0, 0.12, -14);
    carpet.receiveShadow = true;
    scene.add(carpet);

    // West Partition (Separates Hallway from Dining Room)
    const westPartition = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 22), wallpaperMat);
    westPartition.position.set(-5, 2.5, -12);
    scene.add(westPartition);

    // East Partition (Separates Hallway from Kitchen & Study)
    const eastPartitionN = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 10), wallpaperMat);
    eastPartitionN.position.set(5, 2.5, -6);
    scene.add(eastPartitionN);

    const eastPartitionS = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.0, 8), wallpaperMat);
    eastPartitionS.position.set(5, 2.5, -20);
    scene.add(eastPartitionS);

    // One-Way Chained Shortcut Door between Hallway and Master Study (at X: 5, Z: -13)
    const shortcutDoor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3.8, 2.2), darkWoodMat);
    shortcutDoor.position.set(5, 1.9, -13);
    scene.add(shortcutDoor);

    const shortcutChain = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.05, 6, 12), metalMat);
    shortcutChain.position.set(5.15, 2.0, -13);
    scene.add(shortcutChain);

    interactives.push({
      id: 'door_shortcut',
      name: 'Heavy Chained Door',
      type: 'Door',
      position: new THREE.Vector3(5, 1.9, -13),
      mesh: shortcutDoor,
      promptText: 'Door is chained from the inside (Master Study)',
      extraData: { isLocked: true, chainMesh: shortcutChain },
    });

    // ---------------- ROOM 3: OVERGROWN DINING PARLOR (X: -18 to -5, Z: -2 to -24) ----------------
    // Loopable Banquet Dining Table in center
    const banquetTable = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 11), darkWoodMat);
    banquetTable.position.set(-11.5, 0.65, -13);
    banquetTable.castShadow = true;
    scene.add(banquetTable);

    // Dining Chairs around table
    for (const z of [-17, -14, -11, -8]) {
      const chairL = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), darkWoodMat);
      chairL.position.set(-14.4, 0.8, z);
      scene.add(chairL);

      const chairR = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), darkWoodMat);
      chairR.position.set(-8.6, 0.8, z);
      scene.add(chairR);
    }

    // Broken Glass Hazard Zone around shattered china cabinet
    const chinaCabinet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 4.0, 3.2), darkWoodMat);
    chinaCabinet.position.set(-17.2, 2.0, -8);
    scene.add(chinaCabinet);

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

    // Fuse #1 on Sideboard in Dining Room
    const sideboard = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, 4.0), darkWoodMat);
    sideboard.position.set(-17.0, 0.8, -19);
    scene.add(sideboard);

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
    scene.add(wardrobe2);
    interactives.push({
      id: 'wardrobe_dining',
      name: 'Hiding Wardrobe',
      type: 'HidingSpot',
      position: new THREE.Vector3(-16, 0, -23),
      mesh: wardrobe2,
      promptText: 'Hide Inside Wardrobe [E]',
    });

    // ---------------- ROOM 4: BUTCHER'S KITCHEN & PANTRY (X: 5 to 18, Z: -2 to -14) ----------------
    // Kitchen Counter & Sink
    const counterMesh = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.6, 6.0), metalMat);
    counterMesh.position.set(16.8, 0.8, -6);
    scene.add(counterMesh);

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
    scene.add(stoveMesh);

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
    const battery1Mesh = createBatteryMesh();
    battery1Mesh.position.set(16.5, 1.7, -11);
    scene.add(battery1Mesh);
    interactives.push({
      id: 'battery_1',
      name: 'Heavy-Duty D-Cell Battery',
      type: 'ItemPickup',
      position: new THREE.Vector3(16.5, 1.7, -11),
      mesh: battery1Mesh,
      promptText: 'Pick Up Flashlight Battery (+45%) [E]',
      extraData: { itemType: 'Battery' },
    });

    // ---------------- ROOM 5: MASTER STUDY & OCCULT DEN (X: 5 to 18, Z: -15 to -27) ----------------
    // Master Study Desk
    const studyDesk = new THREE.Mesh(new THREE.BoxGeometry(4.0, 1.4, 2.2), darkWoodMat);
    studyDesk.position.set(14, 0.7, -21);
    scene.add(studyDesk);

    // Interactive CRT TV Sound Decoy
    const tvGroup = new THREE.Group();
    const tvCase = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 1.2), darkWoodMat);
    tvCase.position.y = 0.7;
    tvGroup.add(tvCase);

    const tvScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(1.2, 0.9),
      new THREE.MeshBasicMaterial({ map: crtTex })
    );
    tvScreen.position.set(0, 0.7, 0.61);
    tvGroup.add(tvScreen);

    tvGroup.position.set(8, 0, -24);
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

    // Shortcut Door Latch (unlatches the shortcut into Grand Hallway!)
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
    scene.add(wardrobe3);
    interactives.push({
      id: 'wardrobe_study',
      name: 'Hiding Wardrobe',
      type: 'HidingSpot',
      position: new THREE.Vector3(16, 0, -17),
      mesh: wardrobe3,
      promptText: 'Hide Inside Wardrobe [E]',
    });

    // ---------------- ROOM 6: UTILITY BASEMENT & GENERATOR ROOM (Z: -28 to -36) ----------------
    // Wall separating Estate Main Area from Utility Corridor
    const cellarDividerL = new THREE.Mesh(new THREE.BoxGeometry(14, 5.0, 0.4), wallpaperMat);
    cellarDividerL.position.set(-11, 2.5, -27);
    scene.add(cellarDividerL);

    const cellarDividerR = new THREE.Mesh(new THREE.BoxGeometry(14, 5.0, 0.4), wallpaperMat);
    cellarDividerR.position.set(11, 2.5, -27);
    scene.add(cellarDividerR);

    // Fusebox Breaker Panel in Generator Room
    const fuseboxGeo = new THREE.BoxGeometry(1.8, 2.4, 0.6);
    const fuseboxMesh = new THREE.Mesh(fuseboxGeo, metalMat);
    fuseboxMesh.position.set(-8, 2.4, -35.2);
    fuseboxMesh.castShadow = true;
    scene.add(fuseboxMesh);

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

    // ==================== 3. ACT II: SUBTERRANEAN GOTHIC CRYPT (Z: -95 to -45) ====================
    const cryptFloor = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 60), stoneMat);
    cryptFloor.position.set(0, -5.2, -65);
    cryptFloor.receiveShadow = true;
    scene.add(cryptFloor);

    const cryptCeil = new THREE.Mesh(new THREE.BoxGeometry(20, 0.4, 60), stoneMat);
    cryptCeil.position.set(0, 1.0, -65);
    scene.add(cryptCeil);

    const cryptWallW = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 60), stoneMat);
    cryptWallW.position.set(-10, -2.1, -65);
    scene.add(cryptWallW);

    const cryptWallE = new THREE.Mesh(new THREE.BoxGeometry(0.5, 6.2, 60), stoneMat);
    cryptWallE.position.set(10, -2.1, -65);
    scene.add(cryptWallE);

    // Vaulted Arches
    for (let z = -45; z >= -85; z -= 12) {
      const arch = new THREE.Mesh(new THREE.TorusGeometry(5, 0.6, 8, 16, Math.PI), stoneMat);
      arch.position.set(0, -0.6, z);
      scene.add(arch);
    }

    // Oil Brazier
    const brazierMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.4, 1.2, 8), metalMat);
    brazierMesh.position.set(0, -4.4, -55);
    scene.add(brazierMesh);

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

    // Gothic Portcullis Gate
    const gateMesh = new THREE.Mesh(
      new THREE.BoxGeometry(12, 5.8, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x1f2421, metalness: 0.9, roughness: 0.4 })
    );
    gateMesh.position.set(0, -2.1, -78);
    scene.add(gateMesh);

    interactives.push({
      id: 'gate_gothic',
      name: 'Gothic Portcullis Gate',
      type: 'Door',
      position: new THREE.Vector3(0, -2.1, -78),
      mesh: gateMesh,
      promptText: 'Heavy Iron Gate (Locked by 4 Ritual Seals)',
      extraData: { isLocked: true },
    });

    // Escape Altar
    const altarMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 1.4, 2.5), stoneMat);
    altarMesh.position.set(0, -4.3, -90);
    scene.add(altarMesh);

    const altarLight = new THREE.PointLight(0x70d6ff, 2.5, 14);
    altarLight.position.set(0, -2.5, -90);
    scene.add(altarLight);
    lights.push(altarLight);

    interactives.push({
      id: 'escape_altar',
      name: 'Consecrated Altar of Escape',
      type: 'EscapeAltar',
      position: new THREE.Vector3(0, -4.3, -90),
      mesh: altarMesh,
      promptText: 'Escape Appalachian Crypt [E]',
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

    return { interactiveObjects: interactives, lights, rainSystem, hazardZones };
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

function createFuseMesh(): THREE.Mesh {
  const fuseMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.12, 0.5, 12),
    new THREE.MeshStandardMaterial({ color: 0x3a86ff, metalness: 0.8, roughness: 0.2 })
  );
  fuseMesh.rotation.z = Math.PI / 2;
  return fuseMesh;
}

function createBatteryMesh(): THREE.Mesh {
  return new THREE.Mesh(
    new THREE.CylinderGeometry(0.14, 0.14, 0.45, 12),
    new THREE.MeshStandardMaterial({ color: 0xfb8500, metalness: 0.6, roughness: 0.4 })
  );
}

function createLoreNoteMesh(): THREE.Mesh {
  const noteMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(0.6, 0.8),
    new THREE.MeshStandardMaterial({ color: 0xe5dcc3, roughness: 0.9 })
  );
  noteMesh.rotation.x = -Math.PI / 2;
  return noteMesh;
}
