import React, { useMemo, useState } from 'react';
import {
  Bell,
  Download,
  FileSpreadsheet,
  FileText,
  History,
  Plus,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { exportReportToExcel, exportReportToPdf } from '../../services/reportExport';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type { UserRole } from '../../services/types';
import {
  ASSET_TYPE_LABELS,
  formatCurrencyIdr,
  formatDateTimeId,
  ROLE_LABELS,
  STATUS_META,
} from '../../utils/fireguardRules';

type ReportKind =
  | 'compliance'
  | 'inspections'
  | 'expired'
  | 'sensors'
  | 'alerts'
  | 'maintenance';

export const ReportsView: React.FC = () => {
  const {
    buildings,
    assets,
    devices,
    alerts,
    inspections,
    tickets,
    notifications,
    reportSchedules,
    updateNotificationChannel,
    toggleReportSchedule,
    showToast,
  } = useFireGuardStore();

  const [tab, setTab] = useState<'generator' | 'notifications' | 'schedules'>('generator');
  const [reportKind, setReportKind] = useState<ReportKind>('compliance');
  const [period, setPeriod] = useState('Desember 2026');

  const building = buildings[0];

  const reportPayload = useMemo(() => {
    switch (reportKind) {
      case 'compliance':
        return {
          title: 'Laporan Kepatuhan K3 & Status Aset',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Kepatuhan_${period.replace(/\s+/g, '_')}`,
          columns: ['Kode', 'Nama Aset', 'Jenis', 'Zona', 'Kedaluwarsa', 'Status'],
          rows: assets.map((a) => [
            a.code,
            a.name,
            ASSET_TYPE_LABELS[a.type],
            a.zoneName,
            a.expiryDate,
            STATUS_META[a.status].label,
          ]),
        };
      case 'inspections':
        return {
          title: 'Laporan Hasil Inspeksi Lapangan',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Inspeksi_${period.replace(/\s+/g, '_')}`,
          columns: ['Kode Aset', 'Nama', 'Inspektur', 'Tanggal', 'Hasil', 'Persetujuan'],
          rows: inspections.map((i) => [
            i.assetCode,
            i.assetName,
            i.inspectorName,
            formatDateTimeId(i.inspectedAt),
            i.outcome.toUpperCase(),
            i.approvedBy || 'Menunggu',
          ]),
        };
      case 'expired':
        return {
          title: 'Laporan Aset Kritis & Mendekati Kedaluwarsa',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Aset_Expired_${period.replace(/\s+/g, '_')}`,
          columns: ['Kode', 'Nama Aset', 'Jenis', 'Kedaluwarsa', 'Status', 'Catatan'],
          rows: assets
            .filter((a) => a.status === 'critical' || a.status === 'warning')
            .map((a) => [
              a.code,
              a.name,
              ASSET_TYPE_LABELS[a.type],
              a.expiryDate,
              STATUS_META[a.status].label,
              a.notes || '-',
            ]),
        };
      case 'sensors':
        return {
          title: 'Laporan Ketersediaan Sensor IoT',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Sensor_IoT_${period.replace(/\s+/g, '_')}`,
          columns: ['Device UID', 'Model', 'Protokol', 'Nilai', 'Baterai', 'RSSI', 'Status'],
          rows: devices.map((d) => [
            d.deviceUid,
            d.model,
            d.protocol,
            `${d.currentValue} ${d.unit}`,
            `${d.batteryPct}%`,
            `${d.rssiDbm} dBm`,
            d.status.toUpperCase(),
          ]),
        };
      case 'alerts':
        return {
          title: 'Ringkasan Kejadian Alert & Respons',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Alert_${period.replace(/\s+/g, '_')}`,
          columns: ['Kode Aset', 'Aturan', 'Keparahan', 'Nilai', 'Status', 'Waktu'],
          rows: alerts.map((al) => [
            al.assetCode,
            al.ruleName,
            al.severity.toUpperCase(),
            al.readingValue,
            al.state.toUpperCase(),
            formatDateTimeId(al.createdAt),
          ]),
        };
      case 'maintenance':
        return {
          title: 'Riwayat Servis & Biaya Perawatan',
          subtitle: `${building.name} · Periode ${period}`,
          filenameBase: `FireGuard_Perawatan_${period.replace(/\s+/g, '_')}`,
          columns: ['Tiket', 'Aset', 'Tindakan', 'Vendor', 'Biaya', 'Status'],
          rows: tickets.map((t) => [
            t.code,
            t.assetCode,
            t.actionType,
            t.vendorName || '-',
            formatCurrencyIdr(t.estimatedCostIdr),
            t.status.toUpperCase(),
          ]),
        };
    }
  }, [reportKind, period, building.name, assets, inspections, devices, alerts, tickets]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
          Laporan Kepatuhan &amp; Pengaturan Notifikasi
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Ekspor dokumen audit K3 ke PDF atau Excel (.xlsx) serta konfigurasi kanal notifikasi eskalasi.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        {(
          [
            ['generator', 'Buat & Ekspor Laporan'],
            ['schedules', 'Jadwal Kirim Email'],
            ['notifications', 'Kanal & Template Notifikasi'],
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

      {tab === 'generator' && (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div>
                <label htmlFor="rep-kind" className="block font-medium mb-1">
                  Jenis Laporan
                </label>
                <select
                  id="rep-kind"
                  value={reportKind}
                  onChange={(e) => setReportKind(e.target.value as ReportKind)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="compliance">Kepatuhan K3 &amp; Status Aset</option>
                  <option value="inspections">Riwayat Inspeksi Lapangan</option>
                  <option value="expired">Aset Kritis &amp; Kedaluwarsa</option>
                  <option value="sensors">Ketersediaan Sensor IoT</option>
                  <option value="alerts">Ringkasan Kejadian Alert</option>
                  <option value="maintenance">Riwayat Servis &amp; Biaya</option>
                </select>
              </div>
              <div>
                <label htmlFor="rep-period" className="block font-medium mb-1">
                  Periode Laporan
                </label>
                <select
                  id="rep-period"
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="Desember 2026">Desember 2026</option>
                  <option value="Kuartal IV 2026">Kuartal IV 2026</option>
                  <option value="Tahun 2026">Tahun 2026</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  exportReportToPdf(reportPayload);
                  showToast('Laporan PDF berhasil diunduh.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Ekspor PDF</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  exportReportToExcel(reportPayload);
                  showToast('Laporan Excel (.xlsx) berhasil diunduh.', 'success');
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                <span>Ekspor Excel</span>
              </button>
            </div>
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
              <div>
                <span className="font-semibold text-slate-900 dark:text-slate-100">
                  Pratinjau: {reportPayload.title}
                </span>
                <span className="text-slate-500 ml-2">({reportPayload.rows.length} baris)</span>
              </div>
              <Download className="w-3.5 h-3.5 text-slate-400" />
            </div>
            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-500">
                    {reportPayload.columns.map((c) => (
                      <th key={c} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                        {c}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {reportPayload.rows.slice(0, 15).map((r, i) => (
                    <tr key={i}>
                      {r.map((cell, ci) => (
                        <td key={ci} className="py-2 px-3 text-slate-700 dark:text-slate-300 font-mono tabular-nums">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'schedules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {reportSchedules.map((rs) => (
            <div
              key={rs.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {rs.reportType}
                </div>
                <div className="text-slate-500">
                  Frekuensi: {rs.frequency} · Format: {rs.format} · Berikutnya:{' '}
                  <span className="font-mono">{rs.nextRunAt}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">
                  Penerima: {rs.recipients}
                </div>
              </div>
              <label className="inline-flex items-center gap-1.5 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={rs.active}
                  onChange={() => toggleReportSchedule(rs.id)}
                  className="rounded border-slate-300 text-orange-600"
                />
                <span>{rs.active ? 'Aktif' : 'Nonaktif'}</span>
              </label>
            </div>
          ))}
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-3">
          {notifications.map((ch) => (
            <div
              key={ch.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-orange-600" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {ch.label}
                  </span>
                </div>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ch.enabled}
                    onChange={(e) =>
                      updateNotificationChannel(ch.id, { enabled: e.target.checked })
                    }
                    className="rounded border-slate-300 text-orange-600"
                  />
                  <span>{ch.enabled ? 'Aktif' : 'Nonaktif'}</span>
                </label>
              </div>
              <div className="text-slate-500">
                Tujuan: <strong className="text-slate-700 dark:text-slate-300">{ch.target}</strong> ·
                Keparahan Minimum: <span className="uppercase font-mono">{ch.minSeverity}</span>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-800/80 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                Pratinjau Template: {ch.template}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const UsersAuditView: React.FC = () => {
  const { users, auditLogs, addUser, updateUserRole, toggleUserActive } =
    useFireGuardStore();

  const [tab, setTab] = useState<'users' | 'audit'>('users');
  const [showAdd, setShowAdd] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+62 812-');
  const [role, setRole] = useState<UserRole>('inspector');

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Pengguna, Hak Akses (RBAC) &amp; Audit Log
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Kelola 5 peran pengguna FireGuard dan pantau jejak audit setiap perubahan data.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Tambah Pengguna</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('users')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
            tab === 'users'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <Users className="w-3.5 h-3.5" />
          <span>Pengguna ({users.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setTab('audit')}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium ${
            tab === 'audit'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          <span>Audit Log ({auditLogs.length})</span>
        </button>
      </div>

      {tab === 'users' ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/60 text-slate-500">
                  <th className="py-2.5 px-4 font-semibold">Nama &amp; Email</th>
                  <th className="py-2.5 px-4 font-semibold">Telepon</th>
                  <th className="py-2.5 px-4 font-semibold">Peran RBAC</th>
                  <th className="py-2.5 px-4 font-semibold">Status</th>
                  <th className="py-2.5 px-4 font-semibold">Aktivitas Terakhir</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900 dark:text-slate-100">
                        {u.name}
                      </div>
                      <div className="text-slate-500 font-mono text-[11px]">{u.email}</div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">
                      {u.phone}
                    </td>
                    <td className="py-3 px-4">
                      <select
                        aria-label={`Ubah peran ${u.name}`}
                        value={u.role}
                        onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                        className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs"
                      >
                        {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                          <option key={r} value={r}>
                            {ROLE_LABELS[r]}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={() => toggleUserActive(u.id)}
                        className={`font-semibold ${
                          u.active
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-slate-400'
                        }`}
                      >
                        {u.active ? 'Aktif' : 'Nonaktif'}
                      </button>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums text-slate-500">
                      {formatDateTimeId(u.lastActiveAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800 text-xs">
          {auditLogs.map((entry) => (
            <div key={entry.id} className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-slate-400" />
                  <span className="font-semibold text-slate-900 dark:text-slate-100">
                    {entry.actorName}
                  </span>
                  <span className="text-slate-500">({ROLE_LABELS[entry.actorRole]})</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-orange-600 dark:text-orange-400">
                    {entry.action}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-slate-700 dark:text-slate-300">
                    {entry.target}
                  </span>
                </div>
                <div className="text-slate-600 dark:text-slate-400 pl-5">{entry.details}</div>
              </div>
              <div className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
                {formatDateTimeId(entry.timestamp)}
              </div>
            </div>
          ))}
        </div>
      )}

      {showAdd && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah Pengguna"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!name.trim() || !email.trim()) return;
              addUser({
                name: name.trim(),
                email: email.trim(),
                phone: phone.trim(),
                role,
                buildingIds: ['bld-a'],
                active: true,
              });
              setName('');
              setEmail('');
              setShowAdd(false);
            }}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Tambah Pengguna Baru</h2>
              <button type="button" onClick={() => setShowAdd(false)} aria-label="Tutup">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label htmlFor="u-name" className="block font-medium mb-1">
                  Nama Lengkap *
                </label>
                <input
                  id="u-name"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="u-email" className="block font-medium mb-1">
                  Email *
                </label>
                <input
                  id="u-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="u-phone" className="block font-medium mb-1">
                  No. Telepon / WhatsApp
                </label>
                <input
                  id="u-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label htmlFor="u-role" className="block font-medium mb-1">
                  Peran RBAC
                </label>
                <select
                  id="u-role"
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
                    <option key={r} value={r}>
                      {ROLE_LABELS[r]}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setShowAdd(false)} className="px-4 py-2">
                Batal
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold">
                Simpan Pengguna
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
