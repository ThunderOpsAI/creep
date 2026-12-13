import React from 'react';
import { CoopPingMessage } from '../game/systems/GameState';

interface CoopPingWheelProps {
  onSelectPing: (label: CoopPingMessage['label']) => void;
  onClose: () => void;
}

const PING_OPTIONS: { label: CoopPingMessage['label']; hint: string }[] = [
  { label: 'Stay Quiet', hint: 'Hold breath / crouch' },
  { label: 'Stalker Here', hint: 'Alert squad to threat' },
  { label: 'Need Battery', hint: 'Request D-cell spare' },
  { label: 'Follow Me', hint: 'Lead to objective' },
];

export const CoopPingWheel: React.FC<CoopPingWheelProps> = ({ onSelectPing, onClose }) => {
  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/55">
      <div className="w-80 border border-[#614c34] bg-[#120f0c] p-4 text-[#e7dfd1] shadow-2xl">
        <div className="mb-3 text-center font-['Cinzel'] text-xs font-bold tracking-[0.18em] text-[#c59b5f]">
          SQUAD RADIO PING WHEEL
        </div>
        <div className="grid grid-cols-2 gap-2.5">
          {PING_OPTIONS.map((opt) => (
            <button
              key={opt.label}
              onClick={() => {
                onSelectPing(opt.label);
                onClose();
              }}
              className="border border-[#433627] bg-[#1b1611] px-3 py-3 text-left transition-colors hover:border-[#c59b5f] hover:bg-[#271f17]"
            >
              <div className="font-['JetBrains_Mono'] text-xs font-bold text-[#f2e8d5]">{opt.label}</div>
              <div className="mt-0.5 font-['JetBrains_Mono'] text-[10px] text-[#9b8d79]">{opt.hint}</div>
            </button>
          ))}
        </div>
        <button
          onClick={onClose}
          className="mt-3 w-full border border-[#3a2f23] bg-[#0e0c0a] py-1.5 font-['JetBrains_Mono'] text-[10px] text-[#8d7f6c] hover:text-white"
        >
          CLOSE [ESC]
        </button>
      </div>
    </div>
  );
};
