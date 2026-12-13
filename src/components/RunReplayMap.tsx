import React, { useState } from 'react';
import { RunTimelinePoint } from '../game/systems/GameState';
import { ESTATE_ROOMS, EstateFloorId } from '../game/world/EstateLayout';

interface RunReplayMapProps {
  timeline: RunTimelinePoint[];
}

const FLOORS: EstateFloorId[] = ['B1', 'GF', 'F1', 'F2', 'F3'];

export const RunReplayMap: React.FC<RunReplayMapProps> = ({ timeline }) => {
  const [selectedFloor, setSelectedFloor] = useState<EstateFloorId>('GF');

  const floorRooms = ESTATE_ROOMS.filter((r) => r.floor === selectedFloor);
  const floorPoints = timeline.filter((p) => p.floor === selectedFloor);
  const pathPoints = floorPoints.filter((p) => p.kind === 'path');
  const eventPoints = floorPoints.filter((p) => p.kind !== 'path');

  const mapX = (x: number) => ((x + 20) / 40) * 320;
  const mapZ = (z: number) => ((z + 34) / 42) * 200;

  const polylineStr = pathPoints.map((p) => `${mapX(p.x).toFixed(1)},${mapZ(p.z).toFixed(1)}`).join(' ');

  return (
    <div className="border border-[#3f3428] bg-[#0f0d0b] p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-['Cinzel'] text-xs font-bold tracking-[0.15em] text-[#d6b67d]">
            RUN TIMELINE &amp; HEATMAP REPLAY
          </h3>
          <p className="font-['JetBrains_Mono'] text-[10px] text-[#8d7f6c]">
            {timeline.length} recorded breadcrumbs across Estate floors
          </p>
        </div>
        <div className="flex gap-1">
          {FLOORS.map((f) => (
            <button
              key={f}
              onClick={() => setSelectedFloor(f)}
              className={`border px-2 py-0.5 font-['JetBrains_Mono'] text-[10px] ${
                selectedFloor === f
                  ? 'border-[#c59b5f] bg-[#2a2117] text-[#f5ebd6]'
                  : 'border-[#3a2f24] bg-[#161310] text-[#8c7f6c] hover:text-[#dfd3bf]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <svg
        viewBox="0 0 320 200"
        className="h-44 w-full border border-[#2c241b] bg-[#0a0908]"
        role="img"
        aria-label={`Estate floor ${selectedFloor} path replay`}
      >
        {/* Floor room outlines */}
        {floorRooms.map((r) => {
          const x = mapX(r.minX);
          const y = mapZ(r.minZ);
          const w = Math.max(8, mapX(r.maxX) - x);
          const h = Math.max(8, mapZ(r.maxZ) - y);
          return (
            <g key={r.id}>
              <rect x={x} y={y} width={w} height={h} fill="#171410" stroke="#3c3125" strokeWidth="1" />
              <text
                x={x + w / 2}
                y={y + h / 2}
                textAnchor="middle"
                fill="#5e5243"
                fontSize="6"
                fontFamily="JetBrains Mono, monospace"
              >
                {r.name.slice(0, 12)}
              </text>
            </g>
          );
        })}

        {/* Breadcrumb trail */}
        {polylineStr && (
          <polyline
            points={polylineStr}
            fill="none"
            stroke="#c59b5f"
            strokeWidth="2"
            strokeOpacity="0.85"
          />
        )}

        {/* Hide / Spotted / Evidence Markers */}
        {eventPoints.map((ev, idx) => (
          <circle
            key={`${ev.kind}_${idx}`}
            cx={mapX(ev.x)}
            cy={mapZ(ev.z)}
            r={ev.kind === 'spotted' ? 4.5 : 3.5}
            fill={ev.kind === 'spotted' ? '#c9342e' : ev.kind === 'evidence' ? '#48cae4' : '#7ea86e'}
            stroke="#0a0908"
            strokeWidth="1"
          />
        ))}
      </svg>

      <div className="mt-2 flex flex-wrap gap-4 font-['JetBrains_Mono'] text-[10px] text-[#9b8d79]">
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-3 bg-[#c59b5f]" /> Walked Path
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#7ea86e]" /> Hide Spot
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#c9342e]" /> Spotted
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block h-2 w-2 rounded-full bg-[#48cae4]" /> Photo Evidence
        </span>
      </div>
    </div>
  );
};
