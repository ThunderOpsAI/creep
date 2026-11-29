/**
 * EstateNavGraph.ts
 * Room, doorway, and stairwell A* navigation graph for the 5-floor, 31-room Blackwood Estate.
 */
import * as THREE from 'three';
import {
  ESTATE_FLOOR_Y,
  ESTATE_ROOMS,
  ESTATE_STAIRS,
  type EstateFloorId,
  type EstateRoomDef,
} from './EstateLayout';

export interface NavNode {
  id: string;
  pos: THREE.Vector3;
  floor: EstateFloorId;
  floorIndex: number;
  neighbors: string[];
}

const FLOOR_INDEX: Record<EstateFloorId, number> = {
  B1: -1,
  GF: 0,
  F1: 1,
  F2: 2,
  F3: 3,
};

export class EstateNavGraph {
  private nodes = new Map<string, NavNode>();

  constructor() {
    this.build();
  }

  private addNode(id: string, pos: THREE.Vector3, floor: EstateFloorId): NavNode {
    const existing = this.nodes.get(id);
    if (existing) return existing;
    const node: NavNode = {
      id,
      pos,
      floor,
      floorIndex: FLOOR_INDEX[floor],
      neighbors: [],
    };
    this.nodes.set(id, node);
    return node;
  }

  private connect(aId: string, bId: string): void {
    const a = this.nodes.get(aId);
    const b = this.nodes.get(bId);
    if (!a || !b) return;
    if (!a.neighbors.includes(bId)) a.neighbors.push(bId);
    if (!b.neighbors.includes(aId)) b.neighbors.push(aId);
  }

  private build(): void {
    // 1. Room center nodes
    for (const r of ESTATE_ROOMS) {
      const y = ESTATE_FLOOR_Y[r.floor];
      this.addNode(
        `room:${r.id}`,
        new THREE.Vector3((r.minX + r.maxX) / 2, y, (r.minZ + r.maxZ) / 2),
        r.floor
      );
    }

    // 2. Shared doorway nodes on each floor
    const floors: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];
    for (const fl of floors) {
      const y = ESTATE_FLOOR_Y[fl];
      const rooms = ESTATE_ROOMS.filter((r) => r.floor === fl);
      for (let i = 0; i < rooms.length; i++) {
        for (let j = i + 1; j < rooms.length; j++) {
          const a = rooms[i];
          const b = rooms[j];
          if (Math.abs(a.maxX - b.minX) < 0.01 || Math.abs(b.maxX - a.minX) < 0.01) {
            const x = Math.abs(a.maxX - b.minX) < 0.01 ? a.maxX : b.maxX;
            const zStart = Math.max(a.minZ, b.minZ);
            const zEnd = Math.min(a.maxZ, b.maxZ);
            if (zEnd - zStart > 1.0) {
              const doorId = `door:${fl}:V:${a.id}:${b.id}`;
              this.addNode(doorId, new THREE.Vector3(x, y, (zStart + zEnd) / 2), fl);
              this.connect(`room:${a.id}`, doorId);
              this.connect(doorId, `room:${b.id}`);
            }
          }
          if (Math.abs(a.maxZ - b.minZ) < 0.01 || Math.abs(b.maxZ - a.minZ) < 0.01) {
            const z = Math.abs(a.maxZ - b.minZ) < 0.01 ? a.maxZ : b.maxZ;
            const xStart = Math.max(a.minX, b.minX);
            const xEnd = Math.min(a.maxX, b.maxX);
            if (xEnd - xStart > 1.0) {
              const doorId = `door:${fl}:H:${a.id}:${b.id}`;
              this.addNode(doorId, new THREE.Vector3((xStart + xEnd) / 2, y, z), fl);
              this.connect(`room:${a.id}`, doorId);
              this.connect(doorId, `room:${b.id}`);
            }
          }
        }
      }
    }

    // 3. Stairwell top/bottom nodes connected to containing rooms
    for (const st of ESTATE_STAIRS) {
      const cx = (st.minX + st.maxX) / 2;
      const startY = ESTATE_FLOOR_Y[st.fromFloor];
      const endY = ESTATE_FLOOR_Y[st.toFloor];
      const botId = `stair_bot:${st.id}`;
      const topId = `stair_top:${st.id}`;
      const botPos = new THREE.Vector3(cx, startY, st.startCoord);
      const topPos = new THREE.Vector3(cx, endY, st.endCoord);
      this.addNode(botId, botPos, st.fromFloor);
      this.addNode(topId, topPos, st.toFloor);
      this.connect(botId, topId);

      const botRoom = this.findContainingRoom(botPos, st.fromFloor);
      if (botRoom) this.connect(botId, `room:${botRoom.id}`);
      const topRoom = this.findContainingRoom(topPos, st.toFloor);
      if (topRoom) this.connect(topId, `room:${topRoom.id}`);
    }
  }

  private findContainingRoom(pos: THREE.Vector3, floor: EstateFloorId): EstateRoomDef | undefined {
    return ESTATE_ROOMS.find(
      (r) =>
        r.floor === floor &&
        pos.x >= r.minX &&
        pos.x <= r.maxX &&
        pos.z >= r.minZ &&
        pos.z <= r.maxZ
    );
  }

  public getNearestNodeId(pos: THREE.Vector3): string | null {
    const posFloor = Math.round(pos.y / 4.5);
    let bestId: string | null = null;
    let bestScore = Infinity;

    for (const node of this.nodes.values()) {
      const floorPenalty = Math.abs(node.floorIndex - posFloor) * 50;
      const d = node.pos.distanceTo(pos) + floorPenalty;
      if (d < bestScore) {
        bestScore = d;
        bestId = node.id;
      }
    }
    return bestId;
  }

  public findPath(from: THREE.Vector3, to: THREE.Vector3): THREE.Vector3[] {
    const startId = this.getNearestNodeId(from);
    const goalId = this.getNearestNodeId(to);
    if (!startId || !goalId) return [to.clone()];
    if (startId === goalId) return [to.clone()];

    const goalPos = this.nodes.get(goalId)!.pos;
    const open = new Set<string>([startId]);
    const cameFrom = new Map<string, string>();
    const gScore = new Map<string, number>([[startId, 0]]);
    const fScore = new Map<string, number>([[startId, this.nodes.get(startId)!.pos.distanceTo(goalPos)]]);

    while (open.size > 0) {
      let current = '';
      let bestF = Infinity;
      for (const id of open) {
        const f = fScore.get(id) ?? Infinity;
        if (f < bestF) {
          bestF = f;
          current = id;
        }
      }
      if (!current) break;
      if (current === goalId) {
        const path: THREE.Vector3[] = [];
        let cur: string | undefined = current;
        while (cur) {
          path.unshift(this.nodes.get(cur)!.pos.clone());
          cur = cameFrom.get(cur);
        }
        path.push(to.clone());
        return path;
      }

      open.delete(current);
      const curNode = this.nodes.get(current)!;
      for (const nbId of curNode.neighbors) {
        const nb = this.nodes.get(nbId)!;
        const tentativeG = (gScore.get(current) ?? Infinity) + curNode.pos.distanceTo(nb.pos);
        if (tentativeG < (gScore.get(nbId) ?? Infinity)) {
          cameFrom.set(nbId, current);
          gScore.set(nbId, tentativeG);
          fScore.set(nbId, tentativeG + nb.pos.distanceTo(goalPos));
          open.add(nbId);
        }
      }
    }

    return [to.clone()];
  }

  public getFloorBiasedPatrolTarget(playerY: number, rng: () => number = Math.random): THREE.Vector3 {
    const playerFloor = Math.round(playerY / 4.5);
    const roomNodes = Array.from(this.nodes.values()).filter((n) => n.id.startsWith('room:'));
    const nearRooms = roomNodes.filter((n) => Math.abs(n.floorIndex - playerFloor) <= 1);
    const pool = nearRooms.length > 0 && rng() < 0.75 ? nearRooms : roomNodes;
    const pick = pool[Math.floor(rng() * pool.length)];
    return pick ? pick.pos.clone() : new THREE.Vector3(0, 0, 0);
  }
}
