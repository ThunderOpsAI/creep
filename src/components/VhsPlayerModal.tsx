import React, { useState } from 'react';
import { X, Film, Play, Square, Tv } from 'lucide-react';

interface VhsPlayerModalProps {
  recoveredTapes: string[];
  onClose: () => void;
}

interface VhsEntry {
  id: string;
  title: string;
  recorded: string;
  transcript: string[];
}

const TAPE_CATALOG: VhsEntry[] = [
  {
    id: 'tape_1',
    title: 'Tape #1: Blackwood Foundation Survey',
    recorded: 'OCT 14, 1974 · 22:18 EST',
    transcript: [
      '[STATIC HISS — HANDHELD CAMERA PANNING ACROSS WET STONE]',
      'FOREMAN: "We sealed the sub-floor crawlspaces after the third crew refused to go under the parlor joists."',
      'FOREMAN: "Whatever is down here tracks flashlight glare through the slats. Hold your breath when it scrapes overhead."',
      '[METALLIC DRAG — TAPE CUTS OUT]',
    ],
  },
  {
    id: 'tape_2',
    title: 'Tape #2: The Porcelain Mask Incident',
    recorded: 'OCT 29, 1974 · 03:41 EST',
    transcript: [
      '[TRACKING NOISE — HEAVY BREATHING INSIDE AN ARMOIRE]',
      'ARCHIVIST: "Do not trust knocking on the F2 doors when your head starts ringing. Half of it is the house."',
      'ARCHIVIST: "A single Polaroid flashbulb blinds it long enough to reach the stairwell—save one if it grabs you."',
      '[SHARP FLASH — SIGNAL LOST]',
    ],
  },
  {
    id: 'tape_3',
    title: 'Tape #3: Shaft #3 Evacuation Protocol',
    recorded: 'NOV 07, 1974 · 01:09 EST',
    transcript: [
      '[LOW DIESEL HUM — ALARM KLXON IN DISTANCE]',
      'SUPERVISOR: "Three power relays bring the Abyssal Coal Lift back online, then hold your ground for thirty seconds while the cage descends."',
      'SUPERVISOR: "Hold your breath crossing the methane seams. God help anyone left in Blackwood Hollow."',
    ],
  },
];

export const VhsPlayerModal: React.FC<VhsPlayerModalProps> = ({ recoveredTapes, onClose }) => {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [trackingOffset, setTrackingOffset] = useState<number>(0);

  const unlockedCount = Math.max(1, recoveredTapes.length);
  const activeTape = TAPE_CATALOG[selectedIdx] ?? TAPE_CATALOG[0];
  const isTapeUnlocked = selectedIdx < unlockedCount;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 select-none">
      <div className="relative w-full max-w-2xl rounded border-2 border-stone-700 bg-[#141517] p-5 text-stone-100 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-white p-1 cursor-pointer"
          title="Power Off CRT"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
          <div className="w-9 h-9 rounded bg-stone-900 border border-amber-700/60 flex items-center justify-center text-amber-400">
            <Tv className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-gothic text-lg font-bold tracking-wider text-amber-100">
              1974 Safe House VHS Tape Deck
            </h3>
            <p className="text-xs font-mono text-stone-400">
              Recovered Reels: {recoveredTapes.length} / {TAPE_CATALOG.length} (Archive Reel #1 pre-loaded)
            </p>
          </div>
        </div>

        {/* Tape Selector */}
        <div className="flex flex-wrap gap-2 mt-4">
          {TAPE_CATALOG.map((tape, idx) => {
            const unlocked = idx < unlockedCount;
            return (
              <button
                key={tape.id}
                onClick={() => {
                  setSelectedIdx(idx);
                  setIsPlaying(true);
                }}
                className={`px-3 py-1.5 rounded font-mono text-xs border flex items-center gap-1.5 cursor-pointer ${
                  selectedIdx === idx
                    ? 'bg-amber-950/70 border-amber-500 text-amber-100 font-bold'
                    : unlocked
                    ? 'bg-stone-900 border-stone-700 text-stone-300 hover:border-stone-500'
                    : 'bg-stone-950 border-stone-800 text-stone-600'
                }`}
              >
                <Film className="w-3.5 h-3.5" />
                <span>Reel #{idx + 1}</span>
              </button>
            );
          })}
        </div>

        {/* CRT Screen */}
        <div className="mt-4 rounded border-4 border-stone-800 bg-[#090d0b] p-5 relative overflow-hidden min-h-[220px] font-mono">
          {/* Scanlines */}
          <div className="absolute inset-0 pointer-events-none opacity-25 bg-[linear-gradient(rgba(255,255,255,0)_50%,rgba(0,0,0,0.8)_50%)] bg-[length:100%_4px]" />

          <div className="relative z-10 flex items-center justify-between text-[11px] text-emerald-400 mb-3">
            <span>{isPlaying ? 'PLAY ▶ SP' : 'STOP ■'}</span>
            <span>{activeTape.recorded}</span>
          </div>

          {!isTapeUnlocked ? (
            <div className="relative z-10 py-10 text-center text-stone-500 text-xs">
              NO CASSETTE INSERTED — Recover this VHS reel inside Blackwood Estate or the Crypts.
            </div>
          ) : isPlaying ? (
            <div
              className="relative z-10 space-y-2.5 text-xs text-stone-200 leading-relaxed"
              style={{ transform: `translateX(${trackingOffset}px)` }}
            >
              <div className="text-amber-300 font-bold tracking-wider uppercase">{activeTape.title}</div>
              {activeTape.transcript.map((line, i) => (
                <p key={i} className={line.startsWith('[') ? 'text-stone-400 italic' : 'text-stone-100'}>
                  {line}
                </p>
              ))}
            </div>
          ) : (
            <div className="relative z-10 py-10 text-center text-stone-500 text-xs">
              BLUE SCREEN · PRESS PLAY TO REVIEW ARCHIVE FOOTAGE
            </div>
          )}
        </div>

        {/* Transport Controls */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsPlaying(true)}
              className="px-3 py-2 rounded bg-stone-800 hover:bg-stone-700 text-emerald-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Play</span>
            </button>
            <button
              onClick={() => setIsPlaying(false)}
              className="px-3 py-2 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 flex items-center gap-1.5 cursor-pointer"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Stop</span>
            </button>
            <button
              onClick={() => setTrackingOffset((v) => (v === 0 ? 2 : v === 2 ? -2 : 0))}
              className="px-3 py-2 rounded bg-stone-900 border border-stone-700 hover:bg-stone-800 text-amber-200 cursor-pointer"
            >
              Tracking Adjust
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded bg-amber-800 hover:bg-amber-700 text-amber-50 font-bold cursor-pointer"
          >
            Eject &amp; Return
          </button>
        </div>
      </div>
    </div>
  );
};
