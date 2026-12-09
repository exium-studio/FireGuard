import React, { useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Activity,
  Battery,
  CheckCircle2,
  Cpu,
  Plus,
  Radio,
  RefreshCw,
  Server,
  ShieldOff,
  Sliders,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  generateProvisionedCredentials,
  SIMULATOR_SCENARIOS,
} from '../../services/iotSimulator';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type {
  DeviceProtocol,
  IoTDevice,
  ProvisionedCredentials,
  SensorType,
} from '../../services/types';
import { formatDateTimeId } from '../../utils/fireguardRules';

const SENSOR_LABELS: Record<SensorType, { label: string; unit: string; defaultBaseline: number }> = {
  pressure: { label: 'Sensor Tekanan (Manometer)', unit: 'bar', defaultBaseline: 15 },
  weight: { label: 'Sensor Berat (Load Cell)', unit: 'kg', defaultBaseline: 8.0 },
  reed_tilt: { label: 'Sensor Posisi (Reed / Tilt)', unit: 'state', defaultBaseline: 0 },
  smoke: { label: 'Detektor Asap Optik', unit: 'ppm', defaultBaseline: 5 },
  gas: { label: 'Sensor Gas LPG / CO', unit: 'ppm', defaultBaseline: 20 },
  temperature: { label: 'Sensor Suhu Ruangan', unit: '°C', defaultBaseline: 24 },
};

export const IoTDevicesView: React.FC = () => {
  const {
    buildings,
    assets,
    devices,
    brokerConfig,
    mqttLogs,
    autoTelemetryEnabled,
    setAutoTelemetryEnabled,
    registerDevice,
    updateDeviceCalibration,
    revokeDevice,
    updateBrokerConfig,
    appendMqttLog,
    triggerSimulatorScenario,
    resetDemoSimulation,
    showToast,
  } = useFireGuardStore();

  const [activeTab, setActiveTab] = useState<'devices' | 'live' | 'broker' | 'simulator'>('devices');
  const [selectedDeviceId, setSelectedDeviceId] = useState<string>(devices[0]?.id || '');
  const [showWizard, setShowWizard] = useState(false);
  const [calibratingDevice, setCalibratingDevice] = useState<IoTDevice | null>(null);

  // Broker form local state
  const [brokerHost, setBrokerHost] = useState(brokerConfig.host);
  const [brokerPort, setBrokerPort] = useState(brokerConfig.port);
  const [brokerTls, setBrokerTls] = useState(brokerConfig.useTls);
  const [brokerOrg, setBrokerOrg] = useState(brokerConfig.orgSlug);

  const selectedDevice = useMemo(
    () => devices.find((d) => d.id === selectedDeviceId) || devices[0],
    [devices, selectedDeviceId]
  );

  const chartData = useMemo(() => {
    if (!selectedDevice) return [];
    return selectedDevice.history.map((h) => ({
      waktu: new Date(h.timestamp).toLocaleTimeString('id-ID', {
        hour: '2-digit',
        minute: '2-digit',
      }),
      nilai: h.value,
    }));
  }, [selectedDevice]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Perangkat IoT &amp; Konfigurasi Broker MQTT
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {devices.filter((d) => d.status === 'online').length} online ·{' '}
            {devices.filter((d) => d.status === 'offline').length} offline · Total {devices.length}{' '}
            perangkat terdaftar (Khusus Admin Web)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={autoTelemetryEnabled}
              onChange={(e) => setAutoTelemetryEnabled(e.target.checked)}
              className="rounded border-slate-300 text-orange-600"
            />
            <span>Auto-Telemetri (5 dtk)</span>
          </label>
          <button
            type="button"
            onClick={() => setShowWizard(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Daftarkan Perangkat</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-lg w-fit">
        {(
          [
            ['devices', `Daftar Perangkat (${devices.length})`],
            ['live', 'Monitor Langsung & Grafik'],
            ['simulator', 'Panel Simulator IoT'],
            ['broker', 'Pengaturan Broker MQTT'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setActiveTab(key)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors ${
              activeTab === key
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: DEVICES TABLE */}
      {activeTab === 'devices' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-950/50 text-slate-500">
                  <th className="py-2.5 px-3.5 font-semibold">ID &amp; Model</th>
                  <th className="py-2.5 px-3.5 font-semibold">Jenis Sensor</th>
                  <th className="py-2.5 px-3.5 font-semibold">Aset Terhubung</th>
                  <th className="py-2.5 px-3.5 font-semibold">Nilai Terkini</th>
                  <th className="py-2.5 px-3.5 font-semibold">Baterai / Sinyal</th>
                  <th className="py-2.5 px-3.5 font-semibold">Status &amp; Terakhir</th>
                  <th className="py-2.5 px-3.5 font-semibold text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {devices.map((dev) => {
                  const asset = assets.find((a) => a.id === dev.assetId);
                  return (
                    <tr key={dev.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                          {dev.deviceUid}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {dev.model} · {dev.protocol} · {dev.firmware}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-slate-700 dark:text-slate-300">
                        {SENSOR_LABELS[dev.sensorType].label}
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div className="font-mono font-medium text-slate-900 dark:text-slate-100">
                          {asset?.code || '-'}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[170px]">
                          {asset?.name || 'Belum terhubung'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
                        {dev.currentValue} {dev.unit}
                      </td>
                      <td className="py-2.5 px-3.5 font-mono tabular-nums text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Battery className="w-3.5 h-3.5 shrink-0" />
                          <span>{dev.batteryPct}%</span>
                          <span aria-hidden="true">·</span>
                          <Wifi className="w-3.5 h-3.5 shrink-0" />
                          <span>{dev.rssiDbm} dBm</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5">
                        <div
                          className={`font-semibold ${
                            dev.status === 'online'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : dev.status === 'revoked'
                                ? 'text-red-600'
                                : 'text-slate-500'
                          }`}
                        >
                          {dev.status === 'online'
                            ? 'Online'
                            : dev.status === 'revoked'
                              ? 'Dicabut'
                              : 'Offline'}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-500">
                          {formatDateTimeId(dev.lastSeenAt)}
                        </div>
                      </td>
                      <td className="py-2.5 px-3.5 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDeviceId(dev.id);
                            setActiveTab('live');
                          }}
                          className="px-2 py-1 rounded text-[11px] font-medium text-orange-600 hover:bg-orange-50 dark:hover:bg-orange-950/30"
                        >
                          Grafik
                        </button>
                        <button
                          type="button"
                          onClick={() => setCalibratingDevice(dev)}
                          className="px-2 py-1 rounded text-[11px] font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 ml-1"
                        >
                          Kalibrasi
                        </button>
                        {dev.status !== 'revoked' && (
                          <button
                            type="button"
                            onClick={() => revokeDevice(dev.id)}
                            aria-label={`Cabut kredensial ${dev.deviceUid}`}
                            className="p-1.5 rounded text-slate-400 hover:text-red-600 ml-1"
                            title="Cabut Kredensial"
                          >
                            <ShieldOff className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: LIVE MONITOR & HISTORICAL CHART */}
      {activeTab === 'live' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-orange-600" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Grafik Historis Pembacaan Sensor
                </h2>
              </div>
              <select
                aria-label="Pilih perangkat untuk grafik historis"
                value={selectedDevice?.id || ''}
                onChange={(e) => setSelectedDeviceId(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-mono"
              >
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.deviceUid} — {d.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedDevice && (
              <>
                <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 dark:text-slate-400">
                  <span>
                    Nilai Terkini:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {selectedDevice.currentValue} {selectedDevice.unit}
                    </strong>
                  </span>
                  <span>
                    Baseline:{' '}
                    <strong className="font-mono text-slate-900 dark:text-white">
                      {selectedDevice.baselineValue} {selectedDevice.unit}
                    </strong>
                  </span>
                  <span>
                    Baterai: <strong className="font-mono">{selectedDevice.batteryPct}%</strong>
                  </span>
                  <span>
                    RSSI: <strong className="font-mono">{selectedDevice.rssiDbm} dBm</strong>
                  </span>
                </div>
                <div className="h-[260px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" opacity={0.45} />
                      <XAxis dataKey="waktu" tick={{ fontSize: 11 }} stroke="#64748B" />
                      <YAxis tick={{ fontSize: 11 }} stroke="#64748B" />
                      <Tooltip />
                      <Line
                        type="monotone"
                        dataKey="nilai"
                        name={selectedDevice.unit}
                        stroke="#DC2626"
                        strokeWidth={2}
                        dot={{ r: 3 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>

          <div className="lg:col-span-5 bg-slate-950 text-slate-100 border border-slate-800 rounded-xl p-4 flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <div className="flex items-center gap-2 text-xs font-semibold">
                <Radio className="w-4 h-4 text-orange-500" />
                <span>MQTT Live Tail Stream</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {brokerConfig.host}:{brokerConfig.port}
              </span>
            </div>
            <div className="flex-1 max-h-[310px] overflow-y-auto mt-3 space-y-2 font-mono text-[11px]">
              {mqttLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-2 rounded bg-slate-900 border border-slate-800 space-y-0.5"
                >
                  <div className="flex items-center justify-between text-slate-400">
                    <span className="text-orange-400 truncate">{log.topic}</span>
                    <span className="shrink-0 ml-2">
                      {new Date(log.timestamp).toLocaleTimeString('id-ID')}
                    </span>
                  </div>
                  <div className="text-emerald-300 break-all">
                    {JSON.stringify(log.payload)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: SIMULATOR PANEL */}
      {activeTab === 'simulator' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Simulator Kejadian Sensor IoT (Demo Interaktif)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Picu anomali sensor secara instan untuk menguji mesin aturan alert, pembaruan marker 3D, auto-tiket perawatan, dan log MQTT.
              </p>
            </div>
            <button
              type="button"
              onClick={resetDemoSimulation}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reset Simulasi</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {SIMULATOR_SCENARIOS.map((sc) => (
              <div
                key={sc.id}
                className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-mono text-slate-500">{sc.targetDeviceUid}</span>
                    <span
                      className={`font-semibold ${
                        sc.severity === 'critical' ? 'text-red-600' : 'text-amber-600'
                      }`}
                    >
                      {sc.severity === 'critical' ? 'Kritis' : 'Peringatan'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                    {sc.title}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    {sc.subtitle}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => triggerSimulatorScenario(sc.id)}
                  className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs font-semibold"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>Jalankan Skenario</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: BROKER MQTT CONFIG */}
      {activeTab === 'broker' && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateBrokerConfig({
              host: brokerHost,
              port: brokerPort,
              useTls: brokerTls,
              orgSlug: brokerOrg,
            });
          }}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 max-w-2xl space-y-4"
        >
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-orange-600" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Konfigurasi Broker MQTT &amp; Pola Topik
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="mqtt-host" className="block font-medium mb-1">
                Host Broker MQTT
              </label>
              <input
                id="mqtt-host"
                value={brokerHost}
                onChange={(e) => setBrokerHost(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label htmlFor="mqtt-port" className="block font-medium mb-1">
                Port
              </label>
              <input
                id="mqtt-port"
                type="number"
                value={brokerPort}
                onChange={(e) => setBrokerPort(Number(e.target.value) || 8883)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div>
              <label htmlFor="mqtt-org" className="block font-medium mb-1">
                Namespace Organisasi
              </label>
              <input
                id="mqtt-org"
                value={brokerOrg}
                onChange={(e) => setBrokerOrg(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={brokerTls}
                  onChange={(e) => setBrokerTls(e.target.checked)}
                  className="rounded border-slate-300 text-orange-600"
                />
                <span>Aktifkan Enkripsi TLS (MQTTS)</span>
              </label>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/70 text-xs font-mono space-y-1 text-slate-700 dark:text-slate-300">
            <div className="text-[11px] font-sans font-semibold text-slate-500">
              Pola Topik Standar FireGuard:
            </div>
            <div>fireguard/{brokerOrg}/&#123;building&#125;/&#123;device_id&#125;/telemetry</div>
            <div>fireguard/{brokerOrg}/&#123;building&#125;/&#123;device_id&#125;/status</div>
            <div>fireguard/{brokerOrg}/&#123;building&#125;/&#123;device_id&#125;/event</div>
            <div>fireguard/{brokerOrg}/&#123;building&#125;/&#123;device_id&#125;/cmd</div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              Simpan Konfigurasi Broker
            </button>
          </div>
        </form>
      )}

      {/* 3-Step Device Provisioning Wizard */}
      {showWizard && (
        <DeviceProvisioningWizard
          buildingCode={buildings[0].code}
          assets={assets}
          brokerConfig={brokerConfig}
          onClose={() => setShowWizard(false)}
          onComplete={(newDevice) => {
            registerDevice(newDevice);
            appendMqttLog({
              timestamp: new Date().toISOString(),
              topic: newDevice.mqttTopic,
              deviceUid: newDevice.deviceUid,
              payload: { event: 'provisioned_ok', firmware: newDevice.firmware },
              direction: 'IN',
            });
            setShowWizard(false);
          }}
        />
      )}

      {/* Sensor Calibration Modal */}
      {calibratingDevice && (
        <CalibrationModal
          device={calibratingDevice}
          onClose={() => setCalibratingDevice(null)}
          onSave={(offset, scale, baseline) => {
            updateDeviceCalibration(calibratingDevice.id, offset, scale, baseline);
            setCalibratingDevice(null);
          }}
        />
      )}
    </div>
  );
};

const DeviceProvisioningWizard: React.FC<{
  buildingCode: string;
  assets: { id: string; code: string; name: string; floorId: string }[];
  brokerConfig: { host: string; port: number; useTls: boolean; orgSlug: string; topicPattern: string; keepAliveSec: number };
  onClose: () => void;
  onComplete: (dev: IoTDevice) => void;
}> = ({ buildingCode, assets, brokerConfig, onClose, onComplete }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [deviceUid, setDeviceUid] = useState(`FG-SNS-${Math.floor(400 + Math.random() * 500)}`);
  const [sensorType, setSensorType] = useState<SensorType>('pressure');
  const [model, setModel] = useState('FG-BarSense Pro');
  const [protocol, setProtocol] = useState<DeviceProtocol>('MQTT');
  const [firmware, setFirmware] = useState('v2.5.1');
  const [assetId, setAssetId] = useState(assets[0]?.id || '');
  const [creds, setCreds] = useState<ProvisionedCredentials | null>(null);
  const [configQr, setConfigQr] = useState<string>('');
  const [testResult, setTestResult] = useState<'idle' | 'testing' | 'ok'>('idle');

  const handleGenerateStep3 = () => {
    const generated = generateProvisionedCredentials(deviceUid, buildingCode, brokerConfig);
    setCreds(generated);
    setStep(3);
  };

  useEffect(() => {
    if (!creds) return;
    QRCode.toDataURL(
      JSON.stringify({
        broker: creds.brokerUrl,
        clientId: creds.clientId,
        user: creds.username,
        topic: creds.topicTelemetry,
      }),
      { width: 150, margin: 1 }
    ).then(setConfigQr);
  }, [creds]);

  const handleTestConnection = () => {
    setTestResult('testing');
    setTimeout(() => setTestResult('ok'), 450);
  };

  const handleFinish = () => {
    if (!creds) return;
    const linked = assets.find((a) => a.id === assetId);
    const meta = SENSOR_LABELS[sensorType];
    const nowIso = new Date().toISOString();
    onComplete({
      id: `dev-${Date.now()}`,
      deviceUid,
      name: `${meta.label} (${linked?.code || deviceUid})`,
      sensorType,
      model,
      protocol,
      firmware,
      assetId,
      buildingId: 'bld-a',
      floorId: linked?.floorId || 'fl-1',
      status: 'online',
      batteryPct: 100,
      rssiDbm: -54,
      lastSeenAt: nowIso,
      currentValue: meta.defaultBaseline,
      unit: meta.unit,
      baselineValue: meta.defaultBaseline,
      calibrationOffset: 0,
      calibrationScale: 1,
      mqttTopic: creds.topicTelemetry,
      history: [
        {
          timestamp: nowIso,
          value: meta.defaultBaseline,
          unit: meta.unit,
          batteryPct: 100,
          rssiDbm: -54,
        },
      ],
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Wizard Daftarkan Perangkat IoT"
    >
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-xl overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Wizard Pendaftaran Perangkat IoT (Langkah {step}/3)
            </h2>
            <p className="text-xs text-slate-500">
              {step === 1
                ? '1. Identitas perangkat, jenis sensor, dan protokol'
                : step === 2
                  ? '2. Hubungkan perangkat ke aset gedung'
                  : '3. Kredensial MQTT unik (ditampilkan sekali) & Uji Koneksi'}
            </p>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup wizard IoT">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-xs">
          {step === 1 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="wiz-uid" className="block font-medium mb-1">
                  Device UID
                </label>
                <input
                  id="wiz-uid"
                  value={deviceUid}
                  onChange={(e) => setDeviceUid(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
              <div>
                <label htmlFor="wiz-sensor" className="block font-medium mb-1">
                  Jenis Sensor
                </label>
                <select
                  id="wiz-sensor"
                  value={sensorType}
                  onChange={(e) => setSensorType(e.target.value as SensorType)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  {(Object.keys(SENSOR_LABELS) as SensorType[]).map((s) => (
                    <option key={s} value={s}>
                      {SENSOR_LABELS[s].label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="wiz-model" className="block font-medium mb-1">
                  Model Hardware
                </label>
                <input
                  id="wiz-model"
                  value={model}
                  onChange={(e) => setModel(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label htmlFor="wiz-proto" className="block font-medium mb-1">
                  Protokol Komunikasi
                </label>
                <select
                  id="wiz-proto"
                  value={protocol}
                  onChange={(e) => setProtocol(e.target.value as DeviceProtocol)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="MQTT">MQTT over TLS</option>
                  <option value="HTTP">HTTP Webhook REST</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="wiz-fw" className="block font-medium mb-1">
                  Versi Firmware
                </label>
                <input
                  id="wiz-fw"
                  value={firmware}
                  onChange={(e) => setFirmware(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                />
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-3">
              <label htmlFor="wiz-asset" className="block font-medium">
                Pilih Aset Gedung untuk Dihubungkan
              </label>
              <select
                id="wiz-asset"
                value={assetId}
                onChange={(e) => setAssetId(e.target.value)}
                className="w-full px-3 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                {assets.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.code} — {a.name}
                  </option>
                ))}
              </select>
              <p className="text-slate-500">
                Setelah langkah ini, sistem akan menerbitkan Client ID, Username, dan Token rahasia sekali tampil untuk diprogram ke firmware perangkat.
              </p>
            </div>
          )}

          {step === 3 && creds && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-amber-900 dark:text-amber-200">
                Simpan token di bawah ini sekarang — demi keamanan, token tidak dapat dilihat kembali setelah wizard ditutup.
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                <div className="sm:col-span-2 space-y-2 font-mono bg-slate-50 dark:bg-slate-800/80 p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                  <div>
                    <span className="text-slate-400">Broker: </span>
                    {creds.brokerUrl}
                  </div>
                  <div>
                    <span className="text-slate-400">ClientID: </span>
                    {creds.clientId}
                  </div>
                  <div>
                    <span className="text-slate-400">User: </span>
                    {creds.username}
                  </div>
                  <div className="break-all text-orange-600 dark:text-orange-400">
                    <span className="text-slate-400">Token: </span>
                    {creds.token}
                  </div>
                  <div className="break-all">
                    <span className="text-slate-400">Topik: </span>
                    {creds.topicTelemetry}
                  </div>
                </div>
                <div className="flex flex-col items-center justify-center p-2 border border-slate-200 dark:border-slate-700 rounded-lg bg-white">
                  {configQr && <img src={configQr} alt="QR Konfigurasi MQTT" className="w-28 h-28" />}
                  <span className="text-[10px] text-slate-500 mt-1">QR Konfigurasi</span>
                </div>
              </div>

              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-700">
                <div className="flex items-center gap-2">
                  {testResult === 'ok' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <Cpu className="w-4 h-4 text-slate-400" />
                  )}
                  <span>
                    {testResult === 'ok'
                      ? 'Uji koneksi berhasil — payload pertama diterima (42 ms).'
                      : testResult === 'testing'
                        ? 'Menunggu heartbeat perangkat...'
                        : 'Kirim paket simulasi untuk memverifikasi topik MQTT.'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleTestConnection}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Uji Koneksi
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <button
            type="button"
            onClick={() => (step === 1 ? onClose() : setStep((s) => (s - 1) as 1 | 2))}
            className="px-4 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-300"
          >
            {step === 1 ? 'Batal' : 'Kembali'}
          </button>

          {step === 1 && (
            <button
              type="button"
              onClick={() => setStep(2)}
              className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-orange-600 text-white text-xs font-semibold"
            >
              Lanjut: Hubungkan Aset
            </button>
          )}
          {step === 2 && (
            <button
              type="button"
              onClick={handleGenerateStep3}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold"
            >
              Terbitkan Kredensial MQTT
            </button>
          )}
          {step === 3 && (
            <button
              type="button"
              onClick={handleFinish}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
            >
              Selesai &amp; Aktifkan Perangkat
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const CalibrationModal: React.FC<{
  device: IoTDevice;
  onClose: () => void;
  onSave: (offset: number, scale: number, baseline: number) => void;
}> = ({ device, onClose, onSave }) => {
  const [offset, setOffset] = useState(device.calibrationOffset);
  const [scale, setScale] = useState(device.calibrationScale);
  const [baseline, setBaseline] = useState(device.baselineValue);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Kalibrasi Sensor ${device.deviceUid}`}
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSave(offset, scale, baseline);
        }}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl w-full max-w-md p-5 space-y-4 shadow-2xl text-xs"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-orange-600" />
            <h2 className="text-sm font-semibold">Kalibrasi {device.deviceUid}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Tutup kalibrasi">
            <X className="w-4 h-4 text-slate-500" />
          </button>
        </div>
        <div className="space-y-3">
          <div>
            <label htmlFor="cal-offset" className="block font-medium mb-1">
              Offset Kalibrasi ({device.unit})
            </label>
            <input
              id="cal-offset"
              type="number"
              step={0.05}
              value={offset}
              onChange={(e) => setOffset(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label htmlFor="cal-scale" className="block font-medium mb-1">
              Faktor Skala Pengali
            </label>
            <input
              id="cal-scale"
              type="number"
              step={0.01}
              value={scale}
              onChange={(e) => setScale(Number(e.target.value) || 1)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </div>
          <div>
            <label htmlFor="cal-base" className="block font-medium mb-1">
              Baseline Penuh ({device.unit})
            </label>
            <input
              id="cal-base"
              type="number"
              step={0.1}
              value={baseline}
              onChange={(e) => setBaseline(Number(e.target.value))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
            />
          </div>
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" onClick={onClose} className="px-3 py-2 rounded-lg text-slate-600">
            Batal
          </button>
          <button
            type="submit"
            className="px-4 py-2 rounded-lg bg-red-600 text-white font-semibold"
          >
            Simpan Kalibrasi
          </button>
        </div>
      </form>
    </div>
  );
};
