import React, { useEffect, useRef, useState } from 'react';
import { Layers, Plus, Trash2, Upload, X } from 'lucide-react';
import type { Floor, WallSegment2D } from '../../services/types';

interface WallExtruder2DModalProps {
  floor: Floor;
  onClose: () => void;
  onApply: (walls: WallSegment2D[], floorColor: string) => void;
}

export const WallExtruder2DModal: React.FC<WallExtruder2DModalProps> = ({
  floor,
  onClose,
  onApply,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [walls, setWalls] = useState<WallSegment2D[]>(floor.walls);
  const [wallHeight, setWallHeight] = useState(3.2);
  const [floorColor, setFloorColor] = useState(floor.floorColor || '#E5E7EB');
  const [hasDoor, setHasDoor] = useState(false);
  const [draftStart, setDraftStart] = useState<{ x: number; z: number } | null>(null);
  const [bgImage, setBgImage] = useState<HTMLImageElement | null>(null);

  const worldW = floor.width + 4;
  const worldD = floor.depth + 4;

  const toCanvas = (x: number, z: number, cw: number, ch: number) => ({
    cx: ((x + worldW / 2) / worldW) * cw,
    cy: ((z + worldD / 2) / worldD) * ch,
  });

  const toWorld = (cx: number, cy: number, cw: number, ch: number) => {
    const rawX = (cx / cw) * worldW - worldW / 2;
    const rawZ = (cy / ch) * worldD - worldD / 2;
    // Snap to 0.5m architectural grid
    return {
      x: Math.round(rawX * 2) / 2,
      z: Math.round(rawZ * 2) / 2,
    };
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(0, 0, cw, ch);

    // Optional uploaded 2D floorplan blueprint image
    if (bgImage) {
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.drawImage(bgImage, 0, 0, cw, ch);
      ctx.restore();
    }

    // Floor boundary rectangle
    const tl = toCanvas(-floor.width / 2, -floor.depth / 2, cw, ch);
    const br = toCanvas(floor.width / 2, floor.depth / 2, cw, ch);
    ctx.fillStyle = floorColor;
    ctx.globalAlpha = bgImage ? 0.25 : 0.75;
    ctx.fillRect(tl.cx, tl.cy, br.cx - tl.cx, br.cy - tl.cy);
    ctx.globalAlpha = 1;

    // 1-meter architectural grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    for (let x = -Math.floor(worldW / 2); x <= Math.floor(worldW / 2); x++) {
      const p1 = toCanvas(x, -worldD / 2, cw, ch);
      const p2 = toCanvas(x, worldD / 2, cw, ch);
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();
    }
    for (let z = -Math.floor(worldD / 2); z <= Math.floor(worldD / 2); z++) {
      const p1 = toCanvas(-worldW / 2, z, cw, ch);
      const p2 = toCanvas(worldW / 2, z, cw, ch);
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();
    }

    // Draw existing walls
    for (const w of walls) {
      const p1 = toCanvas(w.x1, w.z1, cw, ch);
      const p2 = toCanvas(w.x2, w.z2, cw, ch);
      ctx.strokeStyle = w.hasDoor ? '#EA580C' : '#0F172A';
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.cx, p1.cy);
      ctx.lineTo(p2.cx, p2.cy);
      ctx.stroke();
    }

    // Draft starting point
    if (draftStart) {
      const dp = toCanvas(draftStart.x, draftStart.z, cw, ch);
      ctx.fillStyle = '#DC2626';
      ctx.beginPath();
      ctx.arc(dp.cx, dp.cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  }, [walls, draftStart, floorColor, bgImage, floor.width, floor.depth, worldW, worldD]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const cy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const pt = toWorld(cx, cy, canvas.width, canvas.height);

    if (!draftStart) {
      setDraftStart(pt);
    } else {
      if (Math.hypot(pt.x - draftStart.x, pt.z - draftStart.z) >= 0.5) {
        const next: WallSegment2D = {
          id: `w-2d-${Date.now()}`,
          x1: draftStart.x,
          z1: draftStart.z,
          x2: pt.x,
          z2: pt.z,
          height: wallHeight,
          thickness: 0.22,
          hasDoor,
        };
        setWalls((prev) => [...prev, next]);
      }
      setDraftStart(null);
    }
  };

  const handleUploadBlueprint = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => setBgImage(img);
    img.src = url;
  };

  const handleAddSamplePartition = () => {
    const next: WallSegment2D = {
      id: `w-sample-${Date.now()}`,
      x1: -2,
      z1: 1,
      x2: 5,
      z2: 1,
      height: wallHeight,
      thickness: 0.2,
      hasDoor: true,
    };
    setWalls((prev) => [...prev, next]);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Buat Model 3D dari Denah 2D"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-4xl overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Buat Model 3D dari Denah 2D — {floor.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Klik 2 titik di kanvas untuk menggambar segmen dinding (snap grid 0.5m), lalu ekstrusi otomatis ke 3D.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup editor denah 2D"
            className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2">
            <canvas
              ref={canvasRef}
              width={640}
              height={420}
              onClick={handleCanvasClick}
              className="w-full h-auto border border-slate-300 dark:border-slate-700 rounded-lg cursor-crosshair bg-slate-50"
            />
            <div className="flex items-center justify-between mt-2 text-xs text-slate-500 dark:text-slate-400">
              <span>
                {draftStart
                  ? `Titik awal dipilih (${draftStart.x}m, ${draftStart.z}m) — klik titik akhir dinding.`
                  : 'Klik kanvas untuk menentukan titik awal segmen dinding baru.'}
              </span>
              <span className="font-mono tabular-nums">{walls.length} segmen dinding</span>
            </div>
          </div>

          <div className="space-y-4 text-sm">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
                Unggah Gambar Denah 2D (PNG/JPG)
              </label>
              <label className="flex items-center justify-center gap-2 px-3 py-2 border border-dashed border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300">
                <Upload className="w-3.5 h-3.5" />
                <span>Pilih Gambar Referensi</span>
                <input
                  type="file"
                  accept="image/png,image/jpeg"
                  onChange={handleUploadBlueprint}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <label
                htmlFor="wall-height-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Tinggi Ekstrusi Dinding (meter)
              </label>
              <input
                id="wall-height-input"
                type="number"
                min={2.0}
                max={6.0}
                step={0.2}
                value={wallHeight}
                onChange={(e) => setWallHeight(Number(e.target.value) || 3.2)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="floor-color-input"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Warna Permukaan Lantai
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="floor-color-input"
                  type="color"
                  value={floorColor}
                  onChange={(e) => setFloorColor(e.target.value)}
                  className="h-9 w-12 rounded border border-slate-300 dark:border-slate-700 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                  {floorColor}
                </span>
              </div>
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDoor}
                onChange={(e) => setHasDoor(e.target.checked)}
                className="rounded border-slate-300 text-orange-600"
              />
              <span>Beri bukaan pintu pada dinding baru (garis oranye)</span>
            </label>

            <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <button
                type="button"
                onClick={handleAddSamplePartition}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Tambah Partisi Ruangan Cepat</span>
              </button>
              <button
                type="button"
                onClick={() => setWalls((prev) => prev.slice(0, -1))}
                disabled={walls.length <= 4}
                className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Dinding Terakhir</span>
              </button>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={() => onApply(walls, floorColor)}
            className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-red-600 hover:bg-red-700 transition-colors"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Ekstrusi ke Model 3D</span>
          </button>
        </div>
      </div>
    </div>
  );
};
