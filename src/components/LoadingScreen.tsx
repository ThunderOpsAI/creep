import React, { useState, useEffect } from 'react';
import { Volume2, Play, Film, AlertTriangle } from 'lucide-react';

interface LoadingScreenProps {
  onComplete: () => void;
}

const SURVIVAL_TIPS = [
  'The Stalker has acute hearing: sprinting footsteps and broken glass alert it from across the estate.',
  'Turn off your flashlight before entering a wardrobe, or the Stalker will spot the beam through the door slats.',
  'Crouch [C / Ctrl] to move silently over shattered china and underneath hanging meat chains.',
  'Activate running sinks or CRT televisions to generate sound decoys and lure the Stalker away from puzzle objectives.',
  'Aim your flashlight directly into the Stalker’s eyes to trigger an emergency stun recoil.',
  'In Solo Mode, the Lone Survivor Adrenaline perk will automatically save you from one lethal strike.',
];

const SECTOR_LOGS = [
  'INITIALIZING ANALOG TAPE PLAYBACK [VCR-1974]...',
  'READING TOPOGRAPHICAL MAP: HARLAN COUNTY, KY...',
  'CONSTRUCTING BLACKWOOD ESTATE ARCHITECTURE...',
  'CALIBRATING 3D SPATIALIZED AUDIO MATRIX...',
  'UNSEALING SUBTERRANEAN OCCULT CRYPTS...',
  'STALKER PATROL PATHS ESTABLISHED...',
  'READY FOR OPERATOR DEPLOYMENT.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [progress, setProgress] = useState<number>(0);
  const [logIndex, setLogIndex] = useState<number>(0);
  const [tipIndex, setTipIndex] = useState<number>(0);
  const [isReady, setIsReady] = useState<boolean>(false);

  // Loading progress simulation
  useEffect(() => {
    const timer = setInterval(() => {
      setProgress((prev) => {
        const next = prev + Math.floor(Math.random() * 8) + 6;
        if (next >= 100) {
          clearInterval(timer);
          setIsReady(true);
          return 100;
        }
        return next;
      });
    }, 180);

    return () => clearInterval(timer);
  }, []);

  // Update sector logs based on progress
  useEffect(() => {
    const idx = Math.min(
      SECTOR_LOGS.length - 1,
      Math.floor((progress / 100) * SECTOR_LOGS.length)
    );
    setLogIndex(idx);
  }, [progress]);

  // Rotate survival tips periodically
  useEffect(() => {
    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % SURVIVAL_TIPS.length);
    }, 4200);

    return () => clearInterval(tipTimer);
  }, []);

  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-between p-6 md:p-12 bg-black font-mono select-none overflow-hidden text-stone-300">
      {/* 1970s CRT Screen Curvature & Scanline Filters */}
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(0,0,0,0.95)_100%)]" />
      <div
        className="absolute inset-0 pointer-events-none opacity-[0.12] bg-[linear-gradient(rgba(255,255,255,0)_50%,rgba(0,0,0,0.8)_50%)] bg-[length:100%_4px]"
      />

      {/* Top VHS Header HUD */}
      <div className="relative z-10 flex items-center justify-between text-xs tracking-widest text-emerald-500/90">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1.5 font-bold text-red-500 animate-pulse">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 inline-block" />
            REC [●]
          </span>
          <span className="text-stone-500">|</span>
          <span>SP 0:00:24</span>
          <span className="text-stone-500">|</span>
          <span className="text-stone-400">OCT 14, 1974 - 11:42 PM</span>
        </div>

        <div className="hidden sm:flex items-center gap-2 text-stone-400">
          <Film className="w-4 h-4 text-emerald-400" />
          <span>HARLAN COUNTY SHERIFF ARCHIVE - EVIDENCE TAPE #074</span>
        </div>
      </div>

      {/* Center Case File Information */}
      <div className="relative z-10 max-w-2xl mx-auto my-auto text-center w-full px-4">
        <div className="inline-block px-3 py-1 bg-stone-900 border border-stone-800 text-[11px] text-amber-500 tracking-widest uppercase mb-4 rounded">
          DECLASSIFIED INVESTIGATION DOSSIER
        </div>

        <h2 className="text-3xl sm:text-4xl md:text-5xl font-serif font-black tracking-widest text-stone-100 uppercase mb-4 drop-shadow-[0_2px_10px_rgba(0,0,0,0.8)]">
          CRAWLSPACE
        </h2>

        {/* Dynamic Sector Boot Log */}
        <div className="text-xs sm:text-sm text-emerald-400/90 font-mono tracking-wider h-6 mb-6">
          &gt; {SECTOR_LOGS[logIndex]}
        </div>

        {/* Analog Progress Bar */}
        <div className="w-full bg-stone-950 border border-stone-800 p-1 rounded mb-6">
          <div
            className="h-3 bg-gradient-to-r from-red-900 via-amber-700 to-emerald-600 transition-all duration-200"
            style={{ width: `${progress}%` }}
          />
        </div>

        {/* Rotating Survival Advisory Box */}
        <div className="bg-stone-900/60 border border-stone-800/80 rounded p-4 text-left shadow-lg">
          <div className="flex items-center gap-2 text-xs font-bold text-amber-400 uppercase tracking-wider mb-1.5">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            <span>Field Survival Protocol</span>
          </div>
          <p className="text-xs sm:text-sm text-stone-300 font-serif leading-relaxed italic">
            "{SURVIVAL_TIPS[tipIndex]}"
          </p>
        </div>

        {/* Interactive CTA to Initialize Tape & Unlock WebAudio */}
        <div className="mt-8 flex justify-center">
          {isReady ? (
            <button
              onClick={onComplete}
              className="group px-8 py-4 bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/80 text-emerald-200 rounded font-mono font-bold tracking-widest text-sm flex items-center gap-3 shadow-[0_0_25px_rgba(16,185,129,0.25)] transition-all hover:scale-105 active:scale-95 animate-pulse"
            >
              <Play className="w-4 h-4 text-emerald-400 fill-emerald-400 group-hover:scale-110 transition-transform" />
              <span>[ PLAY EVIDENCE TAPE - INITIALIZE AUDIO ]</span>
            </button>
          ) : (
            <div className="text-xs text-stone-500 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-500 animate-ping" />
              <span>DECODING ANALOG TRACKS ({progress}%)...</span>
            </div>
          )}
        </div>
      </div>

      {/* Bottom Technical Bar */}
      <div className="relative z-10 flex flex-wrap items-center justify-between text-[11px] text-stone-500 border-t border-stone-900 pt-3">
        <div className="flex items-center gap-2">
          <Volume2 className="w-3.5 h-3.5 text-stone-400" />
          <span>BINAURAL / 3D SPATIAL AUDIO CALIBRATED</span>
        </div>
        <div>
          <span>SYSTEM ARCHITECTURE: ROJO + THREE.JS PBR</span>
        </div>
      </div>
    </div>
  );
};
