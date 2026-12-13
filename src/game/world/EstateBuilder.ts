/**
 * EstateBuilder.ts
 * Builds the 5-floor, 31-room Blackwood Estate geometry, stairwell ramps,
 * floor-slab cutouts, doors, and spread-out interactive items from EstateLayout.
 */
import * as THREE from 'three';
import type { StairRamp } from '../systems/CollisionSystem';
import type { InteractiveObject, HazardZone } from './LevelBuilder';
import {
  ESTATE_FLOOR_HEIGHT,
  ESTATE_FLOOR_Y,
  ESTATE_ITEMS,
  ESTATE_ROOMS,
  ESTATE_SLAB_THICKNESS,
  ESTATE_STAIRS,
  type EstateFloorId,
  type EstateItemDef,
  type EstateRoomDef,
} from './EstateLayout';

import { EstatePropsAndTrim } from './EstatePropsAndTrim';

export interface EstateBuildOutput {
  floorSurfaces: THREE.Box3[];
  stairRamps: StairRamp[];
  porchLantern: THREE.PointLight;
  floorGroups: Map<EstateFloorId, THREE.Group>;
  poweredSconces: THREE.PointLight[];
  sconceBulbs: THREE.MeshStandardMaterial[];
}

export class EstateBuilder {
  public static buildEstate(
    scene: THREE.Scene,
    interactives: InteractiveObject[],
    hazardZones: HazardZone[],
    wallColliders: THREE.Box3[],
    doorColliders: Map<string, THREE.Box3>,
    lights: THREE.Light[],
    materials: {
      woodMat: THREE.Material;
      wallpaperMat: THREE.Material;
      stoneMat: THREE.Material;
      metalMat: THREE.Material;
      darkWoodMat: THREE.Material;
    }
  ): EstateBuildOutput {
    const floorSurfaces: THREE.Box3[] = [];
    const stairRamps: StairRamp[] = [];

    const addStatic = (mesh: THREE.Object3D) => {
      scene.add(mesh);
      mesh.updateMatrixWorld(true);
      wallColliders.push(new THREE.Box3().setFromObject(mesh));
    };

    const addFloorSlab = (
      minX: number,
      maxX: number,
      minZ: number,
      maxZ: number,
      topY: number,
      mat: THREE.Material
    ) => {
      const w = maxX - minX;
      const d = maxZ - minZ;
      if (w <= 0.05 || d <= 0.05) return;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w, ESTATE_SLAB_THICKNESS, d),
        mat
      );
      slab.position.set((minX + maxX) / 2, topY - ESTATE_SLAB_THICKNESS / 2, (minZ + maxZ) / 2);
      slab.receiveShadow = true;
      scene.add(slab);
      slab.updateMatrixWorld(true);
      floorSurfaces.push(new THREE.Box3().setFromObject(slab));
    };

    // 1. Front Entrance Porch (Z: 12..18, X: -6..6, Y = 0)
    addFloorSlab(-6, 6, 12, 18, 0.0, materials.woodMat);
    const porchLantern = new THREE.PointLight(0xffaa55, 1.8, 12, 1.8);
    porchLantern.position.set(0, 3.2, 14.5);
    scene.add(porchLantern);
    lights.push(porchLantern);

    // 2. Build all 31 rooms' floor slabs (respecting stairwell cutouts) and ceilings
    for (const room of ESTATE_ROOMS) {
      const y = ESTATE_FLOOR_Y[room.floor];
      const floorMat = room.floor === 'B1' ? materials.stoneMat : materials.woodMat;

      if (room.floorCutout) {
        const c = room.floorCutout;
        // Split around cutout into up to 4 non-overlapping slabs
        addFloorSlab(room.minX, c.minX, room.minZ, room.maxZ, y, floorMat);
        addFloorSlab(c.maxX, room.maxX, room.minZ, room.maxZ, y, floorMat);
        addFloorSlab(c.minX, c.maxX, room.minZ, c.minZ, y, floorMat);
        addFloorSlab(c.minX, c.maxX, c.maxZ, room.maxZ, y, floorMat);
      } else {
        addFloorSlab(room.minX, room.maxX, room.minZ, room.maxZ, y, floorMat);
      }

      // Roof over F3
      if (room.floor === 'F3') {
        const roof = new THREE.Mesh(
          new THREE.BoxGeometry(room.maxX - room.minX, 0.3, room.maxZ - room.minZ),
          materials.darkWoodMat
        );
        roof.position.set(
          (room.minX + room.maxX) / 2,
          y + ESTATE_FLOOR_HEIGHT + 0.15,
          (room.minZ + room.maxZ) / 2
        );
        scene.add(roof);
      }

      // Ultra-faint cold draft glint on major stair landings (real lighting requires Lantern or restored power)
      if (
        room.id.includes('foyer') ||
        room.id.includes('grand_hall') ||
        room.id.includes('landing') ||
        room.id.includes('boiler')
      ) {
        const pt = new THREE.PointLight(room.ambientColor, 0.14, 6.5, 2.0);
        pt.position.set((room.minX + room.maxX) / 2, y + 3.4, (room.minZ + room.maxZ) / 2);
        scene.add(pt);
        lights.push(pt);
      }
    }

    // 3. Build perimeter & interior room walls with generous 2.8m doorways
    const buildWallWithDoor = (
      x1: number,
      z1: number,
      x2: number,
      z2: number,
      baseY: number,
      hasDoor: boolean,
      mat: THREE.Material
    ) => {
      const h = ESTATE_FLOOR_HEIGHT;
      const thick = 0.3;
      const isHorizontal = Math.abs(z1 - z2) < 0.01;
      const len = isHorizontal ? Math.abs(x2 - x1) : Math.abs(z2 - z1);
      const midX = (x1 + x2) / 2;
      const midZ = (z1 + z2) / 2;

      if (!hasDoor || len < 4.0) {
        const wall = new THREE.Mesh(
          new THREE.BoxGeometry(isHorizontal ? len : thick, h, isHorizontal ? thick : len),
          mat
        );
        wall.position.set(midX, baseY + h / 2, midZ);
        addStatic(wall);
        return;
      }

      const doorW = 2.8;
      const doorH = 2.8;
      const sideLen = (len - doorW) / 2;
      if (isHorizontal) {
        const left = new THREE.Mesh(new THREE.BoxGeometry(sideLen, h, thick), mat);
        left.position.set(Math.min(x1, x2) + sideLen / 2, baseY + h / 2, midZ);
        addStatic(left);

        const right = new THREE.Mesh(new THREE.BoxGeometry(sideLen, h, thick), mat);
        right.position.set(Math.max(x1, x2) - sideLen / 2, baseY + h / 2, midZ);
        addStatic(right);

        const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW, h - doorH, thick), mat);
        lintel.position.set(midX, baseY + doorH + (h - doorH) / 2, midZ);
        addStatic(lintel);
      } else {
        const south = new THREE.Mesh(new THREE.BoxGeometry(thick, h, sideLen), mat);
        south.position.set(midX, baseY + h / 2, Math.min(z1, z2) + sideLen / 2);
        addStatic(south);

        const north = new THREE.Mesh(new THREE.BoxGeometry(thick, h, sideLen), mat);
        north.position.set(midX, baseY + h / 2, Math.max(z1, z2) - sideLen / 2);
        addStatic(north);

        const lintel = new THREE.Mesh(new THREE.BoxGeometry(thick, h - doorH, doorW), mat);
        lintel.position.set(midX, baseY + doorH + (h - doorH) / 2, midZ);
        addStatic(lintel);
      }
    };

    const floors: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];
    for (const fl of floors) {
      const y = ESTATE_FLOOR_Y[fl];
      const rooms = ESTATE_ROOMS.filter((r) => r.floor === fl);
      const mat = fl === 'B1' ? materials.stoneMat : materials.wallpaperMat;

      // Exterior bounds of this floor
      const minX = Math.min(...rooms.map((r) => r.minX));
      const maxX = Math.max(...rooms.map((r) => r.maxX));
      const minZ = Math.min(...rooms.map((r) => r.minZ));
      const maxZ = Math.max(...rooms.map((r) => r.maxZ));

      // Outer shell (GF has front entrance doorway at Z=12)
      buildWallWithDoor(minX, maxZ, maxX, maxZ, y, fl === 'GF', mat);
      buildWallWithDoor(minX, minZ, maxX, minZ, y, false, mat);
      buildWallWithDoor(minX, minZ, minX, maxZ, y, false, mat);
      buildWallWithDoor(maxX, minZ, maxX, maxZ, y, false, mat);

      // Shared interior edges between rooms on the same floor get doorways
      const seenEdges = new Set<string>();
      for (let i = 0; i < rooms.length; i++) {
        for (let j = i + 1; j < rooms.length; j++) {
          const a = rooms[i];
          const b = rooms[j];
          // Shared vertical wall (same X)
          if (Math.abs(a.maxX - b.minX) < 0.01 || Math.abs(b.maxX - a.minX) < 0.01) {
            const x = Math.abs(a.maxX - b.minX) < 0.01 ? a.maxX : b.maxX;
            const zStart = Math.max(a.minZ, b.minZ);
            const zEnd = Math.min(a.maxZ, b.maxZ);
            if (zEnd - zStart > 1.0) {
              const key = `V:${fl}:${x}:${zStart}:${zEnd}`;
              if (!seenEdges.has(key)) {
                seenEdges.add(key);
                buildWallWithDoor(x, zStart, x, zEnd, y, true, mat);
              }
            }
          }
          // Shared horizontal wall (same Z)
          if (Math.abs(a.maxZ - b.minZ) < 0.01 || Math.abs(b.maxZ - a.minZ) < 0.01) {
            const z = Math.abs(a.maxZ - b.minZ) < 0.01 ? a.maxZ : b.maxZ;
            const xStart = Math.max(a.minX, b.minX);
            const xEnd = Math.min(a.maxX, b.maxX);
            if (xEnd - xStart > 1.0) {
              const key = `H:${fl}:${z}:${xStart}:${xEnd}`;
              if (!seenEdges.has(key)) {
                seenEdges.add(key);
                buildWallWithDoor(xStart, z, xEnd, z, y, true, mat);
              }
            }
          }
        }
      }
    }

    // 4. Build Staircases (visual treads NOT added to wallColliders + StairRamp for smooth Y)
    for (const stair of ESTATE_STAIRS) {
      const startY = ESTATE_FLOOR_Y[stair.fromFloor];
      const endY = ESTATE_FLOOR_Y[stair.toFloor];
      stairRamps.push({
        id: stair.id,
        minX: stair.minX,
        maxX: stair.maxX,
        minZ: stair.minZ,
        maxZ: stair.maxZ,
        axis: stair.axis,
        startCoord: stair.startCoord,
        endCoord: stair.endCoord,
        startY,
        endY,
      });

      const steps = 12;
      const width = stair.maxX - stair.minX;
      const cx = (stair.minX + stair.maxX) / 2;
      const stepMat = stair.fromFloor === 'B1' ? materials.stoneMat : materials.darkWoodMat;
      const dz = (stair.endCoord - stair.startCoord) / steps;
      const dy = (endY - startY) / steps;

      for (let s = 0; s < steps; s++) {
        const tread = new THREE.Mesh(
          new THREE.BoxGeometry(width - 0.2, 0.22, Math.abs(dz) + 0.05),
          stepMat
        );
        tread.position.set(cx, startY + dy * (s + 0.5), stair.startCoord + dz * (s + 0.5));
        tread.receiveShadow = true;
        scene.add(tread);
      }
    }

    // 5. Build Spread-Out Interactive Items (0-1 per room)
    const roomById = new Map<string, EstateRoomDef>(ESTATE_ROOMS.map((r) => [r.id, r]));
    for (const item of ESTATE_ITEMS) {
      const room = roomById.get(item.roomId);
      if (!room) continue;
      const y = ESTATE_FLOOR_Y[item.floor];
      const cx = (room.minX + room.maxX) / 2 + (item.offsetX ?? 0);
      const cz = (room.minZ + room.maxZ) / 2 + (item.offsetZ ?? 0);
      EstateBuilder.spawnItem(scene, interactives, doorColliders, item, cx, y, cz, materials);
    }

    // 6. Add Basement Hazard Zones with explicit minY/maxY so they never bleed upward
    const b1Y = ESTATE_FLOOR_Y.B1;
    hazardZones.push({
      id: 'hazard_b1_water',
      type: 'water',
      minX: 8, maxX: 22, minZ: -36, maxZ: -12,
      minY: b1Y - 0.5, maxY: b1Y + ESTATE_FLOOR_HEIGHT,
      center: new THREE.Vector3(15, b1Y, -24),
    });

    const enrichments = EstatePropsAndTrim.buildEnrichments(
      scene,
      interactives,
      hazardZones,
      lights,
      materials
    );

    return {
      floorSurfaces,
      stairRamps,
      porchLantern,
      floorGroups: enrichments.floorGroups,
      poweredSconces: enrichments.poweredSconces,
      sconceBulbs: enrichments.sconceBulbs,
    };
  }

  private static spawnItem(
    scene: THREE.Scene,
    interactives: InteractiveObject[],
    doorColliders: Map<string, THREE.Box3>,
    item: EstateItemDef,
    x: number,
    y: number,
    z: number,
    materials: { woodMat: THREE.Material; metalMat: THREE.Material; darkWoodMat: THREE.Material }
  ): void {
    const group = new THREE.Group();
    let type: InteractiveObject['type'] = 'ItemPickup';
    let posY = y + 0.9;

    if (item.kind === 'HidingSpot') {
      type = 'HidingSpot';
      posY = y;
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 3.6, 1.4), materials.darkWoodMat);
      body.position.y = 1.8;
      group.add(body);
    } else if (item.kind === 'Fusebox') {
      type = 'Fusebox';
      posY = y + 1.4;
      const box = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.6, 0.4), materials.metalMat);
      group.add(box);
    } else if (item.kind === 'Padlock') {
      type = 'Padlock';
      posY = y + 1.3;
      const lock = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.55, 0.25),
        new THREE.MeshStandardMaterial({ color: 0x8d6e3f, metalness: 0.85, roughness: 0.35 })
      );
      group.add(lock);

      // Cellar Exit Door right beside padlock
      const exitDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.2, 0.25), materials.metalMat);
      exitDoor.position.set(x, y + 1.6, z - 1.5);
      scene.add(exitDoor);
      exitDoor.updateMatrixWorld(true);
      doorColliders.set('door_cellar', new THREE.Box3().setFromObject(exitDoor));
      interactives.push({
        id: 'door_cellar',
        name: 'Crypt Exit Door',
        type: 'Door',
        position: exitDoor.position.clone(),
        mesh: exitDoor,
        promptText: '[E] Descend into the Crypt (Act II)',
        extraData: { isOpen: false, locked: true },
      });
    } else if (item.kind === 'SoundDecoy') {
      type = 'SoundDecoy';
      const decoy = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.6, 0.7), materials.metalMat);
      group.add(decoy);
    } else if (item.kind === 'LoreNote' || item.kind === 'CodeNote') {
      type = 'LoreNote';
      const note = new THREE.Mesh(
        new THREE.PlaneGeometry(0.6, 0.8),
        new THREE.MeshStandardMaterial({ color: 0xe5dcc3, roughness: 0.9 })
      );
      note.rotation.x = -Math.PI / 2;
      group.add(note);
    } else if (item.kind === 'Chute') {
      type = 'VentGrate';
      const chute = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.4, 1.0), materials.metalMat);
      group.add(chute);
    } else if (item.kind === 'Safe') {
      type = 'ItemPickup';
      const safe = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 0.8), materials.metalMat);
      group.add(safe);
    } else if (item.kind === 'Battery') {
      type = 'ItemPickup';
      const bat = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.45, 0.25),
        new THREE.MeshStandardMaterial({ color: 0xd4a017, roughness: 0.4, metalness: 0.5 })
      );
      group.add(bat);
    } else {
      // Fuse or Key
      type = 'ItemPickup';
      const color = item.kind === 'Fuse' ? 0x3a86ff : 0xd9b36c;
      const mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12, 0.12, 0.5, 10),
        new THREE.MeshStandardMaterial({ color, metalness: 0.8, roughness: 0.25 })
      );
      mesh.rotation.z = Math.PI / 2;
      group.add(mesh);
    }

    const extraData: Record<string, unknown> = {
      ...item.extraData,
      kind: item.kind,
      roomId: item.roomId,
      floor: item.floor,
    };
    if (item.kind === 'Fuse') extraData.itemType = 'Fuse';
    else if (item.kind === 'Battery') extraData.itemType = 'Battery';
    else if (item.id === 'key_servants') extraData.itemType = 'ServantsKey';
    else if (item.id === 'key_brass_safe') extraData.itemType = 'BrassSafeKey';
    else if (item.kind === 'Safe') extraData.itemType = 'MasterSafe';
    else if (item.kind === 'Chute' && item.extraData) {
      extraData.targetPos = new THREE.Vector3(
        Number(item.extraData.targetX ?? 15),
        Number(item.extraData.targetY ?? -2.8),
        Number(item.extraData.targetZ ?? -28)
      );
    }

    group.position.set(x, posY, z);
    scene.add(group);
    interactives.push({
      id: item.id,
      name: item.name,
      type,
      position: group.position.clone(),
      mesh: group,
      promptText: item.promptText,
      extraData,
    });
  }
}
