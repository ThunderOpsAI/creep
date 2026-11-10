import React from 'react';
import { Award, RotateCcw, BookOpen, CheckCircle } from 'lucide-react';
import { GameStats } from '../game/systems/GameState';

interface VictoryModalProps {
  stats: GameStats;
  onRestart: () => void;
  onOpenRojoHub: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({ stats, onRestart, onOpenRojoHub }) => {
  const isIronLungsPassed = stats.isSolo && !stats.soloChallenges.ironLungsFailed;
  const isBlackoutPassed = stats.isSolo && stats.soloChallenges.blackoutUsedBattery < 30;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 animate-in fade-in duration-300">
      <div className="max-w-lg w-full bg-[#121614] border-2 border-emerald-900/80 rounded-xl p-8 text-center shadow-2xl">
        <div className="w-16 h-16 mx-auto rounded-full bg-emerald-950/50 border border-emerald-700/60 flex items-center justify-center text-emerald-400 mb-6">
          <Award className="w-8 h-8" />
        </div>

        <h2 className="text-3xl font-serif font-black tracking-widest uppercase text-emerald-400 mb-2">
          SURVIVED THE DESCENT
        </h2>
        <p className="text-stone-300 text-sm font-serif leading-relaxed mb-6">
          You shattered the final occult seal and emerged through the mountain fissures as dawn broke over the Appalachian pines.
        </p>

        {/* Challenge Badges for Solo Runs */}
        {stats.isSolo && (
          <div className="mb-6 p-4 bg-black/60 border border-emerald-900/60 rounded text-left space-y-2">
            <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-500 font-bold">
              Lone Survivor Challenges
            </span>
            <div className="flex items-center justify-between text-xs font-mono">
              <span className={isIronLungsPassed ? 'text-emerald-300' : 'text-stone-500 line-through'}>
                Iron Lungs (Never Hid in Wardrobes)
              </span>
              <span className={isIronLungsPassed ? 'text-emerald-400 font-bold' : 'text-stone-600'}>
                {isIronLungsPassed ? '+1.5x Multiplier [UNLOCKED]' : 'FAILED'}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs font-mono">
              <span className={isBlackoutPassed ? 'text-emerald-300' : 'text-stone-500 line-through'}>
                Blackout (&lt;30% Battery Consumed)
              </span>
              <span className={isBlackoutPassed ? 'text-emerald-400 font-bold' : 'text-stone-600'}>
                {isBlackoutPassed ? '+1.75x Multiplier [UNLOCKED]' : 'FAILED'}
              </span>
            </div>
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={onRestart}
            className="flex-1 py-3 px-4 bg-emerald-950 hover:bg-emerald-900 border border-emerald-700 text-emerald-100 font-serif font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Return to Safe House</span>
          </button>
          <button
            onClick={onOpenRojoHub}
            className="py-3 px-4 bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-mono text-xs rounded transition-colors flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Rojo Architecture</span>
          </button>
        </div>
      </div>
    </div>
  );
};
