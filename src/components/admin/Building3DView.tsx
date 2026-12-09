import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Crosshair,
  History,
  Layers,
  Move,
  PencilRuler,
  Plus,
  Ruler,
  Trash2,
  Upload,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type { AssetType, Vec3 } from '../../services/types';
import {
  ASSET_TYPE_LABELS,
  canEdit3DOrIoT,
  computeCalibrationScale,
  formatDateTimeId,
  STATUS_META,
} from '../../utils/fireguardRules';
import { Floorplan3DViewport } from '../three/Floorplan3DViewport';
import { WallExtruder2DModal } from '../three/WallExtruder2DModal';

const ALL_ASSET_TYPES: AssetType[] = [
  'APAR',
  'HYDRANT',
  'SMOKE_DETECTOR',
  'SPRINKLER',
  'FIRE_ALARM',
  'EMERGENCY_EXIT',
  'P3K',
  'ASSEMBLY_POINT',
];

export const Building3DView: React.FC = () => {
  const {
    buildings,
    assets,
    devices,
    selectedFloorId,
    setSelectedFloorId,
    darkMode,
    activeRole,
    cameraFocusRequest,
    autoFocus3DOnAlert,
    setAutoFocus3DOnAlert,
    addFloor,
    updateFloor,
    deleteFloor,
    setFloorWalls,
    setFloorCustomGlb,
    publishFloorToMobile,
    rollbackFloorVersion,
    addAsset,
    moveAssetPosition,
    deleteAsset,
    focusAssetIn3D,
    showToast,
  } = useFireGuardStore();

  const building = buildings[0];
  const activeFloor =
    building.floors.find((f) => f.id === selectedFloorId) || building.floors[0];
  const editable = canEdit3DOrIoT(activeRole);

  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [placementType, setPlacementType] = useState<AssetType | null>(null);
  const [repositioningAssetId, setRepositioningAssetId] = useState<string | null>(null);
  const [show2DExtruder, setShow2DExtruder] = useState(false);
  const [showAddFloorModal, setShowAddFloorModal] = useState(false);
  const [showVersionDrawer, setShowVersionDrawer] = useState(false);

  // 2-Point Calibration State
  const [calibrationMode, setCalibrationMode] = useState(false);
  const [calPoints, setCalPoints] = useState<{ x: number; z: number }[]>([]);
  const [calRealMeters, setCalRealMeters] = useState('10');

  // Layer Visibility
  const [visibleTypes, setVisibleTypes] = useState<Record<AssetType, boolean>>(() =>
    ALL_ASSET_TYPES.reduce((acc, t) => ({ ...acc, [t]: true }), {} as Record<AssetType, boolean>)
  );

  // Add Floor Form State
  const [newFloorName, setNewFloorName] = useState('');
  const [newFloorWidth, setNewFloorWidth] = useState(24);
  const [newFloorDepth, setNewFloorDepth] = useState(16);

  const selectedAsset = useMemo(
    () => assets.find((a) => a.id === selectedAssetId) || null,
    [assets, selectedAssetId]
  );

  const selectedAssetDevice = useMemo(
    () =>
      selectedAsset?.iotDeviceId
        ? devices.find((d) => d.id === selectedAsset.iotDeviceId) || null
        : null,
    [selectedAsset, devices]
  );

  const handlePlaceOrMoveAsset = (pos: Vec3, floorId: string) => {
    const targetFloor =
      building.floors.find((f) => f.id === floorId) || activeFloor;

    if (repositioningAssetId) {
      moveAssetPosition(repositioningAssetId, pos, targetFloor.id);
      setRepositioningAssetId(null);
      return;
    }

    if (placementType) {
      const prefix =
        placementType === 'APAR'
          ? 'APAR'
          : placementType === 'HYDRANT'
            ? 'HYD'
            : placementType === 'SMOKE_DETECTOR'
              ? 'SMK'
              : placementType === 'SPRINKLER'
                ? 'SPR'
                : placementType === 'FIRE_ALARM'
                  ? 'ALM'
                  : placementType === 'EMERGENCY_EXIT'
                    ? 'EXT'
                    : placementType === 'P3K'
                      ? 'P3K'
                      : 'ASM';

      const countSame = assets.filter(
        (a) => a.floorId === targetFloor.id && a.type === placementType
      ).length;
      const code = `${prefix}-L${targetFloor.level}-${String(countSame + 1).padStart(2, '0')}`;
      const yOffset =
        placementType === 'SMOKE_DETECTOR' || placementType === 'SPRINKLER'
          ? 2.75
          : placementType === 'FIRE_ALARM' || placementType === 'EMERGENCY_EXIT'
            ? 2.1
            : 0;

      const created = addAsset({
        code,
        name: `${ASSET_TYPE_LABELS[placementType]} Baru Lt.${targetFloor.level}`,
        type: placementType,
        brand: 'Standar SNI',
        capacity: placementType === 'APAR' ? '6 kg' : '-',
        mediaType: placementType === 'APAR' ? 'Dry Powder ABC' : '-',
        purchaseDate: new Date().toISOString().slice(0, 10),
        expiryDate: '2028-12-31',
        lastInspectionDate: new Date().toISOString().slice(0, 10),
        nextInspectionDate: '2027-01-15',
        buildingId: building.id,
        floorId: targetFloor.id,
        zoneId: targetFloor.zones[0]?.id || 'z-default',
        zoneName: targetFloor.zones[0]?.name || 'Area Utama',
        position: { x: pos.x, y: targetFloor.elevationY + yOffset, z: pos.z },
        status: 'normal',
      });
      setSelectedAssetId(created.id);
      setPlacementType(null);
    }
  };

  const handleCalibrationPoint = (pt: { x: number; z: number }) => {
    const next = [...calPoints, pt].slice(-2);
    setCalPoints(next);
    if (next.length === 2) {
      try {
        const realM = Number(calRealMeters) || 10;
        const scale = computeCalibrationScale(next[0], next[1], realM);
        updateFloor(building.id, activeFloor.id, { scaleMetersPerUnit: scale });
        showToast(`Skala lantai dikalibrasi: 1 unit = ${scale} meter.`, 'success');
      } catch {
        showToast('Pilih 2 titik yang berbeda untuk kalibrasi.', 'danger');
      }
      setCalibrationMode(false);
      setCalPoints([]);
    } else {
      showToast('Titik 1 ditandai — klik titik ke-2 pada permukaan lantai.', 'info');
    }
  };

  const handleGlbUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    setFloorCustomGlb(building.id, activeFloor.id, url, file.name);
  };

  const handleDuplicateSelected = () => {
    if (!selectedAsset) return;
    const copy = addAsset({
      code: `${selectedAsset.code}-COPY`,
      name: `${selectedAsset.name} (Salinan)`,
      type: selectedAsset.type,
      brand: selectedAsset.brand,
      capacity: selectedAsset.capacity,
      mediaType: selectedAsset.mediaType,
      purchaseDate: selectedAsset.purchaseDate,
      expiryDate: selectedAsset.expiryDate,
      lastInspectionDate: selectedAsset.lastInspectionDate,
      nextInspectionDate: selectedAsset.nextInspectionDate,
      buildingId: selectedAsset.buildingId,
      floorId: selectedAsset.floorId,
      zoneId: selectedAsset.zoneId,
      zoneName: selectedAsset.zoneName,
      position: {
        x: Number((selectedAsset.position.x + 1.4).toFixed(2)),
        y: selectedAsset.position.y,
        z: Number((selectedAsset.position.z + 1.0).toFixed(2)),
      },
      status: 'normal',
    });
    setSelectedAssetId(copy.id);
  };

  const floorAssetCount = assets.filter((a) => a.floorId === activeFloor.id).length;

  return (
    <div className="space-y-4">
      {/* Top Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-xl font-bold tracking-tight text-[var(--exium-fg)]">
            Gedung &amp; Denah 3D Interaktif
          </h1>
          <p className="text-xs text-[var(--exium-fg-subtle)] mt-0.5">
            {building.name} · {building.floors.length} Lantai · Versi Mobile Aktif v
            {activeFloor.publishedVersion} · Skala 1:{activeFloor.scaleMetersPerUnit}m
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="inline-flex items-center gap-1.5 text-xs text-[var(--exium-fg-muted)] px-2.5 py-1.5 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] cursor-pointer whitespace-nowrap"
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            <input
              type="checkbox"
              checked={autoFocus3DOnAlert}
              onChange={(e) => setAutoFocus3DOnAlert(e.target.checked)}
              className="rounded border-[var(--exium-border-strong)]"
              style={{ accentColor: 'var(--exium-accent-solid)' }}
            />
            <span>Auto-Fokus</span>
          </label>

          {editable && (
            <>
              <button
                type="button"
                onClick={() => setShow2DExtruder(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] text-xs font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] whitespace-nowrap transition-colors"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                <PencilRuler className="w-3.5 h-3.5" />
                <span>Buat dari Denah 2D</span>
              </button>

              <label
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] text-xs font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] cursor-pointer whitespace-nowrap transition-colors"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>GLB</span>
                <input
                  type="file"
                  accept=".glb,.gltf"
                  onChange={handleGlbUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setCalibrationMode((v) => !v);
                  setCalPoints([]);
                  setPlacementType(null);
                  setRepositioningAssetId(null);
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 border text-xs font-medium whitespace-nowrap transition-colors ${
                  calibrationMode
                    ? 'exium-btn-solid border-transparent'
                    : 'border-[var(--exium-border)] bg-[var(--exium-bg-body)] text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)]'
                }`}
                style={!calibrationMode ? { borderRadius: 'var(--exium-radius-component)' } : undefined}
              >
                <Ruler className="w-3.5 h-3.5" />
                <span>Kalibrasi</span>
              </button>

              <button
                type="button"
                onClick={() => setShowVersionDrawer((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] text-xs font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] whitespace-nowrap transition-colors"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                <History className="w-3.5 h-3.5" />
                <span>v{activeFloor.publishedVersion}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  publishFloorToMobile(
                    building.id,
                    activeFloor.id,
                    `Publikasi ${activeFloor.name} (${floorAssetCount} aset)`
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 exium-btn-solid text-xs font-semibold whitespace-nowrap"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Publikasikan</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Calibration helper strip */}
      {calibrationMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-900 text-xs">
          <div className="text-orange-900 dark:text-orange-200 font-medium">
            Klik 2 titik acuan di lantai 3D ({calPoints.length}/2 titik dipilih). Masukkan jarak nyata antar titik:
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={1}
              max={100}
              value={calRealMeters}
              onChange={(e) => setCalRealMeters(e.target.value)}
              aria-label="Jarak nyata dalam meter"
              className="w-20 px-2 py-1 rounded border border-orange-300 dark:border-orange-700 bg-white dark:bg-slate-900 font-mono text-xs"
            />
            <span className="text-orange-800 dark:text-orange-300">meter</span>
            <button
              type="button"
              onClick={() => {
                setCalibrationMode(false);
                setCalPoints([]);
              }}
              className="px-2.5 py-1 rounded bg-white dark:bg-slate-800 border border-orange-300 dark:border-orange-700 text-orange-800 dark:text-orange-200 font-medium"
            >
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace Grid: Left Editor Tools | Center 3D Viewport | Right Detail Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        {/* Left Sidebar: Floor Master + Placement Palette + Layers */}
        <div className="xl:col-span-3 space-y-4">
          {/* Floors List */}
          <div className="exium-surface p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold text-[var(--exium-fg)]">
                Daftar Lantai ({building.floors.length})
              </h2>
              {editable && (
                <button
                  type="button"
                  onClick={() => setShowAddFloorModal(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold hover:underline"
                  style={{ color: 'var(--exium-accent-solid)' }}
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Tambah</span>
                </button>
              )}
            </div>
            <div className="space-y-1.5">
              {building.floors.map((fl) => {
                const count = assets.filter((a) => a.floorId === fl.id).length;
                const active = fl.id === activeFloor.id;
                return (
                  <div
                    key={fl.id}
                    className={`flex items-center justify-between gap-2 px-3 py-2 border transition-colors ${
                      active
                        ? 'exium-accent-subtle'
                        : 'border-[var(--exium-border)] hover:bg-[var(--exium-an0)]'
                    }`}
                    style={{
                      borderRadius: 'var(--exium-radius-component)',
                      borderColor: active ? 'var(--exium-accent-solid)' : undefined,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedFloorId(fl.id)}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-xs font-semibold text-[var(--exium-fg)] truncate">
                        {fl.name}
                      </div>
                      <div className="text-[11px] font-mono tabular-nums text-[var(--exium-fg-subtle)]">
                        Elevasi {fl.elevationY}m · {count} aset
                      </div>
                    </button>
                    {editable && building.floors.length > 1 && (
                      <button
                        type="button"
                        onClick={() => deleteFloor(building.id, fl.id)}
                        aria-label={`Hapus ${fl.name}`}
                        className="p-1 text-[var(--exium-fg-subtle)] hover:text-red-600"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Asset Placement Mode (Admin Only) */}
          {editable && (
            <div className="exium-surface p-4">
              <div className="flex items-center justify-between mb-2.5">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Mode Penempatan Aset 3D
                </h2>
                {placementType && (
                  <button
                    type="button"
                    onClick={() => setPlacementType(null)}
                    className="text-[11px] font-medium text-red-600 hover:underline"
                  >
                    Selesai
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mb-3">
                Pilih jenis alat lalu klik permukaan lantai 3D untuk menempatkan langsung.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {ALL_ASSET_TYPES.map((type) => {
                  const isActive = placementType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => {
                        setPlacementType(isActive ? null : type);
                        setRepositioningAssetId(null);
                        setCalibrationMode(false);
                      }}
                      className={`px-2.5 py-2 rounded-lg border text-left text-[11px] font-medium transition-colors truncate ${
                        isActive
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      + {ASSET_TYPE_LABELS[type]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Layer Visibility Toggles */}
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
            <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 mb-2.5">
              Filter Layer Jenis Aset
            </h2>
            <div className="grid grid-cols-2 gap-1.5">
              {ALL_ASSET_TYPES.map((type) => (
                <label
                  key={type}
                  className="flex items-center gap-1.5 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={visibleTypes[type]}
                    onChange={(e) =>
                      setVisibleTypes((prev) => ({ ...prev, [type]: e.target.checked }))
                    }
                    className="rounded border-slate-300 text-orange-600"
                  />
                  <span className="truncate">{ASSET_TYPE_LABELS[type]}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Center: 3D Interactive Canvas Viewport */}
        <div className="xl:col-span-6 h-[580px] xl:h-[660px]">
          <Floorplan3DViewport
            building={building}
            assets={assets}
            selectedFloorId={activeFloor.id}
            selectedAssetId={selectedAssetId}
            darkMode={darkMode}
            readOnly={!editable}
            placementType={placementType}
            repositioningAssetId={repositioningAssetId}
            calibrationMode={calibrationMode}
            visibleTypes={visibleTypes}
            cameraFocusNonce={cameraFocusRequest?.nonce}
            cameraFocusAssetId={cameraFocusRequest?.assetId}
            onSelectFloor={setSelectedFloorId}
            onSelectAsset={(id) => {
              setSelectedAssetId(id);
              if (id) focusAssetIn3D(id, false);
            }}
            onPlaceOrMoveAsset={handlePlaceOrMoveAsset}
            onCalibrationPoint={handleCalibrationPoint}
          />
        </div>

        {/* Right Panel: Selected Asset Inspector OR Version History */}
        <div className="xl:col-span-3 space-y-4">
          {showVersionDrawer ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Riwayat Versi — {activeFloor.name}
                </h2>
                <button
                  type="button"
                  onClick={() => setShowVersionDrawer(false)}
                  className="text-xs text-slate-500 hover:text-slate-800"
                >
                  Tutup
                </button>
              </div>
              <div className="space-y-2.5">
                {[...activeFloor.versions].reverse().map((v) => (
                  <div
                    key={v.version}
                    className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                        Versi v{v.version}
                        {v.version === activeFloor.publishedVersion ? ' (Aktif)' : ''}
                      </span>
                      {v.version !== activeFloor.publishedVersion && editable && (
                        <button
                          type="button"
                          onClick={() =>
                            rollbackFloorVersion(building.id, activeFloor.id, v.version)
                          }
                          className="text-[11px] font-medium text-orange-600 hover:underline"
                        >
                          Rollback
                        </button>
                      )}
                    </div>
                    <div className="text-slate-600 dark:text-slate-300">{v.notes}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      {v.publishedBy} · {formatDateTimeId(v.publishedAt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : selectedAsset ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-mono text-xs font-semibold text-orange-600 dark:text-orange-400">
                    {selectedAsset.code}
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedAsset.name}
                  </h2>
                  <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {ASSET_TYPE_LABELS[selectedAsset.type]} · {selectedAsset.zoneName}
                  </div>
                </div>
                <span
                  className={`text-xs font-semibold whitespace-nowrap ${
                    STATUS_META[selectedAsset.status].textClass
                  }`}
                >
                  {STATUS_META[selectedAsset.status].label}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 text-xs pt-3 border-t border-slate-100 dark:border-slate-800">
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Merek / Kapasitas</div>
                  <div className="font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedAsset.brand} · {selectedAsset.capacity}
                  </div>
                </div>
                <div>
                  <div className="text-slate-500 dark:text-slate-400">Kedaluwarsa</div>
                  <div className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100 mt-0.5">
                    {selectedAsset.expiryDate}
                  </div>
                </div>
                <div className="col-span-2">
                  <div className="text-slate-500 dark:text-slate-400">Koordinat 3D (X, Y, Z)</div>
                  <div className="font-mono tabular-nums text-slate-800 dark:text-slate-200 mt-0.5">
                    {selectedAsset.position.x.toFixed(2)}m, {selectedAsset.position.y.toFixed(2)}m,{' '}
                    {selectedAsset.position.z.toFixed(2)}m
                  </div>
                </div>
              </div>

              {selectedAssetDevice && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Sensor IoT: {selectedAssetDevice.deviceUid}
                    </span>
                    <span className="font-mono text-slate-600 dark:text-slate-300">
                      {selectedAssetDevice.status === 'online' ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  <div className="font-mono tabular-nums text-sm font-bold text-slate-900 dark:text-white">
                    {selectedAssetDevice.currentValue} {selectedAssetDevice.unit}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                    Baterai {selectedAssetDevice.batteryPct}% · Sinyal {selectedAssetDevice.rssiDbm} dBm
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => focusAssetIn3D(selectedAsset.id, false)}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                  <span>Fokus Kamera 3D</span>
                </button>

                {editable && (
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setRepositioningAssetId(
                          repositioningAssetId === selectedAsset.id ? null : selectedAsset.id
                        );
                        setPlacementType(null);
                      }}
                      className={`flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-medium ${
                        repositioningAssetId === selectedAsset.id
                          ? 'border-orange-600 bg-orange-600 text-white'
                          : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      <Move className="w-3.5 h-3.5" />
                      <span>Pindah</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleDuplicateSelected}
                      className="flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Duplikasi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteAsset(selectedAsset.id);
                        setSelectedAssetId(null);
                      }}
                      className="col-span-2 flex items-center justify-center gap-1 px-2.5 py-2 rounded-lg border border-red-200 dark:border-red-900 text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Hapus Aset dari Denah</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
              <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Aset di {activeFloor.name} ({floorAssetCount})
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Klik marker 3D atau pilih aset dari daftar untuk memfokuskan kamera dan melihat detail sensor.
              </p>
              <div className="max-h-[480px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                {assets
                  .filter((a) => a.floorId === activeFloor.id)
                  .map((a) => (
                    <button
                      key={a.id}
                      type="button"
                      onClick={() => {
                        setSelectedAssetId(a.id);
                        focusAssetIn3D(a.id, false);
                      }}
                      className="w-full py-2.5 text-left flex items-center justify-between gap-2 hover:bg-slate-50 dark:hover:bg-slate-800/50 px-1.5 rounded"
                    >
                      <div className="min-w-0">
                        <div className="font-mono text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {a.code}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {a.name}
                        </div>
                      </div>
                      <span
                        className={`text-[11px] font-semibold shrink-0 ${
                          STATUS_META[a.status].textClass
                        }`}
                      >
                        {STATUS_META[a.status].label}
                      </span>
                    </button>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 2D-to-3D Extruder Modal */}
      {show2DExtruder && (
        <WallExtruder2DModal
          floor={activeFloor}
          onClose={() => setShow2DExtruder(false)}
          onApply={(walls, floorColor) => {
            setFloorWalls(building.id, activeFloor.id, walls);
            updateFloor(building.id, activeFloor.id, { floorColor });
            setShow2DExtruder(false);
          }}
        />
      )}

      {/* Add Floor Modal */}
      {showAddFloorModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Lantai Baru"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newFloorName.trim()) return;
              addFloor(building.id, newFloorName.trim(), newFloorWidth, newFloorDepth, '#E5E7EB');
              setNewFloorName('');
              setShowAddFloorModal(false);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 shadow-xl"
          >
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Tambah Lantai Baru — {building.name}
            </h2>
            <div>
              <label htmlFor="floor-name" className="block text-xs font-medium mb-1">
                Nama Lantai
              </label>
              <input
                id="floor-name"
                required
                placeholder="Contoh: Lantai 4 — Rooftop & Helipad"
                value={newFloorName}
                onChange={(e) => setNewFloorName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="floor-w" className="block text-xs font-medium mb-1">
                  Lebar (m)
                </label>
                <input
                  id="floor-w"
                  type="number"
                  min={10}
                  max={60}
                  value={newFloorWidth}
                  onChange={(e) => setNewFloorWidth(Number(e.target.value) || 24)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
                />
              </div>
              <div>
                <label htmlFor="floor-d" className="block text-xs font-medium mb-1">
                  Panjang (m)
                </label>
                <input
                  id="floor-d"
                  type="number"
                  min={10}
                  max={60}
                  value={newFloorDepth}
                  onChange={(e) => setNewFloorDepth(Number(e.target.value) || 16)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-sm font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddFloorModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Simpan Lantai</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
