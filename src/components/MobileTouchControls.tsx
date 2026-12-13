import React, { useRef } from 'react';

interface MobileTouchControlsProps {
  onVirtualKey: (code: string, pressed: boolean) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onPause: () => void;
}

export const MobileTouchControls: React.FC<MobileTouchControlsProps> = ({
  onVirtualKey,
  onLookDelta,
  onPause,
}) => {
  const lastTouchRef = useRef<{ x: number; y: number } | null>(null);

  const handleLookStart = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (t) lastTouchRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleLookMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const t = e.touches[0];
    if (!t || !lastTouchRef.current) return;
    const dx = (t.clientX - lastTouchRef.current.x) * 0.0045;
    const dy = (t.clientY - lastTouchRef.current.y) * 0.0045;
    lastTouchRef.current = { x: t.clientX, y: t.clientY };
    onLookDelta(dx, dy);
  };

  const handleLookEnd = () => {
    lastTouchRef.current = null;
  };

  return (
    <div className="fixed inset-x-4 bottom-4 z-40 flex items-end justify-between pointer-events-none select-none">
      {/* Left Directional Pad */}
      <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
        <div />
        <button
          onTouchStart={() => onVirtualKey('KeyW', true)}
          onTouchEnd={() => onVirtualKey('KeyW', false)}
          onMouseDown={() => onVirtualKey('KeyW', true)}
          onMouseUp={() => onVirtualKey('KeyW', false)}
          className="w-12 h-12 rounded bg-stone-900/90 border border-stone-700 text-stone-200 font-mono font-bold"
        >
          W
        </button>
        <div />
        <button
          onTouchStart={() => onVirtualKey('KeyA', true)}
          onTouchEnd={() => onVirtualKey('KeyA', false)}
          onMouseDown={() => onVirtualKey('KeyA', true)}
          onMouseUp={() => onVirtualKey('KeyA', false)}
          className="w-12 h-12 rounded bg-stone-900/90 border border-stone-700 text-stone-200 font-mono font-bold"
        >
          A
        </button>
        <button
          onTouchStart={() => onVirtualKey('KeyS', true)}
          onTouchEnd={() => onVirtualKey('KeyS', false)}
          onMouseDown={() => onVirtualKey('KeyS', true)}
          onMouseUp={() => onVirtualKey('KeyS', false)}
          className="w-12 h-12 rounded bg-stone-900/90 border border-stone-700 text-stone-200 font-mono font-bold"
        >
          S
        </button>
        <button
          onTouchStart={() => onVirtualKey('KeyD', true)}
          onTouchEnd={() => onVirtualKey('KeyD', false)}
          onMouseDown={() => onVirtualKey('KeyD', true)}
          onMouseUp={() => onVirtualKey('KeyD', false)}
          className="w-12 h-12 rounded bg-stone-900/90 border border-stone-700 text-stone-200 font-mono font-bold"
        >
          D
        </button>
      </div>

      {/* Right Touch Look Pad + Tactical Buttons */}
      <div className="flex items-end gap-3 pointer-events-auto">
        <div
          onTouchStart={handleLookStart}
          onTouchMove={handleLookMove}
          onTouchEnd={handleLookEnd}
          className="w-28 h-28 rounded-lg bg-stone-950/65 border border-stone-700/80 flex items-center justify-center text-[10px] font-mono text-stone-400 text-center px-2 touch-none"
        >
          DRAG TO LOOK
        </div>

        <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px]">
          <button
            onClick={onPause}
            className="px-3 py-2 rounded bg-stone-900/90 border border-stone-700 text-stone-200"
          >
            Pause
          </button>
          <button
            onTouchStart={() => onVirtualKey('KeyF', true)}
            onTouchEnd={() => onVirtualKey('KeyF', false)}
            className="px-3 py-2 rounded bg-stone-800/90 border border-stone-600 text-amber-200"
          >
            Light
          </button>
          <button
            onTouchStart={() => onVirtualKey('KeyC', true)}
            onTouchEnd={() => onVirtualKey('KeyC', false)}
            className="px-3 py-2 rounded bg-stone-800/90 border border-stone-600 text-emerald-200"
          >
            Crouch
          </button>
          <button
            onTouchStart={() => onVirtualKey('ShiftLeft', true)}
            onTouchEnd={() => onVirtualKey('ShiftLeft', false)}
            className="px-3 py-2 rounded bg-stone-800/90 border border-stone-600 text-cyan-200"
          >
            Sprint
          </button>
          <button
            onTouchStart={() => onVirtualKey('Space', true)}
            onTouchEnd={() => onVirtualKey('Space', false)}
            className="px-3 py-2 rounded bg-stone-800/90 border border-cyan-700 text-cyan-200"
          >
            Breath
          </button>
          <button
            onTouchStart={() => onVirtualKey('KeyE', true)}
            onTouchEnd={() => onVirtualKey('KeyE', false)}
            className="px-3 py-2 rounded bg-amber-700/90 border border-amber-500 text-white font-bold"
          >
            Interact
          </button>
        </div>
      </div>
    </div>
  );
};
