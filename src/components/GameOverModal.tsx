import React from 'react';
import { Skull, RotateCcw, BookOpen } from 'lucide-react';
import { GameStats } from '../game/systems/GameState';

interface GameOverModalProps {
  stats: GameStats;
  onRestart: () => void;
  onOpenRojoHub: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ stats, onRestart, onOpenRojoHub }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 animate-in fade-in duration-300">
      <div className="max-w-md w-full bg-[#181111] border-2 border-red-950/80 rounded-xl p-8 text-center shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-full bg-red-950/50 border border-red-700/60 flex items-center justify-center text-red-500 mb-6">
          <Skull className="w-8 h-8" />
        </div>

        <h2 className="text-3xl font-serif font-black tracking-widest uppercase text-red-500 mb-2">
          TAKEN BY THE STALKER
        </h2>
        <p className="text-stone-400 text-sm font-serif leading-relaxed mb-6">
          The dragging footsteps stopped. Your screams were swallowed by the mountain rain and rotting timber.
        </p>

        {/* Stats Rundown */}
        <div className="bg-black/60 border border-red-950/60 rounded p-4 text-xs font-mono text-stone-300 space-y-2 mb-8">
          <div className="flex justify-between">
            <span className="text-stone-500">Mode</span>
            <span className="text-stone-200">{stats.isSolo ? 'Solo Challenge' : 'Co-op Survival'}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Fuses Restored</span>
            <span className="text-amber-400">{stats.fusesCollected} / {stats.fusesRequired}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Ritual Seals Broken</span>
            <span className="text-red-400">{stats.sealsBroken} / {stats.sealsRequired}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-stone-500">Battery Consumed</span>
            <span className="text-cyan-400">{Math.round(stats.soloChallenges.blackoutUsedBattery)}%</span>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            onClick={onRestart}
            className="flex-1 py-3 px-4 bg-red-950 hover:bg-red-900 border border-red-700 text-red-100 font-serif font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again</span>
          </button>
          <button
            onClick={onOpenRojoHub}
            className="py-3 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs rounded transition-colors flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Rojo Code</span>
          </button>
        </div>
      </div>
    </div>
  );
};
