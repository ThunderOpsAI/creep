import React from 'react';
import { BookOpen, Skull, Users, Volume2 } from 'lucide-react';

interface TitleScreenProps {
  onStartSolo: () => void;
  onStartCoop: () => void;
  onOpenRojoHub: () => void;
}

export const TitleScreen: React.FC<TitleScreenProps> = ({
  onStartSolo,
  onStartCoop,
  onOpenRojoHub,
}) => {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-between p-6 md:p-12 bg-gradient-to-t from-black via-black/60 to-black/30 pointer-events-auto select-none overflow-hidden">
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

      {/* Hero Title & Synopsis (Responsive, Never Clipped) */}
      <div className="relative z-10 max-w-3xl my-auto py-4">
        {/* Subtitle Tag */}
        <div className="text-xs md:text-sm font-mono tracking-[0.3em] uppercase text-red-500/90 mb-2 font-bold">
          [ WESTERN GOTHIC SURVIVAL HORROR ]
        </div>

        {/* Responsive, Unclipped Title */}
        <h1 className="text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-serif font-black tracking-[0.18em] sm:tracking-[0.22em] text-stone-100 uppercase select-none drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] bg-gradient-to-b from-stone-100 via-amber-100 to-stone-400 bg-clip-text text-transparent">
          CRAWLSPACE
        </h1>

        {/* Narrative Teaser */}
        <p className="mt-4 text-sm md:text-base text-stone-300/95 font-serif leading-relaxed max-w-2xl text-shadow">
          Deep in the fog-drenched Appalachian backwoods, a decrepit 1970s estate harbors a relentless stalker.
          Crouch across shattered china, hide inside rattling wardrobes, activate sound decoys, restore electrical current,
          and unlock the subterranean crypts.
        </p>

        {/* Feature Badges */}
        <div className="flex flex-wrap gap-2.5 mt-5 text-[11px] font-mono text-stone-400">
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Dynamic Solo & Co-op Scaling</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Interactive Decoys & Hazards</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">FSM Stalker AI (Staged Hunt)</span>
          <span className="px-2.5 py-1 bg-black/60 border border-stone-800 rounded">Procedural Web Audio Engine</span>
        </div>

        {/* Game Mode CTA Buttons */}
        <div className="flex flex-wrap gap-4 mt-8">
          <button
            onClick={onStartSolo}
            className="group px-7 py-4 bg-gradient-to-r from-red-950/90 to-red-900/90 hover:from-red-900 hover:to-red-800 border border-red-600/70 text-red-100 rounded font-serif font-bold tracking-wider text-sm flex items-center gap-3 shadow-2xl transition-all hover:scale-105 active:scale-95"
          >
            <Skull className="w-5 h-5 text-red-400 group-hover:rotate-12 transition-transform" />
            <div className="text-left">
              <div className="text-xs uppercase tracking-widest text-red-300/80 font-mono">Lone Survivor Mode</div>
              <div className="text-sm font-bold">Start Solo Run (Adrenaline Active)</div>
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
          <span className="text-stone-300"><strong className="text-amber-400">[Shift]</strong> Sprint (Loud)</span>
          <span className="text-stone-300"><strong className="text-amber-400">[C / Ctrl]</strong> Crouch (Silent)</span>
          <span className="text-stone-300"><strong className="text-amber-400">[F]</strong> Lantern / Flashlight</span>
          <span className="text-stone-300"><strong className="text-amber-400">[E]</strong> Interact / Hide</span>
          <span className="text-stone-300"><strong className="text-amber-400">[G]</strong> Stun Flare</span>
        </div>

        <div className="flex items-center gap-2 text-stone-500">
          <Volume2 className="w-3.5 h-3.5 text-stone-400" />
          <span>Spatial Audio & Headphones Strongly Advised</span>
        </div>
      </div>
    </div>
  );
};
