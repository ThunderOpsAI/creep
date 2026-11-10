import React from 'react';
import { GameStats, LevelAct } from '../game/systems/GameState';
import { Volume2, VolumeX, Flashlight, Shield, Zap, BookOpen, Flame, Eye } from 'lucide-react';

interface HorrorHUDProps {
  stats: GameStats;
  currentAct: LevelAct;
  promptText: string | null;
  isMuted: boolean;
  isCrouching?: boolean;
  onToggleMute: () => void;
  onOpenRojoHub: () => void;
}

export const HorrorHUD: React.FC<HorrorHUDProps> = ({
  stats,
  currentAct,
  promptText,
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
            [Click Screen] Lock Mouse · [WASD] Move · [Shift] Sprint · [C] Crouch · [E] Interact
          </div>
          <div className="text-amber-300/90 font-medium">
            Step onto the Blue Pod (Co-op 1-4) or Red Pod (Solo Challenge) to start
          </div>
        </div>
      </div>
    );
  }

  // Active Horror Gameplay HUD
  const batteryPct = Math.round(stats.battery);
  const staminaPct = Math.round(stats.stamina);
  const sanityPct = Math.round(stats.sanity);

  return (
    <div className="absolute inset-0 pointer-events-none z-20 flex flex-col justify-between p-6 select-none">
      {/* 1970s CRT Scanline Overlay */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.05] bg-[linear-gradient(rgba(255,255,255,0)_50%,rgba(0,0,0,0.6)_50%)] bg-[length:100%_4px]" />

      {/* Top Bar: Objective & System Controls */}
      <div className="relative z-10 flex items-start justify-between">
        {/* Objective Cluster */}
        <div className="bg-black/80 border border-amber-900/50 rounded px-4 py-2.5 max-w-md shadow-2xl backdrop-blur-xs">
          <div className="text-[10px] uppercase font-mono tracking-wider text-amber-500/90 flex items-center gap-2">
            <span>{currentAct === 'Act1_Appalachian' ? 'Act I · 1970s Appalachian Estate' : 'Act II · Subterranean Gothic Crypt'}</span>
            <span>·</span>
            <span className="font-bold">{stats.isSolo ? 'SOLO RUN' : 'CO-OP SURVIVAL'}</span>
          </div>

          <div className="text-xs font-serif text-stone-200 mt-1 leading-snug">
            {currentAct === 'Act1_Appalachian' ? (
              <div>
                {!stats.isGeneratorRestored ? (
                  <span>Collect 30A Fuses and restore Master Breaker ({stats.fusesCollected}/{stats.fusesRequired})</span>
                ) : !stats.isPadlockUnlocked ? (
                  <span className="text-amber-200 font-mono">Current active! Enter 4-digit code on cellar padlock</span>
                ) : (
                  <span className="text-amber-300 font-bold">Cellar unsealed! Open heavy hatch to descend into crypt.</span>
                )}
              </div>
            ) : (
              <div>
                {!stats.isGateUnlocked ? (
                  <span>Shatter Occult Blood Seals to open Iron Portcullis ({stats.sealsBroken}/{stats.sealsRequired})</span>
                ) : (
                  <span className="text-cyan-300 font-bold">Portcullis raised! Escape at the Consecrated Altar.</span>
                )}
              </div>
            )}
          </div>

          {stats.isSolo && (
            <div className="mt-2 pt-2 border-t border-stone-800 flex items-center gap-3 text-[11px] font-mono text-stone-400">
              <span className={stats.soloChallenges.ironLungsFailed ? 'text-red-400 line-through' : 'text-emerald-400 font-semibold'}>
                Iron Lungs {stats.soloChallenges.ironLungsFailed ? '(Failed)' : '(Active)'}
              </span>
              <span>·</span>
              <span className={stats.soloChallenges.blackoutUsedBattery > 30 ? 'text-red-400 line-through' : 'text-emerald-400 font-semibold'}>
                Blackout ({Math.round(stats.soloChallenges.blackoutUsedBattery)}%/30%)
              </span>
            </div>
          )}
        </div>

        {/* Quick Toolbar */}
        <div className="flex items-center gap-2 pointer-events-auto">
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
      </div>

      {/* Center Screen Reticle & Interaction Tooltip */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        {stats.isHiding ? (
          <div className="flex flex-col items-center gap-2">
            <div className="px-5 py-2.5 bg-black/95 border border-amber-800/80 rounded text-amber-200 text-xs font-mono tracking-widest text-center shadow-2xl">
              <div className="font-bold flex items-center justify-center gap-2">
                <Eye className="w-3.5 h-3.5 text-amber-400" />
                <span>WARDROBE PEEK SLIT ACTIVE</span>
              </div>
              <div className="text-[10px] text-stone-400 mt-1">HOLD BREATH · PRESS [E] TO EXIT</div>
            </div>
          </div>
        ) : (
          <>
            <div className="w-1.5 h-1.5 bg-white/60 rounded-full" />
            {promptText && (
              <div className="mt-3 px-3.5 py-1.5 bg-black/90 border border-amber-500/60 rounded text-amber-100 text-xs font-mono tracking-wide shadow-2xl flex items-center gap-2">
                <span className="px-1.5 py-0.5 bg-amber-950 text-amber-300 rounded text-[10px] font-bold">[E]</span>
                <span>{promptText}</span>
              </div>
            )}
          </>
        )}
      </div>

      {/* Perimeter Status Clusters (Low-Occlusion Design) */}
      <div className="relative z-10 flex items-end justify-between">
        {/* Left Cluster: Battery & Stun Flares */}
        <div className="bg-black/80 border border-stone-800/90 rounded p-3 min-w-[175px] shadow-2xl backdrop-blur-xs">
          <div className="flex items-center justify-between text-xs font-mono text-stone-300 mb-1.5">
            <div className="flex items-center gap-1.5">
              <Flashlight className={`w-3.5 h-3.5 ${stats.isFlashlightOn ? 'text-amber-400 animate-pulse' : 'text-stone-500'}`} />
              <span className="text-[11px]">[F] Lantern</span>
            </div>
            <span className="tabular-nums font-bold text-amber-300">{batteryPct}%</span>
          </div>

          <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden border border-stone-700/60">
            <div
              className={`h-full transition-all duration-300 ${
                batteryPct > 40 ? 'bg-amber-400' : batteryPct > 15 ? 'bg-amber-600' : 'bg-red-500'
              }`}
              style={{ width: `${batteryPct}%` }}
            />
          </div>

          {stats.flaresCount > 0 && (
            <div className="mt-2.5 pt-2 border-t border-stone-800 flex items-center justify-between text-xs font-mono text-red-300">
              <div className="flex items-center gap-1.5">
                <Flame className="w-3.5 h-3.5 text-red-500 animate-pulse" />
                <span className="text-[11px]">[G] Stun Flare</span>
              </div>
              <span className="font-bold">{stats.flaresCount}x</span>
            </div>
          )}
        </div>

        {/* Center Bottom: Crouch Stealth Indicator & Sanity Pulse */}
        <div className="flex flex-col items-center gap-2">
          {/* Crouch indicator badge */}
          <div
            className={`px-3 py-1 rounded text-[11px] font-mono tracking-wider border transition-all ${
              isCrouching
                ? 'bg-emerald-950/90 border-emerald-500/80 text-emerald-200 shadow-[0_0_15px_rgba(16,185,129,0.25)]'
                : 'bg-black/60 border-stone-800 text-stone-500'
            }`}
          >
            {isCrouching ? '[C] CROUCHING — SILENT STEP' : '[C / Ctrl] Crouch Stealth'}
          </div>

          <div className="bg-black/70 border border-stone-800/90 rounded-full px-4 py-1.5 text-xs font-mono text-stone-400 flex items-center gap-3 backdrop-blur-xs">
            <div className="flex items-center gap-1.5">
              <Shield className={`w-3.5 h-3.5 ${sanityPct < 40 ? 'text-red-400 animate-pulse' : 'text-stone-400'}`} />
              <span className="text-[11px]">Sanity</span>
              <span className={`tabular-nums font-bold ${sanityPct < 30 ? 'text-red-400' : 'text-stone-200'}`}>{sanityPct}%</span>
            </div>
            {stats.isSolo && (
              <>
                <span>·</span>
                <span className={stats.adrenalineUsed ? 'text-stone-500 line-through' : 'text-amber-300 font-semibold'}>
                  Adrenaline: {stats.adrenalineUsed ? 'Depleted' : 'Ready'}
                </span>
              </>
            )}
          </div>
        </div>

        {/* Right Cluster: Stamina & Sprint */}
        <div className="bg-black/80 border border-stone-800/90 rounded p-3 min-w-[175px] shadow-2xl backdrop-blur-xs">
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
        </div>
      </div>
    </div>
  );
};
