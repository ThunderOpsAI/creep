import React from 'react';
import { GameSettings, JumpscareIntensity } from '../game/systems/SettingsStore';
import { QualityPreset } from '../game/systems/RenderSystem';

interface SettingsPauseModalProps {
  isOpen: boolean;
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onResume: () => void;
  onSaveCheckpoint: () => boolean;
  onResumeCheckpoint: () => { resumed: boolean; error?: string };
  onQuitToTitle: () => void;
}

export const SettingsPauseModal: React.FC<SettingsPauseModalProps> = ({
  isOpen,
  settings,
  onChange,
  onResume,
  onSaveCheckpoint,
  onResumeCheckpoint,
  onQuitToTitle,
}) => {
  const [checkpointMessage, setCheckpointMessage] = React.useState<string | null>(null);
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 text-stone-200">
      <div className="w-full max-w-md rounded-lg border border-stone-700 bg-stone-950 p-6 shadow-2xl space-y-5">
        <h2 className="text-xl font-bold tracking-widest text-amber-400 uppercase">Paused</h2>

        <div className="space-y-3 text-sm">
          <label className="block">
            <span className="flex justify-between">
              <span>Master Volume</span>
              <span>{Math.round(settings.volume * 100)}%</span>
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
              <span>{(settings.sensitivity * 1000).toFixed(1)}</span>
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
              <span>{settings.fov}°</span>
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
              className="rounded bg-stone-900 border border-stone-700 px-2 py-1"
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
              className="rounded bg-stone-900 border border-stone-700 px-2 py-1"
            >
              <option value="full">Full</option>
              <option value="reduced">Reduced</option>
              <option value="minimal">Minimal (Accessible)</option>
            </select>
          </label>

          <label className="flex items-center justify-between">
            <span>Touch Controls Overlay</span>
            <input
              type="checkbox"
              checked={settings.mobileControlsEnabled}
              onChange={(e) => onChange({ ...settings, mobileControlsEnabled: e.target.checked })}
              className="accent-amber-500"
            />
          </label>
        </div>

        {checkpointMessage && (
          <p className="text-xs text-amber-300 text-center">{checkpointMessage}</p>
        )}

        <div className="flex flex-col gap-2 pt-2">
          <button
            onClick={onResume}
            className="w-full rounded bg-amber-600 hover:bg-amber-500 py-2 font-semibold text-black"
          >
            Resume
          </button>
          <button
            onClick={() => {
              const saved = onSaveCheckpoint();
              setCheckpointMessage(saved ? 'Checkpoint saved.' : 'Failed to save checkpoint.');
            }}
            className="w-full rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 py-2"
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
            className="w-full rounded border border-stone-700 bg-stone-900 hover:bg-stone-800 py-2"
          >
            Resume Checkpoint
          </button>
          <button
            onClick={onQuitToTitle}
            className="w-full rounded border border-red-900/60 bg-red-950/40 hover:bg-red-900/50 py-2 text-red-300"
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
