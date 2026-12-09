import type { IoTDevice, MqttBrokerConfig, ProvisionedCredentials } from './types';

export type SimulatorScenarioId =
  | 'low_pressure'
  | 'weight_leak'
  | 'apar_moved'
  | 'gas_leak'
  | 'smoke_high'
  | 'device_offline';

export interface SimulatorScenario {
  id: SimulatorScenarioId;
  title: string;
  subtitle: string;
  targetDeviceUid: string;
  severity: 'critical' | 'warning';
}

export const SIMULATOR_SCENARIOS: SimulatorScenario[] = [
  {
    id: 'low_pressure',
    title: 'Tekanan APAR Turun (Kritis)',
    subtitle: 'APAR-L2-02 turun ke 8.4 bar (<12 bar)',
    targetDeviceUid: 'FG-PRS-202',
    severity: 'critical',
  },
  {
    id: 'weight_leak',
    title: 'Kebocoran Berat Tabung (>10%)',
    subtitle: 'APAR-L1-02 berkurang 18% dari baseline',
    targetDeviceUid: 'FG-WGT-102',
    severity: 'critical',
  },
  {
    id: 'apar_moved',
    title: 'APAR Diangkat dari Bracket',
    subtitle: 'Reed/Tilt APAR-L1-03 terpicu (Ruang Panel)',
    targetDeviceUid: 'FG-TILT-103',
    severity: 'critical',
  },
  {
    id: 'gas_leak',
    title: 'Kebocoran Gas LPG/CO',
    subtitle: 'Sensor Gas Utilitas L3 melonjak ke 245 ppm',
    targetDeviceUid: 'FG-GAS-303',
    severity: 'critical',
  },
  {
    id: 'smoke_high',
    title: 'Deteksi Asap Ruang Server',
    subtitle: 'Detektor Asap L2 mendeteksi 86 ppm',
    targetDeviceUid: 'FG-SMK-205',
    severity: 'critical',
  },
  {
    id: 'device_offline',
    title: 'Perangkat Offline >30 Menit',
    subtitle: 'Load Cell Gudang Arsip L3 putus sinyal',
    targetDeviceUid: 'FG-WGT-302',
    severity: 'warning',
  },
];

export function generateProvisionedCredentials(
  deviceUid: string,
  buildingCode: string,
  broker: MqttBrokerConfig
): ProvisionedCredentials {
  const randomHex = (len: number) =>
    Array.from({ length: len }, () => Math.floor(Math.random() * 16).toString(16)).join('');

  const cleanBuilding = buildingCode.toLowerCase().replace(/[^a-z0-9-]/g, '-');
  const topicTelemetry = `fireguard/${broker.orgSlug}/${cleanBuilding}/${deviceUid}/telemetry`;
  const topicStatus = `fireguard/${broker.orgSlug}/${cleanBuilding}/${deviceUid}/status`;
  const protocol = broker.useTls ? 'mqtts' : 'mqtt';

  const samplePayload = JSON.stringify(
    {
      device_uid: deviceUid,
      timestamp: new Date().toISOString(),
      value: 14.8,
      unit: 'bar',
      battery_pct: 98,
      rssi_dbm: -56,
    },
    null,
    2
  );

  return {
    clientId: `fg_${deviceUid.toLowerCase()}_${randomHex(4)}`,
    username: `dev_${deviceUid.toLowerCase()}`,
    token: `fgk_live_${randomHex(24)}`,
    brokerUrl: `${protocol}://${broker.host}:${broker.port}`,
    topicTelemetry,
    topicStatus,
    samplePayload,
  };
}

/**
 * Menghasilkan fluktuasi telemetri realistis untuk 1 perangkat online.
 */
export function computeNextTelemetryTick(device: IoTDevice): {
  value: number;
  batteryPct: number;
  rssiDbm: number;
} {
  let jitter = 0;
  switch (device.sensorType) {
    case 'pressure':
      jitter = (Math.random() - 0.5) * 0.16;
      break;
    case 'weight':
      jitter = (Math.random() - 0.5) * 0.04;
      break;
    case 'smoke':
      jitter = (Math.random() - 0.5) * 0.8;
      break;
    case 'gas':
      jitter = (Math.random() - 0.5) * 2.5;
      break;
    case 'temperature':
      jitter = (Math.random() - 0.5) * 0.4;
      break;
    case 'reed_tilt':
      jitter = 0;
      break;
  }

  const nextVal =
    device.sensorType === 'reed_tilt'
      ? device.currentValue
      : Math.max(0, Number((device.currentValue + jitter).toFixed(2)));
  const rssiJitter = Math.round((Math.random() - 0.5) * 4);
  const nextRssi = Math.min(-42, Math.max(-92, device.rssiDbm + rssiJitter));

  return {
    value: nextVal,
    batteryPct: device.batteryPct,
    rssiDbm: nextRssi,
  };
}
