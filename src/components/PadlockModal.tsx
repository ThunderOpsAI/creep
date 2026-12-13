import React, { useState } from 'react';
import { X, Lock, Unlock, AlertCircle } from 'lucide-react';

interface PadlockModalProps {
  onUnlock: (code: string) => boolean;
  onClose: () => void;
  isPowerRestored: boolean;
  onTumblerClick?: (jammed?: boolean) => void;
}

export const PadlockModal: React.FC<PadlockModalProps> = ({
  onUnlock,
  onClose,
  isPowerRestored,
  onTumblerClick,
}) => {
  const [digits, setDigits] = useState<string[]>(['0', '0', '0', '0']);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const cycleDigit = (index: number, delta: number) => {
    setErrorMsg(null);
    onTumblerClick?.(false);
    setDigits((prev) => {
      const next = [...prev];
      const cur = parseInt(next[index], 10);
      const updated = (cur + delta + 10) % 10;
      next[index] = updated.toString();
      return next;
    });
  };

  const handleAttemptUnlock = () => {
    if (!isPowerRestored) {
      onTumblerClick?.(true);
      setErrorMsg('Mechanism dead. Breaker power must be restored first at the Fusebox!');
      return;
    }

    const code = digits.join('');
    const success = onUnlock(code);
    if (!success) {
      onTumblerClick?.(true);
      setErrorMsg('Heavy tumblers jam! Invalid code rattle echoes down the hall...');
    } else {
      onTumblerClick?.(false);
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/68 p-4 animate-in fade-in duration-200">
      <div className="relative max-w-md w-full bg-[#1e2024]/95 border-2 border-[#524430] text-slate-100 rounded-lg p-6 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 transition-colors"
          title="Exit Padlock"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded bg-[#c8963e]/20 border border-[#c8963e]/50 flex items-center justify-center text-[#c8963e]">
            <Lock className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-[#e0cfab] tracking-wide">Rusted Brass Padlock</h3>
            <p className="text-xs text-slate-400">Estate Cellar Heavy Door Lock (4-Digit Rotary)</p>
          </div>
        </div>

        {!isPowerRestored && (
          <div className="mb-5 p-3 bg-amber-950/60 border border-amber-700/60 rounded text-amber-200 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
            <span>Power offline. Restore 30A fuses at East Wing breaker panel first!</span>
          </div>
        )}

        {/* 4 Dials */}
        <div className="flex justify-center items-center gap-3 my-6">
          {digits.map((digit, i) => (
            <div key={i} className="flex flex-col items-center">
              <button
                onClick={() => cycleDigit(i, 1)}
                className="w-12 h-8 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-t flex items-center justify-center font-bold text-sm"
              >
                ▲
              </button>
              <div className="w-12 h-14 bg-[#141518] border-x border-slate-700 flex items-center justify-center text-3xl font-mono font-bold text-[#e0cfab] shadow-inner">
                {digit}
              </div>
              <button
                onClick={() => cycleDigit(i, -1)}
                className="w-12 h-8 bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 rounded-b flex items-center justify-center font-bold text-sm"
              >
                ▼
              </button>
            </div>
          ))}
        </div>

        {errorMsg && (
          <div className="text-red-400 text-xs text-center font-mono my-3 bg-red-950/40 p-2 rounded border border-red-900/60">
            {errorMsg}
          </div>
        )}

        <div className="flex gap-3 mt-6">
          <button
            onClick={handleAttemptUnlock}
            className="flex-1 py-3 px-4 bg-[#8b6528] hover:bg-[#a67930] text-amber-50 font-bold rounded flex items-center justify-center gap-2 transition-colors shadow-lg shadow-black/40"
          >
            <Unlock className="w-4 h-4" />
            <span>Disengage Lock</span>
          </button>
          <button
            onClick={onClose}
            className="py-3 px-4 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded font-medium transition-colors"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};
