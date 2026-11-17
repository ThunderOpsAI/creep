/**
 * ChapterDefinitions.ts
 * Complete, start-to-finish chapter manifests for Chapter 1 (Appalachian Estate)
 * and Chapter 2 (Gothic Crypt), aligned with actual LevelBuilder & LevelExpansion IDs
 * and world coordinates.
 */
import { LevelAct } from '../systems/GameState';
import { PuzzleStep, SpawnAnchor, PuzzleSystem } from '../systems/PuzzleSystem';

export interface LoreNote {
  id: string;
  title: string;
  body: string;
  roomId: string;
}

export interface RoomAtmosphereZone {
  id: string;
  name: string;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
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
      id: 'key_rusted_shed',
      type: 'item_chain',
      label: 'Find the Rusted Shed Key',
      prerequisiteIds: [],
    },
    {
      id: 'fusebox_main',
      type: 'fuse_box',
      label: 'Install Fuses into the Basement Breaker',
      prerequisiteIds: ['key_rusted_shed'],
    },
    {
      id: 'padlock_cellar',
      type: 'padlock',
      label: 'Unlock the Cellar Exit Padlock (Code: 1974)',
      prerequisiteIds: ['fusebox_main'],
      code: '1974',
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
  rooms: [
    {
      id: 'parlor',
      name: 'Entry Parlor',
      bounds: { minX: -18, maxX: 0, minZ: -18, maxZ: 16 },
      fogColor: 0x0d0b0a,
      fogDensity: 0.045,
      ambientColor: 0x2a211b,
      flickerIntensity: 0.15,
    },
    {
      id: 'hallway',
      name: 'Study & Kitchen Wing',
      bounds: { minX: 0, maxX: 30, minZ: -20, maxZ: 16 },
      fogColor: 0x090707,
      fogDensity: 0.058,
      ambientColor: 0x1d1614,
      flickerIntensity: 0.45,
    },
  ],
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
