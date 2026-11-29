/**
 * EstateLayout.ts
 * Canonical 5-floor, 31-room Blackwood Estate floorplan, vertical circulation,
 * and 0-1 interactive item-per-room distribution.
 */
import type { RoomAtmosphereZone } from './ChapterDefinitions';

export type EstateFloorId = 'B1' | 'GF' | 'F1' | 'F2' | 'F3';

export const ESTATE_FLOOR_Y: Record<EstateFloorId, number> = {
  B1: -4.5,
  GF: 0.0,
  F1: 4.5,
  F2: 9.0,
  F3: 13.5,
};

export const ESTATE_FLOOR_HEIGHT = 4.2;
export const ESTATE_SLAB_THICKNESS = 0.3;

export interface EstateRoomDef {
  id: string;
  name: string;
  floor: EstateFloorId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  flickerIntensity: number;
  /** Optional stairwell/chute cutout in this room's floor slab */
  floorCutout?: { minX: number; maxX: number; minZ: number; maxZ: number };
}

export interface EstateWallSegment {
  floor: EstateFloorId;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  doorId?: string;
  doorLabel?: string;
  lockedBy?: string;
}

export interface EstateStairDef {
  id: string;
  name: string;
  fromFloor: EstateFloorId;
  toFloor: EstateFloorId;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  axis: 'x' | 'z';
  startCoord: number;
  endCoord: number;
}

export type EstateItemKind =
  | 'Fuse'
  | 'Key'
  | 'Fusebox'
  | 'CodeNote'
  | 'Padlock'
  | 'LoreNote'
  | 'Safe'
  | 'HidingSpot'
  | 'SoundDecoy'
  | 'Battery'
  | 'Chute';

export interface EstateItemDef {
  id: string;
  roomId: string;
  floor: EstateFloorId;
  kind: EstateItemKind;
  name: string;
  promptText: string;
  /** Offset from room center */
  offsetX?: number;
  offsetZ?: number;
  extraData?: Record<string, unknown>;
}

export const ESTATE_ROOMS: EstateRoomDef[] = [
  // ==================== BASEMENT (B1, Y = -4.5, 7 rooms) ====================
  {
    id: 'b1_root_cellar',
    name: 'Root Cellar',
    floor: 'B1',
    minX: -22, maxX: -6, minZ: -12, maxZ: 12,
    fogColor: 0x070a0d, fogDensity: 0.045, ambientColor: 0x161c24, flickerIntensity: 0.15,
  },
  {
    id: 'b1_boiler_room',
    name: 'Coal & Boiler Room',
    floor: 'B1',
    minX: -6, maxX: 8, minZ: -12, maxZ: 12,
    fogColor: 0x120806, fogDensity: 0.05, ambientColor: 0x2a140d, flickerIntensity: 0.45,
  },
  {
    id: 'b1_crawlspace',
    name: 'Sub-Floor Crawlspace',
    floor: 'B1',
    minX: -22, maxX: -6, minZ: -24, maxZ: -12,
    fogColor: 0x050608, fogDensity: 0.06, ambientColor: 0x101318, flickerIntensity: 0.25,
  },
  {
    id: 'b1_wine_vault',
    name: 'Wine & Canning Vault',
    floor: 'B1',
    minX: -6, maxX: 8, minZ: -24, maxZ: -12,
    fogColor: 0x09080c, fogDensity: 0.045, ambientColor: 0x1a1520, flickerIntensity: 0.15,
  },
  {
    id: 'b1_cold_storage',
    name: "Butcher's Cold Storage",
    floor: 'B1',
    minX: 8, maxX: 22, minZ: -12, maxZ: 12,
    fogColor: 0x080f14, fogDensity: 0.05, ambientColor: 0x182530, flickerIntensity: 0.3,
  },
  {
    id: 'b1_cistern',
    name: 'Cistern & Pump Room',
    floor: 'B1',
    minX: 8, maxX: 22, minZ: -36, maxZ: -12,
    fogColor: 0x060d0f, fogDensity: 0.055, ambientColor: 0x122226, flickerIntensity: 0.25,
  },
  {
    id: 'b1_crypt_threshold',
    name: 'Padlocked Crypt Threshold',
    floor: 'B1',
    minX: -22, maxX: 8, minZ: -36, maxZ: -24,
    fogColor: 0x0d070a, fogDensity: 0.055, ambientColor: 0x221018, flickerIntensity: 0.4,
  },

  // ==================== GROUND FLOOR (GF, Y = 0.0, 8 rooms) ====================
  {
    id: 'gf_foyer',
    name: 'Entrance Porch & Foyer',
    floor: 'GF',
    minX: -6, maxX: 6, minZ: 0, maxZ: 12,
    fogColor: 0x080c12, fogDensity: 0.032, ambientColor: 0x1c2430, flickerIntensity: 0.12,
  },
  {
    id: 'gf_grand_hall',
    name: 'Grand Hall & Staircase',
    floor: 'GF',
    minX: -6, maxX: 6, minZ: -24, maxZ: 0,
    fogColor: 0x090c10, fogDensity: 0.034, ambientColor: 0x1f222a, flickerIntensity: 0.18,
  },
  {
    id: 'gf_dining_parlor',
    name: 'Overgrown Dining Parlor',
    floor: 'GF',
    minX: -22, maxX: -6, minZ: -12, maxZ: 12,
    fogColor: 0x0a0d0b, fogDensity: 0.036, ambientColor: 0x1c241c, flickerIntensity: 0.2,
  },
  {
    id: 'gf_conservatory',
    name: 'Drawing Room / Conservatory',
    floor: 'GF',
    minX: -22, maxX: -6, minZ: -24, maxZ: -12,
    fogColor: 0x080e0c, fogDensity: 0.038, ambientColor: 0x182820, flickerIntensity: 0.15,
  },
  {
    id: 'gf_pantry',
    name: 'Pantry & Cellar Landing',
    floor: 'GF',
    minX: -22, maxX: -6, minZ: -36, maxZ: -24,
    fogColor: 0x0b0a08, fogDensity: 0.04, ambientColor: 0x201c16, flickerIntensity: 0.22,
    floorCutout: { minX: -17, maxX: -11, minZ: -35, maxZ: -25 },
  },
  {
    id: 'gf_kitchen',
    name: "Butcher's Kitchen",
    floor: 'GF',
    minX: 6, maxX: 22, minZ: -12, maxZ: 12,
    fogColor: 0x0c0a09, fogDensity: 0.036, ambientColor: 0x241c18, flickerIntensity: 0.25,
  },
  {
    id: 'gf_servants_quarters',
    name: "Servants' Quarters & Back Stairs",
    floor: 'GF',
    minX: 6, maxX: 22, minZ: -24, maxZ: -12,
    fogColor: 0x09090b, fogDensity: 0.038, ambientColor: 0x1c1c22, flickerIntensity: 0.2,
    floorCutout: { minX: 11, maxX: 17, minZ: -23, maxZ: -13 },
  },
  {
    id: 'gf_mudroom',
    name: 'Mudroom & Back Veranda',
    floor: 'GF',
    minX: 6, maxX: 22, minZ: -36, maxZ: -24,
    fogColor: 0x080b0d, fogDensity: 0.035, ambientColor: 0x1a2024, flickerIntensity: 0.15,
  },

  // ==================== FLOOR 1 (F1, Y = 4.5, 6 rooms) ====================
  {
    id: 'f1_gallery',
    name: 'F1 Gallery Landing',
    floor: 'F1',
    minX: -6, maxX: 6, minZ: -18, maxZ: 6,
    fogColor: 0x0a0b0e, fogDensity: 0.034, ambientColor: 0x1e2028, flickerIntensity: 0.15,
    floorCutout: { minX: -3.5, maxX: 3.5, minZ: -13, maxZ: -1 },
  },
  {
    id: 'f1_master_study',
    name: 'Master Study',
    floor: 'F1',
    minX: -18, maxX: -6, minZ: -6, maxZ: 6,
    fogColor: 0x0c0a08, fogDensity: 0.036, ambientColor: 0x241c14, flickerIntensity: 0.2,
  },
  {
    id: 'f1_library',
    name: 'Library & Archive',
    floor: 'F1',
    minX: -18, maxX: -6, minZ: -18, maxZ: -6,
    fogColor: 0x0b0908, fogDensity: 0.038, ambientColor: 0x221a14, flickerIntensity: 0.18,
  },
  {
    id: 'f1_guest_bedroom',
    name: 'Guest Bedroom',
    floor: 'F1',
    minX: -18, maxX: -6, minZ: -30, maxZ: -18,
    fogColor: 0x090a0d, fogDensity: 0.036, ambientColor: 0x1a1e26, flickerIntensity: 0.15,
  },
  {
    id: 'f1_sitting_room',
    name: 'Sitting Room / Parlor',
    floor: 'F1',
    minX: 6, maxX: 18, minZ: -12, maxZ: 6,
    fogColor: 0x0a0a0c, fogDensity: 0.034, ambientColor: 0x1e1c24, flickerIntensity: 0.22,
  },
  {
    id: 'f1_east_hallway',
    name: 'East Hallway & Back Stairs',
    floor: 'F1',
    minX: 6, maxX: 18, minZ: -30, maxZ: -12,
    fogColor: 0x08090c, fogDensity: 0.038, ambientColor: 0x181c22, flickerIntensity: 0.2,
    floorCutout: { minX: 11, maxX: 17, minZ: -23, maxZ: -13 },
  },

  // ==================== FLOOR 2 (F2, Y = 9.0, 6 rooms) ====================
  {
    id: 'f2_upper_landing',
    name: 'F2 Upper Landing',
    floor: 'F2',
    minX: -6, maxX: 6, minZ: -18, maxZ: 6,
    fogColor: 0x090a0e, fogDensity: 0.036, ambientColor: 0x1c1e28, flickerIntensity: 0.2,
    floorCutout: { minX: -3.5, maxX: 3.5, minZ: -13, maxZ: -1 },
  },
  {
    id: 'f2_master_bedroom',
    name: 'Master Bedroom',
    floor: 'F2',
    minX: -18, maxX: -6, minZ: -6, maxZ: 6,
    fogColor: 0x0c090a, fogDensity: 0.038, ambientColor: 0x24181c, flickerIntensity: 0.22,
  },
  {
    id: 'f2_nursery',
    name: 'Nursery',
    floor: 'F2',
    minX: -18, maxX: -6, minZ: -18, maxZ: -6,
    fogColor: 0x080a0d, fogDensity: 0.042, ambientColor: 0x181e28, flickerIntensity: 0.3,
  },
  {
    id: 'f2_linen_room',
    name: 'Linen & Sewing Room',
    floor: 'F2',
    minX: -18, maxX: -6, minZ: -30, maxZ: -18,
    fogColor: 0x0a0a0b, fogDensity: 0.038, ambientColor: 0x1c1c20, flickerIntensity: 0.15,
  },
  {
    id: 'f2_trophy_hall',
    name: 'Trophy & Portrait Hall',
    floor: 'F2',
    minX: 6, maxX: 18, minZ: -12, maxZ: 6,
    fogColor: 0x0b0908, fogDensity: 0.036, ambientColor: 0x221c16, flickerIntensity: 0.25,
  },
  {
    id: 'f2_east_landing',
    name: 'East Service Landing',
    floor: 'F2',
    minX: 6, maxX: 18, minZ: -30, maxZ: -12,
    fogColor: 0x08090b, fogDensity: 0.038, ambientColor: 0x181a20, flickerIntensity: 0.2,
    floorCutout: { minX: 11, maxX: 17, minZ: -23, maxZ: -13 },
  },

  // ==================== FLOOR 3 / ATTIC (F3, Y = 13.5, 4 rooms) ====================
  {
    id: 'f3_attic_landing',
    name: 'Attic Stairwell Landing',
    floor: 'F3',
    minX: 6, maxX: 18, minZ: -30, maxZ: -12,
    fogColor: 0x07080a, fogDensity: 0.045, ambientColor: 0x161820, flickerIntensity: 0.3,
    floorCutout: { minX: 11, maxX: 17, minZ: -23, maxZ: -13 },
  },
  {
    id: 'f3_attic_storage',
    name: 'Dusty Attic Storage',
    floor: 'F3',
    minX: -10, maxX: 6, minZ: -18, maxZ: -6,
    fogColor: 0x090807, fogDensity: 0.048, ambientColor: 0x1c1814, flickerIntensity: 0.25,
  },
  {
    id: 'f3_bell_tower',
    name: 'Bell-Tower Lookout',
    floor: 'F3',
    minX: 6, maxX: 18, minZ: -12, maxZ: -6,
    fogColor: 0x06090e, fogDensity: 0.04, ambientColor: 0x16202c, flickerIntensity: 0.2,
  },
  {
    id: 'f3_occult_study',
    name: 'Occult Ritual Study',
    floor: 'F3',
    minX: -10, maxX: 6, minZ: -30, maxZ: -18,
    fogColor: 0x12060a, fogDensity: 0.052, ambientColor: 0x281018, flickerIntensity: 0.45,
  },
];

export const ESTATE_STAIRS: EstateStairDef[] = [
  // Grand Staircase (Center Spine): GF -> F1 -> F2
  {
    id: 'stairs_grand_gf_f1',
    name: 'Grand Staircase (GF-F1)',
    fromFloor: 'GF',
    toFloor: 'F1',
    minX: -3, maxX: 3, minZ: -12, maxZ: -2,
    axis: 'z',
    startCoord: -2,
    endCoord: -12,
  },
  {
    id: 'stairs_grand_f1_f2',
    name: 'Grand Staircase (F1-F2)',
    fromFloor: 'F1',
    toFloor: 'F2',
    minX: -3, maxX: 3, minZ: -12, maxZ: -2,
    axis: 'z',
    startCoord: -2,
    endCoord: -12,
  },
  // Servants' Back Stairs (East Wing): B1 -> GF -> F1 -> F2 -> F3
  {
    id: 'stairs_servants_b1_gf',
    name: "Servants' Stairs (B1-GF)",
    fromFloor: 'B1',
    toFloor: 'GF',
    minX: 11.5, maxX: 16.5, minZ: -22.5, maxZ: -13.5,
    axis: 'z',
    startCoord: -13.5,
    endCoord: -22.5,
  },
  {
    id: 'stairs_servants_gf_f1',
    name: "Servants' Stairs (GF-F1)",
    fromFloor: 'GF',
    toFloor: 'F1',
    minX: 11.5, maxX: 16.5, minZ: -22.5, maxZ: -13.5,
    axis: 'z',
    startCoord: -13.5,
    endCoord: -22.5,
  },
  {
    id: 'stairs_servants_f1_f2',
    name: "Servants' Stairs (F1-F2)",
    fromFloor: 'F1',
    toFloor: 'F2',
    minX: 11.5, maxX: 16.5, minZ: -22.5, maxZ: -13.5,
    axis: 'z',
    startCoord: -13.5,
    endCoord: -22.5,
  },
  {
    id: 'stairs_servants_f2_f3',
    name: "Servants' Stairs (F2-F3)",
    fromFloor: 'F2',
    toFloor: 'F3',
    minX: 11.5, maxX: 16.5, minZ: -22.5, maxZ: -13.5,
    axis: 'z',
    startCoord: -13.5,
    endCoord: -22.5,
  },
  // West Cellar Stone Stairs: B1 -> GF
  {
    id: 'stairs_cellar_b1_gf',
    name: 'Cellar Stone Stairs (B1-GF)',
    fromFloor: 'B1',
    toFloor: 'GF',
    minX: -16.5, maxX: -11.5, minZ: -34.5, maxZ: -25.5,
    axis: 'z',
    startCoord: -25.5,
    endCoord: -34.5,
  },
];

/**
 * Strictly 0 or 1 interactive item per room across all 31 rooms.
 */
export const ESTATE_ITEMS: EstateItemDef[] = [
  // Main Quest (9 rooms)
  {
    id: 'key_servants',
    roomId: 'gf_servants_quarters',
    floor: 'GF',
    kind: 'Key',
    name: "Servants' Key",
    promptText: "[E] Pick up Servants' Key",
    offsetX: -4, offsetZ: 2,
  },
  {
    id: 'fuse_1',
    roomId: 'b1_cold_storage',
    floor: 'B1',
    kind: 'Fuse',
    name: 'Fuse #1 (Cold Storage)',
    promptText: '[E] Pick up Fuse #1',
    offsetX: 2, offsetZ: 2,
  },
  {
    id: 'fuse_2',
    roomId: 'gf_dining_parlor',
    floor: 'GF',
    kind: 'Fuse',
    name: 'Fuse #2 (Dining Parlor)',
    promptText: '[E] Pick up Fuse #2',
    offsetX: -2, offsetZ: 3,
  },
  {
    id: 'fuse_3',
    roomId: 'f1_library',
    floor: 'F1',
    kind: 'Fuse',
    name: 'Fuse #3 (Library)',
    promptText: '[E] Pick up Fuse #3',
    offsetX: 0, offsetZ: 0,
  },
  {
    id: 'fuse_4',
    roomId: 'f2_nursery',
    floor: 'F2',
    kind: 'Fuse',
    name: 'Fuse #4 (Nursery)',
    promptText: '[E] Pick up Fuse #4',
    offsetX: 0, offsetZ: 0,
  },
  {
    id: 'fusebox_main',
    roomId: 'b1_boiler_room',
    floor: 'B1',
    kind: 'Fusebox',
    name: 'Main Boiler Breaker',
    promptText: '[E] Restore Estate Power (4 Fuses)',
    offsetX: 0, offsetZ: 4,
  },
  {
    id: 'note_code_1',
    roomId: 'f2_master_bedroom',
    floor: 'F2',
    kind: 'CodeNote',
    name: 'Crypt Code Half #1',
    promptText: '[E] Read Crypt Code Half #1',
    offsetX: -2, offsetZ: 1,
  },
  {
    id: 'note_code_2',
    roomId: 'f3_occult_study',
    floor: 'F3',
    kind: 'CodeNote',
    name: 'Crypt Code Half #2',
    promptText: '[E] Read Crypt Code Half #2',
    offsetX: 0, offsetZ: 0,
  },
  {
    id: 'padlock_cellar',
    roomId: 'b1_crypt_threshold',
    floor: 'B1',
    kind: 'Padlock',
    name: 'Crypt Padlock',
    promptText: '[E] Enter 4-Digit Crypt Padlock Code',
    offsetX: 0, offsetZ: -4,
  },

  // Side Quest 1: Blackwood Lore (4 rooms)
  {
    id: 'lore_b1_wine',
    roomId: 'b1_wine_vault',
    floor: 'B1',
    kind: 'LoreNote',
    name: 'Cellar Ledger (Lore 1/4)',
    promptText: '[E] Read Cellar Ledger',
    extraData: { title: 'Cellar Ledger (1971)', body: 'The coal seams beneath Blackwood House hum at night. Father sealed the crypt door with a 4-digit padlock.' },
  },
  {
    id: 'lore_gf_conservatory',
    roomId: 'gf_conservatory',
    floor: 'GF',
    kind: 'LoreNote',
    name: 'Botanist Journal (Lore 2/4)',
    promptText: '[E] Read Botanist Journal',
    extraData: { title: 'Botanist Journal', body: 'The roots in the conservatory drank something black from the cistern. Even the floorboards creak when it listens.' },
  },
  {
    id: 'lore_f1_guest',
    roomId: 'f1_guest_bedroom',
    floor: 'F1',
    kind: 'LoreNote',
    name: 'Guest Diary (Lore 3/4)',
    promptText: '[E] Read Guest Diary',
    extraData: { title: 'Guest Diary', body: 'It climbs the Servants Stairs when the TV or sink runs. Never stay on the same floor when it hears you.' },
  },
  {
    id: 'lore_f3_bell',
    roomId: 'f3_bell_tower',
    floor: 'F3',
    kind: 'LoreNote',
    name: 'Watchman Log (Lore 4/4)',
    promptText: '[E] Read Watchman Log',
    extraData: { title: 'Watchman Log', body: 'The coal chute on the attic landing drops straight to the cistern. A last resort if it corners you up here.' },
  },

  // Side Quest 2: Master Safe (2 rooms)
  {
    id: 'key_brass_safe',
    roomId: 'f2_trophy_hall',
    floor: 'F2',
    kind: 'Key',
    name: 'Brass Safe Key',
    promptText: '[E] Pick up Brass Safe Key',
  },
  {
    id: 'safe_f1_study',
    roomId: 'f1_master_study',
    floor: 'F1',
    kind: 'Safe',
    name: 'Master Study Wall Safe',
    promptText: '[E] Unlock Wall Safe (Brass Safe Key)',
  },

  // Hiding Spots (5 rooms, uniquely named)
  {
    id: 'Wardrobe_B1_Cellar',
    roomId: 'b1_root_cellar',
    floor: 'B1',
    kind: 'HidingSpot',
    name: 'Root Cellar Wardrobe',
    promptText: '[E] Hide in Cellar Wardrobe',
    offsetX: -4, offsetZ: 4,
    extraData: { hideStyle: 'squeeze', facingYaw: 0 },
  },
  {
    id: 'Wardrobe_GF_Mudroom',
    roomId: 'gf_mudroom',
    floor: 'GF',
    kind: 'HidingSpot',
    name: 'Mudroom Coat Closet',
    promptText: '[E] Hide in Coat Closet',
    offsetX: 4, offsetZ: -2,
    extraData: { hideStyle: 'squeeze', facingYaw: Math.PI },
  },
  {
    id: 'Wardrobe_F1_East',
    roomId: 'f1_east_hallway',
    floor: 'F1',
    kind: 'HidingSpot',
    name: 'East Hallway Armoire',
    promptText: '[E] Hide in Hallway Armoire',
    offsetX: -3, offsetZ: -4,
    extraData: { hideStyle: 'squeeze', facingYaw: Math.PI / 2 },
  },
  {
    id: 'Wardrobe_F2_Linen',
    roomId: 'f2_linen_room',
    floor: 'F2',
    kind: 'HidingSpot',
    name: 'Linen Closet',
    promptText: '[E] Hide in Linen Closet',
    offsetX: 0, offsetZ: 0,
    extraData: { hideStyle: 'squeeze', facingYaw: 0 },
  },
  {
    id: 'Wardrobe_F3_Attic',
    roomId: 'f3_attic_storage',
    floor: 'F3',
    kind: 'HidingSpot',
    name: 'Attic Trunk Wardrobe',
    promptText: '[E] Hide in Attic Wardrobe',
    offsetX: 0, offsetZ: 0,
    extraData: { hideStyle: 'squeeze', facingYaw: 0 },
  },

  // Sound Decoys (4 rooms)
  {
    id: 'decoy_gf_phone',
    roomId: 'gf_foyer',
    floor: 'GF',
    kind: 'SoundDecoy',
    name: 'Rotary Telephone',
    promptText: '[E] Trigger Rotary Phone Decoy',
    offsetX: 3.5, offsetZ: 2,
  },
  {
    id: 'decoy_gf_sink',
    roomId: 'gf_kitchen',
    floor: 'GF',
    kind: 'SoundDecoy',
    name: 'Butcher Sink Faucet',
    promptText: '[E] Turn On Sink Decoy',
    offsetX: 3, offsetZ: 0,
  },
  {
    id: 'decoy_f1_tv',
    roomId: 'f1_sitting_room',
    floor: 'F1',
    kind: 'SoundDecoy',
    name: '1970s CRT Television',
    promptText: '[E] Toggle CRT TV Decoy',
    offsetX: 0, offsetZ: 2,
  },
  {
    id: 'decoy_b1_steam',
    roomId: 'b1_cistern',
    floor: 'B1',
    kind: 'SoundDecoy',
    name: 'Cistern Steam Valve',
    promptText: '[E] Vent Steam Valve Decoy',
    offsetX: -3, offsetZ: 4,
  },

  // Batteries (2 rooms)
  {
    id: 'battery_gf_pantry',
    roomId: 'gf_pantry',
    floor: 'GF',
    kind: 'Battery',
    name: 'Alkaline Battery Pack',
    promptText: '[E] Pick up Battery Pack',
    offsetX: 3, offsetZ: 2,
  },
  {
    id: 'battery_f2_east',
    roomId: 'f2_east_landing',
    floor: 'F2',
    kind: 'Battery',
    name: 'Heavy-Duty Battery Pack',
    promptText: '[E] Pick up Battery Pack',
    offsetX: -3, offsetZ: -4,
  },

  // One-way Emergency Chute (1 room)
  {
    id: 'chute_f3_b1',
    roomId: 'f3_attic_landing',
    floor: 'F3',
    kind: 'Chute',
    name: 'Laundry & Coal Chute',
    promptText: '[E] Slide Down Chute to Basement Cistern',
    offsetX: -3, offsetZ: -4,
    extraData: { targetX: 15, targetY: -4.5 + 1.7, targetZ: -28 },
  },
];

export const ESTATE_ATMOSPHERE_ZONES: RoomAtmosphereZone[] = ESTATE_ROOMS.map((r) => {
  const baseY = ESTATE_FLOOR_Y[r.floor];
  return {
    id: r.id,
    name: r.name,
    bounds: {
      minX: r.minX,
      maxX: r.maxX,
      minZ: r.minZ,
      maxZ: r.maxZ,
      minY: baseY - 0.5,
      maxY: baseY + ESTATE_FLOOR_HEIGHT,
    },
    fogColor: r.fogColor,
    fogDensity: r.fogDensity,
    ambientColor: r.ambientColor,
    flickerIntensity: r.flickerIntensity,
  };
});
