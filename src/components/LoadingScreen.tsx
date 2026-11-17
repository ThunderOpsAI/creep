import React, { useState, useEffect } from 'react';
import { Volume2, Skull, AlertTriangle } from 'lucide-react';
import { AssetLoadingBar } from './SettingsPauseModal';
import { CHAPTER_1_MANIFEST, CHAPTER_2_MANIFEST } from '../game/world/ChapterDefinitions';
import { CHAPTER_PALETTES } from '../game/world/LevelMaterials';
import { GameConfig } from '../game/config/GameConfig';

interface LoadingScreenProps {
  onComplete: () => void;
}

const SURVIVAL_TIPS = [
  'The Stalker has acute hearing: sprinting footsteps and shattered glass draw it across the estate.',
  'Extinguish your flashlight before slipping into an armoire or under a desk, or it will spot the beam.',
  'Crouch [C / Ctrl] to slip silently beneath hanging meat chains and into between-the-wall crawlspaces.',
  'Turn on sinks or static televisions to lure the Stalker away while you search for fuses.',
  'Shine your beam or trigger a camera flash [Q] straight into the Stalker’s eyes to stagger it.',
  'Holding your breath [Space] inside tight furniture silences your panic—watch your oxygen reserve.',
];

const DESCENT_WHISPERS = [
  'Listening behind the rotting floorboards...',
  'The house remembers every footstep...',
  'Something gaunt stirs inside the foyer...',
  'Subterranean crypts unsealed below the cellar...',
  'Blackwood coal shafts echoing in the dark...',
  'It hears the click of your lantern...',
  'Do not let it reach inside the crawlspace.',
];

export const LoadingScreen: React.FC<LoadingScreenProps> = ({ onComplete }) => {
  const [loadedAssets, setLoadedAssets] = useState<number>(0);
  const [currentAssetLabel, setCurrentAssetLabel] = useState<string>('Initializing WebGL Engine');
  const [whisperIndex, setWhisperIndex] = useState<number>(0);
  const [tipIndex, setTipIndex] = useState<number>(0);
  const [isReady, setIsReady] = useState<boolean>(false);
  const [bgError, setBgError] = useState<boolean>(false);

  const assetSteps = [
    { label: `Config v${GameConfig.VERSION}`, check: () => Boolean(GameConfig.PLAYER) },
    { label: CHAPTER_1_MANIFEST.title, check: () => CHAPTER_1_MANIFEST.puzzles.length > 0 },
    { label: CHAPTER_2_MANIFEST.title, check: () => CHAPTER_2_MANIFEST.puzzles.length > 0 },
    { label: 'Chapter Lighting Palettes', check: () => Boolean(CHAPTER_PALETTES[1] && CHAPTER_PALETTES[2]) },
    { label: 'Spatial Audio & Shaders', check: () => true },
  ];
  const progress = Math.round((loadedAssets / assetSteps.length) * 100);

  useEffect(() => {
    let idx = 0;
    const timer = setInterval(() => {
      if (idx >= assetSteps.length) {
        clearInterval(timer);
        setIsReady(true);
        return;
      }
      const step = assetSteps[idx];
      setCurrentAssetLabel(step.label);
      if (step.check()) {
        idx++;
        setLoadedAssets(idx);
      }
      if (idx >= assetSteps.length) {
        clearInterval(timer);
        setIsReady(true);
      }
    }, 180);

    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const idx = Math.min(
      DESCENT_WHISPERS.length - 1,
      Math.floor((progress / 100) * DESCENT_WHISPERS.length)
    );
    setWhisperIndex(idx);
  }, [progress]);

  useEffect(() => {
    const tipTimer = setInterval(() => {
      setTipIndex((prev) => (prev + 1) % SURVIVAL_TIPS.length);
    }, 4200);

    return () => clearInterval(tipTimer);
  }, []);

  return (
    <div className="absolute inset-0 z-50 flex flex-col justify-between p-6 md:p-12 bg-[#050406] select-none overflow-hidden text-stone-200">
      {/* Monster Lair Full-Bleed Backdrop */}
      {!bgError ? (
        <img
          src="/src/assets/images/hollow_stalker_lair_1794853143025.jpg"
          alt="Gaunt Appalachian monster lurking inside a ruined timber doorway in the mist"
          referrerPolicy="no-referrer"
          onError={() => setBgError(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-55 animate-monster-lurk pointer-events-none"
        />
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_55%_40%,rgba(90,14,18,0.42),rgba(5,4,6,0.98)_75%)] pointer-events-none" />
      )}

      {/* Measured Contrast Scrims */}
      <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black via-black/65 to-black/75" />
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_center,transparent_32%,rgba(0,0,0,0.92)_100%)]" />

      {/* Top Spatial Header */}
      <header className="relative z-10 flex items-center justify-between gap-6 text-xs text-stone-400 font-prose">
        <div className="flex items-center gap-3">
          <span className="font-gothic text-stone-100 tracking-[0.2em] font-bold">Blackwood Hollow</span>
          <span aria-hidden="true">·</span>
          <span>Harlan County Backwoods</span>
        </div>
        <span className="hidden sm:inline text-red-400/90 font-medium">Keep your light low</span>
      </header>

      {/* Center Monster Dread Hero */}
      <main className="relative z-10 max-w-2xl mx-auto my-auto text-center w-full px-4">
        <p className="text-xs sm:text-sm font-prose tracking-[0.24em] uppercase text-red-400/90 mb-3">
          Something lives inside the walls
        </p>

        <h1 className="font-gothic text-4xl sm:text-5xl md:text-6xl font-black tracking-[0.18em] text-stone-100 mb-3 drop-shadow-[0_8px_28px_rgba(0,0,0,0.95)]">
          CRAWLSPACE
        </h1>

        <p className="text-sm sm:text-base text-stone-300/90 font-prose italic h-6 mb-6">
          {DESCENT_WHISPERS[whisperIndex]}
        </p>

        {/* Real Asset Loading Bar */}
        <div className="flex justify-center mb-6">
          <AssetLoadingBar
            loadedAssets={loadedAssets}
            totalAssets={assetSteps.length}
            currentLabel={currentAssetLabel}
          />
        </div>

        {/* Survival Warning */}
        <div className="bg-black/80 border border-stone-800/90 rounded-lg p-5 text-left shadow-2xl">
          <div className="flex items-center gap-2 text-xs font-semibold text-red-300/95 tracking-wide mb-1.5 font-prose">
            <AlertTriangle className="w-4 h-4 text-red-500 shrink-0" />
            <span>Survivor Warning</span>
          </div>
          <p className="text-sm text-stone-300 font-prose leading-relaxed italic">
            “{SURVIVAL_TIPS[tipIndex]}”
          </p>
        </div>

        {/* Primary Action */}
        <div className="mt-8 flex justify-center">
          {isReady ? (
            <button
              onClick={onComplete}
              className="group px-8 py-4 bg-gradient-to-r from-red-950 to-red-800 hover:from-red-900 hover:to-red-700 border border-red-600/80 text-stone-100 rounded-lg font-gothic font-bold tracking-[0.14em] text-sm flex items-center gap-3 shadow-[0_12px_40px_rgba(127,29,29,0.55)] transition-transform duration-150 hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Skull className="w-4 h-4 text-red-300 group-hover:scale-110 transition-transform" />
              <span>Enter the House</span>
            </button>
          ) : (
            <div className="text-xs font-tabular text-stone-400">
              Preparing dark interior · {progress}%
            </div>
          )}
        </div>
      </main>

      {/* Bottom Audio Notice */}
      <footer className="relative z-10 flex flex-wrap items-center justify-between gap-4 text-xs text-stone-400 border-t border-stone-900/90 pt-4 font-prose">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-red-400/80 shrink-0" />
          <span>3D spatial creature audio enabled on entry</span>
        </div>
        <span className="text-stone-500">Headphones strongly recommended</span>
      </footer>
    </div>
  );
};
