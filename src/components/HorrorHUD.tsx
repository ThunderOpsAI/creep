import React from 'react';
import { GameStats, HideStyle, LevelAct, QuickToolSlot } from '../game/systems/GameState';
import { GameConfig } from '../game/config/GameConfig';
import {
  Volume2,
  VolumeX,
  Flashlight,
  Zap,
  BookOpen,
  Flame,
  Eye,
  Wind,
  Heart,
  ArrowDownToLine,
  DoorClosed,
  Map as MapIcon,
  AlertTriangle,
  Key,
  HeartPulse,
} from 'lucide-react';

interface HorrorHUDProps {
  stats: GameStats;
  currentAct: LevelAct;
  promptText: string | null;
  targetHideInfo?: { name: string; hideStyle: HideStyle } | null;
  isMuted: boolean;
  isCrouching?: boolean;
  closedCaptions?: boolean;
  diegeticHud?: boolean;
  showPerfOverlay?: boolean;
  highContrastOutlines?: boolean;
  onToggleMute: () => void;
  onOpenMap?: () => void;
  onOpenJournal?: () => void;
  onExitPhotoMode?: () => void;
  onSelectToolSlot?: (slot: QuickToolSlot) => void;
}

export const HorrorHUD: React.FC<HorrorHUDProps> = ({
  stats,
  currentAct,
  promptText,
  targetHideInfo = null,
  isMuted,
  isCrouching = false,
  closedCaptions = true,
  diegeticHud = false,
  showPerfOverlay = false,
  highContrastOutlines = false,
  onToggleMute,
  onOpenMap,
  onOpenJournal,
  onExitPhotoMode,
}) => {
  // Photo Mode Free-Cam Minimal HUD
  if (stats.photoModeActive) {
    return (
      <div className="absolute inset-0 pointer-events-none z-30 flex flex-col justify-between p-6 select-none">
        <div className="flex items-center justify-between">
          <div className="bg-black/80 border border-amber-700/60 px-3 py-1 font-mono text-xs text-amber-200">
            PHOTO MODE · PAUSED
          </div>
          {onExitPhotoMode && (
            <button
              onClick={onExitPhotoMode}
              className="pointer-events-auto px-3 py-1 bg-black/85 border border-amber-500 text-amber-100 font-mono text-xs cursor-pointer hover:bg-amber-950"
            >
              Exit [P]
            </button>
          )}
        </div>
        <div className="mx-auto bg-black/75 border border-stone-800 px-4 py-1 font-mono text-[11px] text-stone-300">
          [WASD] Fly · [Space / C] Up / Down · [Shift] Fast · [P] Return
        </div>
      </div>
    );
  }

  // Safe House Lobby HUD
  if (currentAct === 'Lobby') {
    return (
      <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-5 select-none">
        <div className="flex items-center justify-between">
          <div className="text-xs font-mono tracking-widest uppercase text-amber-200/85">
            CREEP · Safe House
            {stats.equippedPerk !== 'None' && (
              <span className="ml-2 text-amber-400">· {stats.equippedPerk}</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              onClick={onToggleMute}
              className="p-2 bg-black/75 border border-stone-800 text-stone-300 hover:text-white rounded transition-colors cursor-pointer"
              title="Toggle Audio"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
            </button>
          </div>
        </div>

        <div className="flex flex-col items-center justify-center">
          <div className="w-1.5 h-1.5 bg-amber-200/70 rounded-full" />
          {promptText && (
            <div className="mt-3 px-3 py-1 bg-black/85 border border-amber-600/50 rounded text-amber-100 text-xs font-mono flex items-center gap-2">
              <span className="text-amber-300 font-bold">[E]</span>
              <span>{promptText}</span>
            </div>
          )}
        </div>

        <div className="flex items-center justify-between text-[11px] text-stone-400 font-mono">
          <span className="bg-black/65 px-3 py-1 rounded border border-stone-800/80">
            Click to Lock Mouse · [WASD] Move · [E] Interact · [ESC] Pause
          </span>
          <span className="text-amber-300/80">Step onto a Pod to Begin</span>
        </div>
      </div>
    );
  }

  // Active Horror Gameplay Telemetry
  const healthPct = Math.max(0, Math.min(100, Math.round(stats.health)));
  const batteryPct = Math.max(0, Math.min(100, Math.round(stats.battery)));
  const staminaPct = Math.max(0, Math.min(100, Math.round(stats.stamina)));
  const sanityPct = Math.max(0, Math.min(100, Math.round(stats.sanity)));
  const oxygenPct = Math.max(0, Math.min(100, Math.round(stats.oxygen)));

  const bpm = Math.max(60, Math.round(stats.heartRateBpm || 65));
  const beatDuration = `${(60 / bpm).toFixed(2)}s`;
  const proximity = Math.max(0, Math.min(1, stats.stalkerProximity || 0));
  const noisePct = Math.max(0, Math.min(100, stats.noiseLevelDb || 0));
  const peekAmt = Math.max(0, Math.min(1, stats.hidePeekAmount || 0));
  const peekSide = Math.max(-1, Math.min(1, stats.hidePeekSide || 0));

  const radarDuration = `${Math.max(0.48, 1.65 - proximity * 1.15).toFixed(2)}s`;
  const radarMinOpacity = (0.1 + proximity * 0.18).toFixed(2);
  const radarMaxOpacity = (0.28 + proximity * 0.55).toFixed(2);

  // Compute primary single-line objective + 3-4 item chapter checklist
  let primaryObjective = '';
  let chapterObjectives: { label: string; done: boolean }[] = [];
  if (currentAct === 'Act1_Appalachian') {
    const nextMain = stats.activeQuests?.find((q) => !q.completed && !q.optional);
    if (nextMain) {
      primaryObjective = nextMain.label;
    } else if (!stats.isGeneratorRestored) {
      primaryObjective = `Restore Boiler Breaker (${stats.fusesCollected}/${stats.fusesRequired} Fuses)`;
    } else if (!stats.isPadlockUnlocked) {
      primaryObjective = 'Unlock 4-digit B1 Crypt Padlock';
    } else {
      primaryObjective = 'Descend into the Crypt (B1)';
    }
    chapterObjectives = [
      { label: "Servants' Key", done: stats.hasShedKey },
      { label: `Fuses (${stats.fusesCollected}/${stats.fusesRequired})`, done: stats.fusesCollected >= stats.fusesRequired },
      { label: 'Boiler Breaker', done: stats.isGeneratorRestored },
      { label: 'Crypt Padlock Exit', done: stats.isPadlockUnlocked },
    ];
  } else if (currentAct === 'Act2_Gothic') {
    primaryObjective = !stats.isGateUnlocked
      ? `Shatter Blood Seals (${stats.sealsBroken}/${stats.sealsRequired})`
      : 'Descend Iron Shaft to Act III Mines';
    chapterObjectives = [
      { label: 'Estate Key', done: stats.hasEstateKey },
      { label: `Blood Seals (${stats.sealsBroken}/${stats.sealsRequired})`, done: stats.sealsBroken >= stats.sealsRequired },
      { label: 'Iron Shaft Exit', done: stats.isGateUnlocked },
    ];
  } else {
    primaryObjective = stats.mineHoldoutActive
      ? `Hold Out for Extraction Lift (${Math.ceil(stats.mineHoldoutTimer)}s)`
      : !stats.isMineLiftUnlocked
      ? `Energize Power Relays (${stats.mineRelaysActivated}/${stats.mineRelaysRequired})`
      : 'Reach the Surface Extraction Lift';
    chapterObjectives = [
      { label: `Power Relays (${stats.mineRelaysActivated}/${stats.mineRelaysRequired})`, done: stats.mineRelaysActivated >= stats.mineRelaysRequired },
      { label: 'Extraction Lift', done: stats.isMineLiftUnlocked },
    ];
  }

  // Chapter 1 stealth tutorial progression (no combat prompts)
  const ch1TutorialHint =
    currentAct === 'Act1_Appalachian' && !stats.isGeneratorRestored
      ? !isCrouching && stats.fusesCollected === 0
        ? 'Stealth Tip: Press [C] to crouch quietly & watch the NOISE meter'
        : stats.isHiding
        ? 'Hold [Space] to hold your breath while the Stalker passes'
        : 'Hide in wardrobes/crates [E] if the NOISE meter flashes HEARD!'
      : null;

  // Diegetic Minimal Wristwatch Mode
  if (diegeticHud) {
    return (
      <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-5 select-none">
        <div className="flex items-start justify-between">
          <div className="bg-black/75 border border-stone-800 rounded px-3 py-1.5 font-mono text-[11px] text-amber-100">
            <span className="text-amber-400/90">{stats.currentFloor}</span> · {primaryObjective}
          </div>
          <button
            onClick={onToggleMute}
            className="pointer-events-auto p-2 bg-black/75 border border-stone-800 text-stone-300 rounded cursor-pointer"
          >
            {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
          </button>
        </div>

        <div className="flex flex-col items-center justify-center">
          <div className="w-1 h-1 rounded-full bg-white/55" />
          {promptText && !stats.isHiding && (
            <div className="mt-3 px-3 py-1 bg-black/85 border border-amber-600/50 rounded text-amber-100 text-xs font-mono">
              [E] {promptText}
            </div>
          )}
        </div>

        <div className="flex items-end justify-between">
          <div className="bg-[#161310]/90 border border-[#6e5a3b] rounded-full w-28 h-28 flex flex-col items-center justify-center font-mono text-center">
            <div className={`text-base font-bold tabular-nums ${bpm >= 135 ? 'text-red-400' : 'text-amber-300'}`}>
              {bpm} <span className="text-[8px]">BPM</span>
            </div>
            <div className="text-[10px] text-red-300 tabular-nums">HP {healthPct}%</div>
            <div className="text-[9px] text-stone-300 tabular-nums">
              BAT {batteryPct}% · STM {staminaPct}%
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Wardrobe / Under-Furniture Peek Cover Framing math
  const leftCoverPct = stats.isHiding
    ? stats.hidingStyle === 'squeeze'
      ? Math.max(4, 30 - peekAmt * 22 + peekSide * 8)
      : 0
    : 0;
  const rightCoverPct = stats.isHiding
    ? stats.hidingStyle === 'squeeze'
      ? Math.max(4, 30 - peekAmt * 22 - peekSide * 8)
      : 0
    : 0;
  const topApronPct = stats.isHiding
    ? stats.hidingStyle === 'slide-under'
      ? Math.max(8, 28 - peekAmt * 18)
      : Math.max(4, 10 - peekAmt * 6)
    : 0;

  const inPitchDarkness =
    !stats.isFlashlightOn && !stats.isZippoOn && !stats.isGeneratorRestored;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-5 select-none">
      {/* Pitch-Darkness Claustrophobic Vignette when Lantern & Zippo are OFF */}
      <div
        className="fixed inset-0 pointer-events-none z-0 transition-opacity duration-500"
        style={{
          opacity: inPitchDarkness ? 0.92 : 0,
          background:
            'radial-gradient(circle at center, rgba(0,0,0,0.22) 0%, rgba(0,0,0,0.72) 48%, rgba(0,0,0,0.97) 85%)',
        }}
      />

      {/* Diegetic Hiding Cover Frame that physically opens as you peek ([W] / [A] / [D]) */}
      {stats.isHiding && (
        <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
          {stats.hidingStyle === 'squeeze' && (
            <>
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-[#090604] via-[#0e0906]/95 to-transparent transition-all duration-75"
                style={{ width: `${leftCoverPct}%` }}
              />
              <div
                className="absolute inset-y-0 right-0 bg-gradient-to-l from-[#090604] via-[#0e0906]/95 to-transparent transition-all duration-75"
                style={{ width: `${rightCoverPct}%` }}
              />
            </>
          )}
          <div
            className="absolute inset-x-0 top-0 bg-gradient-to-b from-[#080605] via-[#0b0806]/90 to-transparent transition-all duration-75"
            style={{ height: `${topApronPct}%` }}
          />
          <div
            className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#080605]/95 to-transparent"
            style={{ height: '14%' }}
          />
        </div>
      )}

      {/* Sanity Glitch Tear Overlay (only when actual glitch intensity > 0.14) */}
      {stats.sanityGlitchIntensity > 0.14 && (
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{ opacity: Math.min(0.6, stats.sanityGlitchIntensity * 0.75) }}
        >
          <div
            className="absolute inset-x-0 h-5 bg-cyan-200/10 border-y border-red-400/20"
            style={{ top: `${Math.round(((stats.heartRateBpm * 7) % 72) + 12)}%` }}
          />
        </div>
      )}

      {/* Proximity Danger Edge Pulse (only when Stalker is genuinely near) */}
      {proximity > 0.22 && (
        <div
          className="absolute inset-0 pointer-events-none animate-radar-pulse overflow-hidden"
          style={
            {
              '--radar-duration': radarDuration,
              '--radar-min-opacity': radarMinOpacity,
              '--radar-max-opacity': radarMaxOpacity,
            } as React.CSSProperties
          }
        >
          <div
            className="absolute inset-0"
            style={{
              boxShadow: `inset 0 0 ${Math.round(50 + proximity * 85)}px rgba(200, 28, 28, ${(0.22 + proximity * 0.48).toFixed(2)})`,
            }}
          />
        </div>
      )}

      {/* TOP ROW — Minimal Objective Left · Compact Controls & Heartbeat Right */}
      <div className="relative z-20 flex items-start justify-between gap-4">
        {/* Top-Left: Slim Objective & Location Strip */}
        <div className="bg-black/65 border-l-2 border-amber-600/80 pl-3 pr-3.5 py-2 max-w-sm">
          <div className="text-[10px] font-mono uppercase tracking-widest text-stone-400 flex items-center gap-2">
            <span>
              {currentAct === 'Act1_Appalachian'
                ? `${stats.currentFloor} · ${stats.currentRoomName}`
                : currentAct === 'Act2_Gothic'
                ? 'Act II · Sunken Crypt'
                : 'Act III · Abyssal Mines'}
            </span>
            {stats.rageTier > 0 && (
              <span className="text-red-400 font-bold">· RAGE {stats.rageTier}</span>
            )}
          </div>
          <div className="text-xs font-serif text-amber-100/95 mt-0.5 leading-snug">
            {primaryObjective}
          </div>

          {chapterObjectives.length > 0 && (
            <ul className="mt-1.5 space-y-0.5 text-[10px] font-mono">
              {chapterObjectives.map((obj) => (
                <li
                  key={obj.label}
                  className={obj.done ? 'text-emerald-400/80 line-through' : 'text-stone-300/90'}
                >
                  {obj.done ? '[x]' : '[ ]'} {obj.label}
                </li>
              ))}
            </ul>
          )}

          {ch1TutorialHint && (
            <div className="mt-1.5 pt-1 border-t border-stone-800/80 text-[10px] font-mono text-emerald-300/90">
              {ch1TutorialHint}
            </div>
          )}

          {/* Only show Key Items & Active Timers when present */}
          {(stats.hasShedKey ||
            stats.hasEstateKey ||
            stats.hasBoltCutters ||
            stats.hasVinylRecord ||
            stats.activeTimerCountdown > 0 ||
            stats.clockMaskTimer > 0) && (
            <div className="mt-1.5 flex items-center gap-2 flex-wrap text-[10px] font-mono text-amber-300/90">
              {stats.hasShedKey && (
                <span className="flex items-center gap-1">
                  <Key className="w-2.5 h-2.5" /> Shed Key
                </span>
              )}
              {stats.hasEstateKey && (
                <span className="flex items-center gap-1">
                  <Key className="w-2.5 h-2.5" /> Estate Key
                </span>
              )}
              {stats.hasBoltCutters && <span>Bolt Cutters</span>}
              {stats.hasVinylRecord && <span>78rpm Vinyl</span>}
              {stats.activeTimerCountdown > 0 && (
                <span className="text-amber-200">Timer {stats.activeTimerCountdown}s</span>
              )}
              {stats.clockMaskTimer > 0 && (
                <span className="text-emerald-300">Mask {stats.clockMaskTimer.toFixed(0)}s</span>
              )}
            </div>
          )}
        </div>

        {/* Top-Right: Compact Icon Row + Single Slim Biometrics Pill */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            {onOpenJournal && (
              <button
                onClick={onOpenJournal}
                className="px-2 py-1.5 bg-black/70 hover:bg-stone-900 border border-stone-800 text-stone-300 hover:text-amber-200 rounded text-[11px] font-mono transition-colors flex items-center gap-1 cursor-pointer"
                title="Field Journal [J]"
              >
                <BookOpen className="w-3.5 h-3.5 text-amber-400/80" />
                <span>[J]</span>
              </button>
            )}
            {currentAct === 'Act1_Appalachian' && onOpenMap && (
              <button
                onClick={onOpenMap}
                className="px-2 py-1.5 bg-black/70 hover:bg-stone-900 border border-stone-800 text-stone-300 hover:text-amber-200 rounded text-[11px] font-mono transition-colors flex items-center gap-1 cursor-pointer"
                title="Estate Map [M]"
              >
                <MapIcon className="w-3.5 h-3.5 text-amber-400/80" />
                <span>[M]</span>
              </button>
            )}
            <button
              onClick={onToggleMute}
              className="p-1.5 bg-black/70 border border-stone-800 text-stone-300 hover:text-white rounded transition-colors cursor-pointer"
              title="Mute Audio"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400/80" />}
            </button>
          </div>

          {/* Single Slim Biometrics Strip (BPM + Noise Bar + Danger Alert only when near) */}
          <div className="bg-black/65 border border-stone-800/80 rounded px-2.5 py-1.5 flex items-center gap-3 font-mono text-[11px]">
            <div className="flex items-center gap-1.5">
              <Heart
                className={`w-3.5 h-3.5 animate-heart-beat ${
                  bpm >= 140 ? 'text-red-500 fill-red-500/40' : bpm >= 105 ? 'text-amber-400' : 'text-stone-400'
                }`}
                style={{ '--beat-duration': beatDuration } as React.CSSProperties}
              />
              <span
                className={`tabular-nums font-bold ${
                  bpm >= 140 ? 'text-red-400' : bpm >= 105 ? 'text-amber-300' : 'text-stone-200'
                }`}
              >
                {bpm}
              </span>
            </div>

            <div className="w-px h-3 bg-stone-800" />

            {/* Live Noise Meter (flashes when monster can hear you) */}
            <div
              className={`flex items-center gap-1.5 px-1.5 py-0.5 rounded transition-colors ${
                stats.monsterCanHear
                  ? 'bg-red-950/80 border border-red-500/70 animate-pulse'
                  : ''
              }`}
              title={stats.monsterCanHear ? 'MONSTER CAN HEAR YOU' : 'Noise Meter'}
            >
              <span className={`text-[9px] uppercase font-bold ${stats.monsterCanHear ? 'text-red-400' : 'text-stone-500'}`}>
                {stats.monsterCanHear ? 'HEARD!' : 'NOISE'}
              </span>
              <div className="w-14 h-1.5 bg-stone-900 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-100 ${
                    stats.monsterCanHear || noisePct > 65
                      ? 'bg-red-500'
                      : noisePct > 35
                        ? 'bg-amber-400'
                        : 'bg-emerald-500/80'
                  }`}
                  style={{ width: `${noisePct}%` }}
                />
              </div>
            </div>

            {proximity > 0.25 && (
              <>
                <div className="w-px h-3 bg-stone-800" />
                <span className={`text-[10px] font-bold tracking-wider ${proximity > 0.6 ? 'text-red-400' : 'text-amber-300'}`}>
                  {proximity > 0.6 ? 'DANGER' : 'NEAR'}
                </span>
              </>
            )}
          </div>

          {showPerfOverlay && (
            <div className="bg-black/80 border border-stone-800 px-2 py-0.5 font-mono text-[10px] text-emerald-300/90 tabular-nums">
              {stats.perfFps} FPS · {stats.perfDrawCalls} draws
            </div>
          )}
        </div>
      </div>

      {/* CENTER — Pure Unobstructed Reticle & Contextual Interact Prompt Only */}
      <div className="relative z-20 flex flex-col items-center justify-center">
        {!stats.isHiding && (
          <>
            <div
              className={`w-1.5 h-1.5 rounded-full transition-transform ${
                targetHideInfo ? 'bg-cyan-400 scale-150' : 'bg-white/55'
              }`}
            />

            {targetHideInfo ? (
              <div className="mt-3 px-3.5 py-1.5 bg-black/85 border border-cyan-600/70 rounded text-cyan-100 text-xs font-mono flex items-center gap-2">
                <span className="text-cyan-300 font-bold">[E]</span>
                {targetHideInfo.hideStyle === 'slide-under' ? (
                  <ArrowDownToLine className="w-3.5 h-3.5 text-cyan-400" />
                ) : (
                  <DoorClosed className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>
                  {targetHideInfo.hideStyle === 'slide-under' ? 'Hide Under' : 'Hide In'} {targetHideInfo.name}
                </span>
              </div>
            ) : promptText ? (
              <div className="mt-3 px-3 py-1 bg-black/85 border border-amber-600/55 rounded text-amber-100 text-xs font-mono flex items-center gap-2">
                <span className="text-amber-300 font-bold">[E]</span>
                <span>{promptText}</span>
              </div>
            ) : null}
          </>
        )}

        {/* Active Breath-Hold Oxygen Bar */}
        {stats.isHoldingBreath && (
          <div className="mt-4 flex items-center gap-2 bg-black/80 border border-cyan-800/70 px-3 py-1 rounded font-mono text-[10px] text-cyan-200">
            <Wind className="w-3 h-3 text-cyan-400" />
            <div className="w-24 h-1 bg-stone-900 rounded-full overflow-hidden">
              <div
                className={`h-full ${oxygenPct > 30 ? 'bg-cyan-400' : 'bg-red-500'}`}
                style={{ width: `${oxygenPct}%` }}
              />
            </div>
            <span className="tabular-nums">{oxygenPct}%</span>
          </div>
        )}

        {/* Detection Warning Meter (only when meaningfully filling) */}
        {stats.detectionMeter > 12 && !stats.isHiding && (
          <div className="mt-3 flex flex-col items-center bg-black/80 border border-red-700/60 px-3 py-1 rounded">
            <span className="text-[9px] font-mono uppercase tracking-widest text-amber-300">
              {stats.detectionMeter >= 80 ? 'SPOTTED' : 'DETECTED'}
            </span>
            <div className="w-24 h-1 bg-stone-900 rounded mt-0.5 overflow-hidden">
              <div
                className={`h-full ${stats.detectionMeter >= 75 ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${stats.detectionMeter}%` }}
              />
            </div>
          </div>
        )}

        {/* Active Action Progress Bars (Door Brace / Steam Valve / Bandage / Holdout) */}
        {stats.isHoldingDoor && (
          <div className="mt-3 px-3 py-1 bg-red-950/90 border border-red-500/70 rounded font-mono text-[11px] text-red-100">
            BRACING DOOR · {Math.round(stats.doorBraceProgress * 100)}%
          </div>
        )}
        {stats.valveTurnProgress > 0 && !stats.steamValveShut && (
          <div className="mt-3 px-3 py-1 bg-black/85 border border-amber-600/70 rounded font-mono text-[11px] text-amber-200">
            TURNING VALVE · {Math.round(stats.valveTurnProgress * 100)}%
          </div>
        )}
        {stats.bandageChannelProgress > 0 && (
          <div className="mt-3 px-3 py-1 bg-black/85 border border-red-700/70 rounded font-mono text-[11px] text-red-100">
            WRAPPING BANDAGE · {Math.round(stats.bandageChannelProgress * 100)}%
          </div>
        )}
        {stats.mineHoldoutActive && (
          <div className="mt-3 px-3.5 py-1.5 bg-red-950/90 border border-red-500 rounded font-mono text-xs text-amber-100 flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
            <span>EXTRACTION LIFT: {Math.ceil(stats.mineHoldoutTimer)}s</span>
          </div>
        )}
      </div>

      {/* BOTTOM ROW — Clean Vitals Left · Contextual State Center · Compact Tools Right */}
      <div className="relative z-20 flex items-end justify-between gap-4">
        {/* Bottom-Left: Compact Vitals Trio (Health, Lantern, Stamina) */}
        <div className="bg-black/65 border border-stone-800/80 rounded px-3 py-2.5 w-48 space-y-2 font-mono">
          {/* Health Bar */}
          <div>
            <div className="flex items-center justify-between text-[10px] mb-0.5">
              <span className="flex items-center gap-1 text-stone-300">
                <HeartPulse className={`w-3 h-3 ${healthPct <= 50 ? 'text-red-500' : 'text-red-400/80'}`} />
                <span>Health</span>
              </span>
              <span className={`tabular-nums font-bold ${healthPct <= 50 ? 'text-red-400' : 'text-stone-200'}`}>
                {healthPct}%
              </span>
            </div>
            <div className="w-full h-1 bg-stone-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${healthPct <= 50 ? 'bg-red-500' : 'bg-red-600/90'}`}
                style={{ width: `${healthPct}%` }}
              />
            </div>
          </div>

          {/* Lantern Battery Bar */}
          <div>
            <div className="flex items-center justify-between text-[10px] mb-0.5">
              <span className="flex items-center gap-1 text-stone-300">
                <Flashlight
                  className={`w-3 h-3 ${
                    stats.isFlashlightOn ? 'text-amber-400' : 'text-stone-500'
                  }`}
                />
                <span>[F] Lantern</span>
              </span>
              <span className={`tabular-nums font-bold ${batteryPct < 22 ? 'text-red-400' : 'text-amber-300'}`}>
                {batteryPct}%
              </span>
            </div>
            <div className="w-full h-1 bg-stone-900 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${batteryPct < 22 ? 'bg-red-500' : 'bg-amber-400'}`}
                style={{ width: `${batteryPct}%` }}
              />
            </div>
          </div>

          {/* Stamina Bar */}
          <div>
            <div className="flex items-center justify-between text-[10px] mb-0.5">
              <span className="flex items-center gap-1 text-stone-300">
                <Zap className="w-3 h-3 text-cyan-400/80" />
                <span>Stamina</span>
              </span>
              <span className="tabular-nums text-stone-300">{staminaPct}%</span>
            </div>
            <div className="w-full h-1 bg-stone-900 rounded-full overflow-hidden">
              <div
                className="h-full bg-cyan-400/85 transition-all duration-100"
                style={{ width: `${staminaPct}%` }}
              />
            </div>
          </div>

          {/* Inline Alerts Only When Relevant */}
          {(sanityPct < 85 || batteryPct < 30 || stats.isWounded) && (
            <div className="pt-1 border-t border-stone-800/80 flex items-center justify-between text-[9px] text-stone-400">
              {sanityPct < 85 ? (
                <span className={sanityPct < 35 ? 'text-red-400 font-bold' : 'text-amber-300'}>
                  Sanity {sanityPct}%
                </span>
              ) : (
                <span />
              )}
              {stats.isWounded ? (
                <span className="text-red-400 font-bold">BLEEDING</span>
              ) : batteryPct < 30 ? (
                <span className="text-amber-300">[Hold R] Crank</span>
              ) : null}
            </div>
          )}
        </div>

        {/* Bottom-Center: Single Caption + Contextual Hiding Peek / Stealth Indicator */}
        <div className="flex flex-col items-center gap-2">
          {closedCaptions && stats.soundCaptions && stats.soundCaptions.length > 0 && (
            <div className="max-w-md">
              {stats.soundCaptions.slice(-1).map((c) => (
                <div
                  key={c.id}
                  className={`px-3 py-1 rounded bg-black/80 border text-[11px] font-mono text-center ${
                    c.severity === 'danger'
                      ? 'border-red-600/80 text-red-200'
                      : c.severity === 'warning'
                      ? 'border-amber-600/70 text-amber-200'
                      : 'border-stone-800 text-stone-300'
                  }`}
                >
                  {c.direction ? `[${c.direction}] ` : ''}
                  {c.text}
                </div>
              ))}
            </div>
          )}

          {stats.isHiding ? (
            <div className="px-4 py-1.5 bg-black/85 border border-cyan-800/70 rounded font-mono text-[11px] text-stone-200 flex items-center gap-3">
              <span className="flex items-center gap-1.5 text-cyan-300 font-bold">
                <Eye className="w-3.5 h-3.5" />
                <span>{peekAmt > 0.25 ? 'PEEKING OUT' : 'HIDDEN'}</span>
              </span>
              <span className="text-stone-400 text-[10px]">
                [W] Lean Out · [A/D] Peek Side · [Space] Breath · [E] Exit
              </span>
            </div>
          ) : stats.inCreep ? (
            <div className="px-3 py-1 bg-black/75 border border-amber-700/60 rounded font-mono text-[10px] text-amber-200">
              CREEP · CROUCH LOCKED
            </div>
          ) : isCrouching ? (
            <div className="px-3 py-1 bg-black/75 border border-emerald-700/60 rounded font-mono text-[10px] text-emerald-300">
              CROUCHING · QUIET STEP
            </div>
          ) : null}
        </div>

        {/* Bottom-Right: Quiet Consumables Strip (only shows items you actually carry) */}
        <div className="bg-black/65 border border-stone-800/80 rounded px-3 py-2 font-mono text-[10px] text-stone-300 flex items-center gap-2.5 flex-wrap justify-end max-w-xs">
          {stats.cameraFlashBulbs > 0 && <span>[Q] Flash {stats.cameraFlashBulbs}</span>}
          {stats.throwableBottles > 0 && <span>[T] Bottle {stats.throwableBottles}</span>}
          {GameConfig.WEAPONS_ENABLED && stats.flaresCount > 0 && (
            <span className="text-red-300 flex items-center gap-0.5">
              <Flame className="w-3 h-3" /> [G] {stats.flaresCount}
            </span>
          )}
          {stats.laudanumVials > 0 && <span className="text-purple-300">[H] Vial {stats.laudanumVials}</span>}
          {stats.bandagesCount > 0 && <span className="text-red-200">[5] Bandage {stats.bandagesCount}</span>}
          {stats.isZippoOn && <span className="text-amber-300">Zippo [L]</span>}
          {stats.cameraFlashBulbs === 0 &&
            stats.throwableBottles === 0 &&
            (!GameConfig.WEAPONS_ENABLED || stats.flaresCount === 0) &&
            stats.laudanumVials === 0 &&
            stats.bandagesCount === 0 && <span className="text-stone-500">[C] Crouch · [ESC] Menu</span>}
        </div>
      </div>

      {/* Critical BPM / Low O2 Peripheral Tunneling Vignette */}
      {(bpm > 155 || oxygenPct < 25) && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            background:
              'radial-gradient(circle at center, transparent 42%, rgba(18, 4, 4, 0.62) 84%, rgba(0, 0, 0, 0.9) 100%)',
          }}
        />
      )}

      {/* Wounded Crimson Edge Vignette */}
      {stats.isWounded && (
        <div
          className="fixed inset-0 pointer-events-none"
          style={{
            boxShadow: 'inset 0 0 85px rgba(140, 16, 16, 0.55)',
          }}
        />
      )}

      {/* Active Co-op Squad Ping Toast */}
      {stats.activeCoopPing && (
        <div
          className={`fixed top-20 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 font-mono text-xs bg-[#14110e] text-amber-100 ${
            highContrastOutlines ? 'border-2 border-yellow-300' : 'border border-amber-500/75'
          }`}
        >
          {stats.activeCoopPing.label} ({stats.activeCoopPing.floor})
        </div>
      )}
    </div>
  );
};
