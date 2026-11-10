export type LevelAct = 'Lobby' | 'Act1_Appalachian' | 'Act2_Gothic' | 'Victory' | 'GameOver';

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
  soloChallenges: {
    ironLungsFailed: false,
    blackoutUsedBattery: 0,
    ghostChasesTriggered: 0,
  },
};
