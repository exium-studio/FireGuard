import React, { useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Plus,
  Wrench,
  X,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type {
  AssetType,
  TicketActionType,
  TicketStatus,
} from '../../services/types';
import {
  ASSET_TYPE_LABELS,
  formatCurrencyIdr,
  formatDateTimeId,
  formatShortDateId,
} from '../../utils/fireguardRules';

export const InspectionsView: React.FC = () => {
  const {
    checklistTemplates,
    schedules,
    inspections,
    approveInspection,
    addSchedule,
    toggleSchedule,
  } = useFireGuardStore();

  const [tab, setTab] = useState<'results' | 'schedules' | 'templates'>('results');
  const [showAddSchedule, setShowAddSchedule] = useState(false);
  const [schTitle, setSchTitle] = useState('');
  const [schType, setSchType] = useState<AssetType | 'ALL'>('APAR');
  const [schFreq, setSchFreq] = useState<'Mingguan' | 'Bulanan' | 'Tahunan'>('Bulanan');
  const [schDue, setSchDue] = useState('2026-12-25');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Inspeksi K3 &amp; Template Checklist
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Standar Permenaker No. 04/MEN/1980, SNI, dan NFPA 10/14/72 dengan jadwal berulang dan persetujuan admin.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddSchedule(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Jadwal</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        {(
          [
            ['results', `Hasil Inspeksi (${inspections.length})`],
            ['schedules', `Jadwal Berulang (${schedules.length})`],
            ['templates', `Template Checklist (${checklistTemplates.length})`],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
              tab === key
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'results' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {inspections.map((insp) => (
            <div
              key={insp.id}
              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <ClipboardCheck className="w-4 h-4 text-slate-500" />
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {insp.assetCode}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-medium text-slate-800 dark:text-slate-200">
                    {insp.assetName}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span
                    className={`font-semibold ${
                      insp.outcome === 'pass'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : insp.outcome === 'action_needed'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-red-700 dark:text-red-400'
                    }`}
                  >
                    {insp.outcome === 'pass'
                      ? 'LULUS'
                      : insp.outcome === 'action_needed'
                        ? 'PERLU TINDAKAN'
                        : 'GAGAL'}
                  </span>
                  {insp.syncedFromOffline && (
                    <>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span className="text-indigo-600 dark:text-indigo-400 font-medium">
                        Sinkron Offline
                      </span>
                    </>
                  )}
                </div>
                <div className="text-slate-600 dark:text-slate-400">{insp.notes}</div>
                <div className="text-[11px] text-slate-500 font-mono">
                  Inspektur: {insp.inspectorName} · {formatDateTimeId(insp.inspectedAt)}
                  {insp.gpsCoords ? ` · GPS ${insp.gpsCoords}` : ''}
                </div>
              </div>

              <div className="shrink-0">
                {insp.approvedBy ? (
                  <div className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-medium">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Disetujui ({insp.approvedBy})</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => approveInspection(insp.id)}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-orange-600 text-white font-medium hover:bg-slate-800"
                  >
                    Setujui Inspeksi
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'schedules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {schedules.map((sch) => (
            <div
              key={sch.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-500">
                  <CalendarClock className="w-3.5 h-3.5 text-orange-600" />
                  <span>{sch.frequency}</span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {sch.assetType === 'ALL' ? 'Semua Aset' : ASSET_TYPE_LABELS[sch.assetType]}
                  </span>
                </div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {sch.title}
                </h2>
                <div className="text-slate-500">
                  Petugas: <strong className="text-slate-700 dark:text-slate-300">{sch.assigneeName}</strong> · Jatuh Tempo:{' '}
                  <span className="font-mono tabular-nums">{formatShortDateId(sch.nextDueDate)}</span>
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={sch.active}
                  onChange={() => toggleSchedule(sch.id)}
                  className="rounded border-slate-300 text-orange-600"
                />
                <span>{sch.active ? 'Aktif' : 'Jeda'}</span>
              </label>
            </div>
          ))}
        </div>
      )}

      {tab === 'templates' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {checklistTemplates.map((tpl) => (
            <div
              key={tpl.assetType}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2.5"
            >
              <div>
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {tpl.title}
                </h2>
                <div className="text-[11px] text-orange-600 dark:text-orange-400 font-medium">
                  Acuan: {tpl.standard}
                </div>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                {tpl.items.map((it, idx) => (
                  <li key={it.id} className="flex items-start gap-2">
                    <span className="font-mono text-slate-400">{idx + 1}.</span>
                    <span>
                      {it.label}{' '}
                      <span className="text-[11px] text-slate-400">({it.standardRef})</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      {showAddSchedule && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Jadwal Inspeksi"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!schTitle.trim()) return;
              addSchedule({
                title: schTitle.trim(),
                assetType: schType,
                floorId: 'ALL',
                frequency: schFreq,
                assigneeId: 'usr-3',
                assigneeName: 'Andi Wijaya',
                nextDueDate: schDue,
                active: true,
              });
              setSchTitle('');
              setShowAddSchedule(false);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Tambah Jadwal Inspeksi Berulang</h2>
              <button type="button" onClick={() => setShowAddSchedule(false)} aria-label="Tutup">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="sch-title" className="block font-medium mb-1">
                  Judul Jadwal *
                </label>
                <input
                  id="sch-title"
                  required
                  value={schTitle}
                  onChange={(e) => setSchTitle(e.target.value)}
                  placeholder="Inspeksi Sprinkler Triwulanan"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="sch-type" className="block font-medium mb-1">
                    Jenis Aset
                  </label>
                  <select
                    id="sch-type"
                    value={schType}
                    onChange={(e) => setSchType(e.target.value as AssetType | 'ALL')}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="ALL">Semua Aset</option>
                    <option value="APAR">APAR</option>
                    <option value="HYDRANT">Hydrant</option>
                    <option value="SMOKE_DETECTOR">Detektor Asap</option>
                    <option value="SPRINKLER">Sprinkler</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="sch-freq" className="block font-medium mb-1">
                    Frekuensi
                  </label>
                  <select
                    id="sch-freq"
                    value={schFreq}
                    onChange={(e) =>
                      setSchFreq(e.target.value as 'Mingguan' | 'Bulanan' | 'Tahunan')
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="Mingguan">Mingguan</option>
                    <option value="Bulanan">Bulanan</option>
                    <option value="Tahunan">Tahunan</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="sch-due" className="block font-medium mb-1">
                  Tanggal Jatuh Tempo Berikutnya
                </label>
                <input
                  id="sch-due"
                  type="date"
                  value={schDue}
                  onChange={(e) => setSchDue(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAddSchedule(false)} className="px-4 py-2">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold">
                Simpan Jadwal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

const TICKET_STATUS_LABELS: Record<TicketStatus, string> = {
  open: 'Open',
  assigned: 'Ditugaskan',
  in_progress: 'Dikerjakan',
  completed: 'Selesai',
  verified: 'Diverifikasi',
};

const NEXT_TICKET_STEP: Partial<Record<TicketStatus, { next: TicketStatus; label: string }>> = {
  open: { next: 'assigned', label: 'Tugaskan Teknisi' },
  assigned: { next: 'in_progress', label: 'Mulai Kerjakan' },
  in_progress: { next: 'completed', label: 'Tandai Selesai' },
  completed: { next: 'verified', label: 'Verifikasi Admin' },
};

export const TicketsView: React.FC = () => {
  const { tickets, assets, createTicket, updateTicketStatus } = useFireGuardStore();
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [showCreate, setShowCreate] = useState(false);

  const [assetId, setAssetId] = useState(assets[0]?.id || '');
  const [actionType, setActionType] = useState<TicketActionType>('Isi Ulang');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [vendorName, setVendorName] = useState('PT Proteksi Api Nusantara');
  const [estimatedCostIdr, setEstimatedCostIdr] = useState(450000);

  const visibleTickets = tickets.filter(
    (t) => statusFilter === 'ALL' || t.status === statusFilter
  );

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const asset = assets.find((a) => a.id === assetId);
    if (!asset || !title.trim()) return;
    createTicket({
      assetId: asset.id,
      assetCode: asset.code,
      assetName: asset.name,
      floorName: asset.floorId === 'fl-1' ? 'Lantai 1' : asset.floorId === 'fl-2' ? 'Lantai 2' : 'Lantai 3',
      source: 'manual',
      priority: 'warning',
      status: 'open',
      actionType,
      title: title.trim(),
      description: description.trim() || 'Permintaan perawatan berkala.',
      assigneeId: 'usr-3',
      assigneeName: 'Andi Wijaya',
      vendorName: vendorName.trim(),
      estimatedCostIdr,
    });
    setTitle('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Tiket Perawatan &amp; Perbaikan ({tickets.length})
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Alur status terstruktur: Open → Ditugaskan → Dikerjakan → Selesai → Diverifikasi.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Buat Tiket Perawatan</span>
        </button>
      </div>

      {/* Status filter tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        {(['ALL', 'open', 'assigned', 'in_progress', 'completed', 'verified'] as const).map(
          (st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap ${
                statusFilter === st
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300'
              }`}
            >
              {st === 'ALL' ? 'Semua' : TICKET_STATUS_LABELS[st]}
            </button>
          )
        )}
      </div>

      <div className="space-y-3">
        {visibleTickets.map((tkt) => {
          const stepInfo = NEXT_TICKET_STEP[tkt.status];
          return (
            <div
              key={tkt.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Wrench className="w-3.5 h-3.5 text-orange-600" />
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {tkt.code}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {tkt.assetCode}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-orange-700 dark:text-orange-400">
                    {TICKET_STATUS_LABELS[tkt.status]}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500">{tkt.actionType}</span>
                </div>
                <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {tkt.title}
                </div>
                <p className="text-slate-600 dark:text-slate-400">{tkt.description}</p>
                <div className="text-[11px] text-slate-500 font-mono tabular-nums">
                  Teknisi: {tkt.assigneeName || 'Belum ditugaskan'} · Vendor: {tkt.vendorName || '-'} ·
                  Estimasi Biaya: {formatCurrencyIdr(tkt.estimatedCostIdr)}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {stepInfo ? (
                  <button
                    type="button"
                    onClick={() =>
                      updateTicketStatus(tkt.id, stepInfo.next, {
                        assigneeName: tkt.assigneeName || 'Andi Wijaya',
                      })
                    }
                    className="px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 text-white font-semibold whitespace-nowrap"
                  >
                    {stepInfo.label}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400 font-semibold">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Terverifikasi</span>
                  </span>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Buat Tiket Perawatan"
        >
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Buat Tiket Perawatan Baru</h2>
              <button type="button" onClick={() => setShowCreate(false)} aria-label="Tutup">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="tkt-asset" className="block font-medium mb-1">
                  Aset Terkait
                </label>
                <select
                  id="tkt-asset"
                  value={assetId}
                  onChange={(e) => setAssetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.code} — {a.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="tkt-act" className="block font-medium mb-1">
                  Jenis Tindakan
                </label>
                <select
                  id="tkt-act"
                  value={actionType}
                  onChange={(e) => setActionType(e.target.value as TicketActionType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="Isi Ulang">Isi Ulang</option>
                  <option value="Ganti Unit">Ganti Unit</option>
                  <option value="Servis Berkala">Servis Berkala</option>
                  <option value="Perbaikan Sensor">Perbaikan Sensor</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tkt-title" className="block font-medium mb-1">
                  Judul Pekerjaan *
                </label>
                <input
                  id="tkt-title"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Contoh: Penggantian selang & isi ulang APAR"
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="tkt-vendor" className="block font-medium mb-1">
                  Vendor / Pelaksana
                </label>
                <input
                  id="tkt-vendor"
                  value={vendorName}
                  onChange={(e) => setVendorName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="tkt-cost" className="block font-medium mb-1">
                  Estimasi Biaya (Rp)
                </label>
                <input
                  id="tkt-cost"
                  type="number"
                  step={25000}
                  value={estimatedCostIdr}
                  onChange={(e) => setEstimatedCostIdr(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="tkt-desc" className="block font-medium mb-1">
                  Catatan / Instruksi Teknisi
                </label>
                <textarea
                  id="tkt-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold">
                Simpan Tiket
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
