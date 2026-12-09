import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardList,
  Compass,
  Flame,
  Home,
  Map as MapIcon,
  Monitor,
  Moon,
  QrCode,
  Search,
  Sun,
  User,
  Wifi,
  WifiOff,
  Zap,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type {
  Asset,
  ChecklistAnswer,
  InspectionOutcome,
  MobileTab,
} from '../../services/types';
import {
  ASSET_TYPE_LABELS,
  formatDateTimeId,
  STATUS_META,
} from '../../utils/fireguardRules';
import { Floorplan3DViewport } from '../three/Floorplan3DViewport';
import { SignaturePad } from './SignaturePad';

export const MobileAppShell: React.FC = () => {
  const {
    buildings,
    assets,
    alerts,
    tickets,
    checklistTemplates,
    mobileTab,
    setMobileTab,
    setViewMode,
    darkMode,
    toggleDarkMode,
    isOfflineDemo,
    toggleOfflineDemo,
    pendingOfflineInspections,
    selectedFloorId,
    setSelectedFloorId,
    cameraFocusRequest,
    focusAssetIn3D,
    acknowledgeAlert,
    escalateAlert,
    submitInspection,
    updateTicketStatus,
    triggerSimulatorScenario,
    showToast,
  } = useFireGuardStore();

  const building = buildings[0];
  const [scanCodeInput, setScanCodeInput] = useState('');
  const [inspectingAsset, setInspectingAsset] = useState<Asset | null>(null);
  const [mapSelectedAssetId, setMapSelectedAssetId] = useState<string | null>(null);
  const [langMode, setLangMode] = useState<'ID' | 'EN'>('ID');

  // Inspection Form State
  const [answers, setAnswers] = useState<Record<string, 'ok' | 'issue'>>({});
  const [outcome, setOutcome] = useState<InspectionOutcome>('pass');
  const [notes, setNotes] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | undefined>(undefined);
  const [signatureData, setSignatureData] = useState<string | undefined>(undefined);

  const openAlerts = useMemo(
    () => alerts.filter((a) => a.state !== 'resolved'),
    [alerts]
  );

  const overdueAssets = useMemo(
    () => assets.filter((a) => a.status === 'warning' || a.status === 'critical'),
    [assets]
  );

  const activeTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'verified'),
    [tickets]
  );

  const openInspectionForAsset = (asset: Asset) => {
    const tpl =
      checklistTemplates.find((c) => c.assetType === asset.type) ||
      checklistTemplates[0];
    const initAnswers: Record<string, 'ok' | 'issue'> = {};
    for (const it of tpl.items) initAnswers[it.id] = 'ok';
    setAnswers(initAnswers);
    setOutcome('pass');
    setNotes('');
    setPhotoPreview(undefined);
    setSignatureData(undefined);
    setInspectingAsset(asset);
    setMobileTab('scan');
  };

  const handleManualLookup = (e: React.FormEvent) => {
    e.preventDefault();
    const q = scanCodeInput.trim().toLowerCase();
    if (!q) return;
    const found = assets.find(
      (a) => a.code.toLowerCase() === q || a.code.toLowerCase().includes(q)
    );
    if (!found) {
      showToast(`Kode aset "${scanCodeInput}" tidak ditemukan.`, 'danger');
      return;
    }
    openInspectionForAsset(found);
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(String(reader.result));
    reader.readAsDataURL(file);
  };

  const handleSubmitInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectingAsset) return;
    const tpl =
      checklistTemplates.find((c) => c.assetType === inspectingAsset.type) ||
      checklistTemplates[0];
    const floor = building.floors.find((f) => f.id === inspectingAsset.floorId);

    const answerList: ChecklistAnswer[] = tpl.items.map((it) => ({
      itemId: it.id,
      label: it.label,
      status: answers[it.id] || 'ok',
    }));

    await submitInspection({
      assetId: inspectingAsset.id,
      assetCode: inspectingAsset.code,
      assetName: inspectingAsset.name,
      floorId: inspectingAsset.floorId,
      floorName: floor?.name || 'Lantai 1',
      inspectorId: 'usr-3',
      inspectorName: 'Andi Wijaya',
      inspectedAt: new Date().toISOString(),
      outcome,
      answers: answerList,
      notes: notes.trim() || (outcome === 'pass' ? 'Kondisi fisik dan fungsi baik.' : 'Ditemukan ketidaksesuaian saat inspeksi lapangan.'),
      photoDataUrl: photoPreview,
      signatureDataUrl: signatureData,
      gpsCoords: '-6.22482, 106.80914',
    });

    setInspectingAsset(null);
    setMobileTab('home');
  };

  const selectedMapAsset = useMemo(
    () => assets.find((a) => a.id === mapSelectedAssetId) || null,
    [assets, mapSelectedAssetId]
  );

  const mobileContent = (
    <div
      className="flex flex-col h-full w-full bg-[var(--exium-bg-canvas)] text-[var(--exium-fg)] relative overflow-hidden"
      data-testid="mobile-pwa-shell"
    >
      {/* Compact Exium Frosted Top App Bar (50px height — keeps sticky chrome <= 13% of mobile viewport) */}
      <header className="h-[50px] shrink-0 px-3.5 bg-[var(--exium-bg-body-alpha)] backdrop-blur-md border-b border-[var(--exium-border)] flex items-center justify-between z-20">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-7 h-7 exium-btn-solid flex items-center justify-center shrink-0">
            <Flame className="w-4 h-4" />
          </div>
          <span className="font-display font-bold text-sm tracking-tight truncate">
            FireGuard Lapangan
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => toggleOfflineDemo()}
            aria-label={isOfflineDemo ? 'Matikan mode offline' : 'Aktifkan mode offline'}
            className={`min-h-[36px] px-2.5 text-[11px] font-semibold inline-flex items-center gap-1 transition-colors ${
              isOfflineDemo
                ? 'bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
                : 'exium-btn-adaptive'
            }`}
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            {isOfflineDemo ? (
              <>
                <WifiOff className="w-3.5 h-3.5" />
                <span>Offline</span>
              </>
            ) : (
              <>
                <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                <span>Online</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setViewMode('admin')}
            aria-label="Kembali ke Mode Admin Web"
            className="min-h-[36px] px-2.5 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] text-[11px] font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] whitespace-nowrap"
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            Admin
          </button>
        </div>
      </header>

      {/* Scrollable Main Viewport */}
      <main className="flex-1 overflow-y-auto pb-4">
        {/* TAB 1: BERANDA */}
        {mobileTab === 'home' && (
          <div className="p-3.5 space-y-4">
            {/* Offline sync queue notice */}
            {(isOfflineDemo || pendingOfflineInspections.length > 0) && (
              <div
                data-testid="mobile-offline-banner"
                className="p-3 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between gap-2"
                style={{ borderRadius: 'var(--exium-radius-container)' }}
              >
                <div>
                  <div className="font-semibold text-amber-900 dark:text-amber-200">
                    {isOfflineDemo
                      ? 'Mode Offline Aktif (IndexedDB)'
                      : 'Sinkronisasi Antrean Offline'}
                  </div>
                  <div className="text-amber-800 dark:text-amber-300 mt-0.5 font-mono tabular-nums">
                    {pendingOfflineInspections.length} Menunggu Sinkron
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleOfflineDemo()}
                  className="px-3 py-1.5 bg-amber-600 text-white font-semibold whitespace-nowrap min-h-[36px]"
                  style={{ borderRadius: 'var(--exium-radius-component)' }}
                >
                  {isOfflineDemo ? 'Sinkron Online' : 'Cek'}
                </button>
              </div>
            )}

            {/* 2x2 Summary KPIs (Exium elevated surfaces) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="exium-surface p-3.5">
                <div className="text-[11px] text-[var(--exium-fg-subtle)]">Alert Aktif</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#c31313] dark:text-[#f18383] mt-0.5">
                  {openAlerts.length}
                </div>
              </div>
              <div className="exium-surface p-3.5">
                <div className="text-[11px] text-[var(--exium-fg-subtle)]">Tugas Tiket</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[var(--exium-fg)] mt-0.5">
                  {activeTickets.length}
                </div>
              </div>
              <div className="exium-surface p-3.5">
                <div className="text-[11px] text-[var(--exium-fg-subtle)]">Butuh Inspeksi</div>
                <div className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                  {overdueAssets.length}
                </div>
              </div>
              <div className="exium-surface p-3.5">
                <div className="text-[11px] text-[var(--exium-fg-subtle)]">Antrean Offline</div>
                <div
                  data-testid="mobile-offline-count"
                  className="text-2xl font-bold font-mono tabular-nums mt-0.5"
                  style={{ color: 'var(--exium-accent-fg)' }}
                >
                  {pendingOfflineInspections.length}
                </div>
              </div>
            </div>

            {/* Primary CTA: Mulai Scan QR (Exium Solid Button) */}
            <button
              type="button"
              onClick={() => setMobileTab('scan')}
              className="w-full min-h-[48px] exium-btn-solid font-semibold text-sm flex items-center justify-center gap-2"
            >
              <QrCode className="w-4 h-4" />
              <span>Scan QR &amp; Inspeksi Aset</span>
            </button>

            {/* Active Alerts List */}
            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Alert Aktif Gedung A ({openAlerts.length})
              </h2>
              {openAlerts.length === 0 ? (
                <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500 text-center">
                  Tidak ada alert aktif saat ini.
                </div>
              ) : (
                openAlerts.slice(0, 4).map((al) => (
                  <div
                    key={al.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono font-bold text-slate-900 dark:text-white">
                        {al.assetCode}
                      </span>
                      <span className="font-semibold text-red-600">
                        {al.readingValue}
                      </span>
                    </div>
                    <div className="font-medium text-slate-800 dark:text-slate-200">
                      {al.ruleName}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {al.zoneName} · {formatDateTimeId(al.createdAt)}
                    </div>
                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMapSelectedAssetId(al.assetId);
                          focusAssetIn3D(al.assetId, false);
                        }}
                        className="flex-1 min-h-[40px] rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                      >
                        Pandu di Denah
                      </button>
                      {al.state === 'open' ? (
                        <button
                          type="button"
                          onClick={() => acknowledgeAlert(al.id)}
                          className="flex-1 min-h-[40px] rounded-lg bg-slate-900 dark:bg-orange-600 text-white font-semibold"
                        >
                          Konfirmasi
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => escalateAlert(al.id)}
                          className="flex-1 min-h-[40px] rounded-lg border border-red-200 text-red-600 font-semibold"
                        >
                          Eskalasi
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Overdue Inspections Quick List */}
            <div className="space-y-2">
              <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Prioritas Inspeksi Hari Ini
              </h2>
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
                {overdueAssets.slice(0, 4).map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => openInspectionForAsset(a)}
                    className="w-full p-3.5 text-left flex items-center justify-between gap-2 min-h-[56px]"
                  >
                    <div className="min-w-0">
                      <div className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                        {a.code}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {a.name} · {a.zoneName}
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
          </div>
        )}

        {/* TAB 2: SCAN QR & FORM INSPEKSI */}
        {mobileTab === 'scan' && (
          <div className="p-3.5 space-y-4">
            {!inspectingAsset ? (
              <>
                <div className="rounded-2xl bg-slate-900 text-white p-5 text-center space-y-3 border border-slate-800">
                  <div className="mx-auto w-36 h-36 rounded-xl border-2 border-dashed border-orange-500/80 flex flex-col items-center justify-center bg-slate-950/60">
                    <QrCode className="w-12 h-12 text-orange-400" />
                    <span className="text-[11px] text-slate-300 mt-2">
                      Arahkan ke stiker QR
                    </span>
                  </div>
                  <p className="text-xs text-slate-300">
                    Mode Demo: pilih simulasi pemindaian QR cepat atau ketik kode aset manual di bawah ini.
                  </p>
                  <button
                    type="button"
                    onClick={() => openInspectionForAsset(assets[0])}
                    className="w-full min-h-[44px] rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-xs font-semibold"
                  >
                    Simulasi Scan QR ({assets[0].code})
                  </button>
                </div>

                {/* Manual Code Lookup */}
                <form onSubmit={handleManualLookup} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={scanCodeInput}
                      onChange={(e) => setScanCodeInput(e.target.value)}
                      placeholder="Ketik kode: APAR-L1-02"
                      aria-label="Input kode aset manual"
                      className="w-full min-h-[44px] pl-9 pr-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-4 min-h-[44px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-semibold"
                  >
                    Buka
                  </button>
                </form>

                {/* Quick Demo Asset Shortcuts */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Pilih Cepat Aset Lapangan
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {assets.slice(0, 6).map((a) => (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => openInspectionForAsset(a)}
                        className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-left min-h-[56px]"
                      >
                        <div className="font-mono text-xs font-semibold">{a.code}</div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {ASSET_TYPE_LABELS[a.type]}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              /* INSPECTION FORM */
              <form onSubmit={handleSubmitInspection} className="space-y-4 text-xs">
                <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold text-orange-600">
                      {inspectingAsset.code}
                    </div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">
                      {inspectingAsset.name}
                    </div>
                    <div className="text-[11px] text-slate-500 mt-0.5">
                      {ASSET_TYPE_LABELS[inspectingAsset.type]} · {inspectingAsset.zoneName}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectingAsset(null)}
                    className="text-xs text-slate-500 underline"
                  >
                    Ganti
                  </button>
                </div>

                {/* Checklist Items */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
                  <div className="font-semibold text-slate-900 dark:text-white">
                    Checklist Pemeriksaan K3
                  </div>
                  {(
                    checklistTemplates.find((c) => c.assetType === inspectingAsset.type) ||
                    checklistTemplates[0]
                  ).items.map((item) => {
                    const val = answers[item.id] || 'ok';
                    return (
                      <div
                        key={item.id}
                        className="pb-2.5 border-b border-slate-100 dark:border-slate-800 last:border-0 last:pb-0 space-y-2"
                      >
                        <div className="text-slate-700 dark:text-slate-200 leading-snug">
                          {item.label}
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({ ...prev, [item.id]: 'ok' }))
                            }
                            className={`min-h-[40px] rounded-lg border font-semibold ${
                              val === 'ok'
                                ? 'bg-emerald-600 border-emerald-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600'
                            }`}
                          >
                            Sesuai
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setAnswers((prev) => ({ ...prev, [item.id]: 'issue' }));
                              if (outcome === 'pass') setOutcome('action_needed');
                            }}
                            className={`min-h-[40px] rounded-lg border font-semibold ${
                              val === 'issue'
                                ? 'bg-red-600 border-red-600 text-white'
                                : 'border-slate-200 dark:border-slate-700 text-slate-600'
                            }`}
                          >
                            Bermasalah
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Overall Outcome */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-2">
                  <div className="font-semibold">Keputusan Hasil Inspeksi</div>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        ['pass', 'Lulus'],
                        ['action_needed', 'Perlu Tindakan'],
                        ['fail', 'Gagal'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setOutcome(key)}
                        className={`min-h-[44px] rounded-lg border font-semibold ${
                          outcome === key
                            ? key === 'fail'
                              ? 'bg-red-600 border-red-600 text-white'
                              : key === 'action_needed'
                                ? 'bg-amber-600 border-amber-600 text-white'
                                : 'bg-emerald-600 border-emerald-600 text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Photo & Notes */}
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 space-y-3">
                  <label className="flex items-center justify-center gap-2 min-h-[44px] rounded-lg border border-dashed border-slate-300 dark:border-slate-700 cursor-pointer font-medium">
                    <Camera className="w-4 h-4 text-orange-600" />
                    <span>{photoPreview ? 'Ganti Foto Bukti' : 'Ambil / Unggah Foto Bukti'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  {photoPreview && (
                    <img
                      src={photoPreview}
                      alt="Pratinjau foto inspeksi"
                      className="w-full h-28 object-cover rounded-lg"
                    />
                  )}

                  <div>
                    <label htmlFor="mob-notes" className="block font-medium mb-1">
                      Catatan Lapangan
                    </label>
                    <textarea
                      id="mob-notes"
                      rows={2}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Tuliskan temuan kondisi fisik atau rekomendasi..."
                      className="w-full p-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </div>

                  <SignaturePad onChange={setSignatureData} />
                </div>

                <button
                  type="submit"
                  className="w-full min-h-[48px] rounded-xl bg-red-600 hover:bg-red-700 text-white font-semibold text-sm"
                >
                  {isOfflineDemo
                    ? 'Simpan ke Antrean Offline'
                    : 'Kirim Hasil Inspeksi'}
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: DENAH 3D BACA SAJA (TANPA EDITOR!) */}
        {mobileTab === 'map' && (
          <div className="p-3 space-y-3 flex flex-col">
            <div className="h-[430px] w-full shrink-0 overflow-hidden rounded-xl">
              <Floorplan3DViewport
                building={building}
                assets={assets}
                selectedFloorId={selectedFloorId}
                selectedAssetId={mapSelectedAssetId}
                darkMode={darkMode}
                readOnly={true}
                cameraFocusNonce={cameraFocusRequest?.nonce}
                cameraFocusAssetId={cameraFocusRequest?.assetId}
                onSelectFloor={setSelectedFloorId}
                onSelectAsset={(id) => setMapSelectedAssetId(id)}
              />
            </div>

            {selectedMapAsset ? (
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="font-mono font-bold text-orange-600">
                      {selectedMapAsset.code}
                    </div>
                    <div className="font-semibold text-sm text-slate-900 dark:text-white">
                      {selectedMapAsset.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {selectedMapAsset.zoneName} · {STATUS_META[selectedMapAsset.status].label}
                    </div>
                  </div>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => focusAssetIn3D(selectedMapAsset.id, false)}
                    className="flex-1 min-h-[44px] rounded-lg border border-slate-200 dark:border-slate-700 font-semibold inline-flex items-center justify-center gap-1.5"
                  >
                    <Compass className="w-4 h-4 text-orange-600" />
                    <span>Pandu ke Aset</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openInspectionForAsset(selectedMapAsset)}
                    className="flex-1 min-h-[44px] rounded-lg bg-red-600 text-white font-semibold"
                  >
                    Inspeksi
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                Ketuk marker aset pada Denah 3D atau beralih ke mode 2D Denah untuk memandu lokasi aset. (Mode Baca Saja — tanpa alat editor).
              </div>
            )}
          </div>
        )}

        {/* TAB 4: TUGAS & TIKET */}
        {mobileTab === 'tasks' && (
          <div className="p-3.5 space-y-3">
            <h2 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Tiket Perawatan Ditugaskan ({activeTickets.length})
            </h2>
            {activeTickets.map((tkt) => (
              <div
                key={tkt.id}
                className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                    {tkt.code} · {tkt.assetCode}
                  </span>
                  <span className="font-semibold text-orange-600 uppercase text-[11px]">
                    {tkt.status}
                  </span>
                </div>
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {tkt.title}
                </div>
                <p className="text-slate-500">{tkt.description}</p>
                <div className="flex gap-2 pt-1">
                  {tkt.status === 'open' || tkt.status === 'assigned' ? (
                    <button
                      type="button"
                      onClick={() => updateTicketStatus(tkt.id, 'in_progress')}
                      className="flex-1 min-h-[44px] rounded-lg bg-slate-900 dark:bg-orange-600 text-white font-semibold"
                    >
                      Terima &amp; Kerjakan
                    </button>
                  ) : tkt.status === 'in_progress' ? (
                    <button
                      type="button"
                      onClick={() => updateTicketStatus(tkt.id, 'completed')}
                      className="flex-1 min-h-[44px] rounded-lg bg-emerald-600 text-white font-semibold inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Tandai Selesai</span>
                    </button>
                  ) : (
                    <div className="text-emerald-600 font-semibold">
                      Menunggu verifikasi Admin
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 5: PROFIL */}
        {mobileTab === 'profile' && (
          <div className="p-3.5 space-y-4 text-xs">
            <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-slate-900 dark:bg-orange-600 text-white flex items-center justify-center font-bold text-base">
                AW
              </div>
              <div>
                <div className="font-bold text-sm text-slate-900 dark:text-white">
                  Andi Wijaya
                </div>
                <div className="text-slate-500">Inspektur K3 Lapangan · Gedung A</div>
              </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
              <div className="p-3.5 flex items-center justify-between">
                <span>Bahasa Antarmuka</span>
                <button
                  type="button"
                  onClick={() => setLangMode((l) => (l === 'ID' ? 'EN' : 'ID'))}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold min-h-[36px]"
                >
                  {langMode === 'ID' ? 'Bahasa Indonesia' : 'English'}
                </button>
              </div>
              <div className="p-3.5 flex items-center justify-between">
                <span>Tema Tampilan</span>
                <button
                  type="button"
                  onClick={toggleDarkMode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 font-semibold min-h-[36px]"
                >
                  {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                  <span>{darkMode ? 'Terang' : 'Gelap'}</span>
                </button>
              </div>
              <div className="p-3.5 flex items-center justify-between">
                <span>Antrean Offline IndexedDB</span>
                <span className="font-mono font-semibold">
                  {pendingOfflineInspections.length} item
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="w-full min-h-[48px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold flex items-center justify-center gap-2"
            >
              <Monitor className="w-4 h-4" />
              <span>Beralih ke Dashboard Admin Web</span>
            </button>
          </div>
        )}
      </main>

      {/* Fixed Bottom Navigation (Exium Frosted Chrome, 60px height, 5 evenly distributed >=44px targets) */}
      <nav
        aria-label="Navigasi aplikasi mobile"
        className="h-[60px] shrink-0 bg-[var(--exium-bg-body-alpha)] backdrop-blur-md border-t border-[var(--exium-border)] grid grid-cols-5 items-center z-20"
      >
        {(
          [
            ['home', 'Beranda', Home],
            ['scan', 'Scan QR', QrCode],
            ['map', 'Denah', MapIcon],
            ['tasks', 'Tugas', ClipboardList],
            ['profile', 'Profil', User],
          ] as [MobileTab, string, React.FC<{ className?: string }>][]
        ).map(([key, label, Icon]) => {
          const active = mobileTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setMobileTab(key)}
              className={`h-full min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active ? 'font-semibold' : 'text-[var(--exium-fg-subtle)]'
              }`}
              style={active ? { color: 'var(--exium-accent-fg)' } : undefined}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] leading-none">{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );

  // Render mobileContent ONCE to avoid duplicate DOM IDs, testids, or WebGL contexts
  return (
    <div className="min-h-screen bg-[var(--exium-bg-canvas)] text-[var(--exium-fg)] md:flex md:items-center md:justify-center md:px-6 md:py-6">
      <div className="w-full max-w-6xl md:grid md:grid-cols-12 md:gap-8 md:items-center">
        <div className="md:col-span-5 md:flex md:justify-center">
          <div className="h-screen w-full md:w-[390px] md:h-[780px] md:rounded-[28px] md:border-[6px] md:border-[#232323] dark:md:border-[#2e2e2e] md:shadow-2xl overflow-hidden bg-[var(--exium-bg-body)]">
            {mobileContent}
          </div>
        </div>

        <div className="hidden md:block md:col-span-7 space-y-5">
          <div>
            <div
              className="text-xs font-semibold"
              style={{ color: 'var(--exium-accent-fg)' }}
            >
              Mode Demo Aplikasi Lapangan (PWA Mobile · Exium UI)
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--exium-fg)] mt-1">
              Simulasi Inspektur &amp; Petugas Keamanan
            </h1>
            <p className="text-sm text-[var(--exium-fg-muted)] mt-1.5 leading-relaxed">
              Aplikasi mobile dirancang khusus untuk operasi cepat di lapangan: pindai QR, isi checklist K3 dengan tanda tangan digital, simpan offline ke IndexedDB, dan lihat Denah 3D baca-saja tanpa akses konfigurasi IoT atau editor 3D.
            </p>
          </div>

          <div className="exium-surface p-5 space-y-3">
            <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
              Kontrol Uji Coba Demo Interaktif
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => toggleOfflineDemo()}
                className="p-3 border border-[var(--exium-border)] bg-[var(--exium-bg-body-soft)] hover:bg-[var(--exium-an0)] text-left flex items-center gap-2.5 transition-colors"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                {isOfflineDemo ? (
                  <Wifi className="w-4 h-4 text-emerald-600 shrink-0" />
                ) : (
                  <WifiOff className="w-4 h-4 text-amber-600 shrink-0" />
                )}
                <div>
                  <div className="font-semibold text-[var(--exium-fg)]">
                    {isOfflineDemo ? 'Kembalikan Online & Sinkron' : 'Aktifkan Mode Offline'}
                  </div>
                  <div className="text-[var(--exium-fg-subtle)]">
                    Uji antrean IndexedDB ({pendingOfflineInspections.length} menunggu)
                  </div>
                </div>
              </button>

              <button
                type="button"
                onClick={() => triggerSimulatorScenario('low_pressure')}
                className="p-3 border border-[var(--exium-border)] bg-[var(--exium-bg-body-soft)] hover:bg-[var(--exium-an0)] text-left flex items-center gap-2.5 transition-colors"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                <Zap
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--exium-accent-fg)' }}
                />
                <div>
                  <div className="font-semibold text-[var(--exium-fg)]">
                    Kirim Simulasi Alert IoT
                  </div>
                  <div className="text-[var(--exium-fg-subtle)]">
                    Lihat alert muncul langsung di Beranda Mobile
                  </div>
                </div>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewMode('admin')}
              className="inline-flex items-center gap-2 px-4 py-2.5 exium-btn-solid text-xs font-semibold"
            >
              <Monitor className="w-4 h-4" />
              <span>Kembali ke Dashboard Admin Web</span>
            </button>
            <div className="text-xs text-[var(--exium-fg-subtle)] flex items-center gap-1.5">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Editor 3D &amp; Pengaturan IoT dinonaktifkan di Mobile sesuai PRD</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
