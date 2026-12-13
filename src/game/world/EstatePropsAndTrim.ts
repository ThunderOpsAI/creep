/**
 * EstatePropsAndTrim.ts
 * Upgrades #8, #13, #21, #22, #23, #24, #26, #52, #58:
 * - Composite room landmark centerpieces for instant spatial orientation across all 5 floors
 * - Instanced architectural trim (baseboards, ceiling beams, stair banisters)
 * - Powered breaker-linked hallway sconces across all 5 floors
 * - Openable dresser drawers & medicine cabinets hiding supplies
 * - Collectible 1970s Estate Blueprint in Foyer
 * - Floorboard rot trap hazard zones & shortcut latch doors
 * - Per-floor groups for dynamic floor culling
 */
import * as THREE from 'three';
import {
  ESTATE_FLOOR_HEIGHT,
  ESTATE_FLOOR_Y,
  ESTATE_ROOMS,
  ESTATE_STAIRS,
  type EstateFloorId,
} from './EstateLayout';
import type { InteractiveObject, HazardZone } from './LevelBuilder';
import { buildInstancedProps, type PropTransform } from './InstancedPropBuilder';

export interface EstateEnrichmentOutput {
  floorGroups: Map<EstateFloorId, THREE.Group>;
  poweredSconces: THREE.PointLight[];
  sconceBulbs: THREE.MeshStandardMaterial[];
}

export class EstatePropsAndTrim {
  public static buildEnrichments(
    scene: THREE.Scene,
    interactives: InteractiveObject[],
    hazardZones: HazardZone[],
    lights: THREE.Light[],
    materials: {
      woodMat: THREE.Material;
      darkWoodMat: THREE.Material;
      metalMat: THREE.Material;
      stoneMat: THREE.Material;
    }
  ): EstateEnrichmentOutput {
    const floorGroups = new Map<EstateFloorId, THREE.Group>();
    const floors: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];
    for (const f of floors) {
      const g = new THREE.Group();
      g.name = `EstateFloor_${f}`;
      scene.add(g);
      floorGroups.set(f, g);
    }

    const poweredSconces: THREE.PointLight[] = [];
    const sconceBulbs: THREE.MeshStandardMaterial[] = [];

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb08a42, metalness: 0.85, roughness: 0.3 });
    const velvetMat = new THREE.MeshStandardMaterial({ color: 0x4b1218, roughness: 0.92, metalness: 0.02 });
    const boneMat = new THREE.MeshStandardMaterial({ color: 0xd8ceb8, roughness: 0.85 });

    // 1. Instanced Ceiling Beams & Baseboards (#22)
    const beamTransforms: PropTransform[] = [];
    const trimTransforms: PropTransform[] = [];

    for (const room of ESTATE_ROOMS) {
      const y = ESTATE_FLOOR_Y[room.floor];
      const cx = (room.minX + room.maxX) / 2;
      const cz = (room.minZ + room.maxZ) / 2;
      const w = room.maxX - room.minX;
      const d = room.maxZ - room.minZ;

      // Ceiling cross-beams
      beamTransforms.push({
        position: new THREE.Vector3(cx, y + ESTATE_FLOOR_HEIGHT - 0.16, cz),
        scale: new THREE.Vector3(Math.max(1, w - 0.8), 0.22, 0.24),
      });

      // North & South baseboards
      trimTransforms.push({
        position: new THREE.Vector3(cx, y + 0.1, room.minZ + 0.18),
        scale: new THREE.Vector3(Math.max(1, w - 0.6), 0.2, 0.08),
      });
      trimTransforms.push({
        position: new THREE.Vector3(cx, y + 0.1, room.maxZ - 0.18),
        scale: new THREE.Vector3(Math.max(1, w - 0.6), 0.2, 0.08),
      });

      // Powered hallway sconces (#13) on central corridors and key rooms
      if (
        room.id.includes('hall') ||
        room.id.includes('foyer') ||
        room.id.includes('landing') ||
        room.id.includes('parlor') ||
        room.id.includes('library') ||
        room.id.includes('boiler')
      ) {
        const fg = floorGroups.get(room.floor)!;
        const bulbMat = new THREE.MeshStandardMaterial({
          color: 0x3a3228,
          emissive: 0x000000,
          roughness: 0.3,
        });
        sconceBulbs.push(bulbMat);

        const sconceGroup = new THREE.Group();
        const backplate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.34, 0.08), brassMat);
        const shade = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.22, 10), bulbMat);
        shade.position.set(0, 0.08, 0.12);
        sconceGroup.add(backplate, shade);
        sconceGroup.position.set(cx, y + 2.75, room.minZ + 0.3);
        fg.add(sconceGroup);

        const light = new THREE.PointLight(0xffb562, 0.0, 14, 2);
        light.position.set(cx, y + 2.65, room.minZ + 0.65);
        fg.add(light);
        lights.push(light);
        poweredSconces.push(light);
      }

      // 2. Distinct Composite Landmark Centerpieces (#21)
      const fg = floorGroups.get(room.floor)!;
      if (room.id === 'gf_foyer') {
        // Grandfather clock + Foyer blueprint table
        const clock = new THREE.Group();
        const base = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.5, 0.5), materials.darkWoodMat);
        base.position.y = 1.25;
        const face = new THREE.Mesh(new THREE.CircleGeometry(0.24, 16), boneMat);
        face.position.set(0, 2.05, 0.26);
        const hood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.35, 0.56), brassMat);
        hood.position.y = 2.6;
        clock.add(base, face, hood);
        clock.position.set(room.minX + 1.4, y, cz);
        fg.add(clock);

        // Collectible 1970s Estate Blueprint (#52)
        const bpGroup = new THREE.Group();
        const table = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 0.9), materials.darkWoodMat);
        table.position.y = 0.45;
        const sheet = new THREE.Mesh(
          new THREE.PlaneGeometry(0.85, 0.6),
          new THREE.MeshStandardMaterial({ color: 0x26486e, emissive: 0x0a1c30, roughness: 0.7 })
        );
        sheet.rotation.x = -Math.PI / 2;
        sheet.position.y = 0.92;
        bpGroup.add(table, sheet);
        bpGroup.position.set(cx + 2.6, y, cz + 2.2);
        fg.add(bpGroup);
        interactives.push({
          id: 'item_estate_blueprint',
          name: '1974 Estate Floorplan Blueprint',
          type: 'ItemPickup',
          position: bpGroup.position.clone().add(new THREE.Vector3(0, 0.9, 0)),
          mesh: sheet,
          promptText: '[E] Take 1974 Estate Floorplan (Press [M] to view)',
          extraData: { itemType: 'Blueprint', floor: room.floor },
        });
      } else if (room.id.includes('dining') || room.id.includes('parlor')) {
        // Grand Banquet Table with velvet runner & candelabra
        const tableGroup = new THREE.Group();
        const top = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.14, 1.5), materials.darkWoodMat);
        top.position.y = 0.92;
        const runner = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.03, 0.55), velvetMat);
        runner.position.y = 1.0;
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.14, 0.45, 8), brassMat);
        stem.position.y = 1.24;
        tableGroup.add(top, runner, stem);
        for (const [lx, lz] of [[-1.6, -0.55], [1.6, -0.55], [-1.6, 0.55], [1.6, 0.55]]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.9, 0.12), materials.darkWoodMat);
          leg.position.set(lx, 0.45, lz);
          tableGroup.add(leg);
        }
        tableGroup.position.set(cx, y, cz);
        fg.add(tableGroup);
      } else if (room.id.includes('library') || room.id.includes('study')) {
        // Tall mahogany bookcase + reading lectern
        const caseGroup = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(2.6, 3.0, 0.55), materials.darkWoodMat);
        frame.position.y = 1.5;
        const books = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.2, 0.32), velvetMat);
        books.position.set(0, 1.55, 0.12);
        caseGroup.add(frame, books);
        caseGroup.position.set(cx, y, room.minZ + 0.9);
        fg.add(caseGroup);
      } else if (room.id.includes('nursery')) {
        // Vintage slatted wooden crib
        const crib = new THREE.Group();
        const mattress = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.2, 0.9), boneMat);
        mattress.position.y = 0.55;
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.95, 0.98), materials.woodMat);
        frame.position.y = 0.48;
        crib.add(frame, mattress);
        crib.position.set(cx - 1.5, y, cz);
        fg.add(crib);
      } else if (room.id.includes('boiler')) {
        // Cast-iron boiler furnace with glowing grate
        const boiler = new THREE.Group();
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 2.8, 12), materials.metalMat);
        drum.position.y = 1.4;
        const grate = new THREE.Mesh(
          new THREE.BoxGeometry(0.9, 0.65, 0.15),
          new THREE.MeshStandardMaterial({ color: 0x3b1208, emissive: 0x8a2408, roughness: 0.4 })
        );
        grate.position.set(0, 0.85, 1.08);
        const flue = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 1.5, 8), materials.metalMat);
        flue.position.y = 3.4;
        boiler.add(drum, grate, flue);
        boiler.position.set(cx - 2.2, y, cz - 2.2);
        fg.add(boiler);
      } else if (room.id.includes('bell') || room.id.includes('occult')) {
        // Cast bronze bell / occult altar centerpiece
        const altar = new THREE.Group();
        const plinth = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.0, 1.1), materials.stoneMat);
        plinth.position.y = 0.5;
        const bell = new THREE.Mesh(new THREE.ConeGeometry(0.55, 0.95, 12), brassMat);
        bell.position.y = 1.5;
        altar.add(plinth, bell);
        altar.position.set(cx, y, cz);
        fg.add(altar);
      }

      // 3. Openable Supply Drawers & Medicine Cabinets (#24) in select rooms
      if (
        room.id === 'gf_kitchen' ||
        room.id === 'f1_guest_bedroom' ||
        room.id === 'f2_master_bedroom' ||
        room.id === 'b1_root_cellar'
      ) {
        const drawerGroup = new THREE.Group();
        const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.0, 0.65), materials.darkWoodMat);
        cabinet.position.y = 0.5;
        const front = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.34, 0.08), materials.woodMat);
        front.position.set(0, 0.68, 0.34);
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), brassMat);
        knob.position.set(0, 0.68, 0.4);
        drawerGroup.add(cabinet, front, knob);
        drawerGroup.position.set(room.maxX - 1.2, y, cz + 1.4);
        fg.add(drawerGroup);

        const lootCycle =
          room.id === 'gf_kitchen'
            ? 'Bandage'
            : room.id === 'f1_guest_bedroom'
            ? 'Battery'
            : room.id === 'f2_master_bedroom'
            ? 'Laudanum'
            : 'Bottle';

        interactives.push({
          id: `drawer_${room.id}`,
          name: `${room.name} Drawer`,
          type: 'Drawer',
          position: drawerGroup.position.clone().add(new THREE.Vector3(0, 0.7, 0)),
          mesh: front,
          promptText: `[E] Search ${room.name} Drawer`,
          extraData: { lootType: lootCycle, searched: false, floor: room.floor },
        });
      }

      // 4. Floorboard Rot Trap Hazard Zones (#8) in F1 & F2 hallways
      if (room.id === 'f1_west_hall' || room.id === 'f2_east_hall') {
        const rotPatch = new THREE.Mesh(
          new THREE.PlaneGeometry(2.2, 2.2),
          new THREE.MeshStandardMaterial({
            color: 0x1a1109,
            roughness: 0.98,
            polygonOffset: true,
            polygonOffsetFactor: -1,
          })
        );
        rotPatch.rotation.x = -Math.PI / 2;
        rotPatch.position.set(cx, y + 0.02, cz);
        fg.add(rotPatch);

        hazardZones.push({
          id: `hazard_rot_${room.id}`,
          type: 'glass',
          minX: cx - 1.2,
          maxX: cx + 1.2,
          minZ: cz - 1.2,
          maxZ: cz + 1.2,
          minY: y - 0.4,
          maxY: y + 2.5,
          center: new THREE.Vector3(cx, y, cz),
          extraData: { isRotTrap: true },
        });
      }

      // 5. Unlockable Shortcut Latch Loop (#23) linking F2 back to GF Foyer
      if (room.id === 'f2_landing' || room.id === 'f3_attic_loft') {
        const hatch = new THREE.Group();
        const frame = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.16, 1.4), materials.metalMat);
        const latch = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.12, 0.15), brassMat);
        latch.position.set(0.4, 0.12, 0);
        hatch.add(frame, latch);
        hatch.position.set(room.minX + 1.6, y + 0.08, room.maxZ - 1.6);
        fg.add(hatch);

        interactives.push({
          id: `shortcut_${room.id}`,
          name: `${room.floor} Escape Drop Hatch`,
          type: 'ShortcutLatch',
          position: hatch.position.clone().add(new THREE.Vector3(0, 0.3, 0)),
          mesh: hatch,
          promptText: `[E] Unlatch Shortcut Drop to ${room.floor === 'F3' ? 'F1 Landing' : 'B1 Boiler'}`,
          extraData: {
            unlatched: false,
            targetPos:
              room.floor === 'F3'
                ? new THREE.Vector3(0, ESTATE_FLOOR_Y.F1 + 1.7, 0)
                : new THREE.Vector3(0, ESTATE_FLOOR_Y.B1 + 1.7, 0),
          },
        });
      }
    }

    // 6. Stair Banister Posts (#22)
    for (const stair of ESTATE_STAIRS) {
      const startY = ESTATE_FLOOR_Y[stair.fromFloor];
      const endY = ESTATE_FLOOR_Y[stair.toFloor];
      const midY = (startY + endY) / 2;
      const midZ = (stair.startCoord + stair.endCoord) / 2;
      trimTransforms.push({
        position: new THREE.Vector3(stair.minX + 0.1, midY + 0.95, midZ),
        scale: new THREE.Vector3(0.12, 1.1, Math.abs(stair.endCoord - stair.startCoord)),
      });
      trimTransforms.push({
        position: new THREE.Vector3(stair.maxX - 0.1, midY + 0.95, midZ),
        scale: new THREE.Vector3(0.12, 1.1, Math.abs(stair.endCoord - stair.startCoord)),
      });
    }

    if (beamTransforms.length > 0) {
      const instBeams = buildInstancedProps(
        new THREE.BoxGeometry(1, 1, 1),
        materials.darkWoodMat,
        beamTransforms
      );
      instBeams.computeBoundingSphere();
      scene.add(instBeams);
    }

    if (trimTransforms.length > 0) {
      const instTrim = buildInstancedProps(
        new THREE.BoxGeometry(1, 1, 1),
        materials.darkWoodMat,
        trimTransforms
      );
      instTrim.computeBoundingSphere();
      scene.add(instTrim);
    }

    return { floorGroups, poweredSconces, sconceBulbs };
  }
}
