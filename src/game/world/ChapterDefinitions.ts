/**
 * ChapterDefinitions.ts
 * Complete, start-to-finish chapter manifests for Chapter 1 (Appalachian Estate)
 * and Chapter 2 (Gothic Crypt), aligned with actual LevelBuilder & LevelExpansion IDs
 * and world coordinates.
 */
import { LevelAct } from '../systems/GameState';
import { PuzzleStep, SpawnAnchor, PuzzleSystem } from '../systems/PuzzleSystem';
import { ESTATE_ATMOSPHERE_ZONES } from './EstateLayout';

export interface LoreNote {
  id: string;
  title: string;
  body: string;
  roomId: string;
}

export interface RoomAtmosphereZone {
  id: string;
  name: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number; minY?: number; maxY?: number };
  fogColor: number;
  fogDensity: number;
  ambientColor: number;
  flickerIntensity: number;
}

export interface ChapterManifest {
  chapterNumber: 1 | 2;
  act: LevelAct;
  nextAct: LevelAct;
  title: string;
  introSubtitle: string;
  puzzles: Omit<PuzzleStep, 'completed'>[];
  loreNotes: LoreNote[];
  randomizableItemIds: string[];
  spawnAnchors: SpawnAnchor[];
  rooms: RoomAtmosphereZone[];
  exitObjectiveId: string;
  hasMidChapterSetPiece: boolean;
  setPieceLabel?: string;
}

export const CHAPTER_1_MANIFEST: ChapterManifest = {
  chapterNumber: 1,
  act: 'Act1_Appalachian',
  nextAct: 'Act2_Gothic',
  title: 'Chapter 1: The Appalachian Crawlspace',
  introSubtitle: 'Restore generator power, unlock the cellar padlock, and escape into the crypt.',
  puzzles: [
    {
      id: 'key_servants',
      type: 'item_chain',
      label: "Find the Servants' Key (Ground Floor)",
      prerequisiteIds: [],
    },
    {
      id: 'fuse_1',
      type: 'item_chain',
      label: 'Collect Fuse #1 (Basement Cold Storage)',
      prerequisiteIds: [],
    },
    {
      id: 'fuse_2',
      type: 'item_chain',
      label: 'Collect Fuse #2 (Ground Floor Dining Parlor)',
      prerequisiteIds: [],
    },
    {
      id: 'fuse_3',
      type: 'item_chain',
      label: 'Collect Fuse #3 (Floor 1 Library)',
      prerequisiteIds: ['key_servants'],
    },
    {
      id: 'fuse_4',
      type: 'item_chain',
      label: 'Collect Fuse #4 (Floor 2 Nursery)',
      prerequisiteIds: ['key_servants'],
    },
    {
      id: 'fusebox_main',
      type: 'fuse_box',
      label: 'Restore Estate Power at Boiler Breaker (B1)',
      prerequisiteIds: ['key_servants', 'fuse_1', 'fuse_2', 'fuse_3', 'fuse_4'],
    },
    {
      id: 'note_code_1',
      type: 'lore_note',
      label: 'Find Crypt Code Half #1 (F2 Master Bedroom)',
      prerequisiteIds: ['fusebox_main'],
    },
    {
      id: 'note_code_2',
      type: 'lore_note',
      label: 'Find Crypt Code Half #2 (F3 Occult Study)',
      prerequisiteIds: ['fusebox_main'],
    },
    {
      id: 'padlock_cellar',
      type: 'padlock',
      label: 'Unlock the Crypt Padlock (B1 Threshold)',
      prerequisiteIds: ['fusebox_main', 'note_code_1', 'note_code_2'],
      code: '1974',
    },
    // Optional Side Quests
    {
      id: 'key_brass_safe',
      type: 'item_chain',
      label: 'Optional: Find Brass Safe Key (F2 Trophy Hall)',
      prerequisiteIds: [],
      optional: true,
    },
    {
      id: 'safe_f1_study',
      type: 'item_chain',
      label: 'Optional: Unlock Master Study Wall Safe (F1)',
      prerequisiteIds: ['key_brass_safe'],
      optional: true,
    },
    {
      id: 'lore_b1_wine',
      type: 'lore_note',
      label: 'Optional: Read Cellar Ledger (B1)',
      prerequisiteIds: [],
      optional: true,
    },
    {
      id: 'lore_gf_conservatory',
      type: 'lore_note',
      label: 'Optional: Read Botanist Journal (GF)',
      prerequisiteIds: [],
      optional: true,
    },
    {
      id: 'lore_f1_guest',
      type: 'lore_note',
      label: 'Optional: Read Guest Diary (F1)',
      prerequisiteIds: [],
      optional: true,
    },
    {
      id: 'lore_f3_bell',
      type: 'lore_note',
      label: 'Optional: Read Watchman Log (F3)',
      prerequisiteIds: [],
      optional: true,
    },
  ],
  loreNotes: [
    {
      id: 'note_dining',
      title: 'Surveyor Log — Oct 14, 1974',
      body: 'The generator keeps tripping. Someone—or something—is living in the crawlspace beneath the parlor. Check the shed for spare fuses. Code to the cellar lock is the year we broke ground: 1974.',
      roomId: 'parlor',
    },
    {
      id: 'note_study',
      title: 'Torn Warning',
      body: 'It hates the beam, but the beam draws it from across the hall. Hold your breath if it stops outside your wardrobe.',
      roomId: 'hallway',
    },
  ],
  randomizableItemIds: ['key_rusted_shed', 'fuse_1', 'fuse_2', 'battery_1'],
  spawnAnchors: [
    { id: 'parlor_desk', x: -8.0, y: 1.5, z: -2.0 },
    { id: 'dining_table', x: -12.0, y: 1.5, z: -12.0 },
    { id: 'kitchen_counter', x: 14.0, y: 1.5, z: -10.0 },
    { id: 'study_shelf', x: 18.0, y: 1.5, z: 4.0 },
    { id: 'foyer_chest', x: -5.0, y: 1.2, z: 5.0 },
  ],
  rooms: ESTATE_ATMOSPHERE_ZONES,
  exitObjectiveId: 'padlock_cellar',
  hasMidChapterSetPiece: false,
};

export const CHAPTER_2_MANIFEST: ChapterManifest = {
  chapterNumber: 2,
  act: 'Act2_Gothic',
  nextAct: 'Act3_AbyssalMine',
  title: 'Chapter 2: The Sunken Crypt',
  introSubtitle: 'Shut off the scalding steam, handle the corroded fuse surge, and break the crypt seals.',
  puzzles: [
    {
      id: 'valve_boiler_steam',
      type: 'valve',
      label: 'Shut the Boiler Steam Valve',
      prerequisiteIds: [],
    },
    {
      id: 'fuse_corroded',
      type: 'fuse_box',
      label: 'Recover Corroded Fuse & Trigger Breaker Surge',
      prerequisiteIds: ['valve_boiler_steam'],
    },
    {
      id: 'seal_1',
      type: 'item_chain',
      label: 'Break Ritual Seal I in the Crypt',
      prerequisiteIds: ['fuse_corroded'],
    },
    {
      id: 'seal_2',
      type: 'item_chain',
      label: 'Break Ritual Seal II in the Crypt',
      prerequisiteIds: ['fuse_corroded'],
    },
    {
      id: 'crypt_descent_gate',
      type: 'padlock',
      label: 'Descend Through the Gothic Iron Gate to the Abyssal Mine',
      prerequisiteIds: ['seal_1', 'seal_2'],
    },
  ],
  loreNotes: [
    {
      id: 'note_crypt_survey',
      title: 'Chaplain Ledger — 04/19',
      body: 'The steam pipe burst beside the ossuary. Shut the main valve before touching the corroded fuse, or the surge will trip the crypt sirens.',
      roomId: 'ossuary',
    },
  ],
  randomizableItemIds: ['fuse_corroded', 'battery_l2_ossuary', 'battery_l2_bellvault', 'battery_l2_nave'],
  spawnAnchors: [
    { id: 'ossuary_w', x: -7.5, y: -4.2, z: -44.0 },
    { id: 'ossuary_e', x: 7.5, y: -4.2, z: -44.0 },
    { id: 'nave_center', x: 0.0, y: -4.2, z: -54.0 },
    { id: 'bellvault_w', x: -8.0, y: -4.2, z: -64.0 },
    { id: 'bellvault_e', x: 8.0, y: -4.2, z: -64.0 },
  ],
  rooms: [
    {
      id: 'ossuary',
      name: 'Northern Ossuary',
      bounds: { minX: -14, maxX: 14, minZ: -55, maxZ: -34 },
      fogColor: 0x0b1014,
      fogDensity: 0.055,
      ambientColor: 0x1a2630,
      flickerIntensity: 0.5,
    },
    {
      id: 'nave',
      name: 'Sunken Gothic Nave',
      bounds: { minX: -14, maxX: 14, minZ: -78, maxZ: -55 },
      fogColor: 0x08070d,
      fogDensity: 0.065,
      ambientColor: 0x20182b,
      flickerIntensity: 0.7,
    },
  ],
  exitObjectiveId: 'crypt_descent_gate',
  hasMidChapterSetPiece: true,
  setPieceLabel: 'Breaker Surge: Crypt Sirens & Stalker Ambush',
};

export function createChapterPuzzleSession(
  manifest: ChapterManifest,
  rng: () => number = Math.random
) {
  const puzzles = new PuzzleSystem();
  for (const step of manifest.puzzles) {
    puzzles.registerStep(step);
  }
  const placements = PuzzleSystem.assignRandomizedLocations(
    manifest.randomizableItemIds,
    manifest.spawnAnchors,
    rng
  );
  return { manifest, puzzles, placements };
}
