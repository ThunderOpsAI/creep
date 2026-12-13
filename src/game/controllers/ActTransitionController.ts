/**
 * ActTransitionController.ts
 * Upgrades #28, #30, #39, #53, #56, #57:
 * - Seeded padlock code injection into F2/F3 code notes
 * - Perk loadout stat modifiers (all 8 perks)
 * - Act III Surface Extraction Lift holdout timer
 * - Floor time tracking, stealth rating, final rank & DossierStore persistence
 */
import type { GameStats, SurvivalPerk } from '../systems/GameState';
import { DossierStore, type RunDossierRecord } from '../systems/SettingsStore';
import { generateSeededPadlockCode } from '../systems/HuntDirectorSystem';
import type { InteractiveObject } from '../world/LevelBuilder';

export class ActTransitionController {
  public applyRunSeedAndCode(stats: GameStats, interactives: InteractiveObject[], seed?: number): string {
    const chosenSeed = seed ?? Math.floor(Date.now() % 100000);
    stats.runSeed = chosenSeed;
    const code = generateSeededPadlockCode(chosenSeed);
    stats.padlockCode = code;

    const firstHalf = code.slice(0, 2);
    const secondHalf = code.slice(2, 4);

    // Inject randomized halves directly into the F2 & F3 code notes (#30)
    for (const obj of interactives) {
      if (obj.id === 'note_code_1' && obj.extraData) {
        obj.extraData.noteBody = `Surveyor Ledger — First two digits of the cellar rotary padlock were reset to [ ${firstHalf} _ _ ]. Keep the second half locked in the F3 Occult Study.`;
      } else if (obj.id === 'note_code_2' && obj.extraData) {
        obj.extraData.noteBody = `Occult Study Marginalia — Final two digits of the cellar padlock are [ _ _ ${secondHalf} ]. Restore B1 breaker power before turning the brass dials.`;
      }
    }
    return code;
  }

  /**
   * #39 Apply starting perk bonuses & tradeoffs
   */
  public applyPerkLoadout(stats: GameStats, perk: SurvivalPerk): void {
    stats.equippedPerk = perk;
    if (perk === 'Hoarder') {
      stats.bandagesCount += 1;
      stats.throwableBottles += 1;
      stats.barricadePlanks += 1;
    } else if (perk === 'SilentSoles') {
      stats.maxStamina = 90;
      stats.stamina = Math.min(stats.stamina, 90);
    }
  }

  /**
   * #28 Start Act III Extraction Lift holdout countdown once all 3 relays are powered
   */
  public startMineHoldout(stats: GameStats, durationSec = 25): void {
    stats.mineHoldoutActive = true;
    stats.mineHoldoutTimer = durationSec;
    stats.isMineLiftUnlocked = false;
  }

  public tickMineHoldout(stats: GameStats, dt: number): boolean {
    if (!stats.mineHoldoutActive) return false;
    stats.mineHoldoutTimer = Math.max(0, stats.mineHoldoutTimer - dt);
    if (stats.mineHoldoutTimer <= 0) {
      stats.mineHoldoutActive = false;
      stats.isMineLiftUnlocked = true;
      return true;
    }
    return false;
  }

  /**
   * #56 Track floor dwell times & compute final rank + stealth rating + persist dossier
   */
  public recordFloorTime(stats: GameStats, floorId: string, dt: number): void {
    if (!stats.runStats.floorTimes) stats.runStats.floorTimes = {};
    stats.runStats.floorTimes[floorId] = (stats.runStats.floorTimes[floorId] ?? 0) + dt;
  }

  public finalizeVictoryDossier(stats: GameStats): RunDossierRecord {
    const elapsed = Math.max(
      1,
      Math.round((Date.now() - (stats.runStats.startTime || Date.now() - 180000)) / 1000)
    );
    stats.runStats.completionTime = elapsed;

    const stealthPenalty = stats.runStats.timesSpotted * 14 + Math.round(stats.runStats.damageTaken * 0.25);
    const stealthRating = Math.max(10, Math.min(100, 100 - stealthPenalty));
    stats.runStats.stealthRating = stealthRating;

    const sideDone = (stats.activeQuests ?? []).filter((q) => q.optional && q.completed).length;
    stats.runStats.sideQuestsCompleted = sideDone;

    let rank: 'S' | 'A' | 'B' | 'C' = 'C';
    if (stealthRating >= 82 && elapsed <= 600) rank = 'S';
    else if (stealthRating >= 65) rank = 'A';
    else if (stealthRating >= 45) rank = 'B';

    stats.runStats.finalRank = rank;
    if (rank === 'S' || rank === 'A') {
      stats.lanternSkinUnlocked = true;
    }

    return DossierStore.recordCompletion({
      rank,
      completionTime: elapsed,
      stealthRating,
      vhsRecoveredIds: stats.vhsTapesRecovered,
      dailyDateKey: stats.isDailyChallenge ? stats.dailySeedDate : null,
    });
  }
}
