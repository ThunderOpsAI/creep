export type LevelAct = 'Lobby' | 'Act1_Appalachian' | 'Act2_Gothic' | 'Victory' | 'GameOver';

export type SurvivalPerk = 'None' | 'TunnelRat' | 'GreasedHinges' | 'Eveready' | 'IronNerves';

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
  isHiding: boolean;
  hidingSpotId: string | null;
  flaresCount: number;
  fusesCollected: number;
  fusesRequired: number;
  isGeneratorRestored: boolean;
  padlockCode: string;
  isPadlockUnlocked: boolean;
  sealsBroken: number;
  sealsRequired: number;
  isGateUnlocked: boolean;
  isSolo: boolean;
  adrenalineUsed: boolean;
  // Phase 6 Crawl Space Biometrics
  inCrawlspace: boolean;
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
  };
  noiseLevelDb: number;
  runStats: {
    startTime: number;
    completionTime: number;
    timesSpotted: number;
    crawlspaceEscapes: number;
    damageTaken: number;
    finalRank?: 'S' | 'A' | 'B' | 'C';
  };
  lanternSkinUnlocked: boolean;
  isBlueLantern: boolean;
  soloChallenges: {
    ironLungsFailed: boolean;
    blackoutUsedBattery: number;
    ghostChasesTriggered: number;
  };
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
  isHiding: false,
  hidingSpotId: null,
  flaresCount: 0,
  fusesCollected: 0,
  fusesRequired: 3,
  isGeneratorRestored: false,
  padlockCode: '1974',
  isPadlockUnlocked: false,
  sealsBroken: 0,
  sealsRequired: 4,
  isGateUnlocked: false,
  isSolo: false,
  adrenalineUsed: false,
  inCrawlspace: false,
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
  },
  noiseLevelDb: 0,
  runStats: {
    startTime: 0,
    completionTime: 0,
    timesSpotted: 0,
    crawlspaceEscapes: 0,
    damageTaken: 0,
  },
  lanternSkinUnlocked: false,
  isBlueLantern: false,
  soloChallenges: {
    ironLungsFailed: false,
    blackoutUsedBattery: 0,
    ghostChasesTriggered: 0,
  },
};
