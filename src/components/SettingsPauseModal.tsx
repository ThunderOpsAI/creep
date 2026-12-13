import React, { useEffect, useState } from 'react';
import {
  DEFAULT_KEYBINDS,
  GameSettings,
  JumpscareIntensity,
  KeybindMap,
} from '../game/systems/SettingsStore';
import { QualityPreset } from '../game/systems/RenderSystem';
import { ColorblindPreset, FilmStockPreset } from '../game/systems/GameState';

interface SettingsPauseModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResume: () => void;
  onSaveCheckpoint: () => boolean;
  onResumeCheckpoint: () => { resumed: boolean; error?: string };
  onQuitToTitle: () => void;
  onAudioCalibrationTest?: (dir: 'left' | 'right' | 'behind') => void;
  onEnterPhotoMode?: () => void;
}

const KEYBIND_LABELS: { action: keyof KeybindMap; label: string }[] = [
  { action: 'interact', label: 'Interact / Hide' },
  { action: 'flashlight', label: 'Flashlight' },
  { action: 'focusBeam', label: 'Beam Focus (Wide/Tight)' },
  { action: 'crouch', label: 'Crouch' },
  { action: 'sprint', label: 'Sprint' },
  { action: 'holdBreath', label: 'Hold Breath' },
  { action: 'dynamo', label: 'Dynamo Crank' },
  { action: 'zippo', label: 'Zippo Lighter' },
  { action: 'camera', label: 'Polaroid Flash' },
  { action: 'bottle', label: 'Throw Bottle' },
  { action: 'chalk', label: 'Chalk Trail Mark' },
  { action: 'timer', label: 'Kitchen Timer Decoy' },
  { action: 'syringe', label: 'Adrenaline Syringe' },
  { action: 'barricade', label: 'Barricade Door' },
  { action: 'leanLeft', label: 'Lean Left' },
  { action: 'leanRight', label: 'Lean Right' },
  { action: 'map', label: 'Estate Blueprint' },
  { action: 'journal', label: 'Field Journal & Codex' },
  { action: 'pingWheel', label: 'Co-op Ping Wheel' },
];

export const SettingsPauseModal: React.FC<SettingsPauseModalProps> = ({
  isOpen,
  settings,
  onChange,
  onResume,
  onSaveCheckpoint,
  onResumeCheckpoint,
  onQuitToTitle,
  onAudioCalibrationTest,
  onEnterPhotoMode,
}) => {
  const [checkpointMessage, setCheckpointMessage] = useState<string | null>(null);
  const [tab, setTab] = useState<'general' | 'controls'>('general');
  const [listeningAction, setListeningAction] = useState<keyof KeybindMap | null>(null);

  useEffect(() => {
    if (!listeningAction) return;
    const onKeyDown = (e: KeyboardEvent) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.code === 'Escape') {
        setListeningAction(null);
        return;
      }
      onChange({
        ...settings,
        keybinds: {
          ...settings.keybinds,
          [listeningAction]: e.code,
        },
      });
      setListeningAction(null);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [listeningAction, settings, onChange]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 text-stone-200 overflow-y-auto">
      <div className="w-full max-w-lg rounded-lg border border-stone-700 bg-stone-950 p-6 shadow-2xl space-y-4 my-4">
        <div className="flex items-center justify-between border-b border-stone-800 pb-3">
          <h2 className="font-gothic text-xl font-bold tracking-widest text-amber-400 uppercase">
            Paused
          </h2>
          <div className="flex gap-2 font-mono text-xs">
            <button
              onClick={() => setTab('general')}
              className={`px-3 py-1 rounded border cursor-pointer ${
                tab === 'general'
                  ? 'bg-amber-950/70 border-amber-500 text-amber-200 font-bold'
                  : 'bg-stone-900 border-stone-800 text-stone-400'
              }`}
            >
              Audio &amp; Visuals
            </button>
            <button
              onClick={() => setTab('controls')}
              className={`px-3 py-1 rounded border cursor-pointer ${
                tab === 'controls'
                  ? 'bg-amber-950/70 border-amber-500 text-amber-200 font-bold'
                  : 'bg-stone-900 border-stone-800 text-stone-400'
              }`}
            >
              Keybinds &amp; Input
            </button>
          </div>
        </div>

        {tab === 'general' ? (
          <div className="space-y-3 text-sm">
            <label className="block">
              <span className="flex justify-between">
                <span>Master Volume</span>
                <span className="font-mono tabular-nums">{Math.round(settings.volume * 100)}%</span>
              </span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.volume}
                onChange={(e) => onChange({ ...settings, volume: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <span className="flex justify-between">
                <span>Mouse Sensitivity</span>
                <span className="font-mono tabular-nums">{(settings.sensitivity * 1000).toFixed(1)}</span>
              </span>
              <input
                type="range"
                min={0.0008}
                max={0.005}
                step={0.0002}
                value={settings.sensitivity}
                onChange={(e) => onChange({ ...settings, sensitivity: parseFloat(e.target.value) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="block">
              <span className="flex justify-between">
                <span>Field of View (FOV)</span>
                <span className="font-mono tabular-nums">{settings.fov}°</span>
              </span>
              <input
                type="range"
                min={60}
                max={105}
                step={1}
                value={settings.fov}
                onChange={(e) => onChange({ ...settings, fov: parseInt(e.target.value, 10) })}
                className="w-full accent-amber-500"
              />
            </label>

            <label className="flex items-center justify-between">
              <span>Graphics Quality</span>
              <select
                value={settings.quality}
                onChange={(e) => onChange({ ...settings, quality: e.target.value as QualityPreset })}
                className="rounded bg-stone-900 border border-stone-700 px-2 py-1 text-xs font-mono"
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
              </select>
            </label>

            <label className="flex items-center justify-between">
              <span>Jumpscare Intensity</span>
              <select
                value={settings.jumpscareIntensity}
                onChange={(e) =>
                  onChange({ ...settings, jumpscareIntensity: e.target.value as JumpscareIntensity })
                }
                className="rounded bg-stone-900 border border-stone-700 px-2 py-1 text-xs font-mono"
              >
                <option value="full">Full</option>
                <option value="reduced">Reduced</option>
                <option value="minimal">Minimal (Accessible)</option>
              </select>
            </label>

            <label className="flex items-center justify-between">
              <span>1974 Super-8 Film Stock</span>
              <select
                value={settings.filmStock}
                onChange={(e) => onChange({ ...settings, filmStock: e.target.value as FilmStockPreset })}
                className="rounded bg-stone-900 border border-stone-700 px-2 py-1 text-xs font-mono"
              >
                <option value="standard">Standard 1974</option>
                <option value="kodachrome74">Kodachrome 74</option>
                <option value="noirBW">Noir Silver B&amp;W</option>
                <option value="cryptGreen">Crypt Phosphor</option>
                <option value="sepiaArchive">Sepia Archive</option>
              </select>
            </label>

            <label className="flex items-center justify-between">
              <span>Colorblind Filter</span>
              <select
                value={settings.colorblindMode}
                onChange={(e) => onChange({ ...settings, colorblindMode: e.target.value as ColorblindPreset })}
                className="rounded bg-stone-900 border border-stone-700 px-2 py-1 text-xs font-mono"
              >
                <option value="none">None</option>
                <option value="protanopia">Protanopia</option>
                <option value="deuteranopia">Deuteranopia</option>
                <option value="tritanopia">Tritanopia</option>
              </select>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-stone-800 text-xs">
              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Closed Captions</span>
                <input
                  type="checkbox"
                  checked={settings.closedCaptions}
                  onChange={(e) => onChange({ ...settings, closedCaptions: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Diegetic Wristwatch HUD</span>
                <input
                  type="checkbox"
                  checked={settings.diegeticHud}
                  onChange={(e) => onChange({ ...settings, diegeticHud: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Night Mode Compression</span>
                <input
                  type="checkbox"
                  checked={settings.nightAudioMode}
                  onChange={(e) => onChange({ ...settings, nightAudioMode: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>High-Contrast Prompts</span>
                <input
                  type="checkbox"
                  checked={settings.highContrastOutlines}
                  onChange={(e) => onChange({ ...settings, highContrastOutlines: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Perf FPS / Draw HUD</span>
                <input
                  type="checkbox"
                  checked={settings.showPerfOverlay}
                  onChange={(e) => onChange({ ...settings, showPerfOverlay: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Auto-Adaptive Quality</span>
                <input
                  type="checkbox"
                  checked={settings.autoAdaptiveQuality}
                  onChange={(e) => onChange({ ...settings, autoAdaptiveQuality: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Touch Controls Overlay</span>
                <input
                  type="checkbox"
                  checked={settings.mobileControlsEnabled}
                  onChange={(e) => onChange({ ...settings, mobileControlsEnabled: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>

              <label className="flex items-center justify-between bg-stone-900/70 px-3 py-1.5 rounded border border-stone-800 cursor-pointer">
                <span>Invert Look Y-Axis</span>
                <input
                  type="checkbox"
                  checked={settings.invertY}
                  onChange={(e) => onChange({ ...settings, invertY: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>

            {/* #110 Spatial Audio Calibration Test Panel */}
            {onAudioCalibrationTest && (
              <div className="pt-2 border-t border-stone-800">
                <div className="text-[11px] font-mono text-stone-400 mb-1.5">SPATIAL AUDIO CALIBRATION TEST</div>
                <div className="grid grid-cols-3 gap-2 font-mono text-xs">
                  <button
                    onClick={() => onAudioCalibrationTest('left')}
                    className="py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 cursor-pointer"
                  >
                    Test Left
                  </button>
                  <button
                    onClick={() => onAudioCalibrationTest('behind')}
                    className="py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 cursor-pointer"
                  >
                    Test Behind
                  </button>
                  <button
                    onClick={() => onAudioCalibrationTest('right')}
                    className="py-1.5 rounded border border-stone-700 bg-stone-900 hover:border-amber-500 cursor-pointer"
                  >
                    Test Right
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-3 text-xs font-mono">
            <div className="grid grid-cols-2 gap-2">
              <label className="flex items-center justify-between bg-stone-900 px-3 py-2 rounded border border-stone-800 cursor-pointer">
                <span>Toggle Crouch</span>
                <input
                  type="checkbox"
                  checked={settings.toggleCrouch}
                  onChange={(e) => onChange({ ...settings, toggleCrouch: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
              <label className="flex items-center justify-between bg-stone-900 px-3 py-2 rounded border border-stone-800 cursor-pointer">
                <span>Toggle Sprint</span>
                <input
                  type="checkbox"
                  checked={settings.toggleSprint}
                  onChange={(e) => onChange({ ...settings, toggleSprint: e.target.checked })}
                  className="accent-amber-500"
                />
              </label>
            </div>

            <div className="max-h-56 overflow-y-auto space-y-1.5 pr-1">
              {KEYBIND_LABELS.map(({ action, label }) => {
                const isListening = listeningAction === action;
                return (
                  <div
                    key={action}
                    className="flex items-center justify-between bg-stone-900/80 border border-stone-800 rounded px-3 py-1.5"
                  >
                    <span className="text-stone-300">{label}</span>
                    <button
                      onClick={() => setListeningAction(action)}
                      className={`px-2.5 py-1 rounded border text-[11px] cursor-pointer ${
                        isListening
                          ? 'bg-amber-600 text-black border-amber-400 font-bold'
                          : 'bg-stone-950 border-stone-700 text-amber-200 hover:border-amber-500'
                      }`}
                    >
                      {isListening ? 'Press any key...' : settings.keybinds[action]}
                    </button>
                  </div>
                );
              })}
            </div>

            <button
              onClick={() => onChange({ ...settings, keybinds: { ...DEFAULT_KEYBINDS } })}
              className="w-full py-1.5 rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 text-stone-300 cursor-pointer"
            >
              Reset Keybinds to Defaults
            </button>
          </div>
        )}

        {checkpointMessage && (
          <p className="text-xs font-mono text-amber-300 text-center">{checkpointMessage}</p>
        )}

        <div className="flex flex-col gap-2 pt-2">
          <button
            onClick={onResume}
            className="w-full rounded bg-amber-600 hover:bg-amber-500 py-2 font-semibold text-black cursor-pointer"
          >
            Resume
          </button>
          {onEnterPhotoMode && (
            <button
              onClick={() => {
                onResume();
                onEnterPhotoMode();
              }}
              className="w-full rounded border border-amber-700/70 bg-stone-900 hover:bg-stone-800 py-1.5 text-xs font-mono text-amber-200 cursor-pointer"
            >
              Launch Free-Cam Photo Mode [P]
            </button>
          )}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => {
                const saved = onSaveCheckpoint();
                setCheckpointMessage(saved ? 'Checkpoint saved.' : 'Failed to save checkpoint.');
              }}
              className="rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 py-2 text-xs cursor-pointer"
            >
              Save Checkpoint
            </button>
            <button
              onClick={() => {
                const res = onResumeCheckpoint();
                if (res.resumed) {
                  setCheckpointMessage('Checkpoint loaded.');
                  onResume();
                } else {
                  setCheckpointMessage(res.error ?? 'No saved checkpoint found.');
                }
              }}
              className="rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 py-2 text-xs cursor-pointer"
            >
              Load Checkpoint
            </button>
          </div>
          <button
            onClick={onQuitToTitle}
            className="w-full rounded border border-red-900/60 bg-red-950/40 hover:bg-red-900/50 py-2 text-red-300 text-sm cursor-pointer"
          >
            Quit to Title
          </button>
        </div>
      </div>
    </div>
  );
};

interface AssetLoadingBarProps {
  loadedAssets: number;
  totalAssets: number;
  currentLabel: string;
}

export const AssetLoadingBar: React.FC<AssetLoadingBarProps> = ({
  loadedAssets,
  totalAssets,
  currentLabel,
}) => {
  const pct = totalAssets > 0 ? Math.min(100, Math.round((loadedAssets / totalAssets) * 100)) : 0;
  return (
    <div className="w-full max-w-md space-y-2">
      <div className="flex justify-between text-xs text-stone-400">
        <span>{currentLabel}</span>
        <span>{pct}% ({loadedAssets}/{totalAssets})</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded bg-stone-800">
        <div
          className="h-full bg-amber-500 transition-all duration-150"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
};
