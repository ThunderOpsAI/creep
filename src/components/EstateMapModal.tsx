import React, { useState } from 'react';
import { X, Compass, Map as MapIcon } from 'lucide-react';
import { ESTATE_ROOMS, ESTATE_STAIRS, EstateFloorId } from '../game/world/EstateLayout';

interface EstateMapModalProps {
  currentFloor: string;
  currentRoomName: string;
  visitedRooms: string[];
  hasBlueprint: boolean;
  onClose: () => void;
}

const FLOORS: { id: EstateFloorId; label: string }[] = [
  { id: 'B1', label: 'B1 Cellar' },
  { id: 'GF', label: 'GF Ground' },
  { id: 'F1', label: 'F1 Upper' },
  { id: 'F2', label: 'F2 Second' },
  { id: 'F3', label: 'F3 Attic' },
];

function normalizeFloorId(floor: string): EstateFloorId {
  if (floor === 'B1' || floor === 'GF' || floor === 'F1' || floor === 'F2' || floor === 'F3') {
    return floor;
  }
  return 'GF';
}

export const EstateMapModal: React.FC<EstateMapModalProps> = ({
  currentFloor,
  currentRoomName,
  visitedRooms,
  hasBlueprint,
  onClose,
}) => {
  const playerFloor = normalizeFloorId(currentFloor);
  const [selectedFloor, setSelectedFloor] = useState<EstateFloorId>(playerFloor);

  const floorRooms = ESTATE_ROOMS.filter((r) => r.floor === selectedFloor);
  const floorStairs = ESTATE_STAIRS.filter((s) => s.fromFloor === selectedFloor || s.toFloor === selectedFloor);

  // Map estate world X (-24..24) and Z (-24..24) onto SVG viewBox (0..480, 0..480)
  const toSvgX = (x: number) => ((x + 24) / 48) * 440 + 20;
  const toSvgY = (z: number) => ((z + 24) / 48) * 440 + 20;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/88 p-4 select-none">
      <div className="relative w-full max-w-2xl rounded border-2 border-[#6e5c40] bg-[#141311] text-stone-100 p-5 shadow-2xl">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 text-stone-400 hover:text-white p-1 cursor-pointer"
          title="Fold Map [M]"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 border-b border-stone-800 pb-3">
          <div className="w-9 h-9 rounded bg-amber-950/70 border border-amber-700/60 flex items-center justify-center text-amber-300">
            <MapIcon className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-gothic text-lg font-bold tracking-wider text-[#e8d7b2]">
              Blackwood Estate Architectural Survey (1974)
            </h3>
            <p className="text-xs font-mono text-stone-400">
              {hasBlueprint
                ? `Last Known Wing: ${currentRoomName} (${playerFloor}) · Visited ${visitedRooms.length} rooms · No live GPS`
                : 'Partial memory sketch — find the Estate Architectural Blueprint in Study for full floorplan.'}
            </p>
          </div>
        </div>

        {/* Floor Tabs */}
        <div className="flex flex-wrap gap-2 mt-4">
          {FLOORS.map((f) => {
            const active = selectedFloor === f.id;
            const isPlayerFloor = playerFloor === f.id;
            return (
              <button
                key={f.id}
                onClick={() => setSelectedFloor(f.id)}
                className={`px-3 py-1.5 rounded font-mono text-xs border transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2c251a] border-[#c8a35f] text-amber-100 font-bold'
                    : 'bg-stone-900 border-stone-800 text-stone-400 hover:text-stone-200'
                }`}
              >
                {f.label}
                {isPlayerFloor ? ' *' : ''}
              </button>
            );
          })}
        </div>

        {/* Blueprint Canvas */}
        <div className="mt-4 rounded border border-[#4a3e2c] bg-[#101824] p-3 relative overflow-hidden">
          <div className="absolute top-3 right-3 flex items-center gap-1 text-[10px] font-mono text-sky-300/70">
            <Compass className="w-3.5 h-3.5" />
            <span>NORTH ▲</span>
          </div>

          <svg viewBox="0 0 480 480" className="w-full max-h-[400px] mx-auto block">
            <defs>
              <pattern id="bpGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                <path d="M 24 0 L 0 0 0 24" fill="none" stroke="rgba(125, 180, 235, 0.08)" strokeWidth="1" />
              </pattern>
            </defs>
            <rect width="480" height="480" fill="url(#bpGrid)" />

            {/* Rooms */}
            {floorRooms.map((room) => {
              const visited = visitedRooms.includes(room.id);
              const visible = hasBlueprint || visited;
              if (!visible) return null;
              const x = toSvgX(room.minX);
              const y = toSvgY(room.minZ);
              const w = toSvgX(room.maxX) - x;
              const h = toSvgY(room.maxZ) - y;
              const isCurrent = room.name === currentRoomName && room.floor === playerFloor;

              return (
                <g key={room.id}>
                  <rect
                    x={x}
                    y={y}
                    width={Math.max(8, w)}
                    height={Math.max(8, h)}
                    fill={
                      isCurrent
                        ? 'rgba(217, 155, 58, 0.24)'
                        : visited
                        ? 'rgba(96, 165, 250, 0.16)'
                        : 'rgba(148, 163, 184, 0.06)'
                    }
                    stroke={isCurrent ? '#f59e0b' : visited ? '#7dd3fc' : '#475569'}
                    strokeWidth={isCurrent ? 2 : 1.2}
                    strokeDasharray={visited ? undefined : '4 3'}
                  />
                  <text
                    x={x + w / 2}
                    y={y + h / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill={isCurrent ? '#fde68a' : visited ? '#e0f2fe' : '#94a3b8'}
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {room.name}
                  </text>
                </g>
              );
            })}

            {/* Stairwells */}
            {floorStairs.map((stair) => {
              const sx = toSvgX((stair.minX + stair.maxX) / 2);
              const sy = toSvgY((stair.minZ + stair.maxZ) / 2);
              return (
                <g key={stair.id}>
                  <rect
                    x={sx - 12}
                    y={sy - 8}
                    width={24}
                    height={16}
                    fill="rgba(245, 158, 11, 0.2)"
                    stroke="#f59e0b"
                    strokeWidth="1"
                  />
                  <text
                    x={sx}
                    y={sy + 1}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    fill="#fcd34d"
                    fontSize="7"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    STAIR
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        <div className="mt-3 flex items-center justify-between text-[11px] font-mono text-stone-400">
          <span>Solid Blue: Visited Room · Dashed Grey: Unexplored Blueprint Wing</span>
          <span>Press [M] or [Esc] to fold</span>
        </div>
      </div>
    </div>
  );
};
