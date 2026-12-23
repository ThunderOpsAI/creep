/**
 * GameConfig.ts
 * Central balancing constants for CREEP (Web version).
 */

export const GameConfig = {
  VERSION: '1.0.0',
  WEAPONS_ENABLED: false,

  PLAYER: {
    BASE_WALK_SPEED: 4.5,       // m/s (mirrors 12 studs/s)
    SPRINT_WALK_SPEED: 7.2,     // m/s (mirrors 19 studs/s)
    CROUCH_WALK_SPEED: 2.6,     // m/s (mirrors 7 studs/s)
    STAMINA_MAX: 100,
    STAMINA_DRAIN_RATE: 20,     // per sec while sprinting
    STAMINA_RECOVERY_RATE: 14,  // per sec while walking or resting
    STAMINA_EXHAUST_PENALTY_TIME: 2.5,

    SANITY_MAX: 100,
    SANITY_DARKNESS_DRAIN: 2.5,       // per sec in total darkness
    SANITY_PROXIMITY_DRAIN: 12.0,     // per sec when Stalker is near
    SANITY_RECOVERY_LIT_AREA: 8.0,    // per sec near warm lanterns/safe zones

    BATTERY_MAX: 100,
    BATTERY_DRAIN_PER_SEC: 1.25,      // ~80s continuous beam duration
    BATTERY_RELOAD_AMOUNT: 45,
    BATTERY_FLICKER_THRESHOLD: 20,

    BREATH_HOLD_MAX: 6.0,             // seconds player can hold breath while hiding
    BREATH_RECOVERY_RATE: 1.5,        // seconds recovered per sec
  },

  NOISE: {
    CROUCH_RADIUS: 0.4,            // near zero (silent)
    WALK_RADIUS: 4.5,              // quiet
    SPRINT_RADIUS: 15.0,           // loud
    FLASHLIGHT_CLICK_RADIUS: 5.0,
    DOOR_INTERACT_RADIUS: 9.0,     // noisy
    DRAWER_INTERACT_RADIUS: 7.5,   // noisy
    LOCKPICK_FAIL_RADIUS: 12.0,    // noisy
    PADLOCK_FAIL_RADIUS: 12.0,     // noisy
    BREAKER_TOGGLE_RADIUS: 11.0,   // noisy
    BOTTLE_THROW_RADIUS: 22.0,     // loud at landing point
    BREATH_RELEASE_RADIUS: 3.5,    // small noise on breath release
  },

  SANITY_DECAY_RATES: {
    SoloMultiplier: 0.85,
    DarknessDrainPerSec: 2.5,
    MonsterProximityDrainPerSec: 12.0,
    NearMonsterDistance: 10.0,        // meters (mirrors ~25 studs)
    LitAreaRecoveryRatePerSec: 8.0,
    LowSanityDistortionThreshold: 40.0,
    CriticalSanityHeartbeatThreshold: 25.0,
  },

  STALKER: {
    PatrolSpeed: 3.6,                 // m/s (mirrors 10 studs/s)
    ChaseSpeed: 6.8,                  // m/s (mirrors 20 studs/s)
    SearchSpeed: 4.2,
    SearchDuration: 5.0,
    SightRange: 18.0,                 // meters (mirrors 45 studs)
    SightConeAngleDeg: 70.0,
    AttackCooldown: 2.5,
    FlashlightSightMultiplier: 1.75,
    HearingSensitivity: 0.75,
    Chapter2SpeedScale: 1.15,
    Chapter2SightScale: 1.2,
  },

  GHOST: {
    PatrolSpeed: 2.8,
    HuntSpeed: 5.5,
    SoundDetectionRadius: 16.0,
    LowSanityAggroThreshold: 45.0,
    ManifestDuration: 8.0,
  },

  PICKUPS: {
    BATTERY_RESTORE: 45,
    SANITY_PILL_RESTORE: 35,
    STAMINA_BOOST_DURATION: 5.0,
  },
} as const;

export type GameConfigType = typeof GameConfig;
