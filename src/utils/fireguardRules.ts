import type {
  AdminModule,
  AlertRule,
  Asset,
  AssetStatus,
  AssetType,
  IoTDevice,
  UserRole,
  WallSegment2D,
} from '../services/types';

export interface RuleEvaluationResult {
  triggered: boolean;
  reason?: string;
  readingLabel: string;
}

/**
 * Evaluasi aturan alert terhadap nilai pembacaan sensor IoT dengan mempertimbangkan
 * cooldown, histeresis, dan status perangkat offline.
 */
export function evaluateAlertRule(
  rule: AlertRule,
  device: IoTDevice,
  nowMs: number,
  options?: { offlineMinutes?: number; bypassCooldown?: boolean }
): RuleEvaluationResult {
  const calibrated =
    device.currentValue * device.calibrationScale + device.calibrationOffset;
  const readingLabel = `${calibrated.toFixed(1)} ${device.unit}`.trim();

  if (!rule.enabled || device.status === 'revoked') {
    return { triggered: false, readingLabel };
  }

  if (rule.sensorType !== device.sensorType) {
    return { triggered: false, readingLabel };
  }

  if (!options?.bypassCooldown && rule.lastTriggeredAt) {
    const elapsedMin = (nowMs - new Date(rule.lastTriggeredAt).getTime()) / 60000;
    if (elapsedMin < rule.cooldownMinutes) {
      return { triggered: false, readingLabel };
    }
  }

  switch (rule.operator) {
    case 'lt': {
      const effectiveThreshold = rule.threshold - rule.hysteresis;
      if (calibrated < effectiveThreshold) {
        return {
          triggered: true,
          reason: `Nilai ${readingLabel} di bawah ambang batas ${rule.threshold} ${rule.unit}`,
          readingLabel,
        };
      }
      return { triggered: false, readingLabel };
    }
    case 'gt': {
      const effectiveThreshold = rule.threshold + rule.hysteresis;
      if (calibrated > effectiveThreshold) {
        return {
          triggered: true,
          reason: `Nilai ${readingLabel} melebihi ambang batas ${rule.threshold} ${rule.unit}`,
          readingLabel,
        };
      }
      return { triggered: false, readingLabel };
    }
    case 'drop_percent': {
      if (device.baselineValue <= 0) return { triggered: false, readingLabel };
      const dropPct =
        ((device.baselineValue - calibrated) / device.baselineValue) * 100;
      if (dropPct >= rule.threshold) {
        return {
          triggered: true,
          reason: `Penurunan ${dropPct.toFixed(1)}% dari baseline ${device.baselineValue} ${device.unit}`,
          readingLabel: `${calibrated.toFixed(2)} ${device.unit} (-${dropPct.toFixed(1)}%)`,
        };
      }
      return { triggered: false, readingLabel };
    }
    case 'offline_minutes': {
      const offlineMins =
        options?.offlineMinutes ??
        (nowMs - new Date(device.lastSeenAt).getTime()) / 60000;
      if (device.status === 'offline' && offlineMins >= rule.threshold) {
        return {
          triggered: true,
          reason: `Perangkat offline selama ${Math.round(offlineMins)} menit (batas ${rule.threshold} menit)`,
          readingLabel: `Offline ${Math.round(offlineMins)} mnt`,
        };
      }
      return { triggered: false, readingLabel };
    }
    case 'eq_one': {
      if (calibrated >= 1) {
        return {
          triggered: true,
          reason: `Sensor status aktif/terpicu (${rule.name})`,
          readingLabel: 'TERPICU',
        };
      }
      return { triggered: false, readingLabel };
    }
    default:
      return { triggered: false, readingLabel };
  }
}

/**
 * Menentukan status komposit sebuah aset berdasarkan tanggal kedaluwarsa,
 * status perangkat IoT terhubung, dan adanya alert aktif.
 */
export function computeAssetStatus(
  asset: Pick<Asset, 'expiryDate' | 'nextInspectionDate'>,
  opts: {
    hasCriticalAlert?: boolean;
    hasWarningAlert?: boolean;
    deviceOffline?: boolean;
    nowIso?: string;
  }
): AssetStatus {
  if (opts.hasCriticalAlert) return 'critical';
  if (opts.deviceOffline) return 'offline';

  const now = opts.nowIso ? new Date(opts.nowIso).getTime() : Date.now();
  const expiryMs = new Date(asset.expiryDate).getTime();
  const daysToExpiry = (expiryMs - now) / (1000 * 60 * 60 * 24);

  if (Number.isFinite(daysToExpiry) && daysToExpiry < 0) {
    return 'critical';
  }
  if (opts.hasWarningAlert || (Number.isFinite(daysToExpiry) && daysToExpiry <= 30)) {
    return 'warning';
  }

  const nextInspMs = new Date(asset.nextInspectionDate).getTime();
  const daysToInsp = (nextInspMs - now) / (1000 * 60 * 60 * 24);
  if (Number.isFinite(daysToInsp) && daysToInsp < 0) {
    return 'warning';
  }

  return 'normal';
}

/**
 * Menghitung panjang segmen dinding 2D dan sudut rotasi Y untuk ekstrusi 3D.
 */
export function computeWallExtrusionMetrics(wall: WallSegment2D): {
  length: number;
  centerX: number;
  centerZ: number;
  angleY: number;
} {
  const dx = wall.x2 - wall.x1;
  const dz = wall.z2 - wall.z1;
  const length = Math.hypot(dx, dz);
  return {
    length,
    centerX: (wall.x1 + wall.x2) / 2,
    centerZ: (wall.z1 + wall.z2) / 2,
    angleY: -Math.atan2(dz, dx),
  };
}

/**
 * Kalibrasi skala 3D berdasarkan jarak 2 titik dalam satuan model dan jarak nyata (meter).
 */
export function computeCalibrationScale(
  p1: { x: number; z: number },
  p2: { x: number; z: number },
  realDistanceMeters: number
): number {
  const modelDist = Math.hypot(p2.x - p1.x, p2.z - p1.z);
  if (modelDist <= 0.0001 || realDistanceMeters <= 0) {
    throw new Error('Jarak kalibrasi tidak valid');
  }
  return Number((realDistanceMeters / modelDist).toFixed(4));
}

export interface ParsedCsvAssetRow {
  code: string;
  name: string;
  type: AssetType;
  brand: string;
  capacity: string;
  mediaType: string;
  floorLevel: number;
  zoneName: string;
  expiryDate: string;
}

const VALID_ASSET_TYPES: Set<string> = new Set([
  'APAR',
  'HYDRANT',
  'SMOKE_DETECTOR',
  'SPRINKLER',
  'FIRE_ALARM',
  'EMERGENCY_EXIT',
  'P3K',
  'ASSEMBLY_POINT',
]);

/**
 * Parser CSV aset dengan validasi kolom wajib.
 */
export function parseAssetsCsv(csvText: string): {
  rows: ParsedCsvAssetRow[];
  errors: string[];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    return { rows: [], errors: ['File CSV kosong atau tidak memiliki baris data.'] };
  }

  const rows: ParsedCsvAssetRow[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    if (cols.length < 9) {
      errors.push(`Baris ${i + 1}: jumlah kolom kurang dari 9.`);
      continue;
    }
    const [code, name, rawType, brand, capacity, mediaType, floorStr, zoneName, expiryDate] =
      cols;
    const type = rawType.toUpperCase();
    if (!code || !name) {
      errors.push(`Baris ${i + 1}: kode dan nama aset wajib diisi.`);
      continue;
    }
    if (!VALID_ASSET_TYPES.has(type)) {
      errors.push(`Baris ${i + 1}: jenis aset "${rawType}" tidak dikenal.`);
      continue;
    }
    const floorLevel = Number.parseInt(floorStr, 10);
    if (!Number.isFinite(floorLevel) || floorLevel < 1) {
      errors.push(`Baris ${i + 1}: nomor lantai "${floorStr}" tidak valid.`);
      continue;
    }
    rows.push({
      code,
      name,
      type: type as AssetType,
      brand: brand || 'Standar SNI',
      capacity: capacity || '-',
      mediaType: mediaType || '-',
      floorLevel,
      zoneName: zoneName || 'Koridor Utama',
      expiryDate: expiryDate || '2027-12-31',
    });
  }

  return { rows, errors };
}

/**
 * Matriks hak akses RBAC untuk 5 peran Admin Web.
 */
const ROLE_MODULE_ACCESS: Record<UserRole, AdminModule[]> = {
  super_admin: [
    'dashboard',
    'building3d',
    'assets',
    'iot',
    'rules',
    'inspections',
    'tickets',
    'reports',
    'users',
  ],
  building_admin: [
    'dashboard',
    'building3d',
    'assets',
    'iot',
    'rules',
    'inspections',
    'tickets',
    'reports',
  ],
  inspector: ['dashboard', 'building3d', 'assets', 'inspections', 'tickets'],
  security: ['dashboard', 'building3d', 'assets', 'tickets'],
  auditor: ['dashboard', 'building3d', 'assets', 'inspections', 'reports'],
};

export function canAccessModule(role: UserRole, mod: AdminModule): boolean {
  return ROLE_MODULE_ACCESS[role].includes(mod);
}

export function canEdit3DOrIoT(role: UserRole): boolean {
  return role === 'super_admin' || role === 'building_admin';
}

export function formatCurrencyIdr(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatShortDateId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

export function formatDateTimeId(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

export const ASSET_TYPE_LABELS: Record<AssetType, string> = {
  APAR: 'APAR',
  HYDRANT: 'Hydrant',
  SMOKE_DETECTOR: 'Detektor Asap',
  SPRINKLER: 'Sprinkler',
  FIRE_ALARM: 'Alarm Kebakaran',
  EMERGENCY_EXIT: 'Pintu Darurat',
  P3K: 'Kotak P3K',
  ASSEMBLY_POINT: 'Titik Kumpul',
};

export const STATUS_META: Record<
  AssetStatus,
  { label: string; colorHex: string; textClass: string; bgSubtle: string }
> = {
  normal: {
    label: 'Normal',
    colorHex: '#16A34A',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    bgSubtle: 'bg-emerald-50 dark:bg-emerald-950/50',
  },
  warning: {
    label: 'Jatuh Tempo',
    colorHex: '#D97706',
    textClass: 'text-amber-700 dark:text-amber-400',
    bgSubtle: 'bg-amber-50 dark:bg-amber-950/50',
  },
  critical: {
    label: 'Kritis / Expired',
    colorHex: '#DC2626',
    textClass: 'text-red-700 dark:text-red-400',
    bgSubtle: 'bg-red-50 dark:bg-red-950/50',
  },
  offline: {
    label: 'Offline',
    colorHex: '#64748B',
    textClass: 'text-slate-600 dark:text-slate-400',
    bgSubtle: 'bg-slate-100 dark:bg-slate-800/70',
  },
};

export const ROLE_LABELS: Record<UserRole, string> = {
  super_admin: 'Super Admin',
  building_admin: 'Admin Gedung',
  inspector: 'Inspektur K3',
  security: 'Petugas Keamanan',
  auditor: 'Auditor Kepatuhan',
};
