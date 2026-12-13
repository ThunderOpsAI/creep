import React from 'react';
import { Flashlight, Flame, Camera, Wine, Cross } from 'lucide-react';
import { GameStats, QuickToolSlot } from '../game/systems/GameState';

interface ToolQuickWheelProps {
  stats: GameStats;
  onSelectSlot?: (slot: QuickToolSlot) => void;
}

export const ToolQuickWheel: React.FC<ToolQuickWheelProps> = ({ stats, onSelectSlot }) => {
  const slots: {
    id: QuickToolSlot;
    label: string;
    detail: string;
    icon: React.ReactNode;
    active: boolean;
  }[] = [
    {
      id: 1,
      label: 'Lantern',
      detail: `${Math.round(stats.battery)}%`,
      icon: <Flashlight className="w-3.5 h-3.5" />,
      active: stats.activeToolSlot === 1,
    },
    {
      id: 2,
      label: 'Zippo',
      detail: stats.isZippoOn ? 'LIT' : 'OFF',
      icon: <Flame className="w-3.5 h-3.5" />,
      active: stats.activeToolSlot === 2,
    },
    {
      id: 3,
      label: 'Camera',
      detail: `${stats.cameraFlashBulbs}x`,
      icon: <Camera className="w-3.5 h-3.5" />,
      active: stats.activeToolSlot === 3,
    },
    {
      id: 4,
      label: 'Bottle',
      detail: `${stats.throwableBottles}x`,
      icon: <Wine className="w-3.5 h-3.5" />,
      active: stats.activeToolSlot === 4,
    },
    {
      id: 5,
      label: 'Medkit',
      detail: `${stats.bandagesCount + stats.laudanumVials}x`,
      icon: <Cross className="w-3.5 h-3.5" />,
      active: stats.activeToolSlot === 5,
    },
  ];

  return (
    <div className="flex items-center gap-1.5 pointer-events-auto">
      {slots.map((s) => (
        <button
          key={s.id}
          onClick={() => onSelectSlot?.(s.id)}
          className={`px-2.5 py-1.5 rounded border font-mono text-[10px] flex items-center gap-1.5 transition-colors cursor-pointer ${
            s.active
              ? 'bg-amber-950/90 border-amber-500 text-amber-100'
              : 'bg-black/80 border-stone-800 text-stone-400 hover:border-stone-600'
          }`}
          title={`Select ${s.label} [${s.id}]`}
        >
          <span className="text-stone-500 font-bold">{s.id}</span>
          <span className={s.active ? 'text-amber-300' : 'text-stone-400'}>{s.icon}</span>
          <span className="hidden sm:inline">{s.label}</span>
          <span className="tabular-nums text-stone-300 font-bold">{s.detail}</span>
        </button>
      ))}
    </div>
  );
};
