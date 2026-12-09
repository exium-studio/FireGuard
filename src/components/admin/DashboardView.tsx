import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Cpu,
  MapPin,
  Radio,
  ShieldAlert,
  ShieldCheck,
  WifiOff,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { MONTHLY_COMPLIANCE_TREND } from '../../services/mockData';
import { SIMULATOR_SCENARIOS } from '../../services/iotSimulator';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import {
  ASSET_TYPE_LABELS,
  formatDateTimeId,
  formatShortDateId,
  STATUS_META,
} from '../../utils/fireguardRules';

export const DashboardView: React.FC = () => {
  const {
    buildings,
    assets,
    devices,
    alerts,
    schedules,
    acknowledgeAlert,
    escalateAlert,
    focusAssetIn3D,
    triggerSimulatorScenario,
    setActiveModule,
  } = useFireGuardStore();

  const building = buildings[0];
  const [floorFilter, setFloorFilter] = useState<string>('ALL');
  const [zoneFilter, setZoneFilter] = useState<string>('ALL');

  const availableZones = useMemo(() => {
    const floors =
      floorFilter === 'ALL'
        ? building.floors
        : building.floors.filter((f) => f.id === floorFilter);
    return floors.flatMap((f) => f.zones);
  }, [building, floorFilter]);

  const filteredAssets = useMemo(() => {
    return assets.filter((a) => {
      if (floorFilter !== 'ALL' && a.floorId !== floorFilter) return false;
      if (zoneFilter !== 'ALL' && a.zoneId !== zoneFilter) return false;
      return true;
    });
  }, [assets, floorFilter, zoneFilter]);

  const stats = useMemo(() => {
    const total = filteredAssets.length;
    const normal = filteredAssets.filter((a) => a.status === 'normal').length;
    const warning = filteredAssets.filter((a) => a.status === 'warning').length;
    const critical = filteredAssets.filter((a) => a.status === 'critical').length;
    const activeAlerts = alerts.filter(
      (al) =>
        al.state !== 'resolved' &&
        (floorFilter === 'ALL' || al.floorId === floorFilter)
    ).length;
    const offlineDevices = devices.filter(
      (d) =>
        d.status === 'offline' &&
        (floorFilter === 'ALL' || d.floorId === floorFilter)
    ).length;

    return { total, normal, warning, critical, activeAlerts, offlineDevices };
  }, [filteredAssets, alerts, devices, floorFilter]);

  const assetDistribution = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const a of filteredAssets) {
      const lbl = ASSET_TYPE_LABELS[a.type];
      counts[lbl] = (counts[lbl] || 0) + 1;
    }
    return Object.entries(counts)
      .map(([name, jumlah]) => ({ name, jumlah }))
      .sort((a, b) => b.jumlah - a.jumlah);
  }, [filteredAssets]);

  const openAlerts = alerts.filter(
    (a) =>
      a.state !== 'resolved' &&
      (floorFilter === 'ALL' || a.floorId === floorFilter)
  );

  const overdueOrSoonAssets = filteredAssets
    .filter((a) => a.status === 'warning' || a.status === 'critical')
    .slice(0, 6);

  return (
    <div className="space-y-6">
      {/* Header + Filter Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Ringkasan Kepatuhan &amp; Keselamatan Gedung
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            {building.name} · {building.address}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter lantai gedung"
            value={floorFilter}
            onChange={(e) => {
              setFloorFilter(e.target.value);
              setZoneFilter('ALL');
            }}
            className="px-3 py-2 text-xs font-medium exium-input"
          >
            <option value="ALL">Semua Lantai ({building.floors.length})</option>
            {building.floors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter zona ruangan"
            value={zoneFilter}
            onChange={(e) => setZoneFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium exium-input"
          >
            <option value="ALL">Semua Zona</option>
            {availableZones.map((z) => (
              <option key={z.id} value={z.id}>
                {z.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setActiveModule('building3d')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 exium-btn-solid text-xs font-semibold whitespace-nowrap"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>Buka Denah 3D</span>
          </button>
        </div>
      </div>

      {/* 6-Column KPI Summary Strip (Exium elevated surfaces, tabular-nums) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3.5">
        <KpiMetricCard
          label="Total Aset"
          value={stats.total}
          subtext="Terdaftar di gedung"
          icon={<ShieldCheck className="w-4 h-4 text-[var(--exium-fg-subtle)]" />}
          testId="kpi-total-assets"
        />
        <KpiMetricCard
          label="Kondisi Normal"
          value={stats.normal}
          subtext={`${stats.total ? Math.round((stats.normal / stats.total) * 100) : 0}% siap pakai`}
          tone="text-emerald-700 dark:text-emerald-400"
          icon={<CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
        />
        <KpiMetricCard
          label="Jatuh Tempo"
          value={stats.warning}
          subtext="Inspeksi / <30 hari"
          tone="text-amber-700 dark:text-amber-400"
          icon={<Clock className="w-4 h-4 text-amber-600 dark:text-amber-400" />}
        />
        <KpiMetricCard
          label="Kritis / Expired"
          value={stats.critical}
          subtext="Butuh tindakan segera"
          tone="text-[#c31313] dark:text-[#f18383]"
          icon={<ShieldAlert className="w-4 h-4 text-[#d92828] dark:text-[#f18383]" />}
          testId="kpi-critical-assets"
        />
        <KpiMetricCard
          label="Alert Aktif"
          value={stats.activeAlerts}
          subtext="Belum diselesaikan"
          tone={stats.activeAlerts > 0 ? 'text-[#c31313] dark:text-[#f18383]' : undefined}
          icon={<AlertTriangle className="w-4 h-4 text-[#f2520d] dark:text-[#f5a37f]" />}
          testId="kpi-active-alerts"
        />
        <KpiMetricCard
          label="Sensor Offline"
          value={stats.offlineDevices}
          subtext={`Dari ${devices.length} perangkat IoT`}
          icon={<WifiOff className="w-4 h-4 text-[var(--exium-fg-subtle)]" />}
        />
      </div>

      {/* Main Analytics Row: Compliance Trend + Asset Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 exium-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
                Tren Kepatuhan Inspeksi Bulanan (%)
              </h2>
              <p className="text-xs text-[var(--exium-fg-subtle)]">
                Persentase pemenuhan standar Permenaker 04/1980 &amp; NFPA 10 (6 bulan terakhir)
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums font-semibold text-emerald-700 dark:text-emerald-400">
              Rata-rata 93.5%
            </span>
          </div>
          <div className="h-[230px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={MONTHLY_COMPLIANCE_TREND}
                margin={{ top: 8, right: 8, left: -20, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--exium-border)" opacity={0.85} />
                <XAxis dataKey="month" tick={{ fontSize: 12 }} stroke="var(--exium-fg-subtle)" />
                <YAxis
                  domain={[70, 100]}
                  tick={{ fontSize: 12 }}
                  stroke="var(--exium-fg-subtle)"
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: 'var(--exium-radius-component)',
                    border: '1px solid var(--exium-border)',
                    backgroundColor: 'var(--exium-bg-body)',
                    color: 'var(--exium-fg)',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="kepatuhan"
                  name="Kepatuhan (%)"
                  fill="var(--exium-accent-solid)"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 exium-surface p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
                Distribusi Jenis Alat Keselamatan
              </h2>
              <p className="text-xs text-[var(--exium-fg-subtle)]">
                Total {filteredAssets.length} unit pada cakupan filter aktif
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {assetDistribution.map((item) => {
              const pct = filteredAssets.length
                ? Math.round((item.jumlah / filteredAssets.length) * 100)
                : 0;
              return (
                <div key={item.name} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[var(--exium-fg-muted)]">
                      {item.name}
                    </span>
                    <span className="font-mono tabular-nums text-[var(--exium-fg-subtle)]">
                      {item.jumlah} unit · {pct}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[var(--exium-bg-panel)] overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-200"
                      style={{
                        width: `${Math.max(4, pct)}%`,
                        backgroundColor: 'var(--exium-accent-solid)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Interactive Demo IoT Simulator Quick Bar */}
      <div className="exium-surface p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3.5">
          <div className="flex items-center gap-2">
            <Radio className="w-4 h-4" style={{ color: 'var(--exium-accent-fg)' }} />
            <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
              Simulator Skenario IoT Real-Time (Mode Demo)
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setActiveModule('iot')}
            className="text-xs font-medium hover:underline whitespace-nowrap self-start sm:self-auto"
            style={{ color: 'var(--exium-accent-fg)' }}
          >
            Buka Panel Perangkat IoT Lengkap
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {SIMULATOR_SCENARIOS.slice(0, 3).map((sc) => (
            <button
              key={sc.id}
              type="button"
              onClick={() => triggerSimulatorScenario(sc.id)}
              className="flex items-start gap-2.5 p-3 border border-[var(--exium-border)] bg-[var(--exium-bg-body-soft)] hover:bg-[var(--exium-an0)] text-left transition-colors"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              <Zap
                className="w-4 h-4 shrink-0 mt-0.5"
                style={{ color: 'var(--exium-accent-fg)' }}
              />
              <div className="min-w-0">
                <div className="text-xs font-semibold text-[var(--exium-fg)]">
                  {sc.title}
                </div>
                <div className="text-[11px] text-[var(--exium-fg-subtle)] truncate mt-0.5">
                  {sc.subtitle}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Bottom Split: Active Alerts + Overdue / Upcoming Inspections */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 exium-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--exium-border)] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
              Alert Aktif Terbaru ({openAlerts.length})
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('rules')}
              className="text-xs font-medium text-[var(--exium-fg-subtle)] hover:text-[var(--exium-fg)]"
            >
              Kelola Aturan
            </button>
          </div>

          {openAlerts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--exium-fg-subtle)]">
              Tidak ada alert aktif pada filter saat ini. Seluruh sensor dalam batas aman.
            </div>
          ) : (
            <div className="divide-y divide-[var(--exium-border)]">
              {openAlerts.slice(0, 6).map((al) => (
                <div
                  key={al.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          al.severity === 'critical'
                            ? 'text-[#c31313] dark:text-[#f18383]'
                            : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {al.severity === 'critical' ? 'KRITIS' : 'PERINGATAN'}
                      </span>
                      <span aria-hidden="true" className="text-[var(--exium-border-strong)]">
                        ·
                      </span>
                      <span className="font-mono font-semibold text-[var(--exium-fg)]">
                        {al.assetCode}
                      </span>
                      <span aria-hidden="true" className="text-[var(--exium-border-strong)]">
                        ·
                      </span>
                      <span className="text-[var(--exium-fg-subtle)]">{al.zoneName}</span>
                      <span aria-hidden="true" className="text-[var(--exium-border-strong)]">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-[var(--exium-fg-subtle)]">
                        {formatDateTimeId(al.createdAt)}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-[var(--exium-fg)]">
                      {al.ruleName} ({al.readingValue})
                    </div>
                    <p className="text-xs text-[var(--exium-fg-muted)]">{al.message}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => focusAssetIn3D(al.assetId, true)}
                      className="px-2.5 py-1.5 border border-[var(--exium-border)] text-xs font-medium text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] whitespace-nowrap"
                      style={{ borderRadius: 'var(--exium-radius-component)' }}
                    >
                      Fokus 3D
                    </button>
                    {al.state === 'open' ? (
                      <button
                        type="button"
                        onClick={() => acknowledgeAlert(al.id)}
                        className="px-2.5 py-1.5 exium-btn-solid text-xs font-medium whitespace-nowrap"
                      >
                        Konfirmasi
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => escalateAlert(al.id)}
                        className="px-2.5 py-1.5 border border-red-300 dark:border-red-900 text-[#c31313] dark:text-[#f18383] text-xs font-medium hover:bg-red-50 dark:hover:bg-red-950/40 whitespace-nowrap"
                        style={{ borderRadius: 'var(--exium-radius-component)' }}
                      >
                        {al.state === 'escalated' ? 'Tereskalasi' : 'Eskalasi'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 exium-surface overflow-hidden">
          <div className="px-5 py-3.5 border-b border-[var(--exium-border)] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[var(--exium-fg)]">
              Prioritas Inspeksi &amp; Kedaluwarsa
            </h2>
            <button
              type="button"
              onClick={() => setActiveModule('inspections')}
              className="text-xs font-medium text-[var(--exium-fg-subtle)] hover:text-[var(--exium-fg)]"
            >
              Jadwal ({schedules.length})
            </button>
          </div>
          <div className="divide-y divide-[var(--exium-border)]">
            {overdueOrSoonAssets.map((a) => {
              const meta = STATUS_META[a.status];
              return (
                <div
                  key={a.id}
                  className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-[var(--exium-an0)] transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-mono font-semibold text-[var(--exium-fg)]">
                        {a.code}
                      </span>
                      <span aria-hidden="true" className="text-[var(--exium-border-strong)]">
                        ·
                      </span>
                      <span className={`font-medium ${meta.textClass}`}>{meta.label}</span>
                    </div>
                    <div className="text-xs text-[var(--exium-fg-muted)] truncate mt-0.5">
                      {a.name} — {a.zoneName}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-mono tabular-nums text-[var(--exium-fg-subtle)]">
                      Exp: {formatShortDateId(a.expiryDate)}
                    </div>
                    <button
                      type="button"
                      onClick={() => focusAssetIn3D(a.id, true)}
                      className="text-[11px] font-medium hover:underline"
                      style={{ color: 'var(--exium-accent-fg)' }}
                    >
                      Lihat di 3D
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface KpiMetricCardProps {
  label: string;
  value: number;
  subtext: string;
  icon: React.ReactNode;
  tone?: string;
  testId?: string;
}

const KpiMetricCard: React.FC<KpiMetricCardProps> = ({
  label,
  value,
  subtext,
  icon,
  tone,
  testId,
}) => (
  <div data-testid={testId} className="exium-surface p-4">
    <div className="flex items-center justify-between text-xs text-[var(--exium-fg-subtle)] mb-2">
      <span className="font-medium truncate">{label}</span>
      {icon}
    </div>
    <div
      className={`text-2xl font-bold font-mono tabular-nums tracking-tight ${
        tone || 'text-[var(--exium-fg)]'
      }`}
    >
      {value}
    </div>
    <div className="text-[11px] text-[var(--exium-fg-subtle)] mt-1 truncate">{subtext}</div>
  </div>
);
