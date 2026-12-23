export type LevelAct = 'Lobby' | 'Act1_Appalachian' | 'Act2_Gothic' | 'Act3_AbyssalMine' | 'Victory' | 'GameOver';

export type SurvivalPerk =
  | 'None'
  | 'TunnelRat'
  | 'GreasedHinges'
  | 'Eveready'
  | 'IronNerves'
  | 'SilentSoles'
  | 'SteadyHands'
  | 'Hoarder'
  | 'Bloodhound';

export interface PerkDefinition {
  id: SurvivalPerk;
  name: string;
  bonus: string;
  tradeoff: string;
}

export const PERK_DEFINITIONS: PerkDefinition[] = [
  { id: 'None', name: 'No Perk', bonus: 'Standard baseline', tradeoff: 'No drawbacks' },
  { id: 'TunnelRat', name: 'Tunnel Rat', bonus: '+35% crouch & creep speed', tradeoff: '-10% standing sprint speed' },
  { id: 'GreasedHinges', name: 'Greased Hinges', bonus: 'Silent door opening & faster hiding', tradeoff: 'Barricades hold 15% less time' },
  { id: 'Eveready', name: 'Eveready', bonus: '-30% flashlight drain, +25% dynamo charge', tradeoff: 'Dynamo crank emits +15% noise' },
  { id: 'IronNerves', name: 'Iron Nerves', bonus: '-30% sanity drain & calmer BPM', tradeoff: 'Laudanum restores 15% less sanity' },
  { id: 'SilentSoles', name: 'Silent Soles', bonus: '-35% footstep dB across wood & puddles', tradeoff: '-10% max stamina' },
  { id: 'SteadyHands', name: 'Steady Hands', bonus: 'Faster valve turns, breaker & grab breaks', tradeoff: 'Slightly slower reload on camera flash' },
  { id: 'Hoarder', name: 'Hoarder', bonus: 'Start with +1 bandage, +1 bottle, +1 plank', tradeoff: '+10% sprint stamina cost' },
  { id: 'Bloodhound', name: 'Bloodhound', bonus: 'Sense nearby quest items & highlight blood trails', tradeoff: 'Stalker detects beam 10% further' },
];

export type FlashlightPowerState = 'Full' | 'Dimming' | 'Critical' | 'Depleted';

export type HideStyle = 'squeeze' | 'slide-under';

export type QuickToolSlot = 1 | 2 | 3 | 4 | 5;

export interface SoundCaptionItem {
  id: string;
  text: string;
  direction?: 'Left' | 'Right' | 'Ahead' | 'Behind' | 'Above' | 'Below';
  severity: 'info' | 'warning' | 'danger';
  expiresAt: number;
}

export type DirectorPhase = 'Calm' | 'BuildUp' | 'PeakHunt' | 'Relief';

export type FilmStockPreset = 'standard' | 'kodachrome74' | 'noirBW' | 'cryptGreen' | 'sepiaArchive';

export type ColorblindPreset = 'none' | 'protanopia' | 'deuteranopia' | 'tritanopia';

export type FlashlightBeamMode = 'wide' | 'tight';

export type PlayerHabitType = 'balanced' | 'hider' | 'sprinter' | 'crawler';

export interface DifficultySandboxConfig {
  enabled: boolean;
  stalkerSpeedMult: number;    // 0.6..1.5
  stalkerHearingMult: number;  // 0.6..1.6
  batteryDrainMult: number;    // 0.5..2.0
  itemScarcityMult: number;    // 0.5..1.5 (lower = fewer spares)
  sanityDecayMult: number;     // 0.5..1.8
}

export const DEFAULT_SANDBOX_CONFIG: DifficultySandboxConfig = {
  enabled: false,
  stalkerSpeedMult: 1.0,
  stalkerHearingMult: 1.0,
  batteryDrainMult: 1.0,
  itemScarcityMult: 1.0,
  sanityDecayMult: 1.0,
};

export interface JournalEntry {
  id: string;
  category: 'lore' | 'cipher' | 'vhs' | 'clue';
  title: string;
  body: string;
  timestamp: number;
}

export interface PhotoEvidenceItem {
  id: string;
  subject: 'Stalker' | 'Ghost' | 'OccultMural' | 'ClueBoard';
  label: string;
  act: LevelAct;
  floor: string;
  capturedAt: number;
}

export interface RunTimelinePoint {
  x: number;
  z: number;
  floor: string;
  t: number; // seconds since run start
  kind: 'path' | 'hide' | 'spotted' | 'evidence';
}

export interface CoopPingMessage {
  id: string;
  label: 'Stay Quiet' | 'Stalker Here' | 'Need Battery' | 'Follow Me';
  roomName: string;
  floor: string;
  expiresAt: number;
}

export interface GameStats {
  health: number;
  maxHealth: number;
  stamina: number;
  maxStamina: number;
  sanity: number;
  maxSanity: number;
  battery: number;
  maxBattery: number;
  isFlashlightOn: boolean;
  flashlightPowerState: FlashlightPowerState;
  batteriesCollected: number;
  sanityGlitchIntensity: number;
  activeGhostCount: number;
  stressLevel: number;
  isHiding: boolean;
  hidingSpotId: string | null;
  hidingStyle: HideStyle | null;
  hidingFurnitureName: string | null;
  hidePeekAmount: number; // 0..1 forward/side peek extension while hiding
  hidePeekSide: number; // -1 left, 0 center, +1 right while hiding
  isGrabbed: boolean;
  flaresCount: number;
  fusesCollected: number;
  fusesRequired: number;
  isGeneratorRestored: boolean;
  padlockCode: string;
  isPadlockUnlocked: boolean;
  sealsBroken: number;
  sealsRequired: number;
  isGateUnlocked: boolean;
  mineRelaysActivated: number;
  mineRelaysRequired: number;
  isMineLiftUnlocked: boolean;
  isSolo: boolean;
  adrenalineUsed: boolean;
  // Phase 6 Creep Biometrics
  inCreep: boolean;
  isCrouched: boolean;
  ceilingHeight: number;
  // Phase 7 Keys & Tools
  hasShedKey: boolean;
  hasEstateKey: boolean;
  hasBoltCutters: boolean;
  barricadePlanks: number;
  // Phase 8 Wounded & Rage
  isWounded: boolean;
  rageTier: number;
  // Phase 9 Survival Tools & Apothecary
  oxygen: number;
  maxOxygen: number;
  isHoldingBreath: boolean;
  cameraFlashBulbs: number;
  throwableBottles: number;
  activeQuests?: { id: string; label: string; optional?: boolean; completed: boolean }[];
  isZippoOn: boolean;
  laudanumVials: number;
  bandagesCount: number;
  vhsTapesCollected: number;
  vhsTapesRecovered: string[];
  steamValveShut: boolean;
  corrodedFuseInstalled: boolean;
  breakerSurged: boolean;
  // Phase 10 Meta & Perks
  equippedPerk: SurvivalPerk;
  soloMutators: {
    zippoOnly: boolean;
    monochromeVHS: boolean;
    relentlessStalker: boolean;
    fragileSanity: boolean;
    doppelgangerPhantom?: boolean;
  };
  noiseLevelDb: number;
  monsterCanHear: boolean;
  heartRateBpm: number;
  stalkerDistance: number;
  stalkerProximity: number;
  runStats: {
    startTime: number;
    completionTime: number;
    timesSpotted: number;
    creepEscapes: number;
    damageTaken: number;
    finalRank?: 'S' | 'A' | 'B' | 'C';
    stealthRating?: number;
    sideQuestsCompleted?: number;
    floorTimes?: Record<string, number>;
  };
  lanternSkinUnlocked: boolean;
  isBlueLantern: boolean;
  soloChallenges: {
    ironLungsFailed: boolean;
    blackoutUsedBattery: number;
    ghostChasesTriggered: number;
  };
  // Phase 11 (60-Upgrade Overhaul) Fields
  activeToolSlot: QuickToolSlot;
  detectionMeter: number; // 0..100 soft line-of-sight detection
  directorPhase: DirectorPhase;
  currentRoomId: string;
  currentRoomName: string;
  currentFloor: string;
  visitedRooms: string[];
  unlockedShortcuts: string[];
  hasEstateBlueprint: boolean;
  isHoldingDoor: boolean;
  doorBraceProgress: number; // 0..1
  valveTurnProgress: number; // 0..1
  mineHoldoutActive: boolean;
  mineHoldoutTimer: number; // seconds remaining until lift arrives
  leanAmount: number; // -1 left, 0 center, +1 right
  runSeed: number;
  soundCaptions: SoundCaptionItem[];
  stalkerSameFloor: boolean;
  isAimingBottle: boolean;
  isCrankingDynamo: boolean;
  inFloodedWater: boolean;
  inGasPocket: boolean;
  // Phase 12 (#61-#120) Fields
  dominantHabit: PlayerHabitType;
  stalkerInjuredTimer: number;
  stalkerDoorListening: boolean;
  doppelgangerActive: boolean;
  doppelgangerFloor: string | null;
  chalkMarksCount: number;
  chalkMarksPlaced: number;
  kitchenTimersCount: number;
  activeTimerCountdown: number;
  adrenalineSyringes: number;
  adrenalineBuffTimer: number;
  bandageChannelProgress: number; // 0..1 while wrapping
  flashlightBeamMode: FlashlightBeamMode;
  inventoryWeightDb: number;
  hasVinylRecord: boolean;
  gramophonePlaying: boolean;
  sumpPumpDrained: boolean;
  clockMaskTimer: number;
  weatherStage: 0 | 1 | 2 | 3; // 0 drizzle -> 3 hail/gale
  rotaryPhoneRinging: boolean;
  journalEntries: JournalEntry[];
  photoEvidence: PhotoEvidenceItem[];
  runTimeline: RunTimelinePoint[];
  activeCoopPing: CoopPingMessage | null;
  photoModeActive: boolean;
  mudVignetteTimer: number;
  lensGlareIntensity: number;
  perfFps: number;
  perfDrawCalls: number;
  isDailyChallenge: boolean;
  dailySeedDate: string | null;
  lockedCabinetsOpened: number;
  // Phase 13 (#121-#180) Fields
  saltPouches: number;
  activeSaltWards: number;
  doorWedges: number;
  smellingSaltsCount: number;
  hasOilCan: boolean;
  oiledDoors: string[];
  extendedFlaresCount: number;
  noiseTrapDecoys: number;
  compassOpen: boolean;
  compassHeadingDeg: number;
  compassAnomalyJitter: number; // 0..1 electromagnetic jitter near Stalker/Doppelganger
  wetBootsTimer: number; // seconds remaining with wet noisy boots (#159)
  secondWindTimer: number; // seconds remaining of post-chase stamina surge (#156)
  stalkerTrapAdaptation: number; // 0..2 trap adaptation stacks (#127)
  canaryStatus: 'silent' | 'chirping' | 'alert' | 'none'; // Act III Mine Canary (#129)
  effigiesBurned: number;
  radioTunedFrequency: number;
  radioDispatchUnlocked: boolean;
  surgeProtectorActive: boolean;
  pressurePlateSolved: boolean;
  mineAlarmPulled: boolean;
  bestiaryUnlockedIds: string[];
  transcriptHistory: { id: string; text: string; source: string; timestamp: number }[];
  visualRadarBearingDeg: number | null; // #170 Audio Accessibility Visual Radar Ring
  visualRadarIntensity: number; // 0..1
  actSplitTimes: { act1Sec: number | null; act2Sec: number | null; act3Sec: number | null };
  runScoreMultiplier: number; // #174
  masteryMedal: 'None' | 'Bronze' | 'Silver' | 'Gold' | 'Obsidian'; // #174
  fatigueBlinkStrength: number; // #139 0..1
  chaseGlitchTearTimer: number; // #140
}

export const INITIAL_GAME_STATE: GameStats = {
  health: 100,
  maxHealth: 100,
  stamina: 100,
  maxStamina: 100,
  sanity: 100,
  maxSanity: 100,
  battery: 100,
  maxBattery: 100,
  isFlashlightOn: false,
  flashlightPowerState: 'Full',
  batteriesCollected: 0,
  sanityGlitchIntensity: 0,
  activeGhostCount: 0,
  stressLevel: 0,
  isHiding: false,
  hidingSpotId: null,
  hidingStyle: null,
  hidingFurnitureName: null,
  hidePeekAmount: 0,
  hidePeekSide: 0,
  isGrabbed: false,
  flaresCount: 0,
  fusesCollected: 0,
  fusesRequired: 4,
  isGeneratorRestored: false,
  padlockCode: '1974',
  isPadlockUnlocked: false,
  sealsBroken: 0,
  sealsRequired: 4,
  isGateUnlocked: false,
  mineRelaysActivated: 0,
  mineRelaysRequired: 3,
  isMineLiftUnlocked: false,
  isSolo: false,
  adrenalineUsed: false,
  inCreep: false,
  isCrouched: false,
  ceilingHeight: 3.5,
  hasShedKey: false,
  hasEstateKey: false,
  hasBoltCutters: false,
  barricadePlanks: 2,
  isWounded: false,
  rageTier: 0,
  oxygen: 100,
  maxOxygen: 100,
  isHoldingBreath: false,
  cameraFlashBulbs: 3,
  throwableBottles: 2,
  isZippoOn: false,
  laudanumVials: 1,
  bandagesCount: 1,
  vhsTapesCollected: 0,
  vhsTapesRecovered: [],
  steamValveShut: false,
  corrodedFuseInstalled: false,
  breakerSurged: false,
  equippedPerk: 'None',
  soloMutators: {
    zippoOnly: false,
    monochromeVHS: false,
    relentlessStalker: false,
    fragileSanity: false,
    doppelgangerPhantom: false,
  },
  noiseLevelDb: 0,
  monsterCanHear: false,
  heartRateBpm: 65,
  stalkerDistance: 999,
  stalkerProximity: 0,
  runStats: {
    startTime: 0,
    completionTime: 0,
    timesSpotted: 0,
    creepEscapes: 0,
    damageTaken: 0,
    stealthRating: 100,
    sideQuestsCompleted: 0,
    floorTimes: {},
  },
  lanternSkinUnlocked: false,
  isBlueLantern: false,
  soloChallenges: {
    ironLungsFailed: false,
    blackoutUsedBattery: 0,
    ghostChasesTriggered: 0,
  },
  activeToolSlot: 1,
  detectionMeter: 0,
  directorPhase: 'Calm',
  currentRoomId: 'gf_foyer',
  currentRoomName: 'Grand Foyer',
  currentFloor: 'GF',
  visitedRooms: ['gf_foyer'],
  unlockedShortcuts: [],
  hasEstateBlueprint: false,
  isHoldingDoor: false,
  doorBraceProgress: 0,
  valveTurnProgress: 0,
  mineHoldoutActive: false,
  mineHoldoutTimer: 0,
  leanAmount: 0,
  runSeed: 1974,
  soundCaptions: [],
  stalkerSameFloor: false,
  isAimingBottle: false,
  isCrankingDynamo: false,
  inFloodedWater: false,
  inGasPocket: false,
  // Phase 12 Defaults
  dominantHabit: 'balanced',
  stalkerInjuredTimer: 0,
  stalkerDoorListening: false,
  doppelgangerActive: false,
  doppelgangerFloor: null,
  chalkMarksCount: 8,
  chalkMarksPlaced: 0,
  kitchenTimersCount: 1,
  activeTimerCountdown: 0,
  adrenalineSyringes: 1,
  adrenalineBuffTimer: 0,
  bandageChannelProgress: 0,
  flashlightBeamMode: 'wide',
  inventoryWeightDb: 0,
  hasVinylRecord: false,
  gramophonePlaying: false,
  sumpPumpDrained: false,
  clockMaskTimer: 0,
  weatherStage: 0,
  rotaryPhoneRinging: false,
  journalEntries: [],
  photoEvidence: [],
  runTimeline: [],
  activeCoopPing: null,
  photoModeActive: false,
  mudVignetteTimer: 0,
  lensGlareIntensity: 0,
  perfFps: 60,
  perfDrawCalls: 0,
  isDailyChallenge: false,
  dailySeedDate: null,
  lockedCabinetsOpened: 0,
  // Phase 13 Defaults
  saltPouches: 2,
  activeSaltWards: 0,
  doorWedges: 2,
  smellingSaltsCount: 1,
  hasOilCan: false,
  oiledDoors: [],
  extendedFlaresCount: 0,
  noiseTrapDecoys: 0,
  compassOpen: false,
  compassHeadingDeg: 0,
  compassAnomalyJitter: 0,
  wetBootsTimer: 0,
  secondWindTimer: 0,
  stalkerTrapAdaptation: 0,
  canaryStatus: 'none',
  effigiesBurned: 0,
  radioTunedFrequency: 72.4,
  radioDispatchUnlocked: false,
  surgeProtectorActive: false,
  pressurePlateSolved: false,
  mineAlarmPulled: false,
  bestiaryUnlockedIds: ['hollow_stalker'],
  transcriptHistory: [],
  visualRadarBearingDeg: null,
  visualRadarIntensity: 0,
  actSplitTimes: { act1Sec: null, act2Sec: null, act3Sec: null },
  runScoreMultiplier: 1.0,
  masteryMedal: 'None',
  fatigueBlinkStrength: 0,
  chaseGlitchTearTimer: 0,
};
