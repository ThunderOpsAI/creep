import React from 'react';
import { RotateCcw, BookOpen, Star, Sparkles } from 'lucide-react';
import { GameStats } from '../game/systems/GameState';
import { DossierStore } from '../game/systems/SettingsStore';
import { RunReplayMap } from './RunReplayMap';

interface VictoryModalProps {
  stats: GameStats;
  onRestart: () => void;
  onOpenRojoHub: () => void;
}

export const VictoryModal: React.FC<VictoryModalProps> = ({ stats, onRestart, onOpenRojoHub }) => {
  const rank = stats.runStats.finalRank || 'A';
  const dossier = DossierStore.load();
  const stealthRating =
    stats.runStats.damageTaken === 0 && stats.runStats.timesSpotted === 0
      ? 'GHOST'
      : stats.runStats.damageTaken < 30
      ? 'SHADOW'
      : 'SURVIVOR';
  const sideCompleted = (stats.activeQuests || []).filter((q) => q.optional && q.completed).length;
  const floorTimes = stats.runStats.floorTimes || { B1: 0, GF: 0, F1: 0, F2: 0, F3: 0 };
  const hasBlueLanternUnlock =
    stats.lanternSkinUnlocked || Boolean(dossier?.unlockedSkins.includes('Consecrated Blue Lantern'));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 overflow-y-auto animate-in fade-in duration-300">
      <div className="max-w-2xl w-full bg-[#f4ebd0] text-[#1c1917] border-4 border-[#3c2a1e] rounded p-6 shadow-2xl font-serif my-8">
        {/* Newspaper Masthead */}
        <div className="border-b-4 border-[#1c1917] pb-3 text-center">
          <div className="flex justify-between items-center text-[10px] font-mono uppercase tracking-widest text-stone-600 border-b border-stone-400 pb-1 mb-2">
            <span>VOL. XLII NO. 312</span>
            <span>HARLAN COUNTY, KENTUCKY · MONDAY, NOVEMBER 11, 1974</span>
            <span>SEED #{stats.runSeed}</span>
          </div>
          <h1 className="text-4xl sm:text-5xl font-black tracking-tight uppercase font-serif leading-none">
            HARLAN COUNTY GAZETTE
          </h1>
          <p className="text-xs italic text-stone-700 mt-1">
            "Serving Appalachian Coal Mining Communities and the Cumberland Gap Since 1932"
          </p>
        </div>

        {/* Banner Headline */}
        <div className="my-4 text-center border-b-2 border-stone-400 pb-3">
          <h2 className="text-2xl sm:text-3xl font-black uppercase leading-tight tracking-tight">
            SURVIVOR RECOUNTS APPALACHIAN HORROR: "SOMETHING IS DRAGGING IN THE WALLS"
          </h2>
          <p className="text-sm italic text-stone-800 mt-1">
            Local Investigator Escapes Blackwood Hollow Estate, Subterranean Crypts &amp; Abyssal Coal Mines Alive
          </p>
        </div>

        {/* Two-Column Newspaper Article Body */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs leading-relaxed text-stone-800 mb-5">
          <div>
            <p className="first-letter:text-3xl first-letter:font-bold first-letter:float-left first-letter:mr-1">
              BLACKWOOD HOLLOW — Authorities confirmed early this morning that an investigator dispatched into the long-abandoned Blackwood mountain estate has emerged alive after enduring an unfathomable trial beneath the timbers.
            </p>
            <p className="mt-2">
              According to field records, the survivor utilized cramped foundation trenches and wall-stud crawl spaces to evade an 8-foot-tall porcelain-masked prowler that has haunted local folklore for fifty years.
            </p>
            {/* Floor-by-Floor Dwell Breakdown (#56) */}
            <div className="mt-3 p-2.5 bg-[#e9dec0] border border-stone-400 rounded font-mono text-[10px]">
              <div className="font-bold uppercase tracking-wider text-stone-900 mb-1">
                ESTATE FLOOR DWELL TIMES
              </div>
              <div className="grid grid-cols-5 gap-1 text-center">
                {(['B1', 'GF', 'F1', 'F2', 'F3'] as const).map((fl) => (
                  <div key={fl} className="bg-[#f4ebd0] border border-stone-300 rounded py-1">
                    <div className="font-bold text-stone-700">{fl}</div>
                    <div className="tabular-nums text-stone-900">{Math.round(floorTimes[fl] || 0)}s</div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="border-l border-stone-300 pl-4">
            <h3 className="font-bold uppercase tracking-wider text-stone-900 border-b border-stone-300 pb-1 mb-1.5 font-mono text-[11px]">
              OFFICIAL INVESTIGATION DOSSIER
            </h3>
            <ul className="space-y-1 font-mono text-[11px]">
              <li className="flex justify-between">
                <span>INVESTIGATOR RANK:</span>
                <span className="font-bold text-base text-emerald-800 flex items-center gap-1">
                  <Star className="w-4 h-4 fill-emerald-700" /> GRADE {rank}
                </span>
              </li>
              <li className="flex justify-between">
                <span>STEALTH RATING:</span>
                <span className="font-bold text-stone-900">{stealthRating}</span>
              </li>
              <li className="flex justify-between">
                <span>COMPLETION TIME:</span>
                <span className="font-bold tabular-nums">{stats.runStats.completionTime || 284}s</span>
              </li>
              <li className="flex justify-between">
                <span>BEST RECORD:</span>
                <span className="font-bold tabular-nums">
                  {dossier?.fastestSeconds ? `${dossier.fastestSeconds}s (${dossier.bestRank})` : 'FIRST CLEAR'}
                </span>
              </li>
              <li className="flex justify-between">
                <span>CRAWL SPACE ESCAPES:</span>
                <span className="font-bold">{stats.runStats.crawlspaceEscapes}</span>
              </li>
              <li className="flex justify-between">
                <span>SIDE LEADS / VHS:</span>
                <span className="font-bold">{sideCompleted} Leads · {stats.vhsTapesCollected}/3 VHS</span>
              </li>
              <li className="flex justify-between">
                <span>TOTAL CLEARS:</span>
                <span className="font-bold">{Math.max(1, dossier?.totalRunsCompleted ?? 1)}</span>
              </li>
            </ul>
          </div>
        </div>

        {/* Unlockable Lantern Skin Notice */}
        {hasBlueLanternUnlock && (
          <div className="mb-5 p-3 bg-cyan-950/20 border border-cyan-800/60 rounded text-cyan-950 text-xs font-mono flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-cyan-700 shrink-0" />
            <div>
              <span className="font-bold uppercase tracking-wider">RANK {rank} REWARD UNLOCKED:</span> Consecrated Blue Occult Lantern Skin permanently saved to your dossier!
            </div>
          </div>
        )}

        {/* #113 Interactive 5-Floor Run Timeline & Heatmap Replay */}
        <div className="mb-5">
          <RunReplayMap timeline={stats.runTimeline} />
        </div>

        {/* All 3 Acts Cleared Banner */}
        <div className="mb-5 p-3 bg-[#241a13] border-2 border-[#5c4033] rounded text-stone-200 text-center font-mono">
          <div className="text-[10px] uppercase tracking-widest text-emerald-400 font-bold mb-1">
            CASE FILE 1974 CLOSED · ACTS I–III SURVIVED · {stats.photoEvidence.length} PHOTO EVIDENCE PLATES
          </div>
          <div className="text-sm font-bold text-amber-200">
            ESTATE, GOTHIC CRYPT &amp; BLACKWOOD COAL MINES CONQUERED
          </div>
          <p className="text-[10px] text-stone-400 mt-1">
            The Surface Extraction Lift sealed Shaft #3 — though the static in the timber never truly stopped.
          </p>
        </div>

        {/* Buttons */}
        <div className="flex gap-3 font-mono text-xs">
          <button
            onClick={onRestart}
            className="flex-1 py-3 px-4 bg-[#2b1f17] hover:bg-[#1a120c] text-amber-100 font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-lg"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Return to Safe House</span>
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
