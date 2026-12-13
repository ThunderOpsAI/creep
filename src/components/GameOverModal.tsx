import React from 'react';
import { Skull, RotateCcw, BookOpen } from 'lucide-react';
import { GameStats } from '../game/systems/GameState';
import { RunReplayMap } from './RunReplayMap';

interface GameOverModalProps {
  stats: GameStats;
  onRestart: () => void;
  onOpenRojoHub: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({ stats, onRestart, onOpenRojoHub }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 overflow-y-auto animate-in fade-in duration-300">
      <div className="max-w-xl w-full bg-[#f4ebd0] text-[#1c1917] border-4 border-[#3c2a1e] rounded p-6 shadow-2xl font-serif my-8">
        {/* Newspaper Masthead (#47) */}
        <div className="border-b-4 border-[#1c1917] pb-3 text-center">
          <div className="flex justify-between items-center text-[10px] font-mono uppercase tracking-widest text-stone-600 border-b border-stone-400 pb-1 mb-2">
            <span>VOL. XLII NO. 312</span>
            <span>HARLAN COUNTY, KENTUCKY · MONDAY, NOVEMBER 11, 1974</span>
            <span>FINAL EXTRA · 15¢</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight uppercase font-serif leading-none">
            HARLAN COUNTY GAZETTE
          </h1>
        </div>

        {/* Banner Headline */}
        <div className="my-4 text-center border-b-2 border-stone-400 pb-3">
          <h2 className="text-2xl sm:text-3xl font-black uppercase leading-tight tracking-tight text-red-950">
            BLOOD ON THE TIMBERS: SEARCH PARTY DISCOVERS SHATTERED LANTERN AT BLACKWOOD ESTATE
          </h2>
          <p className="text-sm italic text-stone-800 mt-1">
            Investigators Fear Missing Specialist Taken by the Appalachian Masked Stalker
          </p>
        </div>

        {/* Newspaper Report */}
        <div className="text-xs leading-relaxed text-stone-800 mb-6">
          <p className="first-letter:text-3xl first-letter:font-bold first-letter:float-left first-letter:mr-1">
            HARLAN COUNTY — County Coroner and State Police search units combing the damp hollows near Blackwood Estate confirmed the recovery of an abandoned brass lantern and blood-stained floorboard fragments near an open wall crawl space.
          </p>
          <p className="mt-2">
            "The victim attempted to take shelter within the between-the-wall studs," remarked Sheriff J. Calloway. "Dragging gouges suggest the perpetrator reached into the opening with an iron hook."
          </p>

          <div className="mt-4 p-3 bg-stone-300/60 border border-stone-400 rounded font-mono text-[11px] space-y-1">
            <div className="font-bold border-b border-stone-400 pb-1 text-stone-900">
              CORONER'S EVIDENCE LOG:
            </div>
            <div className="flex justify-between">
              <span>CAUSE OF DEMISE:</span>
              <span className="font-bold text-red-900">Taken by the Stalker</span>
            </div>
            <div className="flex justify-between">
              <span>FUSES RESTORED:</span>
              <span>{stats.fusesCollected} / {stats.fusesRequired}</span>
            </div>
            <div className="flex justify-between">
              <span>CRAWL SPACE ESCAPES:</span>
              <span>{stats.runStats.crawlspaceEscapes}</span>
            </div>
            <div className="flex justify-between">
              <span>OFFICIAL SURVIVAL RANK:</span>
              <span className="font-bold text-red-800">GRADE {stats.runStats.finalRank || 'F'}</span>
            </div>
          </div>
        </div>

        {/* #113 Interactive 5-Floor Run Timeline & Heatmap Replay */}
        <div className="mb-5">
          <RunReplayMap timeline={stats.runTimeline} />
        </div>

        {/* Buttons */}
        <div className="flex gap-3 font-mono text-xs">
          <button
            onClick={onRestart}
            className="flex-1 py-3 px-4 bg-[#2b1f17] hover:bg-[#1a120c] text-red-100 font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Try Again (Return to Safe House)</span>
          </button>
          <button
            onClick={onOpenRojoHub}
            className="py-3 px-4 bg-stone-300 hover:bg-stone-400 text-stone-900 border border-stone-500 rounded transition-colors flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>Rojo Architecture</span>
          </button>
        </div>
      </div>
    </div>
  );
};
