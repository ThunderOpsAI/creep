import React from 'react';
import { GameStats, HideStyle, LevelAct } from '../game/systems/GameState';
import {
  Volume2,
  VolumeX,
  Flashlight,
  Shield,
  Zap,
  BookOpen,
  Flame,
  Eye,
  Camera,
  Activity,
  Key,
  Film,
  Wind,
  Heart,
  Radio,
  ArrowDownToLine,
  DoorClosed,
} from 'lucide-react';

interface HorrorHUDProps {
  stats: GameStats;
  currentAct: LevelAct;
  promptText: string | null;
  targetHideInfo?: { name: string; hideStyle: HideStyle } | null;
  isMuted: boolean;
  isCrouching?: boolean;
  onToggleMute: () => void;
  onOpenRojoHub: () => void;
}

export const HorrorHUD: React.FC<HorrorHUDProps> = ({
  stats,
  currentAct,
  promptText,
  targetHideInfo = null,
  isMuted,
  isCrouching = false,
  onToggleMute,
  onOpenRojoHub,
}) => {
  if (currentAct === 'Lobby') {
    return (
      <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-6">
        {/* Top Header */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80 animate-pulse" />
            <h1 className="text-sm font-mono tracking-widest uppercase text-amber-200/90 font-semibold">
              CRAWLSPACE // Safe House Lobby
            </h1>
            {stats.equippedPerk !== 'None' && (
              <span className="px-2 py-0.5 bg-amber-950/80 border border-amber-600/70 text-amber-300 rounded text-[11px] font-mono">
                Perk: {stats.equippedPerk}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 pointer-events-auto">
            <button
              onClick={onToggleMute}
              className="p-2 bg-stone-900/80 border border-stone-700/60 text-stone-300 hover:text-white rounded transition-colors text-xs flex items-center gap-1.5"
              title="Toggle Audio"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
              <span>{isMuted ? 'Muted' : 'Audio ON'}</span>
            </button>
            <button
              onClick={onOpenRojoHub}
              className="px-3 py-1.5 bg-amber-950/80 hover:bg-amber-900 border border-amber-600/70 text-amber-200 rounded text-xs font-mono font-medium transition-colors flex items-center gap-1.5 shadow-md"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Rojo Code Hub</span>
            </button>
          </div>
        </div>

        {/* Center Reticle & Prompt */}
        <div className="flex flex-col items-center justify-center">
          <div className="w-1.5 h-1.5 bg-amber-200/70 rounded-full" />
          {promptText && (
            <div className="mt-3 px-3 py-1.5 bg-black/80 border border-amber-500/50 rounded text-amber-100 text-xs font-mono tracking-wide shadow-xl flex items-center gap-2">
              <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 rounded text-[10px] font-bold">[E]</span>
              <span>{promptText}</span>
            </div>
          )}
        </div>

        {/* Bottom Guide */}
        <div className="flex items-center justify-between text-xs text-stone-400 font-mono">
          <div className="bg-black/70 px-3 py-1.5 rounded border border-stone-800">
            [Click Screen] Lock Mouse · [WASD] Move · [Shift] Sprint · [C] Crouch · [E] Interact · [Hold R] Dynamo · [Q] Camera · [T] Bottle · [L] Zippo
          </div>
          <div className="text-amber-300/90 font-medium">
            Equip Perks at Workbench · Step onto Blue/Red Pod to Start
          </div>
        </div>
      </div>
    );
  }

  // Active Horror Gameplay HUD
  const batteryPct = Math.round(stats.battery);
  const staminaPct = Math.round(stats.stamina);
  const sanityPct = Math.round(stats.sanity);
  const oxygenPct = Math.round(stats.oxygen);

  // VU Decibel needle angle (-45 deg to +45 deg) (#48)
  const needleAngle = Math.min(45, Math.max(-45, (stats.noiseLevelDb / 100) * 90 - 45));

  // Dynamic Heart Rate BPM & Shake Intensity
  const bpm = Math.max(60, Math.round(stats.heartRateBpm || 65));
  const beatDuration = `${(60 / bpm).toFixed(2)}s`;
  const proximity = Math.max(0, Math.min(1, stats.stalkerProximity || 0));

  const heartShakeClass =
    bpm >= 138 || proximity >= 0.65 || stats.isGrabbed
      ? 'animate-heart-shake-intense'
      : bpm >= 100 || proximity >= 0.25
      ? 'animate-heart-shake-subtle'
      : '';

  const heartTier =
    bpm >= 145
      ? { label: 'CRITICAL', text: 'text-red-400', border: 'border-red-600/90', bg: 'bg-red-950/85' }
      : bpm >= 115
      ? { label: 'TACHYCARDIA', text: 'text-amber-300', border: 'border-amber-600/80', bg: 'bg-black/90' }
      : bpm >= 90
      ? { label: 'ELEVATED', text: 'text-amber-200', border: 'border-amber-900/70', bg: 'bg-black/90' }
      : { label: 'STEADY', text: 'text-emerald-300', border: 'border-amber-950', bg: 'bg-black/90' };

  // Proximity Radar Edge Pulse parameters
  const radarDuration = `${Math.max(0.48, 1.65 - proximity * 1.15).toFixed(2)}s`;
  const radarMinOpacity = (0.12 + proximity * 0.2).toFixed(2);
  const radarMaxOpacity = (0.35 + proximity * 0.62).toFixed(2);
  const radarSignalBars = proximity > 0.72 ? 4 : proximity > 0.45 ? 3 : proximity > 0.18 ? 2 : proximity > 0.02 ? 1 : 0;

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-6 select-none">
      {/* 1970s CRT Scanline Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.05] bg-[linear-gradient(rgba(255,255,255,0)_50%,rgba(0,0,0,0.6)_50%)] bg-[length:100%_4px]" />

      {/* Sanity Glitch VHS Tracking & Spectral Static Tear Overlay */}
      {stats.sanityGlitchIntensity > 0.12 && (
        <div
          className="absolute inset-0 pointer-events-none overflow-hidden"
          style={{ opacity: Math.min(0.85, stats.sanityGlitchIntensity * 0.9) }}
        >
          <div
            className="absolute inset-x-0 h-6 bg-cyan-200/10 border-y border-red-400/25"
            style={{ top: `${Math.round(((stats.heartRateBpm * 7) % 72) + 12)}%` }}
          />
          <div
            className="absolute inset-x-0 h-2 bg-white/10"
            style={{ top: `${Math.round(((stats.sanity * 13) % 65) + 20)}%` }}
          />
        </div>
      )}

      {/* Proximity Radar: Subtle Pulsing Red Chromatic Aberration Edge Warning */}
      {proximity > 0.02 && (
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
          {/* Primary Red Edge Vignette */}
          <div
            className="absolute inset-0"
            style={{
              boxShadow: `inset 0 0 ${Math.round(55 + proximity * 95)}px rgba(220, 38, 38, ${(0.28 + proximity * 0.55).toFixed(2)})`,
            }}
          />
          {/* Chromatic Split Rim (Red outer + faint Cyan offset edge fringe) */}
          <div
            className="absolute inset-0 border-[3px] border-red-500/45"
            style={{ transform: `translate(${(proximity * 2.5).toFixed(1)}px, 0)` }}
          />
          <div
            className="absolute inset-0 border-[2px] border-cyan-400/20"
            style={{ transform: `translate(-${(proximity * 2.0).toFixed(1)}px, 0)` }}
          />
        </div>
      )}

      {/* Top Bar: Objective & Keyring Status */}
      <div className="relative z-10 flex items-start justify-between">
        {/* Objective Cluster */}
        <div className="bg-black/85 border border-amber-900/50 rounded px-4 py-2.5 max-w-md shadow-2xl">
          <div className="text-[10px] uppercase font-mono tracking-wider text-amber-500/90 flex items-center gap-2">
            <span>
              {currentAct === 'Act1_Appalachian'
                ? 'Act I · 1970s Appalachian Estate'
                : currentAct === 'Act2_Gothic'
                ? 'Act II · Subterranean Gothic Crypt'
                : 'Act III · Blackwood Abyssal Coal Mines'}
            </span>
            <span>·</span>
            <span className="font-bold">{stats.isSolo ? 'SOLO RUN' : 'CO-OP SURVIVAL'}</span>
            {stats.rageTier > 0 && (
              <span className="text-red-400 font-bold animate-pulse">RAGE TIER {stats.rageTier}</span>
            )}
          </div>

          <div className="text-xs font-serif text-stone-200 mt-1 leading-snug">
            {currentAct === 'Act1_Appalachian' ? (
              <div className="space-y-0.5">
                {stats.activeQuests && stats.activeQuests.length > 0 ? (
                  <>
                    {stats.activeQuests
                      .filter((q) => !q.completed && !q.optional)
                      .slice(0, 2)
                      .map((q) => (
                        <div key={q.id} className="text-amber-100">• {q.label}</div>
                      ))}
                    {stats.activeQuests.every((q) => q.optional || q.completed) && (
                      <div className="text-amber-300 font-bold">Cellar unsealed! Descend into Act II Catacombs.</div>
                    )}
                    {stats.activeQuests.some((q) => q.optional && !q.completed) && (
                      <div className="text-[10px] font-mono text-stone-400">
                        Side: {stats.activeQuests.filter((q) => q.optional && q.completed).length}/
                        {stats.activeQuests.filter((q) => q.optional).length} completed
                      </div>
                    )}
                  </>
                ) : !stats.isGeneratorRestored ? (
                  <span>Collect 30A Fuses and restore Master Breaker ({stats.fusesCollected}/{stats.fusesRequired})</span>
                ) : !stats.isPadlockUnlocked ? (
                  <span className="text-amber-200 font-mono">Power restored! Unlock 4-digit cellar padlock</span>
                ) : (
                  <span className="text-amber-300 font-bold">Cellar unsealed! Descend into Act II Catacombs.</span>
                )}
              </div>
            ) : currentAct === 'Act2_Gothic' ? (
              <div>
                {!stats.isGateUnlocked ? (
                  <span>Shatter Occult Blood Seals to raise Gothic Gate ({stats.sealsBroken}/{stats.sealsRequired})</span>
                ) : (
                  <span className="text-amber-300 font-bold">Portcullis raised! Descend Iron Shaft to Act III Mines.</span>
                )}
              </div>
            ) : (
              <div>
                {!stats.isMineLiftUnlocked ? (
                  <span>Throw Abyssal Power Relays to unlock Blast Gate ({stats.mineRelaysActivated}/{stats.mineRelaysRequired})</span>
                ) : (
                  <span className="text-cyan-300 font-bold">Blast Gate Raised! Escape via Surface Extraction Lift.</span>
                )}
              </div>
            )}
          </div>

          {/* Keyring & Tools Inventory Row (#15, #36, #40) */}
          <div className="mt-2 pt-2 border-t border-stone-800 flex items-center gap-2 text-[10px] font-mono text-stone-300 flex-wrap">
            {stats.hasShedKey && <span className="px-1.5 py-0.5 bg-amber-950 border border-amber-700/60 rounded flex items-center gap-1"><Key className="w-2.5 h-2.5 text-amber-400" /> Shed Key</span>}
            {stats.hasEstateKey && <span className="px-1.5 py-0.5 bg-amber-950 border border-amber-700/60 rounded flex items-center gap-1"><Key className="w-2.5 h-2.5 text-amber-400" /> Estate Key</span>}
            {stats.hasBoltCutters && <span className="px-1.5 py-0.5 bg-red-950 border border-red-700/60 rounded flex items-center gap-1">Bolt Cutters</span>}
            {stats.cameraFlashBulbs > 0 && <span className="px-1.5 py-0.5 bg-stone-900 border border-stone-700 rounded flex items-center gap-1"><Camera className="w-2.5 h-2.5 text-cyan-300" /> {stats.cameraFlashBulbs} Flashes [Q]</span>}
            {stats.throwableBottles > 0 && <span className="px-1.5 py-0.5 bg-emerald-950 border border-emerald-700/60 rounded flex items-center gap-1">{stats.throwableBottles} Bottles [T]</span>}
            {stats.bandagesCount > 0 && <span className="px-1.5 py-0.5 bg-stone-900 border border-stone-700 rounded text-red-200">Bandages: {stats.bandagesCount}</span>}
            {stats.vhsTapesCollected > 0 && <span className="px-1.5 py-0.5 bg-amber-950 border border-amber-700 rounded flex items-center gap-1"><Film className="w-2.5 h-2.5 text-amber-300" /> VHS #{stats.vhsTapesCollected}</span>}
            {stats.isZippoOn && <span className="px-1.5 py-0.5 bg-amber-600/30 border border-amber-500 rounded text-amber-300">Zippo Lit [L]</span>}
          </div>
        </div>

        {/* Top Right: Analog VU Decibel Noise Meter (#48) & Toolbar */}
        <div className="flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            <button
              onClick={onToggleMute}
              className="p-2 bg-black/80 border border-stone-800 text-stone-300 hover:text-white rounded text-xs transition-colors"
              title="Audio Mute Toggle"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5 text-red-400" /> : <Volume2 className="w-3.5 h-3.5 text-amber-400" />}
            </button>
            <button
              onClick={onOpenRojoHub}
              className="px-3 py-1.5 bg-black/85 hover:bg-stone-900 border border-amber-600/60 text-amber-200 rounded text-xs font-mono font-medium transition-colors flex items-center gap-1.5 shadow-lg"
            >
              <BookOpen className="w-3.5 h-3.5 text-amber-400" />
              <span>Rojo Hub</span>
            </button>
          </div>

          {/* Analog VU Needle Decibel Gauge (#48) */}
          <div className="bg-black/90 border border-amber-950 rounded p-2 shadow-2xl flex flex-col items-center w-36">
            <div className="text-[9px] font-mono tracking-widest text-stone-400 uppercase flex items-center gap-1">
              <Activity className="w-2.5 h-2.5 text-amber-400" />
              <span>DECIBEL VU METER</span>
            </div>
            {/* Curved Gauge Arc */}
            <div className="relative w-28 h-10 mt-1 flex items-center justify-center overflow-hidden">
              <div className="absolute inset-0 border-t-2 border-stone-700 rounded-t-full" />
              {/* Needle pivot */}
              <div
                className="w-0.5 h-9 bg-red-500 origin-bottom transition-transform duration-75"
                style={{ transform: `rotate(${needleAngle}deg)` }}
              />
              <div className="absolute bottom-0 w-2 h-2 rounded-full bg-amber-400" />
            </div>
            <div className="flex justify-between w-full text-[8px] font-mono text-stone-400 px-1 mt-0.5">
              <span className="text-emerald-400">SILENT</span>
              <span className="text-amber-400">MODERATE</span>
              <span className="text-red-400 font-bold">DANGER</span>
            </div>
          </div>

          {/* Dynamic Heart Rate BPM & Proximity Radar Monitor */}
          <div
            className={`${heartTier.bg} border ${heartTier.border} rounded p-2 shadow-2xl flex flex-col w-36 transition-colors duration-200 ${heartShakeClass}`}
          >
            <div className="flex items-center justify-between text-[9px] font-mono tracking-widest text-stone-400 uppercase">
              <span className="flex items-center gap-1">
                <Heart
                  className={`w-3 h-3 animate-heart-beat ${
                    bpm >= 140 ? 'text-red-500 fill-red-500/40' : bpm >= 105 ? 'text-amber-400 fill-amber-400/30' : 'text-emerald-400'
                  }`}
                  style={{ '--beat-duration': beatDuration } as React.CSSProperties}
                />
                <span>HEART RATE</span>
              </span>
              <span className={`font-bold ${heartTier.text}`}>{heartTier.label}</span>
            </div>

            <div className="flex items-baseline justify-between mt-1">
              <div className="flex items-baseline gap-1">
                <span className={`text-lg font-mono font-black tabular-nums leading-none ${heartTier.text}`}>
                  {bpm}
                </span>
                <span className="text-[9px] font-mono text-stone-400">BPM</span>
              </div>
              {/* Retro 1970s ECG Trace */}
              <svg viewBox="0 0 64 20" className="w-14 h-4 overflow-visible">
                <polyline
                  fill="none"
                  stroke={bpm >= 140 ? '#ef4444' : bpm >= 105 ? '#f59e0b' : '#34d399'}
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points="0,10 14,10 18,7 22,12 26,2 30,18 34,9 39,10 64,10"
                />
              </svg>
            </div>

            {/* Proximity Radar Signal Strip */}
            <div className="mt-1.5 pt-1.5 border-t border-stone-800/90 flex items-center justify-between text-[8px] font-mono">
              <span className="flex items-center gap-1 text-stone-400">
                <Radio className={`w-2.5 h-2.5 ${radarSignalBars > 0 ? 'text-red-400' : 'text-stone-600'}`} />
                <span className={radarSignalBars >= 3 ? 'text-red-400 font-bold' : radarSignalBars > 0 ? 'text-amber-300' : 'text-stone-500'}>
                  {radarSignalBars >= 3 ? 'RADAR: DANGER' : radarSignalBars > 0 ? 'RADAR: NEAR' : 'RADAR: CLEAR'}
                </span>
              </span>
              <div className="flex items-end gap-0.5 h-2.5">
                {[1, 2, 3, 4].map((bar) => (
                  <span
                    key={bar}
                    className={`w-1 rounded-xs transition-colors ${
                      bar <= radarSignalBars
                        ? bar >= 3
                          ? 'bg-red-500'
                          : 'bg-amber-400'
                        : 'bg-stone-800'
                    }`}
                    style={{ height: `${bar * 25}%` }}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Center Screen: Reticle & Interactive Tooltips / Peek Slit */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        {stats.isHiding ? (
          <div className="flex flex-col items-center gap-2">
            <div className="px-5 py-2.5 bg-black/95 border border-cyan-800/80 rounded text-stone-100 text-xs font-mono tracking-wider text-center shadow-2xl">
              <div className="font-bold flex items-center justify-center gap-2 text-cyan-200">
                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                <span>
                  {stats.hidingStyle === 'slide-under'
                    ? `SLID UNDER ${(stats.hidingFurnitureName || 'FURNITURE').toUpperCase()}`
                    : `SQUEEZED INSIDE ${(stats.hidingFurnitureName || 'FURNITURE').toUpperCase()}`}
                </span>
              </div>
              <div className="text-[10px] text-stone-400 mt-1">
                MOVE MOUSE TO PEEK · HOLD [SPACE] TO HOLD BREATH · PRESS [E] TO EXIT
              </div>
            </div>
          </div>
        ) : stats.inCrawlspace ? (
          <div className="flex flex-col items-center gap-2">
            <div className="px-4 py-1.5 bg-amber-950/90 border border-amber-600/70 rounded text-amber-200 text-[11px] font-mono tracking-widest text-center shadow-xl">
              <span>CRAWLSPACE TUNNEL · FORCED CROUCH ACTIVE</span>
            </div>
            {targetHideInfo ? (
              <div className="mt-2 px-4 py-2 bg-black/95 border border-cyan-500/70 rounded text-cyan-100 text-xs font-mono shadow-2xl flex items-center gap-3">
                <span className="px-2 py-0.5 bg-cyan-950 border border-cyan-600/70 text-cyan-300 rounded text-[11px] font-bold">
                  [E]
                </span>
                <div className="text-left">
                  <div className="font-bold flex items-center gap-1.5 text-cyan-200">
                    {targetHideInfo.hideStyle === 'slide-under' ? (
                      <ArrowDownToLine className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <DoorClosed className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>
                      {targetHideInfo.hideStyle === 'slide-under' ? 'Slide Under' : 'Squeeze Into'}{' '}
                      {targetHideInfo.name}
                    </span>
                  </div>
                  <div className="text-[10px] text-stone-400">Hiding Spot · Evades Stalker sight</div>
                </div>
              </div>
            ) : promptText ? (
              <div className="mt-2 px-3.5 py-1.5 bg-black/90 border border-amber-500/60 rounded text-amber-100 text-xs font-mono tracking-wide shadow-2xl flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 rounded text-[10px] font-bold">[E]</span>
                <span>{promptText}</span>
              </div>
            ) : null}
          </div>
        ) : (
          <>
            <div
              className={`w-1.5 h-1.5 rounded-full transition-transform ${
                targetHideInfo ? 'bg-cyan-400 scale-150' : 'bg-white/60'
              }`}
            />
            {targetHideInfo ? (
              <div className="mt-3 px-4 py-2 bg-black/95 border border-cyan-500/75 rounded text-cyan-100 text-xs font-mono shadow-2xl flex items-center gap-3">
                <span className="px-2 py-0.5 bg-cyan-950 border border-cyan-600/70 text-cyan-300 rounded text-[11px] font-bold">
                  [E]
                </span>
                <div className="text-left">
                  <div className="font-bold flex items-center gap-1.5 text-cyan-200">
                    {targetHideInfo.hideStyle === 'slide-under' ? (
                      <ArrowDownToLine className="w-3.5 h-3.5 text-cyan-400" />
                    ) : (
                      <DoorClosed className="w-3.5 h-3.5 text-cyan-400" />
                    )}
                    <span>
                      {targetHideInfo.hideStyle === 'slide-under' ? 'Slide Under' : 'Squeeze Into'}{' '}
                      {targetHideInfo.name}
                    </span>
                  </div>
                  <div className="text-[10px] text-stone-400">
                    Interactable Hiding Spot · Press [E] to conceal yourself
                  </div>
                </div>
              </div>
            ) : promptText ? (
              <div className="mt-3 px-3.5 py-1.5 bg-black/90 border border-amber-500/60 rounded text-amber-100 text-xs font-mono tracking-wide shadow-2xl flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 rounded text-[10px] font-bold">[E]</span>
                <span>{promptText}</span>
              </div>
            ) : null}
          </>
        )}

        {/* Oxygen Meter during Breath-Holding (#31) */}
        {stats.isHoldingBreath && (
          <div className="mt-4 flex flex-col items-center bg-black/85 border border-cyan-800/80 px-4 py-1.5 rounded shadow-xl">
            <div className="text-[10px] font-mono text-cyan-300 flex items-center gap-1.5 uppercase tracking-wider">
              <Wind className="w-3 h-3 text-cyan-400 animate-pulse" />
              <span>Holding Breath · Oxygen: {oxygenPct}%</span>
            </div>
            <div className="w-32 h-1 bg-stone-900 rounded-full mt-1 overflow-hidden border border-cyan-700/50">
              <div
                className={`h-full transition-all duration-75 ${oxygenPct > 30 ? 'bg-cyan-400' : 'bg-red-500'}`}
                style={{ width: `${oxygenPct}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Perimeter Status Clusters */}
      <div className="relative z-10 flex items-end justify-between">
        {/* Left Cluster: Lantern Battery, Power State & Dynamo Crank */}
        <div className="bg-black/85 border border-stone-800/90 rounded p-3 min-w-[215px] shadow-2xl">
          <div className="flex items-center justify-between text-xs font-mono text-stone-300 mb-1">
            <div className="flex items-center gap-1.5">
              <Flashlight
                className={`w-3.5 h-3.5 ${
                  stats.flashlightPowerState === 'Depleted'
                    ? 'text-red-500'
                    : stats.isFlashlightOn
                    ? stats.flashlightPowerState === 'Critical'
                      ? 'text-red-400 animate-pulse'
                      : 'text-amber-400 animate-pulse'
                    : 'text-stone-500'
                }`}
              />
              <span className="text-[11px]">[F] Lantern</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span
                className={`text-[9px] uppercase font-bold tracking-wider px-1 py-0.2 rounded ${
                  stats.flashlightPowerState === 'Depleted'
                    ? 'bg-red-950 text-red-400 border border-red-800'
                    : stats.flashlightPowerState === 'Critical'
                    ? 'bg-red-950/70 text-red-300 animate-pulse'
                    : stats.flashlightPowerState === 'Dimming'
                    ? 'text-amber-400'
                    : 'text-emerald-400'
                }`}
              >
                {stats.flashlightPowerState}
              </span>
              <span
                className={`tabular-nums font-bold ${
                  batteryPct <= 0 ? 'text-red-500' : batteryPct < 22 ? 'text-red-400' : 'text-amber-300'
                }`}
              >
                {batteryPct}%
              </span>
            </div>
          </div>

          <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden border border-stone-700/60">
            <div
              className={`h-full transition-all duration-300 ${
                batteryPct > 55 ? 'bg-amber-400' : batteryPct > 22 ? 'bg-amber-600' : 'bg-red-500'
              }`}
              style={{ width: `${Math.min(100, batteryPct)}%` }}
            />
          </div>

          <div className="mt-2 text-[10px] font-mono text-stone-400 flex items-center justify-between">
            <span>[Hold R] Reserve (30%)</span>
            <span className="text-amber-300/90">Cells: {stats.batteriesCollected}</span>
          </div>

          {stats.flaresCount > 0 && (
            <div className="mt-2 pt-2 border-t border-stone-800 flex items-center justify-between text-xs font-mono text-red-300">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                <span className="text-[11px]">[G] Stun Flare</span>
              </div>
              <span className="font-bold">{stats.flaresCount}x</span>
            </div>
          )}
        </div>

        {/* Center Bottom: Crouch Stealth & Sanity Indicator */}
        <div className="flex flex-col items-center gap-2">
          <div
            className={`px-3.5 py-1 rounded text-[11px] font-mono tracking-wider border transition-all ${
              isCrouching
                ? 'bg-emerald-950/90 border-emerald-500/80 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                : 'bg-black/60 border-stone-800 text-stone-500'
            }`}
          >
            {isCrouching ? '[C] CROUCHING — SILENT STEP' : '[C / Ctrl] Crouch Stealth'}
          </div>

          <div className="bg-black/75 border border-stone-800/90 rounded-full px-4 py-1.5 text-xs font-mono text-stone-400 flex items-center gap-3">
            <div className="flex items-center gap-1.5">
              <Shield className={`w-3.5 h-3.5 ${sanityPct < 40 ? 'text-red-400 animate-pulse' : 'text-stone-400'}`} />
              <span className="text-[11px]">Sanity</span>
              <span className={`tabular-nums font-bold ${sanityPct < 30 ? 'text-red-400' : sanityPct < 60 ? 'text-amber-300' : 'text-stone-200'}`}>{sanityPct}%</span>
              <span className={`text-[9px] uppercase font-bold ${sanityPct < 30 ? 'text-red-400' : sanityPct < 60 ? 'text-amber-400' : 'text-emerald-400/80'}`}>
                {sanityPct < 30 ? 'DELIRIUM' : sanityPct < 60 ? 'FRACTURED' : sanityPct < 82 ? 'UNEASY' : 'LUCID'}
              </span>
            </div>
            {stats.laudanumVials > 0 && (
              <>
                <span>·</span>
                <span className="text-purple-300 font-semibold">[H] Laudanum x{stats.laudanumVials}</span>
              </>
            )}
            {stats.isWounded && (
              <>
                <span>·</span>
                <span className="text-red-400 font-bold animate-pulse">WOUNDED (Dripping Blood)</span>
              </>
            )}
            {stats.isSolo && (
              <>
                <span>·</span>
                <span className={stats.adrenalineUsed ? 'text-stone-500 line-through' : 'text-amber-300 font-semibold'}>
                  Adrenaline: {stats.adrenalineUsed ? 'Used' : 'Ready'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Cluster: Stamina & Tactical Actions */}
        <div className="bg-black/85 border border-stone-800/90 rounded p-3 min-w-[185px] shadow-2xl">
          <div className="flex items-center justify-between text-xs font-mono text-stone-300 mb-1.5">
            <div className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[11px]">[Shift] Stamina</span>
            </div>
            <span className="tabular-nums font-bold text-cyan-300">{staminaPct}%</span>
          </div>

          <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden border border-stone-700/60">
            <div
              className="h-full bg-cyan-400 transition-all duration-150"
              style={{ width: `${staminaPct}%` }}
            />
          </div>

          <div className="mt-2 text-[10px] font-mono text-stone-400 flex items-center justify-between">
            <span>[Hold Space] Hold Breath</span>
            <span>[V] Walkie Ping</span>
          </div>
        </div>
      </div>
    </div>
  );
};
