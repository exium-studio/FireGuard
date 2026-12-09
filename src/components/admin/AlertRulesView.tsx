import React, { useState } from 'react';
import { BellRing, Plus, Trash2, X } from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type {
  AlertSeverity,
  AssetType,
  RuleConditionOperator,
  SensorType,
} from '../../services/types';
import { ASSET_TYPE_LABELS, formatDateTimeId } from '../../utils/fireguardRules';

const OP_LABELS: Record<RuleConditionOperator, string> = {
  lt: 'Kurang dari (<)',
  gt: 'Lebih dari (>)',
  drop_percent: 'Turun >= (%) dari baseline',
  offline_minutes: 'Offline >= (menit)',
  eq_one: 'Terpicu / Aktif (== 1)',
};

export const AlertRulesView: React.FC = () => {
  const {
    alertRules,
    alerts,
    addAlertRule,
    updateAlertRule,
    deleteAlertRule,
    acknowledgeAlert,
    escalateAlert,
    resolveAlert,
    focusAssetIn3D,
  } = useFireGuardStore();

  const [tab, setTab] = useState<'rules' | 'alerts'>('rules');
  const [showCreate, setShowCreate] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [targetAssetType, setTargetAssetType] = useState<AssetType | 'ALL'>('APAR');
  const [sensorType, setSensorType] = useState<SensorType>('pressure');
  const [operator, setOperator] = useState<RuleConditionOperator>('lt');
  const [threshold, setThreshold] = useState(11.5);
  const [unit, setUnit] = useState('bar');
  const [severity, setSeverity] = useState<AlertSeverity>('critical');
  const [cooldownMinutes, setCooldownMinutes] = useState(15);
  const [hysteresis, setHysteresis] = useState(0.2);
  const [escalationMinutes, setEscalationMinutes] = useState(10);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addAlertRule({
      name: name.trim(),
      description: description.trim() || `Ambang batas ${threshold} ${unit}`,
      enabled: true,
      targetAssetType,
      sensorType,
      operator,
      threshold,
      unit,
      severity,
      cooldownMinutes,
      hysteresis,
      escalationMinutes,
      recipients: ['Admin Gedung', 'Petugas Keamanan'],
    });
    setName('');
    setDescription('');
    setShowCreate(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Aturan Alert &amp; Eskalasi Otomatis
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Atur ambang batas sensor, cooldown, histeresis, dan eskalasi untuk mencegah alert palsu.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowCreate(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Buat Aturan Baru</span>
        </button>
      </div>

      <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setTab('rules')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium ${
            tab === 'rules'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Daftar Aturan ({alertRules.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('alerts')}
          className={`px-3 py-1.5 rounded-md text-xs font-medium ${
            tab === 'alerts'
              ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
              : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          Riwayat &amp; Pusat Alert ({alerts.length})
        </button>
      </div>

      {tab === 'rules' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {alertRules.map((rule) => (
            <div
              key={rule.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
            >
              <div className="space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span
                        className={`font-semibold ${
                          rule.severity === 'critical'
                            ? 'text-red-700 dark:text-red-400'
                            : rule.severity === 'warning'
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-slate-600'
                        }`}
                      >
                        {rule.severity === 'critical'
                          ? 'Kritis'
                          : rule.severity === 'warning'
                            ? 'Peringatan'
                            : 'Info'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">·</span>
                      <span className="text-slate-500">
                        {rule.targetAssetType === 'ALL'
                          ? 'Semua Aset'
                          : ASSET_TYPE_LABELS[rule.targetAssetType]}
                      </span>
                    </div>
                    <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100 mt-0.5">
                      {rule.name}
                    </h2>
                  </div>

                  <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        updateAlertRule(rule.id, { enabled: e.target.checked })
                      }
                      aria-label={`Aktifkan aturan ${rule.name}`}
                      className="rounded border-slate-300 text-orange-600"
                    />
                    <span className="text-slate-600 dark:text-slate-400">
                      {rule.enabled ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </label>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-400">
                  {rule.description}
                </p>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono tabular-nums text-slate-600 dark:text-slate-400">
                <div>
                  Kondisi: {OP_LABELS[rule.operator]} {rule.threshold} {rule.unit} · Cooldown{' '}
                  {rule.cooldownMinutes}m · Eskalasi {rule.escalationMinutes}m
                </div>
                <button
                  type="button"
                  onClick={() => deleteAlertRule(rule.id)}
                  aria-label={`Hapus aturan ${rule.name}`}
                  className="p-1 text-slate-400 hover:text-red-600"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl divide-y divide-slate-100 dark:divide-slate-800">
          {alerts.map((al) => (
            <div
              key={al.id}
              className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <BellRing className="w-3.5 h-3.5 text-orange-600" />
                  <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                    {al.assetCode}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {al.ruleName}
                  </span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="font-mono text-slate-500">{al.readingValue}</span>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-slate-500">{formatDateTimeId(al.createdAt)}</span>
                </div>
                <div className="text-slate-600 dark:text-slate-400">{al.message}</div>
                <div className="text-[11px] text-slate-500">
                  Status: <strong className="uppercase">{al.state}</strong>
                  {al.acknowledgedBy ? ` · Dikonfirmasi oleh ${al.acknowledgedBy}` : ''}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => focusAssetIn3D(al.assetId, true)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 font-medium"
                >
                  Fokus 3D
                </button>
                {al.state === 'open' && (
                  <button
                    type="button"
                    onClick={() => acknowledgeAlert(al.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-900 dark:bg-orange-600 text-white font-medium"
                  >
                    Konfirmasi
                  </button>
                )}
                {al.state !== 'resolved' && (
                  <>
                    <button
                      type="button"
                      onClick={() => escalateAlert(al.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 dark:text-red-400 font-medium"
                    >
                      Eskalasi
                    </button>
                    <button
                      type="button"
                      onClick={() => resolveAlert(al.id)}
                      className="px-2.5 py-1.5 rounded-lg border border-emerald-200 text-emerald-700 dark:text-emerald-400 font-medium"
                    >
                      Selesai
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Buat Aturan Alert Baru"
        >
          <form
            onSubmit={handleCreate}
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-lg p-5 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold">Buat Aturan Alert Baru</h2>
              <button type="button" onClick={() => setShowCreate(false)} aria-label="Tutup form aturan">
                <X className="w-4 h-4 text-slate-500" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label htmlFor="rl-name" className="block font-medium mb-1">
                  Nama Aturan *
                </label>
                <input
                  id="rl-name"
                  required
                  placeholder="Contoh: Suhu Ruang Server > 35°C"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="rl-sensor" className="block font-medium mb-1">
                  Jenis Sensor
                </label>
                <select
                  id="rl-sensor"
                  value={sensorType}
                  onChange={(e) => setSensorType(e.target.value as SensorType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="pressure">Tekanan (bar)</option>
                  <option value="weight">Berat (kg)</option>
                  <option value="reed_tilt">Reed / Tilt</option>
                  <option value="smoke">Asap (ppm)</option>
                  <option value="gas">Gas (ppm)</option>
                  <option value="temperature">Suhu (°C)</option>
                </select>
              </div>
              <div>
                <label htmlFor="rl-op" className="block font-medium mb-1">
                  Kondisi
                </label>
                <select
                  id="rl-op"
                  value={operator}
                  onChange={(e) => setOperator(e.target.value as RuleConditionOperator)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(Object.keys(OP_LABELS) as RuleConditionOperator[]).map((k) => (
                    <option key={k} value={k}>
                      {OP_LABELS[k]}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="rl-th" className="block font-medium mb-1">
                  Nilai Ambang
                </label>
                <input
                  id="rl-th"
                  type="number"
                  step={0.1}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label htmlFor="rl-unit" className="block font-medium mb-1">
                  Satuan
                </label>
                <input
                  id="rl-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label htmlFor="rl-sev" className="block font-medium mb-1">
                  Tingkat Keparahan
                </label>
                <select
                  id="rl-sev"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as AlertSeverity)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="critical">Kritis</option>
                  <option value="warning">Peringatan</option>
                  <option value="info">Info</option>
                </select>
              </div>
              <div>
                <label htmlFor="rl-target" className="block font-medium mb-1">
                  Target Jenis Aset
                </label>
                <select
                  id="rl-target"
                  value={targetAssetType}
                  onChange={(e) => setTargetAssetType(e.target.value as AssetType | 'ALL')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="ALL">Semua Jenis</option>
                  <option value="APAR">APAR</option>
                  <option value="HYDRANT">Hydrant</option>
                  <option value="SMOKE_DETECTOR">Detektor Asap/Gas</option>
                </select>
              </div>
              <div>
                <label htmlFor="rl-cool" className="block font-medium mb-1">
                  Cooldown (menit)
                </label>
                <input
                  id="rl-cool"
                  type="number"
                  value={cooldownMinutes}
                  onChange={(e) => setCooldownMinutes(Number(e.target.value) || 5)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label htmlFor="rl-hyst" className="block font-medium mb-1">
                  Histeresis / Eskalasi (mnt)
                </label>
                <div className="flex gap-2">
                  <input
                    id="rl-hyst"
                    type="number"
                    step={0.1}
                    value={hysteresis}
                    onChange={(e) => setHysteresis(Number(e.target.value))}
                    className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                  <input
                    type="number"
                    aria-label="Menit eskalasi"
                    value={escalationMinutes}
                    onChange={(e) => setEscalationMinutes(Number(e.target.value) || 10)}
                    className="w-1/2 px-2 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="rl-desc" className="block font-medium mb-1">
                  Deskripsi
                </label>
                <input
                  id="rl-desc"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="px-4 py-2 rounded-lg text-slate-600"
              >
                Batal
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold"
              >
                Simpan Aturan
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
