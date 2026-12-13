const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');

const fileConfigs = [
  {
    path: 'default.project.json',
    realPath: 'default.project.json',
    phase: 0,
    phaseName: 'Phase 0: Architecture & Network',
    category: 'config',
    description: 'Rojo project configuration mapping src/shared to ReplicatedStorage.Shared, src/server to ServerScriptService.Server, and src/client to StarterPlayerScripts.Client.',
  },
  {
    path: 'src/shared/Types.luau',
    realPath: 'src/shared/Types.luau',
    phase: 0,
    phaseName: 'Phase 0: Architecture & Network',
    category: 'shared',
    description: 'Strict Luau type definitions for GameState, LevelAct, PlayerStats, SoloChallenges, Stalker sensory states, and network payloads.',
  },
  {
    path: 'src/shared/GameConfig.luau',
    realPath: 'src/shared/GameConfig.luau',
    phase: 0,
    phaseName: 'Phase 0: Architecture & Network',
    category: 'shared',
    description: 'Central balancing constants, audio IDs, lighting presets, and dynamic difficulty scaling logic for Solo vs. Co-op.',
  },
  {
    path: 'src/shared/Net.luau',
    realPath: 'src/shared/Net.luau',
    phase: 0,
    phaseName: 'Phase 0: Architecture & Network',
    category: 'shared',
    description: 'Type-safe RemoteEvent and RemoteFunction abstraction layer for client-server communication.',
  },
  {
    path: 'src/server/init.server.luau',
    realPath: 'src/server/init.server.luau',
    phase: 1,
    phaseName: 'Phase 1: Procedural Greybox Builder',
    category: 'server',
    description: 'Master server entrypoint bootstrapping GameManager, StalkerAI, HidingSystem, InventoryServer, and PuzzleService.',
  },
  {
    path: 'src/server/ProceduralGreyboxBuilder.luau',
    realPath: 'src/server/ProceduralGreyboxBuilder.luau',
    phase: 1,
    phaseName: 'Phase 1: Procedural Greybox Builder',
    category: 'server',
    description: 'Procedural construction of Safe House Lobby, 1970s Appalachian Estate (Act I), Gothic Crypt (Act II), and articulated Stalker rig.',
  },
  {
    path: 'src/server/GameManager.luau',
    realPath: 'src/server/GameManager.luau',
    phase: 1,
    phaseName: 'Phase 1: Procedural Greybox Builder',
    category: 'server',
    description: 'Authoritative server session manager handling Co-op/Solo queue pods, dynamic difficulty scaling, and Act transitions.',
  },
  {
    path: 'src/client/init.client.luau',
    realPath: 'src/client/init.client.luau',
    phase: 1,
    phaseName: 'Phase 1: Procedural Greybox Builder',
    category: 'client',
    description: 'Master client bootstrap mounting the VHS loading screen and initializing all first-person systems.',
  },
  {
    path: 'src/client/LoadingScreen.luau',
    realPath: 'src/client/LoadingScreen.luau',
    phase: 5,
    phaseName: 'Phase 5: Visual Overhaul & Loading Screen',
    category: 'client',
    description: '1974 VHS found-footage pre-game loading screen with analog tracking lines, case notes, and survival tips.',
  },
  {
    path: 'src/client/FirstPersonController.luau',
    realPath: 'src/client/FirstPersonController.luau',
    phase: 6,
    phaseName: 'Phase 6: Crawl Space & Traversal',
    category: 'client',
    description: 'First-person controller with camera lock, head bobbing, forced crouch ceiling lock (#3), and full Phase 6-10 input bindings.',
  },
  {
    path: 'src/client/FlashlightClient.luau',
    realPath: 'src/client/FlashlightClient.luau',
    phase: 2,
    phaseName: 'Phase 2: First-Person Horror & Hiding',
    category: 'client',
    description: 'First-person flashlight beam, battery depletion, dynamic flicker effects, and eye-blinding raycaster.',
  },
  {
    path: 'src/client/HidingClient.luau',
    realPath: 'src/client/HidingClient.luau',
    phase: 2,
    phaseName: 'Phase 2: First-Person Horror & Hiding',
    category: 'client',
    description: 'Slit-peek wardrobe hiding view, breath control, and exit raycasting.',
  },
  {
    path: 'src/server/HidingSystem.luau',
    realPath: 'src/server/HidingSystem.luau',
    phase: 2,
    phaseName: 'Phase 2: First-Person Horror & Hiding',
    category: 'server',
    description: 'Authoritative hiding validation, wardrobe collision muting, and Stalker sight-witnessed hiding detection.',
  },
  {
    path: 'src/server/InventoryServer.luau',
    realPath: 'src/server/InventoryServer.luau',
    phase: 9,
    phaseName: 'Phase 9: Survival & Inventory Server',
    category: 'server',
    description: 'Authoritative inventory management, multi-tiered keys, camera flash stun, bottle throwing, and door barricading.',
  },
  {
    path: 'src/server/StalkerAI.luau',
    realPath: 'src/server/StalkerAI.luau',
    phase: 8,
    phaseName: 'Phase 8: Advanced Stalker AI',
    category: 'server',
    description: 'Stalker AI finite state machine with door peeking (#21), fake-out departures (#22), barricade bashing (#14), reach-in grab (#5), audio mimicry (#28), and escalating rage tiers (#27).',
  },
  {
    path: 'src/server/PuzzleService.luau',
    realPath: 'src/server/PuzzleService.luau',
    phase: 7,
    phaseName: 'Phase 7: Map Expansion & Puzzles',
    category: 'server',
    description: 'Puzzle service managing multi-fuse restoration, randomized padlock codes, ritual seals, vent grates, steam valves, drop chutes, dumbwaiters, and secret alcoves.',
  },
  {
    path: 'src/server/ReviveAndHealthService.luau',
    realPath: 'src/server/ReviveAndHealthService.luau',
    phase: 8,
    phaseName: 'Phase 8: Health & Revive Service',
    category: 'server',
    description: 'Co-op crawling revive, solo Adrenaline second-wind, and wounded blood-trail tracking (#24).',
  },
  {
    path: 'src/client/HorrorHUD.luau',
    realPath: 'src/client/HorrorHUD.luau',
    phase: 9,
    phaseName: 'Phase 9: Gritty Horror HUD',
    category: 'client',
    description: 'Analog VU decibel noise needle gauge (#48), oxygen bar (#31), crawl space banner (#3), key badges (#15), and rage tier indicator (#27).',
  },
  {
    path: 'src/client/SanityAndJumpscareClient.luau',
    realPath: 'src/client/SanityAndJumpscareClient.luau',
    phase: 2,
    phaseName: 'Phase 2: First-Person Horror & Hiding',
    category: 'client',
    description: 'Dynamic heartbeat audio modulation, sanity visual distortions, and jumpscare camera shake.',
  },
];

const phaseReports = [
  {
    phase: 0,
    title: 'Phase 0: Rojo Architecture, Shared Config, Network Layer & Data/Difficulty Scaling',
    status: 'COMPLETE',
    summary: 'Created default.project.json, Types.luau, GameConfig.luau, and Net.luau with 100% strict Luau typing (--!strict). Configured dynamic difficulty scaling for Solo vs. Co-op, Lone Survivor challenges, valid stock horror audio assets, and type-safe remote event wrapping.',
    files: [
      'default.project.json',
      'src/shared/Types.luau',
      'src/shared/GameConfig.luau',
      'src/shared/Net.luau',
    ],
    testInstructions: 'In Roblox Studio with Rojo plugin connected: run rojo serve in the project root. Verify ReplicatedStorage.Shared contains Types, GameConfig, and Net with zero Luau typing diagnostics.',
  },
  {
    phase: 1,
    title: 'Phase 1: Procedural Greybox Builder, Lobby Queue Pods & Level Manager',
    status: 'COMPLETE',
    summary: 'Built ProceduralGreyboxBuilder.luau and GameManager.luau. Procedurally generates the Safe House Bunker Lobby with Co-op and Solo Queue Pods, Act I (1970s Appalachian Estate) with Porch, Foyer, Grand Hallway, Dining Parlor, Butcher Kitchen, Master Study, and Generator Room, Act II Gothic Crypt, and an articulated Stalker Monster Rig.',
    files: [
      'src/server/ProceduralGreyboxBuilder.luau',
      'src/server/GameManager.luau',
      'src/server/init.server.luau',
      'src/client/init.client.luau',
    ],
    testInstructions: 'Press Play in Roblox Studio. You will spawn in the Safe House Lobby. Step into either the Co-op Pod or Solo Pod to watch the countdown initiate and transition into Act I seamlessly.',
  },
  {
    phase: 2,
    title: 'Phase 2: First-Person Horror Controller, Sanity, Flashlight & Hiding System',
    status: 'COMPLETE',
    summary: 'Delivered FirstPersonController.luau with [C]/[LeftControl] crouch-stealth, FlashlightClient.luau, InventoryServer.luau, HidingSystem.luau, HidingClient.luau, and SanityAndJumpscareClient.luau. Implements first-person lock, dynamic head bob, throttled sprint noise, flashlight battery drain, and wardrobe slit-peek hiding.',
    files: [
      'src/client/FirstPersonController.luau',
      'src/client/FlashlightClient.luau',
      'src/server/InventoryServer.luau',
      'src/server/HidingSystem.luau',
      'src/client/HidingClient.luau',
      'src/client/SanityAndJumpscareClient.luau',
    ],
    testInstructions: 'In Act I, use WASD to walk, Shift to sprint (notice head bobbing & stamina drain), [C]/[Ctrl] to crouch (silent over hazards), F to toggle flashlight. Approach any wardrobe and press E to hide inside with peek view.',
  },
  {
    phase: 3,
    title: 'Phase 3: The Stalker AI (Staged Hunt, Blinding Stun & Hearing)',
    status: 'COMPLETE',
    summary: 'Implemented StalkerAI.luau featuring a full Finite State Machine (Patrol, InvestigateNoise, Stalk, Chase, SearchLastKnown, Stunned, Attack). Features Stage 1 haunting (first 45s or until first fuse) transitioning into Stage 2 active hunt, flashlight eye-blinding stun, hearing sensitivity scaled by Solo/Co-op multipliers, and wardrobe rip-open awareness.',
    files: [
      'src/server/StalkerAI.luau',
    ],
    testInstructions: 'Sprint through the estate or toggle sound decoys; observe the Stalker turning to investigate the sound. Shine flashlight into the Stalkers eyes within 25 studs for 1.2s to trigger an eye-blinding stun.',
  },
  {
    phase: 4,
    title: 'Phase 4: Western Horror Puzzles, Co-op Revive & HUD/UI',
    status: 'COMPLETE',
    summary: 'Delivered PuzzleService.luau, ReviveAndHealthService.luau, and HorrorHUD.luau. Features multi-fuse circuit breaker restoration, randomized 4-digit padlock, ritual seals, co-op crawling revive, solo Adrenaline second-wind, and gritty low-occlusion HUD.',
    files: [
      'src/server/PuzzleService.luau',
      'src/server/ReviveAndHealthService.luau',
      'src/client/HorrorHUD.luau',
    ],
    testInstructions: 'Collect 30A fuses, restore the breaker in the utility room, read lore notes to deduce the 4-digit padlock code, and unlock the cellar door to descend into Act II.',
  },
  {
    phase: 5,
    title: 'Phase 5: Visual Overhaul, Loading Screen & Deep Level 1 Architecture',
    status: 'COMPLETE',
    summary: 'Eliminated title clipping with responsive serif typography. Built 1970s VHS found-footage pre-game loading screen (OCT 14, 1974) with rotating survival tips and audio unlock. Upgraded Level 1 into an interconnected 6-room estate with loopable dining table, broken glass and chain hazard zones, crouch stealth ([C]/[Ctrl]), sound decoys (Sink & CRT TV), one-way shortcut door, Stalker Stun recoil & eye-blinding mechanics.',
    files: [
      'src/client/LoadingScreen.luau',
      'src/server/ProceduralGreyboxBuilder.luau',
      'src/server/StalkerAI.luau',
      'src/client/HorrorHUD.luau',
    ],
    testInstructions: 'Experience the analog VHS boot screen, click Initialize Tape to enter the Main Menu, launch into Act I to navigate the 6-room estate. Crouch across broken glass, turn on the sink or CRT TV to lure the Stalker away, and aim your flashlight at its eyes to trigger an emergency stun recoil.',
  },
  {
    phase: 6,
    title: 'PHASE 6: The Signature "CRAWLSPACE" Network & Claustrophobia Mechanics (Features #1–#10)',
    status: 'COMPLETE',
    summary: 'Implemented Wall-Stud Peepholes (#1), Sub-Floor Plank Gaps (#2), Forced Crouch Ceiling Lock (#3), Crawl Space Vent Grates (#4), Reach-In Grab (#5), Collapsed Dead-Ends (#6), Crawl Centipedes/Rats (#7), Pipe Steam Valves (#8), Floorboard Creak & Muffled Audio (#9), and One-Way Drop Chutes (#10). Fully integrated across Web Three.js and Luau Rojo codebase.',
    files: [
      'src/game/world/LevelExpansion.ts',
      'src/game/HorrorEngine.ts',
      'src/game/audio/SoundSynthesizer.ts',
      'src/client/FirstPersonController.luau',
      'src/server/PuzzleService.luau',
      'src/server/StalkerAI.luau',
    ],
    testInstructions: 'Press [C] to enter between-the-wall crawlspaces; verify ceiling locks standing mode. Crawl beneath the Grand Hallway sub-floor trench; listen for muffled overhead Stalker footsteps. Approach vent grates and press [Shift+E] to kick open with loud noise, or unlatch quietly with [E]. Turn brass boiler valve in the basement to disable pressurized steam jet.',
  },
  {
    phase: 7,
    title: 'PHASE 7: Full Multi-Wing Map Expansion & Environmental Systems (Features #11–#20)',
    status: 'COMPLETE',
    summary: 'Delivered 2nd Floor / Attic Wing (#11), Exterior Stormy Backwoods Yard (#12), Flooded Boiler & Sump Basement with pallet traversal (#13), Dynamic Door Barricading (#14), Keyring & Multi-Tiered Locks (#15), Hand-Cranked Dumbwaiter Shaft (#16), Secret Occult Portrait Passage (#17), Multi-Stage Act II Catacombs (#18), Weather-Reactive Storm Shutters (#19), and Dynamic Map Seed Randomization (#20).',
    files: [
      'src/game/world/LevelExpansion.ts',
      'src/game/world/LevelBuilder.ts',
      'src/server/PuzzleService.luau',
      'src/server/InventoryServer.luau',
      'src/server/ProceduralGreyboxBuilder.luau',
    ],
    testInstructions: 'Ascend the Grand Hallway stairs to explore the 2nd Floor Master Bedroom, Sewing Room, and Attic Rafters. Venture through the stormy exterior backwoods yard into the Tool Shed and Root Cellar. Barricade interior doors with [B] to force the Stalker to bash for 6 seconds. Ride the dumbwaiter shaft between floors.',
  },
  {
    phase: 8,
    title: 'PHASE 8: Advanced Stalker AI & Secondary Horror Threats (Features #21–#30)',
    status: 'COMPLETE',
    summary: 'Architected Door Peeking & Creaking AI (#21), Fake-Out Departures (#22), Light-Switch Sabotage (#23), Wounded Blood-Trail Tracking (#24), Secondary Threat The Crawler in Act II (#25), Weeping Tailoring Mannequins (#26), Stalker Escalating Rage Phases (#27), Audio Mimicry Bait (#28), Crawl Space Trapping / Ambush Behavior (#29), and Occult Ward Sanctuary (#30).',
    files: [
      'src/game/entities/StalkerEntity.ts',
      'src/server/StalkerAI.luau',
      'src/server/ReviveAndHealthService.luau',
      'src/game/HorrorEngine.ts',
    ],
    testInstructions: 'Observe the Stalker crack doors open and peek its glowing eyes for 1.8s before entering. Watch for fake-out departures where footsteps fade before an ambush. In the 2nd floor Sewing Room, avoid turning your back on weeping mannequins. In Act II, crouch to avoid attracting the blind Crawler.',
  },
  {
    phase: 9,
    title: 'PHASE 9: Appalachian Survival Systems & Biometric Depth (Features #31–#40)',
    status: 'COMPLETE',
    summary: 'Implemented Breath-Holding Oxygen Gauge (#31), Hand-Crank Dynamo Flashlight (#32), 1970s Polaroid Camera Stun (#33), Throwing Glass Bottles Distraction (#34), Auditory & Visual Hallucinations (#35), Searchable Dresser Drawers (#36), Handheld Walkie-Talkies / CB Radio (#37), Bone Chime Tripwire Traps (#38), Corroded Fuse Power Surges (#39), and Laudanum & Bandages (#40).',
    files: [
      'src/game/HorrorEngine.ts',
      'src/components/HorrorHUD.tsx',
      'src/client/HorrorHUD.luau',
      'src/server/InventoryServer.luau',
      'src/game/audio/SoundSynthesizer.ts',
    ],
    testInstructions: 'Hold [Space] while hiding or crouching to hold breath and suppress whimpers; monitor oxygen depletion. Press [R] to manually charge flashlight battery with dynamo crank. Press [Q] to blind the Stalker with Polaroid flash. Press [T] to shatter bottles as acoustic decoys. Search drawers for Laudanum and Bandages.',
  },
  {
    phase: 10,
    title: 'PHASE 10: Meta-Progression, Audio Polish & Endgame Climaxes (Features #41–#50)',
    status: 'COMPLETE',
    summary: 'Built Ritual Portcullis Collapse Sequence (#41), Cinematic Escape Vehicle (#42), Act II Collapsing Crypt Chase (#43), Director\'s Cut Mutators (#44), 1974 Found-Footage VHS Lore Recovery (#45), Survivor Perk Tree & Loadouts (#46), 1974 Appalachian Newspaper Ending Screen (#47), Analog Decibel Noise Level Gauge (#48), S/A/B/C Survival Rank Evaluation (#49), and Post-Credits Teaser & Consecrated Blue Occult Lantern (#50).',
    files: [
      'src/game/HorrorEngine.ts',
      'src/components/TitleScreen.tsx',
      'src/components/VictoryModal.tsx',
      'src/components/GameOverModal.tsx',
      'src/components/HorrorHUD.tsx',
      'src/server/GameManager.luau',
    ],
    testInstructions: 'Configure Director\'s Cut mutators (Zippo Only, Monochrome VHS, Relentless Stalker, Fragile Sanity) on Title Screen. Monitor 1970s analog VU decibel meter during stealth. Complete the game to view the 1974 Harlan County Gazette newspaper ending with S/A/B/C rank, unlock the Consecrated Blue Occult Lantern, and see the Act III "The Mines" teaser.',
  },
  {
    phase: 11,
    title: 'PHASE 11: Comprehensive 60-Upgrade Master Overhaul (AI Director, 3D Viewmodel, Acoustics & Parity)',
    status: 'COMPLETE',
    summary: 'Delivered all 60 upgrades across AI (Dynamic Hunt Director, room/hiding heatmap, soft LOS detection, blood-trail decals, Crawlspace Rage ambush, door bracing), Visuals (volumetric flashlight beam + dust motes, radial cookie, 3D first-person held tools, paired PBR normal/roughness maps, powered sconces, cold breath, lightning silhouette), World (landmark props, instanced trim, drop-hatches, searchable drawers, flooded crypt, Act III extraction holdout, seeded padlock codes), Gameplay (Breaker voltage minigame, hold-to-turn valve, flashbulb counter-escape, 1-5 quick-wheel, corner leaning, 8 survival perks, playable VHS player), Acoustics (zone convolution reverb, floor occlusion, 3D HRTF, lub-dub heartbeat, 3-stem adaptive music, closed captions), and UX/Engineering (diegetic HUD, 5-floor blueprint map, Continue Run, remappable keybinds, touch look pad, DossierStore, modular controllers, dynamic floor culling, Vitest smoke suite, and Rojo parity check).',
    files: [
      'src/shared/Types.luau',
      'src/shared/GameConfig.luau',
      'src/server/PuzzleService.luau',
      'src/server/GameManager.luau',
    ],
    testInstructions: 'Run node scripts/syncRojoSourceCode.cjs to verify automated Web-to-Rojo parity across all 8 survival perks and Acts I-III, and run npx vitest run to execute the full automated test suite.',
  },
  {
    phase: 12,
    title: 'PHASE 12: 60-Upgrade Master Expansion (#61–#120 — Doppelgänger, Shaders, Tactical Gear, Journal & Replay)',
    status: 'COMPLETE',
    summary: 'Delivered upgrades #61–#120 across AI (Light-Switch Sabotage, Acoustic Mimicry, Injured Stalker Limp, Vent Listening, Blind Crypt Crawler, Mine Holdout Flanking, Mannequin Micro-Poses, Door-Listening Pause, Doppelgänger Phantom, Adaptive Act Learning), Visuals (Planar Rain Streaks, Mold Grime, Candle Heat Shimmer, BPM/O2 Tunneling, Lens Glare, Mine Mist, Mud/Blood Vignettes, Animated Door Handles, Swinging Chains, 4 Super-8 Film Stocks), World (Gramophone & Vinyl, Breakable Plank Walls, Footstep-Masking Grandfather Clock, Polaroid Clues, Sump Pump Drain, Lobby Corkboard, Secret Attic Stash, Pushable Coal Carts, Tipping Clutter, 4-Stage Storm Escalation), Tactical Gear (Glowing Chalk Marks, Wind-Up Kitchen Timer, Adrenaline Syringe, Channeled Bandages, Flashlight Focus Ring, Lockpicking Cabinets, Inventory Weight dB, Quick-Peek Doors, Photo Evidence, Daily Seeded Challenge), Audio (Binaural Whispers, Material Door Audio, Window Rain Proximity, Delayed Thunder, Rotary Phone Callbacks, State Vocalizations, Mine Timber Groans, Hiding Muffle, Battery Whine, Night Mode + Spatial Calibration), and Meta/Engineering (Tabbed Evidence Journal, Custom Difficulty Sandbox, 5-Floor Run Replay Map, Photo Mode Free-Cam, Colorblind/High-Contrast Presets, Performance Overlay + Auto-DPR, WebGL Context Recovery, Co-op Ping Wheel, Production TeleportService Config, and Phase 12 Regression/Benchmark Suite).',
    files: [
      'src/shared/Types.luau',
      'src/shared/GameConfig.luau',
      'src/shared/Net.luau',
      'src/server/PuzzleService.luau',
    ],
    testInstructions: 'Run node scripts/syncRojoSourceCode.cjs and npx vitest run to validate Phase 12 parity, subsystems, and frame-budget performance benchmarks.',
  },
];

const rojoFiles = fileConfigs.map((cfg) => {
  const fullPath = path.join(rootDir, cfg.realPath);
  let code = '';
  if (fs.existsSync(fullPath)) {
    code = fs.readFileSync(fullPath, 'utf8');
  } else {
    console.warn(`File not found: ${fullPath}`);
  }
  return {
    path: cfg.path,
    phase: cfg.phase,
    phaseName: cfg.phaseName,
    category: cfg.category,
    description: cfg.description,
    code: code,
  };
});

const tsContent = `// Rojo project source code registry for in-app code inspector & download
export interface RojoFile {
  path: string;
  phase: number;
  phaseName: string;
  category: 'shared' | 'server' | 'client' | 'config';
  description: string;
  code: string;
}

export interface PhaseReport {
  phase: number;
  title: string;
  status: string;
  summary: string;
  files: string[];
  testInstructions: string;
}

export const ROJO_FILES: RojoFile[] = ${JSON.stringify(rojoFiles, null, 2)};

export const PHASE_REPORTS: PhaseReport[] = ${JSON.stringify(phaseReports, null, 2)};
`;

const rojoProjectDir = path.join(rootDir, 'rojo_project');
const rojoProjectSrcDir = path.join(rojoProjectDir, 'src');
if (fs.existsSync(rojoProjectSrcDir)) {
  fs.rmSync(rojoProjectSrcDir, { recursive: true, force: true });
}

for (const cfg of fileConfigs) {
  const fullPath = path.join(rootDir, cfg.realPath);
  if (!fs.existsSync(fullPath)) continue;
  const destPath = path.join(rojoProjectDir, cfg.path);
  fs.mkdirSync(path.dirname(destPath), { recursive: true });
  fs.copyFileSync(fullPath, destPath);
}

fs.writeFileSync(path.join(rootDir, 'src/data/rojoSourceCode.ts'), tsContent, 'utf8');

// Automated Web-to-Rojo Parity Verification (#60)
const luauTypes = fs.readFileSync(path.join(rootDir, 'src/shared/Types.luau'), 'utf8');
const tsGameState = fs.readFileSync(path.join(rootDir, 'src/game/systems/GameState.ts'), 'utf8');
const requiredPerks = [
  'TunnelRat',
  'GreasedHinges',
  'Eveready',
  'IronNerves',
  'SilentSoles',
  'SteadyHands',
  'Hoarder',
  'Bloodhound',
];
const requiredActs = ['Act1_Appalachian', 'Act2_Gothic', 'Act3_AbyssalMine'];
const parityErrors = [];
for (const perk of requiredPerks) {
  if (!luauTypes.includes(`"${perk}"`) || !tsGameState.includes(`'${perk}'`)) {
    parityErrors.push(`Perk parity mismatch: ${perk}`);
  }
}
for (const act of requiredActs) {
  if (!luauTypes.includes(`"${act}"`) || !tsGameState.includes(`'${act}'`)) {
    parityErrors.push(`Act parity mismatch: ${act}`);
  }
}
const luauNet = fs.readFileSync(path.join(rootDir, 'src/shared/Net.luau'), 'utf8');
const luauConfig = fs.readFileSync(path.join(rootDir, 'src/shared/GameConfig.luau'), 'utf8');
const requiredPhase12Items = ['Chalk', 'KitchenTimer', 'AdrenalineSyringe', 'VinylRecord'];
for (const item of requiredPhase12Items) {
  if (!luauTypes.includes(`"${item}"`)) {
    parityErrors.push(`Phase 12 ItemType parity missing in Types.luau: ${item}`);
  }
}
if (!luauNet.includes('"CoopPing"')) {
  parityErrors.push('Phase 12 CoopPing RemoteEvent missing in Net.luau');
}
if (!luauConfig.includes('USE_TELEPORT_SERVICE_PRODUCTION') || !luauConfig.includes('PLACE_IDS')) {
  parityErrors.push('Phase 12 TeleportService production config missing in GameConfig.luau');
}
if (parityErrors.length > 0) {
  console.error('Rojo Parity Check FAILED:\n' + parityErrors.join('\n'));
  process.exit(1);
}

console.log(
  'Successfully synced rojo_project/, passed Web-to-Rojo parity check (' +
    requiredPerks.length +
    ' perks, ' +
    requiredActs.length +
    ' acts, ' +
    requiredPhase12Items.length +
    ' Phase 12 tools + CoopPing + TeleportConfig), and generated src/data/rojoSourceCode.ts with ' +
    rojoFiles.length +
    ' files and ' +
    phaseReports.length +
    ' phase reports.'
);
