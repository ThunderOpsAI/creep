import React, { useMemo, useState } from 'react';
import { KeyRound, X } from 'lucide-react';

interface LockpickModalProps {
  cabinetId: string;
  onSuccess: (cabinetId: string) => void;
  onNoiseFail: () => void;
  onClose: () => void;
}

export const LockpickModal: React.FC<LockpickModalProps> = ({
  cabinetId,
  onSuccess,
  onNoiseFail,
  onClose,
}) => {
  const sweetSpot = useMemo(() => 22 + Math.floor(Math.random() * 56), []);
  const [angle, setAngle] = useState<number>(50);
  const [pinsCleared, setPinsCleared] = useState<number>(0);
  const [statusMsg, setStatusMsg] = useState<string>('Slide the hairpin to find the binding tumbler pin, then apply torque.');
  const [failedCount, setFailedCount] = useState<number>(0);

  const distance = Math.abs(angle - sweetSpot);
  const inSweetSpot = distance <= 10;

  const handleTurnCylinder = () => {
    if (inSweetSpot) {
      const nextPins = pinsCleared + 1;
      if (nextPins >= 2) {
        onSuccess(cabinetId);
      } else {
        setPinsCleared(nextPins);
        setStatusMsg('First tumbler set! Keep tension steady and turn once more.');
      }
    } else {
      setFailedCount((c) => c + 1);
      onNoiseFail();
      setStatusMsg(
        distance <= 22
          ? 'Close — slight metallic scrape! Adjust the hairpin angle slightly.'
          : 'Hard tension jam! The metallic snap echoed down the hallway.'
      );
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4">
      <div className="w-full max-w-md border border-[#5c4832] bg-[#13100d] p-6 text-[#e7dfd1] shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-[#3a2f22] pb-3">
          <div className="flex items-center gap-2.5">
            <KeyRound className="h-5 w-5 text-[#c59b5f]" />
            <h2 className="font-['Cinzel'] text-base font-bold tracking-[0.14em]">
              APOTHECARY LOCKPICK
            </h2>
          </div>
          <button
            onClick={onClose}
            className="border border-[#4a3b2a] bg-[#1c1713] p-1 text-[#bfb29e] hover:border-[#c59b5f]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Visual Lock Cylinder */}
        <div className="my-5 flex flex-col items-center">
          <div className="relative flex h-32 w-32 items-center justify-center rounded-full border-4 border-[#6d593e] bg-[#1b1713]">
            <div
              className="h-20 w-2 bg-[#c59b5f] transition-transform duration-75"
              style={{ transform: `rotate(${(angle - 50) * 1.5}deg)` }}
            />
            <div className="absolute bottom-2 font-['JetBrains_Mono'] text-[10px] text-[#a99880]">
              PINS {pinsCleared}/2
            </div>
          </div>

          <div className="mt-5 w-full">
            <div className="mb-1 flex justify-between font-['JetBrains_Mono'] text-[11px] text-[#a99880]">
              <span>HAIRPIN ANGLE</span>
              <span>{angle}°</span>
            </div>
            <input
              type="range"
              min={5}
              max={95}
              value={angle}
              onChange={(e) => setAngle(Number(e.target.value))}
              className="w-full accent-[#c59b5f]"
            />
            <div className="mt-1 flex justify-between font-['JetBrains_Mono'] text-[10px] text-[#7c705e]">
              <span>Tension Feel: {distance <= 10 ? 'SMOOTH GIVE' : distance <= 22 ? 'LIGHT RESISTANCE' : 'RIGID BIND'}</span>
              <span>Slips: {failedCount}</span>
            </div>
          </div>
        </div>

        <p className="mb-5 min-h-[36px] border border-[#32291f] bg-[#0e0c0a] p-2.5 font-['Source_Serif_4'] text-xs text-[#cfc3b0]">
          {statusMsg}
        </p>

        <div className="flex gap-3">
          <button
            onClick={handleTurnCylinder}
            className="flex-1 border border-[#c59b5f] bg-[#2a2117] py-2.5 font-['JetBrains_Mono'] text-xs font-bold tracking-wider text-[#f3e7d1] hover:bg-[#3a2d1f]"
          >
            APPLY TORQUE
          </button>
          <button
            onClick={onClose}
            className="border border-[#47392a] bg-[#171310] px-4 py-2.5 font-['JetBrains_Mono'] text-xs text-[#b5a690] hover:text-white"
          >
            CANCEL
          </button>
        </div>
      </div>
    </div>
  );
};
