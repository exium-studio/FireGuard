import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canAccessModule,
  canEdit3DOrIoT,
  computeAssetStatus,
  computeCalibrationScale,
  computeWallExtrusionMetrics,
  evaluateAlertRule,
  parseAssetsCsv,
} from './fireguardRules';
import type { AlertRule, IoTDevice } from '../services/types';

const baseDevice: IoTDevice = {
  id: 'dev-1',
  deviceUid: 'FG-PRS-001',
  name: 'Sensor Tekanan APAR L1-01',
  sensorType: 'pressure',
  model: 'FG-BarSense Pro',
  protocol: 'MQTT',
  firmware: 'v2.4.1',
  assetId: 'ast-1',
  buildingId: 'bld-a',
  floorId: 'fl-1',
  status: 'online',
  batteryPct: 86,
  rssiDbm: -62,
  lastSeenAt: '2026-12-08T05:55:00.000Z',
  currentValue: 14.5,
  unit: 'bar',
  baselineValue: 15.0,
  calibrationOffset: 0,
  calibrationScale: 1,
  mqttTopic: 'fireguard/nusantara/gedung-a/FG-PRS-001/telemetry',
  history: [],
};

const lowPressureRule: AlertRule = {
  id: 'rule-1',
  name: 'Tekanan APAR Rendah',
  description: 'Tekanan di bawah 12 bar',
  enabled: true,
  targetAssetType: 'APAR',
  sensorType: 'pressure',
  operator: 'lt',
  threshold: 12,
  unit: 'bar',
  severity: 'critical',
  cooldownMinutes: 15,
  hysteresis: 0.2,
  escalationMinutes: 10,
  recipients: ['Admin Gedung'],
};

test('evaluateAlertRule triggers on low pressure with hysteresis and respects cooldown', () => {
  const now = new Date('2026-12-08T06:00:00.000Z').getTime();

  // Normal pressure: no alert
  assert.equal(evaluateAlertRule(lowPressureRule, baseDevice, now).triggered, false);

  // Within hysteresis band (11.9 vs 12 - 0.2 = 11.8): no alert
  assert.equal(
    evaluateAlertRule(lowPressureRule, { ...baseDevice, currentValue: 11.9 }, now).triggered,
    false
  );

  // Below hysteresis threshold (10.5 bar): triggers
  const crit = evaluateAlertRule(lowPressureRule, { ...baseDevice, currentValue: 10.5 }, now);
  assert.equal(crit.triggered, true);
  assert.match(crit.reason ?? '', /di bawah ambang batas/);

  // Cooldown active (triggered 5 mins ago, cooldown 15 mins): suppressed
  const cooled = evaluateAlertRule(
    { ...lowPressureRule, lastTriggeredAt: '2026-12-08T05:55:00.000Z' },
    { ...baseDevice, currentValue: 10.5 },
    now
  );
  assert.equal(cooled.triggered, false);
});

test('evaluateAlertRule detects weight drop percentage and offline timeout', () => {
  const now = new Date('2026-12-08T06:00:00.000Z').getTime();

  const weightRule: AlertRule = {
    ...lowPressureRule,
    id: 'rule-weight',
    name: 'Kebocoran Berat >10%',
    sensorType: 'weight',
    operator: 'drop_percent',
    threshold: 10,
    unit: 'kg',
    hysteresis: 0,
  };

  const weightDev: IoTDevice = {
    ...baseDevice,
    sensorType: 'weight',
    unit: 'kg',
    baselineValue: 6.0,
    currentValue: 5.1, // 15% drop
  };
  assert.equal(evaluateAlertRule(weightRule, weightDev, now).triggered, true);
  assert.equal(
    evaluateAlertRule(weightRule, { ...weightDev, currentValue: 5.6 }, now).triggered,
    false
  );

  const offlineRule: AlertRule = {
    ...lowPressureRule,
    id: 'rule-offline',
    operator: 'offline_minutes',
    threshold: 30,
    unit: 'menit',
  };
  const offlineDev: IoTDevice = {
    ...baseDevice,
    status: 'offline',
    lastSeenAt: '2026-12-08T05:20:00.000Z', // 40 minutes ago
  };
  assert.equal(evaluateAlertRule(offlineRule, offlineDev, now).triggered, true);
});

test('computeAssetStatus prioritizes critical alert, offline device, expiry, and overdue inspection', () => {
  const nowIso = '2026-12-08T06:00:00.000Z';
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2028-01-01', nextInspectionDate: '2027-01-01' },
      { hasCriticalAlert: true, nowIso }
    ),
    'critical'
  );
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2028-01-01', nextInspectionDate: '2027-01-01' },
      { deviceOffline: true, nowIso }
    ),
    'offline'
  );
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2026-11-01', nextInspectionDate: '2027-01-01' },
      { nowIso }
    ),
    'critical'
  );
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2026-12-20', nextInspectionDate: '2027-01-01' },
      { nowIso }
    ),
    'warning'
  );
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2028-01-01', nextInspectionDate: '2026-12-01' },
      { nowIso }
    ),
    'warning'
  );
  assert.equal(
    computeAssetStatus(
      { expiryDate: '2028-01-01', nextInspectionDate: '2027-01-01' },
      { nowIso }
    ),
    'normal'
  );
});

test('computeWallExtrusionMetrics and computeCalibrationScale return accurate geometry values', () => {
  const m = computeWallExtrusionMetrics({
    id: 'w1',
    x1: 0,
    z1: 0,
    x2: 3,
    z2: 4,
    height: 3.2,
    thickness: 0.2,
  });
  assert.equal(m.length, 5);
  assert.equal(m.centerX, 1.5);
  assert.equal(m.centerZ, 2);

  const scale = computeCalibrationScale({ x: 0, z: 0 }, { x: 4, z: 3 }, 10);
  assert.equal(scale, 2);
  assert.throws(() => computeCalibrationScale({ x: 1, z: 1 }, { x: 1, z: 1 }, 5));
});

test('parseAssetsCsv parses valid rows and reports malformed rows without throwing', () => {
  const csv = [
    'code,name,type,brand,capacity,mediaType,floorLevel,zoneName,expiryDate',
    'APAR-L1-99,APAR Tambahan Lobi,APAR,Servvo,6 kg,Dry Powder ABC,1,Lobi Utama,2028-06-01',
    'BAD-ROW,Nama,UNKNOWN_TYPE,Brand,1,Air,1,Zona,2027-01-01',
  ].join('\n');

  const res = parseAssetsCsv(csv);
  assert.equal(res.rows.length, 1);
  assert.equal(res.rows[0].code, 'APAR-L1-99');
  assert.equal(res.errors.length, 1);
});

test('RBAC permission matrix restricts 3D/IoT editing and sensitive modules properly', () => {
  assert.equal(canAccessModule('super_admin', 'users'), true);
  assert.equal(canAccessModule('building_admin', 'users'), false);
  assert.equal(canAccessModule('inspector', 'iot'), false);
  assert.equal(canAccessModule('auditor', 'reports'), true);
  assert.equal(canEdit3DOrIoT('building_admin'), true);
  assert.equal(canEdit3DOrIoT('inspector'), false);
  assert.equal(canEdit3DOrIoT('security'), false);
});
