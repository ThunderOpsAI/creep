import React, { useEffect, useRef, useState } from 'react';
import { HorrorEngine, GrabMinigameType } from './game/HorrorEngine';
import { GameStats, HideStyle, INITIAL_GAME_STATE, LevelAct } from './game/systems/GameState';
import { InteractiveObject } from './game/world/LevelBuilder';
import { HorrorHUD } from './components/HorrorHUD';
import { LoadingScreen } from './components/LoadingScreen';
import { TitleScreen } from './components/TitleScreen';
import { PadlockModal } from './components/PadlockModal';
import { LoreNoteModal } from './components/LoreNoteModal';
import { RojoExportHub } from './components/RojoExportHub';
import { GameOverModal } from './components/GameOverModal';
import { VictoryModal } from './components/VictoryModal';
import { GrabEscapeModal } from './components/GrabEscapeModal';
import { SettingsPauseModal } from './components/SettingsPauseModal';
import { GameSettings, SettingsStore } from './game/systems/SettingsStore';

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<HorrorEngine | null>(null);

  const [stats, setStats] = useState<GameStats>(INITIAL_GAME_STATE);
  const [currentAct, setCurrentAct] = useState<LevelAct>('Lobby');
  const [promptText, setPromptText] = useState<string | null>(null);
  const [targetHideInfo, setTargetHideInfo] = useState<{ name: string; hideStyle: HideStyle } | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [isCrouching, setIsCrouching] = useState<boolean>(false);

  const [showLoadingScreen, setShowLoadingScreen] = useState<boolean>(true);
  const [showTitleScreen, setShowTitleScreen] = useState<boolean>(true);
  const [showRojoHub, setShowRojoHub] = useState<boolean>(false);
  const [activeLoreNote, setActiveLoreNote] = useState<{ title: string; body: string } | null>(null);
  const [showPadlockModal, setShowPadlockModal] = useState<boolean>(false);
  const [activeGrabMinigame, setActiveGrabMinigame] = useState<GrabMinigameType | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [settings, setSettings] = useState<GameSettings>(() => SettingsStore.load());

  // Initialize Three.js Horror Engine once
  useEffect(() => {
    if (!canvasMountRef.current || !canvasRef.current) return;

    const engine = new HorrorEngine(canvasMountRef.current, canvasRef.current);
    engineRef.current = engine;

    engine.onStateChange = (newStats: GameStats, newAct: LevelAct) => {
      setStats(newStats);
      setCurrentAct(newAct);
      setIsCrouching(engine.isCrouching);
    };

    engine.onPromptChange = (prompt: string | null, targetObject: InteractiveObject | null) => {
      setPromptText(prompt);
      if (targetObject && targetObject.type === 'HidingSpot') {
        const hideStyle: HideStyle = (targetObject.extraData?.hideStyle as HideStyle) || 'squeeze';
        setTargetHideInfo({ name: targetObject.name, hideStyle });
      } else {
        setTargetHideInfo(null);
      }
      setIsCrouching(engine.isCrouching);
    };

    engine.onReadNote = (title: string, body: string) => {
      setActiveLoreNote({ title, body });
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    };

    engine.onOpenPadlockUI = () => {
      setShowPadlockModal(true);
      if (document.pointerLockElement) {
        document.exitPointerLock();
      }
    };

    engine.onGrabStarted = (minigameType: GrabMinigameType) => {
      setActiveLoreNote(null);
      setShowPadlockModal(false);
      setActiveGrabMinigame(minigameType);
    };

    engine.onPauseToggle = (paused: boolean) => {
      setIsPaused(paused);
    };

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleLoadingComplete = () => {
    setShowLoadingScreen(false);
    if (engineRef.current) {
      engineRef.current.soundSynth.activate();
    }
  };

  const handleStartSolo = (
    mutators: { zippoOnly: boolean; monochromeVHS: boolean; relentlessStalker: boolean; fragileSanity: boolean },
    isBlueLantern: boolean
  ) => {
    setShowTitleScreen(false);
    if (engineRef.current) {
      engineRef.current.stats.soloMutators = mutators;
      engineRef.current.stats.isBlueLantern = isBlueLantern;
      engineRef.current.soundSynth.activate();
      engineRef.current.startAct1(true);
    }
  };

  const handleStartCoop = () => {
    setShowTitleScreen(false);
    if (engineRef.current) {
      engineRef.current.enterLobby();
    }
  };

  const handleToggleMute = () => {
    if (engineRef.current) {
      const nextMute = !isMuted;
      engineRef.current.soundSynth.setMuted(nextMute);
      setIsMuted(nextMute);
    }
  };

  const handleRestart = () => {
    setActiveGrabMinigame(null);
    setTargetHideInfo(null);
    if (engineRef.current) {
      engineRef.current.restartGame();
    }
    setShowTitleScreen(false);
  };

  const handleUnlockPadlock = (code: string): boolean => {
    if (!engineRef.current) return false;
    return engineRef.current.submitPadlockCode(code);
  };

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* 1. Isolated 3D WebGL Canvas Container */}
      <div ref={canvasMountRef} className="absolute inset-0 w-full h-full">
        <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
      </div>

      {/* 2. Atmospheric Prelude Loading Screen */}
      {showLoadingScreen && (
        <LoadingScreen onComplete={handleLoadingComplete} />
      )}

      {/* 3. Main Menu Overlay */}
      {!showLoadingScreen && showTitleScreen && (
        <TitleScreen
          onStartSolo={handleStartSolo}
          onStartCoop={handleStartCoop}
          onOpenRojoHub={() => setShowRojoHub(true)}
          lanternUnlocked={stats.lanternSkinUnlocked}
        />
      )}

      {/* 4. In-Game Low-Occlusion HUD */}
      {!showLoadingScreen && !showTitleScreen && currentAct !== 'GameOver' && currentAct !== 'Victory' && (
        <HorrorHUD
          stats={stats}
          currentAct={currentAct}
          promptText={promptText}
          targetHideInfo={targetHideInfo}
          isMuted={isMuted}
          isCrouching={isCrouching}
          onToggleMute={handleToggleMute}
          onOpenRojoHub={() => {
            setShowRojoHub(true);
            if (document.pointerLockElement) document.exitPointerLock();
          }}
        />
      )}

      {/* 5. Padlock Modal */}
      {showPadlockModal && (
        <PadlockModal
          onUnlock={handleUnlockPadlock}
          onClose={() => setShowPadlockModal(false)}
          isPowerRestored={stats.isGeneratorRestored}
        />
      )}

      {/* 6. Lore Note Reader Modal */}
      {activeLoreNote && (
        <LoreNoteModal
          title={activeLoreNote.title}
          body={activeLoreNote.body}
          onClose={() => setActiveLoreNote(null)}
        />
      )}

      {/* 7. Grab Escape Struggle Minigame */}
      {activeGrabMinigame && currentAct !== 'GameOver' && currentAct !== 'Victory' && (
        <GrabEscapeModal
          minigameType={activeGrabMinigame}
          onFeedback={(kind) => engineRef.current?.playGrabStruggleFeedback(kind)}
          onComplete={(escaped) => {
            setActiveGrabMinigame(null);
            engineRef.current?.resolveGrabEscape(escaped);
          }}
        />
      )}

      {/* 8. Game Over Modal */}
      {currentAct === 'GameOver' && (
        <GameOverModal
          stats={stats}
          onRestart={handleRestart}
          onOpenRojoHub={() => setShowRojoHub(true)}
        />
      )}

      {/* 9. Victory Modal */}
      {currentAct === 'Victory' && (
        <VictoryModal
          stats={stats}
          onRestart={handleRestart}
          onOpenRojoHub={() => setShowRojoHub(true)}
        />
      )}

      {/* 10. Rojo Architecture & Luau Code Hub */}
      {showRojoHub && <RojoExportHub onClose={() => setShowRojoHub(false)} />}

      {/* 11. Pause & Settings Modal */}
      <SettingsPauseModal
        isOpen={isPaused}
        settings={settings}
        onChange={(next) => {
          setSettings(next);
          SettingsStore.save(next);
          engineRef.current?.applySettings(next);
        }}
        onResume={() => engineRef.current?.setPaused(false)}
        onSaveCheckpoint={() => engineRef.current?.saveCheckpoint() ?? false}
        onResumeCheckpoint={() =>
          engineRef.current?.resumeFromCheckpoint() ?? {
            resumed: false,
            error: 'Engine not initialized',
          }
        }
        onQuitToTitle={() => {
          engineRef.current?.setPaused(false);
          setShowTitleScreen(true);
        }}
      />

      {/* 12. Mobile Touch Controls Overlay */}
      {settings.mobileControlsEnabled && !showTitleScreen && !showLoadingScreen && !isPaused && (
        <div className="fixed inset-x-4 bottom-4 z-40 flex items-end justify-between pointer-events-none">
          <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
            <div />
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyW', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyW', false)}
              className="w-12 h-12 rounded bg-stone-900/80 border border-stone-700 text-stone-200 font-bold"
            >W</button>
            <div />
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyA', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyA', false)}
              className="w-12 h-12 rounded bg-stone-900/80 border border-stone-700 text-stone-200 font-bold"
            >A</button>
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyS', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyS', false)}
              className="w-12 h-12 rounded bg-stone-900/80 border border-stone-700 text-stone-200 font-bold"
            >S</button>
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyD', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyD', false)}
              className="w-12 h-12 rounded bg-stone-900/80 border border-stone-700 text-stone-200 font-bold"
            >D</button>
          </div>
          <div className="flex flex-col gap-2 pointer-events-auto">
            <button
              onClick={() => engineRef.current?.setPaused(true)}
              className="px-3 py-2 rounded bg-stone-900/80 border border-stone-700 text-xs text-stone-200"
            >Pause</button>
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyE', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyE', false)}
              className="px-3 py-2 rounded bg-amber-700/80 border border-amber-500 text-xs text-white font-semibold"
            >Interact</button>
            <button
              onTouchStart={() => engineRef.current?.setVirtualKey('KeyF', true)}
              onTouchEnd={() => engineRef.current?.setVirtualKey('KeyF', false)}
              className="px-3 py-2 rounded bg-stone-800/80 border border-stone-600 text-xs text-stone-200"
            >Light</button>
          </div>
        </div>
      )}
    </div>
  );
}
