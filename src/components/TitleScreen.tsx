import React, { useState } from 'react';
import { BookOpen, Skull, Users, Volume2, Sparkles, Sliders, ChevronDown, ChevronUp } from 'lucide-react';

interface TitleScreenProps {
  onStartSolo: (
    mutators: {
      zippoOnly: boolean;
      monochromeVHS: boolean;
      relentlessStalker: boolean;
      fragileSanity: boolean;
    },
    isBlueLantern: boolean
  ) => void;
  onStartCoop: () => void;
  onOpenRojoHub: () => void;
  lanternUnlocked?: boolean;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartSolo,
  onStartCoop,
  onOpenRojoHub,
}) => {
  const [zippoOnly, setZippoOnly] = useState<boolean>(false);
  const [monochromeVHS, setMonochromeVHS] = useState<boolean>(false);
  const [relentlessStalker, setRelentlessStalker] = useState<boolean>(false);
  const [fragileSanity, setFragileSanity] = useState<boolean>(false);
  const [isBlueLantern, setIsBlueLantern] = useState<boolean>(false);
  const [showMutators, setShowMutators] = useState<boolean>(false);
  const [portraitError, setPortraitError] = useState<boolean>(false);

  let multiplier = 1.0;
  if (zippoOnly) multiplier += 0.6;
  if (monochromeVHS) multiplier += 0.4;
  if (relentlessStalker) multiplier += 0.8;
  if (fragileSanity) multiplier += 0.5;

  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 md:px-12 md:py-8 bg-gradient-to-r from-black/95 via-black/75 to-black/50 pointer-events-auto select-none overflow-y-auto">
      {/* Deep Predator Edge Vignette over live 3D Stormy Estate Backdrop */}
      <div className="fixed inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_38%,rgba(0,0,0,0.92)_100%)]" />
      <div className="fixed inset-0 pointer-events-none bg-gradient-to-t from-black/90 via-transparent to-black/70" />

      {/* Top Bar: Single-Row 3-Zone Contract */}
      <header className="relative z-10 flex items-center justify-between gap-8 border-b border-stone-800/70 pb-4">
        <span className="font-gothic text-lg font-bold tracking-[0.2em] text-stone-100 whitespace-nowrap shrink-0">
          CRAWLSPACE
        </span>

        <div className="hidden md:flex items-center gap-3 text-xs text-stone-400 font-prose whitespace-nowrap">
          <span>Appalachian Hollow</span>
          <span aria-hidden="true">·</span>
          <span>Subterranean Crypts</span>
          <span aria-hidden="true">·</span>
          <span>Abyssal Coal Mines</span>
        </div>

        <button
          onClick={onOpenRojoHub}
          className="px-4 py-2 bg-stone-950/90 hover:bg-stone-900 border border-stone-700/80 hover:border-red-700/70 text-stone-200 rounded-lg text-xs font-prose font-medium transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer"
        >
          <BookOpen className="w-4 h-4 text-red-400 shrink-0" />
          <span>Rojo Source Hub</span>
        </button>
      </header>

      {/* Main 2-Column Hero Split: Narrative & Play Actions + Monster Apparition */}
      <main className="relative z-10 max-w-7xl w-full mx-auto my-auto py-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left Column: Focal Anchor & Launch Controls */}
        <div className="lg:col-span-7 flex flex-col">
          <p className="text-xs sm:text-sm font-prose tracking-[0.22em] uppercase text-red-500 font-semibold mb-2">
            Something gaunt stalks the floorboards
          </p>

          <h1 className="font-gothic text-5xl sm:text-6xl xl:text-7xl font-black tracking-[0.14em] text-stone-100 leading-none drop-shadow-[0_10px_28px_rgba(0,0,0,0.95)] bg-gradient-to-b from-stone-100 via-stone-200 to-red-200/80 bg-clip-text text-transparent">
            CRAWLSPACE
          </h1>

          <p className="mt-4 text-base sm:text-lg text-stone-300/95 font-prose leading-relaxed max-w-2xl">
            Trapped inside the rotting Blackwood manor deep in the backwoods, you are hunted by a tall, starving creature that learns from every sound. Crawl through hollow wall studs, slide beneath heavy 1970s desks, and hold your breath behind armoire slats while jagged claws scrape the timber inches from your face.
          </p>

          {/* Unboxed Gameplay Metadata Strip (Zero Pills) */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 mt-4 text-xs text-stone-400 font-prose">
            <span>Acoustic Stalker AI</span>
            <span aria-hidden="true">·</span>
            <span>Between-the-Wall Crawlspaces</span>
            <span aria-hidden="true">·</span>
            <span>Slide-Under &amp; Squeeze Hiding</span>
            <span aria-hidden="true">·</span>
            <span>Three-Act Survival Descent</span>
          </div>

          {/* Nightmare Modifiers Drawer */}
          <div className="mt-6 p-4 bg-stone-950/85 border border-red-950/75 rounded-lg max-w-xl shadow-2xl">
            <button
              onClick={() => setShowMutators(!showMutators)}
              className="flex items-center justify-between w-full text-xs font-prose font-semibold text-stone-200 hover:text-white transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <Sliders className="w-4 h-4 text-red-400 shrink-0" />
                <span>Nightmare Modifiers</span>
                <span className="text-stone-500" aria-hidden="true">·</span>
                <span className="font-tabular text-red-300">{multiplier.toFixed(1)}x Score</span>
              </span>
              <span className="flex items-center gap-1 text-stone-400 whitespace-nowrap shrink-0">
                <span>{showMutators ? 'Hide' : 'Customize'}</span>
                {showMutators ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </span>
            </button>

            {showMutators && (
              <div className="mt-3 pt-3 border-t border-stone-800/80 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-prose text-stone-300">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={zippoOnly}
                      onChange={(e) => setZippoOnly(e.target.checked)}
                      className="rounded bg-stone-900 border-stone-700 text-red-600 focus:ring-0"
                    />
                    <span>Zippo Lighter Only</span>
                  </span>
                  <span className="font-tabular text-stone-400">+0.6x</span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={monochromeVHS}
                      onChange={(e) => setMonochromeVHS(e.target.checked)}
                      className="rounded bg-stone-900 border-stone-700 text-red-600 focus:ring-0"
                    />
                    <span>Monochrome Silver Halide</span>
                  </span>
                  <span className="font-tabular text-stone-400">+0.4x</span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={relentlessStalker}
                      onChange={(e) => setRelentlessStalker(e.target.checked)}
                      className="rounded bg-stone-900 border-stone-700 text-red-600 focus:ring-0"
                    />
                    <span>Relentless Stalker</span>
                  </span>
                  <span className="font-tabular text-stone-400">+0.8x</span>
                </label>

                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={fragileSanity}
                      onChange={(e) => setFragileSanity(e.target.checked)}
                      className="rounded bg-stone-900 border-stone-700 text-red-600 focus:ring-0"
                    />
                    <span>Fragile Sanity</span>
                  </span>
                  <span className="font-tabular text-stone-400">+0.5x</span>
                </label>
              </div>
            )}

            <div className="mt-3 pt-2.5 border-t border-stone-800/80 flex items-center justify-between text-xs font-prose">
              <span className="text-stone-300 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                <span>Lantern Flame Color</span>
              </span>
              <label className="flex items-center gap-2 cursor-pointer text-stone-200">
                <input
                  type="checkbox"
                  checked={isBlueLantern}
                  onChange={(e) => setIsBlueLantern(e.target.checked)}
                  className="rounded bg-stone-900 border-cyan-700 text-cyan-500 focus:ring-0"
                />
                <span>{isBlueLantern ? 'Pale Blue Flame' : 'Warm Amber Flame'}</span>
              </label>
            </div>
          </div>

          {/* Primary Play Action Buttons */}
          <div className="flex flex-wrap gap-4 mt-7">
            <button
              onClick={() =>
                onStartSolo({ zippoOnly, monochromeVHS, relentlessStalker, fragileSanity }, isBlueLantern)
              }
              className="group px-7 py-4 bg-gradient-to-r from-red-950 to-red-800 hover:from-red-900 hover:to-red-700 border border-red-600/80 text-stone-100 rounded-lg font-gothic font-bold tracking-wider text-sm flex items-center gap-3.5 shadow-[0_14px_40px_rgba(127,29,29,0.5)] transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Skull className="w-5 h-5 text-red-300 group-hover:rotate-6 transition-transform shrink-0" />
              <div className="text-left">
                <div className="text-[11px] font-prose font-normal text-red-200/85">
                  Lone Survivor · <span className="font-tabular">{multiplier.toFixed(1)}x</span> Multiplier
                </div>
                <div className="text-sm font-bold">Start Solo Run</div>
              </div>
            </button>

            <button
              onClick={onStartCoop}
              className="group px-7 py-4 bg-stone-950/90 hover:bg-stone-900 border border-stone-700/80 hover:border-amber-700/70 text-stone-100 rounded-lg font-gothic font-bold tracking-wider text-sm flex items-center gap-3.5 shadow-2xl transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="w-5 h-5 text-amber-400/90 group-hover:scale-105 transition-transform shrink-0" />
              <div className="text-left">
                <div className="text-[11px] font-prose font-normal text-stone-400">
                  Safe House Staging · 1–4 Players
                </div>
                <div className="text-sm font-bold">Enter Co-op Lobby</div>
              </div>
            </button>
          </div>
        </div>

        {/* Right Column: Monstrous Stalker Apparition Plate */}
        <div className="lg:col-span-5 hidden md:flex flex-col items-center lg:items-end justify-center">
          <div className="relative w-full max-w-[350px] aspect-[3/4] rounded-lg overflow-hidden border border-red-950/70 bg-black shadow-[0_28px_80px_rgba(0,0,0,0.95)]">
            {!portraitError ? (
              <img
                src="/src/assets/images/stalker_creature_portrait_1794853143105.jpg"
                alt="The Hollow Stalker gripping a splintered wooden doorway with clawed hands"
                referrerPolicy="no-referrer"
                onError={() => setPortraitError(true)}
                className="w-full h-full object-cover object-center animate-monster-lurk"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[radial-gradient(circle_at_center,rgba(127,29,29,0.35),rgba(0,0,0,0.98))] text-center">
                <Skull className="w-12 h-12 text-red-700/80 mb-3" />
                <span className="font-gothic text-sm tracking-widest text-stone-300">The Hollow Stalker</span>
              </div>
            )}
            {/* Deep Perimeter Shadow Melt & Predator Crimson Vignette */}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black via-transparent to-black/60 animate-monster-breathe" />
            <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_55px_rgba(0,0,0,0.92)]" />
          </div>
          <p className="mt-2.5 text-xs text-stone-400 font-prose italic text-center lg:text-right max-w-[350px]">
            The Hollow Stalker · Drawn to beam light, footsteps, and rising panic
          </p>
        </div>
      </main>

      {/* Bottom Controls Strip */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs font-prose text-stone-400 border-t border-stone-800/70 pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <span>
            <strong className="font-tabular text-stone-200">[WASD]</strong> Move
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[Shift]</strong> Sprint
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[C]</strong> Crouch
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[E]</strong> Hide / Interact
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[F]</strong> Flashlight
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[Hold R]</strong> Dynamo
          </span>
          <span>
            <strong className="font-tabular text-stone-200">[Space]</strong> Hold Breath
          </span>
        </div>

        <div className="flex items-center gap-2 text-stone-400 whitespace-nowrap">
          <Volume2 className="w-3.5 h-3.5 text-red-400/80 shrink-0" />
          <span>Headphones advised for spatial creature audio</span>
        </div>
      </footer>
    </div>
  );
};
