import React, { useEffect, useRef, useState } from 'react';
import { HorrorEngine, GrabMinigameType } from './game/HorrorEngine';
import { GameStats, HideStyle, INITIAL_GAME_STATE, LevelAct, SurvivalPerk } from './game/systems/GameState';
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
import { BreakerPanelModal } from './components/BreakerPanelModal';
import { EstateMapModal } from './components/EstateMapModal';
import { VhsPlayerModal } from './components/VhsPlayerModal';
import { MobileTouchControls } from './components/MobileTouchControls';
import { EvidenceJournalModal } from './components/EvidenceJournalModal';
import { LockpickModal } from './components/LockpickModal';
import { CoopPingWheel } from './components/CoopPingWheel';
import { GameSettings, SettingsStore } from './game/systems/SettingsStore';
import { CheckpointSystem } from './game/systems/CheckpointSystem';
import { PostProcessSystem } from './game/systems/PostProcessSystem';

const postProcessEval = new PostProcessSystem();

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
  const [showBreakerModal, setShowBreakerModal] = useState<boolean>(false);
  const [showMapModal, setShowMapModal] = useState<boolean>(false);
  const [showVhsModal, setShowVhsModal] = useState<boolean>(false);
  const [showJournalModal, setShowJournalModal] = useState<boolean>(false);
  const [activeLockpickCabinetId, setActiveLockpickCabinetId] = useState<string | null>(null);
  const [showPingWheel, setShowPingWheel] = useState<boolean>(false);
  const [activeGrabMinigame, setActiveGrabMinigame] = useState<GrabMinigameType | null>(null);
  const [isPaused, setIsPaused] = useState<boolean>(false);
  const [settings, setSettings] = useState<GameSettings>(() => SettingsStore.load());
  const [hasCheckpoint, setHasCheckpoint] = useState<boolean>(() => Boolean(CheckpointSystem.load().data));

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
      if (document.pointerLockElement) document.exitPointerLock();
    };

    engine.onOpenPadlockUI = () => {
      setShowPadlockModal(true);
      if (document.pointerLockElement) document.exitPointerLock();
    };

    engine.onOpenBreakerUI = () => {
      setShowBreakerModal(true);
      if (document.pointerLockElement) document.exitPointerLock();
    };

    engine.onToggleMapUI = () => {
      setShowMapModal((prev) => {
        const next = !prev;
        if (next && document.pointerLockElement) document.exitPointerLock();
        return next;
      });
    };

    engine.onOpenVhsUI = () => {
      setShowVhsModal(true);
      if (document.pointerLockElement) document.exitPointerLock();
    };

    engine.onOpenJournalUI = () => {
      setShowJournalModal((prev) => {
        const next = !prev;
        if (next && document.pointerLockElement) document.exitPointerLock();
        return next;
      });
    };

    engine.onOpenLockpickUI = (cabinetId: string) => {
      setActiveLockpickCabinetId(cabinetId);
      if (document.pointerLockElement) document.exitPointerLock();
    };

    engine.onPingWheelChange = (open: boolean) => {
      setShowPingWheel(open);
      if (open && document.pointerLockElement) document.exitPointerLock();
    };

    engine.onGrabStarted = (minigameType: GrabMinigameType) => {
      setActiveLoreNote(null);
      setShowPadlockModal(false);
      setShowBreakerModal(false);
      setShowMapModal(false);
      setShowVhsModal(false);
      setShowJournalModal(false);
      setActiveLockpickCabinetId(null);
      setShowPingWheel(false);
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
    mutators: {
      zippoOnly: boolean;
      monochromeVHS: boolean;
      relentlessStalker: boolean;
      fragileSanity: boolean;
      doppelgangerPhantom?: boolean;
    },
    isBlueLantern: boolean,
    perk: SurvivalPerk
  ) => {
    setShowTitleScreen(false);
    if (engineRef.current) {
      engineRef.current.stats.soloMutators = mutators;
      engineRef.current.stats.isBlueLantern = isBlueLantern;
      engineRef.current.setEquippedPerk(perk);
      engineRef.current.soundSynth.activate();
      engineRef.current.startAct1(true);
    }
  };

  const handleStartDailyChallenge = () => {
    setShowTitleScreen(false);
    if (engineRef.current) {
      engineRef.current.soundSynth.activate();
      engineRef.current.startDailyChallenge();
    }
  };

  const handleContinueCheckpoint = () => {
    if (!engineRef.current) return;
    engineRef.current.soundSynth.activate();
    const res = engineRef.current.resumeFromCheckpoint();
    if (res.resumed) {
      setShowTitleScreen(false);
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
    setShowBreakerModal(false);
    setShowMapModal(false);
    setShowVhsModal(false);
    setShowJournalModal(false);
    setActiveLockpickCabinetId(null);
    setShowPingWheel(false);
    if (engineRef.current) {
      engineRef.current.restartGame();
    }
    setShowTitleScreen(true);
  };

  const handleUnlockPadlock = (code: string): boolean => {
    if (!engineRef.current) return false;
    return engineRef.current.submitPadlockCode(code);
  };

  const filmUniforms = postProcessEval.compute(
    stats.sanity,
    stats.stressLevel,
    false,
    settings.jumpscareIntensity,
    {
      heartRateBpm: stats.heartRateBpm,
      oxygen: stats.oxygen,
      isWounded: stats.isWounded,
      mudVignetteTimer: stats.mudVignetteTimer,
      lensGlareIntensity: stats.lensGlareIntensity,
      filmStock: settings.filmStock,
      colorblindMode: settings.colorblindMode,
      monochromeVHS: stats.soloMutators.monochromeVHS,
    }
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black select-none">
      {/* 1. Isolated 3D WebGL Canvas Container (#80 Film Stock + #115 Colorblind Filter) */}
      <div
        ref={canvasMountRef}
        className="absolute inset-0 w-full h-full"
        style={filmUniforms.filmCssFilter ? { filter: filmUniforms.filmCssFilter } : undefined}
      >
        <canvas ref={canvasRef} className="w-full h-full block cursor-crosshair" />
      </div>

      {/* 2. Atmospheric Prelude Loading Screen */}
      {showLoadingScreen && <LoadingScreen onComplete={handleLoadingComplete} />}

      {/* 3. Main Menu Overlay */}
      {!showLoadingScreen && showTitleScreen && (
        <TitleScreen
          onStartSolo={handleStartSolo}
          onStartDailyChallenge={handleStartDailyChallenge}
          onStartCoop={handleStartCoop}
          onContinueCheckpoint={handleContinueCheckpoint}
          hasCheckpoint={hasCheckpoint}
          onOpenRojoHub={() => setShowRojoHub(true)}
          lanternUnlocked={stats.lanternSkinUnlocked}
          sandboxDifficulty={settings.sandboxDifficulty}
          onUpdateSandboxDifficulty={(nextSandbox) => {
            const next = { ...settings, sandboxDifficulty: nextSandbox };
            setSettings(next);
            SettingsStore.save(next);
            engineRef.current?.applySettings(next);
          }}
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
          closedCaptions={settings.closedCaptions}
          diegeticHud={settings.diegeticHud}
          showPerfOverlay={settings.showPerfOverlay}
          highContrastOutlines={settings.highContrastOutlines}
          onToggleMute={handleToggleMute}
          onOpenMap={() => {
            setShowMapModal(true);
            if (document.pointerLockElement) document.exitPointerLock();
          }}
          onOpenJournal={() => {
            setShowJournalModal(true);
            if (document.pointerLockElement) document.exitPointerLock();
          }}
          onExitPhotoMode={() => engineRef.current?.togglePhotoMode()}
          onSelectToolSlot={(slot) => engineRef.current?.selectToolSlot(slot)}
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
          onTumblerClick={(jammed) => engineRef.current?.playPadlockClick(jammed)}
          onClose={() => setShowPadlockModal(false)}
          isPowerRestored={stats.isGeneratorRestored}
        />
      )}

      {/* 5b. Tactile 1974 Breaker Panel Minigame Modal (#31) */}
      {showBreakerModal && (
        <BreakerPanelModal
          onToggleClick={(jammed) => engineRef.current?.playPadlockClick(jammed)}
          onComplete={() => engineRef.current?.completeBreakerRestoration()}
          onClose={() => setShowBreakerModal(false)}
        />
      )}

      {/* 5c. Collectible 5-Floor Estate Blueprint Map Modal (#52) */}
      {showMapModal && (
        <EstateMapModal
          currentFloor={stats.currentFloor}
          currentRoomName={stats.currentRoomName}
          visitedRooms={stats.visitedRooms}
          hasBlueprint={stats.hasEstateBlueprint}
          onClose={() => setShowMapModal(false)}
        />
      )}

      {/* 5d. Playable 1974 CRT VHS Tape Modal (#40) */}
      {showVhsModal && (
        <VhsPlayerModal
          recoveredTapes={stats.vhsTapesRecovered}
          onClose={() => setShowVhsModal(false)}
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
          flashBulbs={stats.cameraFlashBulbs}
          onFlashbulbCounter={() => {
            setActiveGrabMinigame(null);
            engineRef.current?.useFlashbulbCounterEscape();
          }}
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

      {/* 5e. Harlan Field Journal & Evidence Codex (#111) */}
      {showJournalModal && (
        <EvidenceJournalModal
          entries={stats.journalEntries}
          photos={stats.photoEvidence}
          padlockCode={stats.padlockCode}
          isPadlockUnlocked={stats.isPadlockUnlocked}
          dominantHabit={stats.dominantHabit}
          onClose={() => setShowJournalModal(false)}
        />
      )}

      {/* 5f. Apothecary Lockpicking Tension Minigame (#96) */}
      {activeLockpickCabinetId && (
        <LockpickModal
          cabinetId={activeLockpickCabinetId}
          onSuccess={(id) => {
            engineRef.current?.completeLockedMedicineCabinet(id);
            setActiveLockpickCabinetId(null);
          }}
          onNoiseFail={() => engineRef.current?.playPadlockClick(true)}
          onClose={() => setActiveLockpickCabinetId(null)}
        />
      )}

      {/* 5g. Co-op Squad Ping Radial Wheel (#118) */}
      {showPingWheel && !showTitleScreen && !isPaused && (
        <CoopPingWheel
          onSelectPing={(label) => engineRef.current?.triggerCoopPing(label)}
          onClose={() => setShowPingWheel(false)}
        />
      )}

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
        onSaveCheckpoint={() => {
          const ok = engineRef.current?.saveCheckpoint() ?? false;
          if (ok) setHasCheckpoint(true);
          return ok;
        }}
        onResumeCheckpoint={() =>
          engineRef.current?.resumeFromCheckpoint() ?? {
            resumed: false,
            error: 'Engine not initialized',
          }
        }
        onAudioCalibrationTest={(dir) => engineRef.current?.playAudioCalibrationTest(dir)}
        onEnterPhotoMode={() => engineRef.current?.togglePhotoMode()}
        onQuitToTitle={() => {
          engineRef.current?.setPaused(false);
          setHasCheckpoint(Boolean(CheckpointSystem.load().data));
          setShowTitleScreen(true);
        }}
      />

      {/* 12. Mobile Touch Controls Overlay (#55) */}
      {settings.mobileControlsEnabled && !showTitleScreen && !showLoadingScreen && !isPaused && (
        <MobileTouchControls
          onVirtualKey={(code, pressed) => engineRef.current?.setVirtualKey(code, pressed)}
          onLookDelta={(dx, dy) => engineRef.current?.addLookDelta(dx, dy)}
          onPause={() => engineRef.current?.setPaused(true)}
        />
      )}
    </div>
  );
}
