import React, { useState } from 'react';
import { BookOpen, Skull, Users, Volume2, Sparkles, Sliders } from 'lucide-react';

interface TitleScreenProps {
  onStartSolo: (mutators: { zippoOnly: boolean; monochromeVHS: boolean; relentlessStalker: boolean; fragileSanity: boolean }, isBlueLantern: boolean) => void;
  onStartCoop: () => void;
  onOpenRojoHub: () => void;
  lanternUnlocked?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartSolo,
  onStartCoop,
  onOpenRojoHub,
  lanternUnlocked = false,
}) => {
  const [zippoOnly, setZippoOnly] = useState<boolean>(false);
  const [monochromeVHS, setMonochromeVHS] = useState<boolean>(false);
  const [relentlessStalker, setRelentlessStalker] = useState<boolean>(false);
  const [fragileSanity, setFragileSanity] = useState<boolean>(false);
  const [isBlueLantern, setIsBlueLantern] = useState<boolean>(false);
  const [showMutators, setShowMutators] = useState<boolean>(false);

  let multiplier = 1.0;
  if (zippoOnly) multiplier += 0.6;
  if (monochromeVHS) multiplier += 0.4;
  if (relentlessStalker) multiplier += 0.8;
  if (fragileSanity) multiplier += 0.5;

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 md:p-12 bg-gradient-to-t from-black via-black/60 to-black/30 pointer-events-auto select-none overflow-y-auto">
      {/* 1970s CRT Scanline & Film Grain Overlay */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_50%,rgba(0,0,0,0.85)_100%)]" />
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.07] bg-[linear-gradient(rgba(18,16,16,0)_50%,rgba(0,0,0,0.6)_50%)] bg-[length:100%_4px]"
      />

      {/* Top Header Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3 text-xs font-mono tracking-widest uppercase text-amber-500/90">
          <span className="inline-block w-2 h-2 rounded-full bg-red-600 animate-ping" />
          <span className="font-semibold text-stone-200">CASE FILE 1974-B</span>
          <span className="text-stone-500">·</span>
          <span>BLACKWOOD ESTATE, HARLAN COUNTY</span>
        </div>

        <button
          onClick={onOpenRojoHub}
          className="px-4 py-2 bg-stone-900/90 hover:bg-stone-800 border border-amber-500/40 hover:border-amber-400 text-amber-300 rounded text-xs font-mono transition-all flex items-center gap-2 shadow-lg hover:shadow-amber-950/40"
        >
          <BookOpen className="w-4 h-4 text-amber-400" />
          <span>Rojo Luau Source Hub (18 Files)</span>
        </button>
      </div>

      {/* Hero Title & Synopsis */}
      <div className="relative z-10 max-w-3xl my-auto py-4">
        <div className="text-xs md:text-sm font-mono tracking-[0.3em] uppercase text-red-500/90 mb-2 font-bold">
          [ WESTERN GOTHIC SURVIVAL HORROR ]
        </div>

        <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-serif font-black tracking-[0.18em] sm:tracking-[0.22em] text-stone-100 uppercase select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] bg-gradient-to-b from-stone-100 via-amber-100 to-stone-400 bg-clip-text text-transparent">
          CRAWLSPACE
        </h1>

        <p className="mt-4 text-sm md:text-base text-stone-300/95 font-serif leading-relaxed max-w-2xl text-shadow">
          Deep in the fog-drenched Appalachian backwoods, a decrepit 1970s estate harbors a relentless stalker.
          Crouch through between-the-wall stud crawl spaces, slip beneath floorboard trenches, hide from reach-in grabs,
          and unlock the multi-chamber gothic catacombs.
        </p>

        {/* Feature Badges */}
        <div className="flex flex-wrap gap-2.5 mt-5 text-[11px] font-mono text-stone-400">
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Signature Crawl Space Traversal</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Dynamic Multi-Wing Expansion</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Director's Cut Mutators</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Analog VU Decibel Meter</span>
        </div>

        {/* Solo Director's Cut Mutators Drawer (#44) */}
        <div className="mt-6 p-4 bg-black/75 border border-amber-900/60 rounded max-w-xl">
          <button
            onClick={() => setShowMutators(!showMutators)}
            className="flex items-center justify-between w-full text-xs font-mono font-bold uppercase text-amber-300"
          >
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-amber-400" />
              <span>Solo "Director's Cut" Mutators (Score Multiplier: {multiplier.toFixed(1)}x)</span>
            </div>
            <span className="text-[10px] text-stone-400">{showMutators ? '[Collapse]' : '[Configure]'}</span>
          </button>

          {showMutators && (
            <div className="mt-3 pt-3 border-t border-stone-800 grid grid-cols-2 gap-3 text-[11px] font-mono text-stone-300">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={zippoOnly}
                  onChange={(e) => setZippoOnly(e.target.checked)}
                  className="rounded bg-stone-900 border-stone-700 text-amber-600 focus:ring-0"
                />
                <span>Zippo Only (+0.6x)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={monochromeVHS}
                  onChange={(e) => setMonochromeVHS(e.target.checked)}
                  className="rounded bg-stone-900 border-stone-700 text-amber-600 focus:ring-0"
                />
                <span>1974 Monochrome VHS (+0.4x)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={relentlessStalker}
                  onChange={(e) => setRelentlessStalker(e.target.checked)}
                  className="rounded bg-stone-900 border-stone-700 text-amber-600 focus:ring-0"
                />
                <span>Relentless Stalker (+0.8x)</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={fragileSanity}
                  onChange={(e) => setFragileSanity(e.target.checked)}
                  className="rounded bg-stone-900 border-stone-700 text-amber-600 focus:ring-0"
                />
                <span>Fragile Sanity (+0.5x)</span>
              </label>
            </div>
          )}

          {/* Blue Lantern Skin Toggle (#50) */}
          <div className="mt-3 pt-2 border-t border-stone-800 flex items-center justify-between text-[11px] font-mono">
            <span className="text-cyan-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Consecrated Blue Occult Lantern Skin:</span>
            </span>
            <label className="flex items-center gap-2 cursor-pointer text-stone-200">
              <input
                type="checkbox"
                checked={isBlueLantern}
                onChange={(e) => setIsBlueLantern(e.target.checked)}
                className="rounded bg-stone-900 border-cyan-700 text-cyan-500 focus:ring-0"
              />
              <span>{isBlueLantern ? 'Equipped (Blue)' : 'Default (Amber)'}</span>
            </label>
          </div>
        </div>

        {/* Game Mode CTA Buttons */}
        <div className="flex flex-wrap gap-4 mt-8">
          <button
            onClick={() => onStartSolo({ zippoOnly, monochromeVHS, relentlessStalker, fragileSanity }, isBlueLantern)}
            className="group px-7 py-4 bg-gradient-to-r from-red-950/90 to-red-900/90 hover:from-red-900 hover:to-red-800 border border-red-600/70 text-red-100 rounded font-serif font-bold tracking-wider text-sm flex items-center gap-3 shadow-2xl transition-all hover:scale-105 active:scale-95"
          >
            <Skull className="w-5 h-5 text-red-400 group-hover:rotate-12 transition-transform" />
            <div className="text-left">
              <div className="text-xs uppercase tracking-widest text-red-300/80 font-mono">Lone Survivor Mode</div>
              <div className="text-sm font-bold">Start Solo Run ({multiplier.toFixed(1)}x Multiplier)</div>
            </div>
          </button>

          <button
            onClick={onStartCoop}
            className="group px-7 py-4 bg-gradient-to-r from-slate-950/90 to-stone-900/90 hover:from-stone-900 hover:to-stone-800 border border-amber-600/60 text-amber-100 rounded font-serif font-bold tracking-wider text-sm flex items-center gap-3 shadow-2xl transition-all hover:scale-105 active:scale-95"
          >
            <Users className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform" />
            <div className="text-left">
              <div className="text-xs uppercase tracking-widest text-amber-300/80 font-mono">Safe House Lobby</div>
              <div className="text-sm font-bold">Enter Co-op Lobby (1-4 Players)</div>
            </div>
          </button>
        </div>
      </div>

      {/* Control Bar Footer */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-stone-400 border-t border-stone-800/80 pt-4">
        <div className="flex flex-wrap items-center gap-4">
          <span className="text-stone-300"><strong className="text-amber-400">[WASD]</strong> Move</span>
          <span className="text-stone-300"><strong className="text-amber-400">[Shift]</strong> Sprint</span>
          <span className="text-stone-300"><strong className="text-amber-400">[C / Ctrl]</strong> Crouch</span>
          <span className="text-stone-300"><strong className="text-amber-400">[F]</strong> Lantern</span>
          <span className="text-stone-300"><strong className="text-amber-400">[Hold R]</strong> Dynamo</span>
          <span className="text-stone-300"><strong className="text-amber-400">[Q]</strong> Flash Camera</span>
          <span className="text-stone-300"><strong className="text-amber-400">[T]</strong> Toss Bottle</span>
          <span className="text-stone-300"><strong className="text-amber-400">[Hold Space]</strong> Hold Breath</span>
        </div>

        <div className="flex items-center gap-2 text-stone-500">
          <Volume2 className="w-3.5 h-3.5 text-stone-400" />
          <span>Spatial Audio & Headphones Strongly Advised</span>
        </div>
      </div>
    </div>
  );
};
