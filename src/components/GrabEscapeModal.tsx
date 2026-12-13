import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, Camera, Crosshair, Hand, RotateCw, ShieldAlert } from 'lucide-react';
import { GrabMinigameType } from '../game/HorrorEngine';

interface GrabEscapeModalProps {
  minigameType: GrabMinigameType;
  flashBulbs?: number;
  onFlashbulbCounter?: () => void;
  onFeedback: (kind: 'hit' | 'miss' | 'progress') => void;
  onComplete: (escaped: boolean) => void;
}

type SequenceKey = 'W' | 'A' | 'S' | 'D';

const SEQUENCE_POOL: SequenceKey[] = ['W', 'A', 'S', 'D'];

function generateSequence(length: number): SequenceKey[] {
  const result: SequenceKey[] = [];
  for (let i = 0; i < length; i++) {
    result.push(SEQUENCE_POOL[Math.floor(Math.random() * SEQUENCE_POOL.length)]);
  }
  return result;
}

export const GrabEscapeModal: React.FC<GrabEscapeModalProps> = ({
  minigameType,
  flashBulbs = 0,
  onFlashbulbCounter,
  onFeedback,
  onComplete,
}) => {
  const totalTime = minigameType === 'mash' ? 5.5 : 6.5;
  const [timeLeft, setTimeLeft] = useState<number>(totalTime);
  const [flashStatus, setFlashStatus] = useState<'none' | 'hit' | 'miss'>('none');

  // Minigame 1: Mash state
  const [mashProgress, setMashProgress] = useState<number>(28);
  const mashRef = useRef<number>(28);

  // Minigame 2: Skill-check needle state
  const [needlePos, setNeedlePos] = useState<number>(10);
  const [zoneStart, setZoneStart] = useState<number>(() => 36 + Math.floor(Math.random() * 24));
  const zoneWidth = 20;
  const [strikesLanded, setStrikesLanded] = useState<number>(0);
  const strikesNeeded = 2;
  const needleRef = useRef<number>(10);
  const needleDirRef = useRef<number>(1);
  const zoneStartRef = useRef<number>(zoneStart);
  const strikesRef = useRef<number>(0);

  // Minigame 3: Directional Sequence state
  const [sequence] = useState<SequenceKey[]>(() => generateSequence(5));
  const [seqIndex, setSeqIndex] = useState<number>(0);
  const seqIndexRef = useRef<number>(0);
  const lockUntilRef = useRef<number>(0);

  const timeLeftRef = useRef<number>(totalTime);
  const resolvedRef = useRef<boolean>(false);

  const finish = (escaped: boolean) => {
    if (resolvedRef.current) return;
    resolvedRef.current = true;
    onComplete(escaped);
  };

  const triggerFlash = (status: 'hit' | 'miss') => {
    setFlashStatus(status);
    window.setTimeout(() => setFlashStatus('none'), 160);
  };

  // Continuous 60fps minigame loop (timer, mash decay, needle oscillation)
  useEffect(() => {
    let rafId = 0;
    let last = performance.now();

    const tick = (now: number) => {
      if (resolvedRef.current) return;
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      timeLeftRef.current = Math.max(0, timeLeftRef.current - dt);
      setTimeLeft(timeLeftRef.current);

      if (timeLeftRef.current <= 0) {
        finish(false);
        return;
      }

      if (minigameType === 'mash') {
        mashRef.current = Math.max(0, mashRef.current - 17 * dt);
        setMashProgress(mashRef.current);
      } else if (minigameType === 'skillcheck') {
        const speed = 115 + strikesRef.current * 35;
        let next = needleRef.current + needleDirRef.current * speed * dt;
        if (next >= 100) {
          next = 100;
          needleDirRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          needleDirRef.current = 1;
        }
        needleRef.current = next;
        setNeedlePos(next);
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [minigameType]);

  // Action handlers (shared by keyboard & clickable UI buttons)
  const handleMashInput = () => {
    if (resolvedRef.current || minigameType !== 'mash') return;
    mashRef.current = Math.min(100, mashRef.current + 11.5);
    setMashProgress(mashRef.current);
    onFeedback('progress');
    triggerFlash('hit');
    if (mashRef.current >= 100) {
      onFeedback('hit');
      finish(true);
    }
  };

  const handleSkillStrike = () => {
    if (resolvedRef.current || minigameType !== 'skillcheck') return;
    const pos = needleRef.current;
    const start = zoneStartRef.current;
    const end = start + zoneWidth;

    if (pos >= start - 2 && pos <= end + 2) {
      strikesRef.current += 1;
      setStrikesLanded(strikesRef.current);
      onFeedback('hit');
      triggerFlash('hit');

      if (strikesRef.current >= strikesNeeded) {
        finish(true);
        return;
      }
      const nextZone = 16 + Math.floor(Math.random() * 58);
      zoneStartRef.current = nextZone;
      setZoneStart(nextZone);
    } else {
      timeLeftRef.current = Math.max(0.2, timeLeftRef.current - 0.5);
      setTimeLeft(timeLeftRef.current);
      onFeedback('miss');
      triggerFlash('miss');
    }
  };

  const handleSequenceInput = (key: SequenceKey) => {
    if (resolvedRef.current || minigameType !== 'sequence') return;
    const now = performance.now();
    if (now < lockUntilRef.current) return;

    const expected = sequence[seqIndexRef.current];
    if (key === expected) {
      const nextIdx = seqIndexRef.current + 1;
      seqIndexRef.current = nextIdx;
      setSeqIndex(nextIdx);
      onFeedback('hit');
      triggerFlash('hit');

      if (nextIdx >= sequence.length) {
        finish(true);
      }
    } else {
      lockUntilRef.current = now + 220;
      timeLeftRef.current = Math.max(0.2, timeLeftRef.current - 0.35);
      setTimeLeft(timeLeftRef.current);
      onFeedback('miss');
      triggerFlash('miss');
    }
  };

  const handleFlashbulbEscape = () => {
    if (resolvedRef.current || flashBulbs <= 0 || !onFlashbulbCounter) return;
    resolvedRef.current = true;
    onFlashbulbCounter();
  };

  // Keyboard listener
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (resolvedRef.current || e.repeat) return;

      if (e.code === 'KeyQ' && flashBulbs > 0 && onFlashbulbCounter) {
        e.preventDefault();
        handleFlashbulbEscape();
        return;
      }

      if (minigameType === 'mash' && (e.code === 'Space' || e.code === 'KeyE')) {
        e.preventDefault();
        handleMashInput();
      } else if (minigameType === 'skillcheck' && (e.code === 'Space' || e.code === 'KeyE')) {
        e.preventDefault();
        handleSkillStrike();
      } else if (minigameType === 'sequence') {
        const keyMap: Record<string, SequenceKey> = {
          KeyW: 'W',
          ArrowUp: 'W',
          KeyA: 'A',
          ArrowLeft: 'A',
          KeyS: 'S',
          ArrowDown: 'S',
          KeyD: 'D',
          ArrowRight: 'D',
        };
        const mapped = keyMap[e.code];
        if (mapped) {
          e.preventDefault();
          handleSequenceInput(mapped);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [minigameType, sequence, flashBulbs, onFlashbulbCounter]);

  const timePct = Math.max(0, Math.min(100, (timeLeft / totalTime) * 100));

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-red-950/35 p-4 select-none">
      {/* Vignette blood edge */}
      <div className="pointer-events-none fixed inset-0 shadow-[inset_0_0_160px_rgba(127,29,29,0.92)]" />

      <div
        className={`relative max-w-md w-full rounded border-2 p-6 shadow-2xl transition-colors duration-100 ${
          flashStatus === 'hit'
            ? 'bg-stone-950/95 border-amber-400'
            : flashStatus === 'miss'
            ? 'bg-red-950/95 border-red-500'
            : 'bg-stone-950/95 border-red-700/80'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-red-900/60 pb-3 mb-4">
          <div className="flex items-center gap-2 text-red-400 font-mono text-xs uppercase tracking-widest font-bold">
            <AlertTriangle className="w-4 h-4 text-red-500" />
            <span>STALKER GRAPPLE // BREAK FREE</span>
          </div>
          <span className="font-mono text-xs font-bold tabular-nums text-amber-300">
            {timeLeft.toFixed(1)}s
          </span>
        </div>

        {/* Countdown Decay Bar */}
        <div className="w-full h-1.5 bg-stone-900 rounded-full overflow-hidden mb-5 border border-stone-800">
          <div
            className={`h-full transition-none ${timePct > 35 ? 'bg-red-500' : 'bg-red-400'}`}
            style={{ width: `${timePct}%` }}
          />
        </div>

        {/* Minigame 1: Frantic Mash */}
        {minigameType === 'mash' && (
          <div className="space-y-4 text-center">
            <div>
              <h2 className="font-serif text-xl text-amber-100 font-bold tracking-wide">
                PRY THE IRON HOOK LOOSE
              </h2>
              <p className="text-xs font-mono text-stone-400 mt-1">
                Rapidly tap <span className="text-amber-300 font-bold">[SPACE]</span> or{' '}
                <span className="text-amber-300 font-bold">[E]</span> before the grip crushes you
              </p>
            </div>

            <div className="w-full h-6 bg-stone-900 border border-stone-700 rounded overflow-hidden relative">
              <div
                className="h-full bg-gradient-to-r from-red-700 via-amber-500 to-amber-300 transition-all duration-75"
                style={{ width: `${mashProgress}%` }}
              />
              <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-white drop-shadow">
                {Math.round(mashProgress)}% TORN FREE
              </span>
            </div>

            <button
              onClick={handleMashInput}
              className="w-full py-3.5 bg-red-900/90 hover:bg-red-800 active:scale-[0.98] border border-red-500/80 text-amber-100 font-mono font-bold text-sm tracking-widest uppercase rounded flex items-center justify-center gap-2 shadow-lg transition-transform"
            >
              <Hand className="w-4 h-4 text-amber-300" />
              <span>STRUGGLE [SPACE / CLICK]</span>
            </button>
          </div>
        )}

        {/* Minigame 2: Timing Skill-Check */}
        {minigameType === 'skillcheck' && (
          <div className="space-y-4 text-center">
            <div>
              <h2 className="font-serif text-xl text-amber-100 font-bold tracking-wide">
                STRIKE THE PORCELAIN MASK
              </h2>
              <p className="text-xs font-mono text-stone-400 mt-1">
                Hit <span className="text-amber-300 font-bold">[SPACE]</span> inside the amber zone ({strikesLanded}/{strikesNeeded} strikes)
              </p>
            </div>

            <div className="relative w-full h-9 bg-stone-900 border border-stone-700 rounded overflow-hidden">
              {/* Target Strike Zone */}
              <div
                className="absolute top-0 bottom-0 bg-amber-500/35 border-x-2 border-amber-400"
                style={{ left: `${zoneStart}%`, width: `${zoneWidth}%` }}
              />
              {/* Oscillating Needle */}
              <div
                className="absolute top-0 bottom-0 w-1.5 bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.9)]"
                style={{ left: `calc(${needlePos}% - 3px)` }}
              />
            </div>

            <div className="flex items-center justify-center gap-2">
              {Array.from({ length: strikesNeeded }).map((_, idx) => (
                <div
                  key={idx}
                  className={`px-3 py-1 rounded border font-mono text-[11px] ${
                    idx < strikesLanded
                      ? 'bg-amber-900/60 border-amber-400 text-amber-200 font-bold'
                      : 'bg-stone-900 border-stone-700 text-stone-500'
                  }`}
                >
                  STRIKE {idx + 1} {idx < strikesLanded ? '✓' : ''}
                </div>
              ))}
            </div>

            <button
              onClick={handleSkillStrike}
              className="w-full py-3.5 bg-amber-900/90 hover:bg-amber-800 active:scale-[0.98] border border-amber-500/80 text-amber-100 font-mono font-bold text-sm tracking-widest uppercase rounded flex items-center justify-center gap-2 shadow-lg transition-transform"
            >
              <Crosshair className="w-4 h-4 text-amber-300" />
              <span>STRIKE NOW [SPACE / CLICK]</span>
            </button>
          </div>
        )}

        {/* Minigame 3: Directional Sequence Break */}
        {minigameType === 'sequence' && (
          <div className="space-y-4 text-center">
            <div>
              <h2 className="font-serif text-xl text-amber-100 font-bold tracking-wide">
                WRENCH OUT OF HIS COAT
              </h2>
              <p className="text-xs font-mono text-stone-400 mt-1">
                Press the movement keys in order ({seqIndex}/{sequence.length})
              </p>
            </div>

            {/* Sequence Prompt Row */}
            <div className="flex items-center justify-center gap-2 py-2">
              {sequence.map((k, idx) => {
                const isDone = idx < seqIndex;
                const isCurrent = idx === seqIndex;
                return (
                  <div
                    key={idx}
                    className={`w-12 h-12 rounded border-2 flex items-center justify-center font-mono text-lg font-black transition-all ${
                      isDone
                        ? 'bg-emerald-950 border-emerald-500 text-emerald-300'
                        : isCurrent
                        ? 'bg-amber-950 border-amber-400 text-amber-200 scale-110 shadow-[0_0_15px_rgba(245,158,11,0.45)]'
                        : 'bg-stone-900 border-stone-700 text-stone-500'
                    }`}
                  >
                    {k}
                  </div>
                );
              })}
            </div>

            {/* Clickable Fallback Buttons */}
            <div className="grid grid-cols-4 gap-2 pt-1">
              {SEQUENCE_POOL.map((k) => (
                <button
                  key={k}
                  onClick={() => handleSequenceInput(k)}
                  className="py-2.5 bg-stone-900 hover:bg-stone-800 active:scale-95 border border-stone-700 text-amber-200 font-mono font-bold text-sm rounded flex items-center justify-center gap-1"
                >
                  <RotateCw className="w-3 h-3 text-stone-500" />
                  <span>{k}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {flashBulbs > 0 && onFlashbulbCounter && (
          <button
            onClick={handleFlashbulbEscape}
            className="mt-4 w-full py-2.5 bg-cyan-950/90 hover:bg-cyan-900 border border-cyan-500/80 text-cyan-100 font-mono font-bold text-xs tracking-wider uppercase rounded flex items-center justify-center gap-2 cursor-pointer"
          >
            <Camera className="w-4 h-4 text-cyan-300" />
            <span>Flashbulb Counter-Escape [Q] ({flashBulbs} left · Unharmed)</span>
          </button>
        )}

        <div className="mt-4 pt-3 border-t border-stone-800/80 flex items-center justify-between text-[10px] font-mono text-stone-400">
          <span className="flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-amber-400" />
            Break Free: -15 HP
          </span>
          <span className="text-red-400 font-bold">Lose Struggle: -50 HP</span>
        </div>
      </div>
    </div>
  );
};
