import React from 'react';
import type { Asset, Floor } from '../../services/types';
import { ASSET_TYPE_LABELS, STATUS_META } from '../../utils/fireguardRules';

interface Floorplan2DViewProps {
  floor: Floor;
  assets: Asset[];
  selectedAssetId: string | null;
  placementMode?: boolean;
  onSelectAsset: (assetId: string) => void;
  onClickFloorCoords?: (x: number, z: number) => void;
}

export const Floorplan2DView: React.FC<Floorplan2DViewProps> = ({
  floor,
  assets,
  selectedAssetId,
  placementMode = false,
  onSelectAsset,
  onClickFloorCoords,
}) => {
  const pad = 2.5;
  const viewW = floor.width + pad * 2;
  const viewH = floor.depth + pad * 2;
  const minX = -viewW / 2;
  const minZ = -viewH / 2;

  const handleSvgClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!placementMode || !onClickFloorCoords) return;
    const svg = e.currentTarget;
    const rect = svg.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const worldX = minX + rx * viewW;
    const worldZ = minZ + ry * viewH;
    onClickFloorCoords(Number(worldX.toFixed(2)), Number(worldZ.toFixed(2)));
  };

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-slate-100 dark:bg-slate-900 overflow-hidden select-none">
      <svg
        viewBox={`${minX} ${minZ} ${viewW} ${viewH}`}
        className={`w-full h-full max-w-full max-h-full ${placementMode ? 'cursor-crosshair' : 'cursor-default'}`}
        onClick={handleSvgClick}
        role="img"
        aria-label={`Denah 2D ${floor.name}`}
      >
        <defs>
          <pattern id="fg-grid-2d" width="2" height="2" patternUnits="userSpaceOnUse">
            <path
              d="M 2 0 L 0 0 0 2"
              fill="none"
              stroke="currentColor"
              className="text-slate-300/70 dark:text-slate-700/60"
              strokeWidth="0.06"
            />
          </pattern>
        </defs>

        {/* Floor slab */}
        <rect
          x={-floor.width / 2}
          y={-floor.depth / 2}
          width={floor.width}
          height={floor.depth}
          fill="url(#fg-grid-2d)"
          stroke="#64748B"
          strokeWidth="0.18"
        />

        {/* Zones */}
        {floor.zones.map((z) => (
          <g key={z.id}>
            <rect
              x={z.bounds.x - z.bounds.width / 2}
              y={z.bounds.z - z.bounds.depth / 2}
              width={z.bounds.width}
              height={z.bounds.depth}
              fill={z.color}
              fillOpacity={0.12}
              stroke={z.color}
              strokeOpacity={0.35}
              strokeWidth="0.08"
              strokeDasharray="0.35 0.25"
            />
            <text
              x={z.bounds.x}
              y={z.bounds.z}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="0.72"
              className="fill-slate-600 dark:fill-slate-300 font-semibold"
              style={{ pointerEvents: 'none' }}
            >
              {z.name}
            </text>
          </g>
        ))}

        {/* Walls */}
        {floor.walls.map((w) => (
          <line
            key={w.id}
            x1={w.x1}
            y1={w.z1}
            x2={w.x2}
            y2={w.z2}
            stroke="#1E293B"
            className="dark:stroke-slate-300"
            strokeWidth={Math.max(0.24, w.thickness)}
            strokeLinecap="round"
          />
        ))}

        {/* Assets */}
        {assets.map((asset) => {
          const meta = STATUS_META[asset.status];
          const isSel = asset.id === selectedAssetId;
          return (
            <g
              key={asset.id}
              transform={`translate(${asset.position.x}, ${asset.position.z})`}
              className="cursor-pointer"
              onClick={(ev) => {
                ev.stopPropagation();
                onSelectAsset(asset.id);
              }}
            >
              {isSel && (
                <circle r="0.95" fill="none" stroke="#EA580C" strokeWidth="0.16" />
              )}
              {asset.status === 'critical' && (
                <circle r="0.82" fill={meta.colorHex} fillOpacity={0.28} />
              )}
              <circle
                r="0.52"
                fill={meta.colorHex}
                stroke="#FFFFFF"
                strokeWidth="0.12"
              />
              <text
                y="1.08"
                textAnchor="middle"
                fontSize="0.52"
                className="fill-slate-900 dark:fill-slate-100 font-mono font-semibold"
              >
                {asset.code}
              </text>
              <title>
                {asset.code} — {asset.name} ({ASSET_TYPE_LABELS[asset.type]} · {meta.label})
              </title>
            </g>
          );
        })}
      </svg>

      <div className="absolute top-3 left-3 bg-white/95 dark:bg-slate-900/95 border border-slate-200 dark:border-slate-700 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200">
        Denah 2D · {floor.name} · Skala 1:{floor.scaleMetersPerUnit}m
      </div>
    </div>
  );
};
