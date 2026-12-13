import React, { useState } from 'react';
import { X, Zap, CheckCircle2, AlertTriangle } from 'lucide-react';

interface BreakerPanelModalProps {
  onComplete: () => void;
  onClose: () => void;
  onToggleClick?: (jammed?: boolean) => void;
}

interface BreakerCircuit {
  id: string;
  label: string;
  sublabel: string;
  volts: number;
}

const CIRCUITS: BreakerCircuit[] = [
  { id: 'c1', label: 'CELLAR FEED', sublabel: '30A Sub-panel', volts: 45 },
  { id: 'c2', label: 'HALL SCONCES', sublabel: '20A Lighting Bus', volts: 30 },
  { id: 'c3', label: 'SERVANT LIFT', sublabel: '15A Motor Line', volts: 15 },
  { id: 'c4', label: 'MASTER LOCK', sublabel: '40A Relay Coil', volts: 45 },
  { id: 'c5', label: 'ATTIC LINE', sublabel: '25A Auxiliary', volts: 30 },
];

const TARGET_VOLTS = 120;

export const BreakerPanelModal: React.FC<BreakerPanelModalProps> = ({
  onComplete,
  onClose,
  onToggleClick,
}) => {
  const [engaged, setEngaged] = useState<Record<string, boolean>>({
    c1: false,
    c2: false,
    c3: false,
    c4: false,
    c5: false,
  });
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const currentVolts = CIRCUITS.reduce((sum, c) => sum + (engaged[c.id] ? c.volts : 0), 0);
  const isBalanced = currentVolts === TARGET_VOLTS;
  const isOverloaded = currentVolts > TARGET_VOLTS;

  // Needle angle: 0V -> -55deg, 120V -> +12deg, 165V -> +55deg
  const needleDeg = Math.min(55, Math.max(-55, (currentVolts / 165) * 110 - 55));

  const toggleCircuit = (id: string) => {
    setStatusMessage(null);
    onToggleClick?.(false);
    setEngaged((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleThrowMaster = () => {
    if (isBalanced) {
      onToggleClick?.(false);
      onComplete();
      onClose();
      return;
    }
    onToggleClick?.(true);
    if (isOverloaded) {
      setStatusMessage(`Overload (${currentVolts}V)! Drop load to exactly ${TARGET_VOLTS}V before throwing the master bus.`);
    } else {
      setStatusMessage(`Under-voltage (${currentVolts}V). Balance switches to exactly ${TARGET_VOLTS}V to energize the cellar lock.`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 select-none">
      <div className="relative w-full max-w-lg rounded border-2 border-stone-700 bg-[#17181b] p-6 text-stone-100 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-white p-1 transition-colors cursor-pointer"
          title="Close Breaker Panel"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-stone-800 pb-4">
          <div className="w-10 h-10 rounded bg-amber-950/70 border border-amber-600/60 flex items-center justify-center text-amber-400">
            <Zap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-gothic text-lg font-bold tracking-wider text-amber-100">
              1974 Master Breaker Box
            </h3>
            <p className="text-xs font-mono text-stone-400">
              Balance circuits to exactly {TARGET_VOLTS}V AC to restore Estate lighting &amp; cellar relay
            </p>
          </div>
        </div>

        {/* Analog Voltmeter */}
        <div className="my-5 rounded border border-stone-800 bg-[#0f1012] p-4 flex items-center justify-between gap-4">
          <div className="relative w-36 h-16 flex items-end justify-center overflow-hidden">
            <div className="absolute inset-x-2 bottom-0 h-14 border-t-2 border-x-2 border-stone-700 rounded-t-full" />
            <div
              className="w-0.5 h-12 bg-amber-400 origin-bottom transition-transform duration-150"
              style={{ transform: `rotate(${needleDeg}deg)` }}
            />
            <div className="absolute bottom-0 w-2.5 h-2.5 rounded-full bg-stone-400" />
          </div>

          <div className="flex-1 text-right font-mono">
            <div className="text-[10px] uppercase tracking-widest text-stone-400">Bus Voltage</div>
            <div
              className={`text-3xl font-bold tabular-nums ${
                isBalanced ? 'text-emerald-400' : isOverloaded ? 'text-red-400' : 'text-amber-300'
              }`}
            >
              {currentVolts}V
            </div>
            <div className="text-[11px] text-stone-400 mt-0.5">
              Target: <span className="text-stone-200 font-bold">{TARGET_VOLTS}V AC</span>
            </div>
          </div>
        </div>

        {/* Tactile Switches */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {CIRCUITS.map((c) => {
            const on = engaged[c.id];
            return (
              <button
                key={c.id}
                onClick={() => toggleCircuit(c.id)}
                className={`p-3 rounded border text-left transition-colors cursor-pointer flex items-center justify-between ${
                  on
                    ? 'bg-amber-950/60 border-amber-500/80 text-amber-100'
                    : 'bg-stone-900 border-stone-800 hover:border-stone-600 text-stone-300'
                }`}
              >
                <div>
                  <div className="font-mono text-xs font-bold tracking-wider">{c.label}</div>
                  <div className="font-mono text-[10px] text-stone-400">{c.sublabel} · +{c.volts}V</div>
                </div>
                <span
                  className={`font-mono text-[10px] font-bold px-2 py-1 rounded ${
                    on ? 'bg-amber-500 text-black' : 'bg-stone-800 text-stone-400'
                  }`}
                >
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            );
          })}
        </div>

        {statusMessage && (
          <div className="mt-4 p-2.5 rounded bg-red-950/60 border border-red-800/70 text-red-200 text-xs font-mono flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        <div className="mt-5 flex gap-3 font-mono text-xs">
          <button
            onClick={handleThrowMaster}
            className={`flex-1 py-3 px-4 rounded font-bold tracking-wider uppercase flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              isBalanced
                ? 'bg-emerald-700 hover:bg-emerald-600 text-white'
                : 'bg-amber-800 hover:bg-amber-700 text-amber-50'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{isBalanced ? 'Engage 120V Master Bus' : 'Test Master Bus'}</span>
          </button>
          <button
            onClick={onClose}
            className="px-4 py-3 rounded bg-stone-800 hover:bg-stone-700 text-stone-300 cursor-pointer"
          >
            Step Back
          </button>
        </div>
      </div>
    </div>
  );
};
