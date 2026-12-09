import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import 'dotenv/config';
import {
  INITIAL_ALERT_RULES,
  INITIAL_ALERTS,
  INITIAL_ASSETS,
  INITIAL_BUILDINGS,
  INITIAL_DEVICES,
  INITIAL_INSPECTIONS,
  INITIAL_TICKETS,
} from './src/services/mockData';
import type {
  AlertItem,
  Asset,
  InspectionRecord,
  MaintenanceTicket,
} from './src/services/types';
import { evaluateAlertRule } from './src/utils/fireguardRules';

const PORT = Number(process.env.PORT || 3401);
const NODE_ENV = process.env.NODE_ENV || 'development';
const DATA_MODE = process.env.FIREGUARD_DATA_MODE || 'demo';
const API_AUTH_TOKEN = process.env.API_AUTH_TOKEN || '';
const ALLOWED_ORIGINS = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);
app.use(express.json({ limit: '1mb' }));

// Security headers (iframe-safe for previews & Dokploy reverse proxy)
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=()');
  next();
});

// Strict Origin-allowlisted CORS (no wildcard with credentials)
app.use((req: Request, res: Response, next: NextFunction) => {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PATCH,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  }
  if (req.method === 'OPTIONS') {
    res.status(204).end();
    return;
  }
  next();
});

// Optional constant-time Bearer token authentication for mutating endpoints
function requireWriteAuth(req: Request, res: Response, next: NextFunction): void {
  if (!API_AUTH_TOKEN) {
    next();
    return;
  }
  const authHeader = req.headers.authorization || '';
  const prefix = 'Bearer ';
  if (!authHeader.startsWith(prefix)) {
    res.status(401).json({ error: 'Token otorisasi Bearer diperlukan.' });
    return;
  }
  const provided = Buffer.from(authHeader.slice(prefix.length));
  const expected = Buffer.from(API_AUTH_TOKEN);
  if (
    provided.length !== expected.length ||
    !crypto.timingSafeEqual(provided, expected)
  ) {
    res.status(403).json({ error: 'Token otorisasi tidak valid.' });
    return;
  }
  next();
}

// In-memory state seeded with deterministic FireGuard dataset (active in demo mode
// and ready to swap with PostgreSQL/TimescaleDB repository queries in production).
const state = {
  buildings: structuredClone(INITIAL_BUILDINGS),
  assets: structuredClone(INITIAL_ASSETS),
  devices: structuredClone(INITIAL_DEVICES),
  alertRules: structuredClone(INITIAL_ALERT_RULES),
  alerts: structuredClone(INITIAL_ALERTS),
  inspections: structuredClone(INITIAL_INSPECTIONS),
  tickets: structuredClone(INITIAL_TICKETS),
};

// Connected Server-Sent Events (SSE) clients for real-time alert & telemetry broadcast
const sseClients = new Set<Response>();

function broadcastEvent(event: string, payload: unknown): void {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    client.write(data);
  }
}

// ---------------------------------------------------------------------------
// Health & System Metadata (Dokploy / Docker HEALTHCHECK)
// ---------------------------------------------------------------------------
app.get('/api/v1/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    service: 'fireguard-backend',
    environment: NODE_ENV,
    dataMode: DATA_MODE,
    uptimeSeconds: Math.round(process.uptime()),
    integrations: {
      postgresConfigured: Boolean(process.env.DATABASE_URL),
      redisConfigured: Boolean(process.env.REDIS_URL),
      mqttConfigured: Boolean(process.env.MQTT_BROKER_URL),
      minioConfigured: Boolean(process.env.MINIO_ENDPOINT),
    },
    counts: {
      buildings: state.buildings.length,
      assets: state.assets.length,
      devices: state.devices.length,
      openAlerts: state.alerts.filter((a) => a.state !== 'resolved').length,
    },
    timestamp: new Date().toISOString(),
  });
});

// ---------------------------------------------------------------------------
// Real-time SSE Stream
// ---------------------------------------------------------------------------
app.get('/api/v1/events/stream', (req: Request, res: Response) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  res.write(
    `event: connected\ndata: ${JSON.stringify({ timestamp: new Date().toISOString() })}\n\n`
  );
  sseClients.add(res);

  const keepAlive = setInterval(() => {
    res.write(': keepalive\n\n');
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// ---------------------------------------------------------------------------
// Buildings & 3D Floors
// ---------------------------------------------------------------------------
app.get('/api/v1/buildings', (_req: Request, res: Response) => {
  res.json({ data: state.buildings });
});

// ---------------------------------------------------------------------------
// Assets CRUD & 3D Position Updates
// ---------------------------------------------------------------------------
app.get('/api/v1/assets', (req: Request, res: Response) => {
  const floorId = typeof req.query.floorId === 'string' ? req.query.floorId : '';
  const status = typeof req.query.status === 'string' ? req.query.status : '';
  const type = typeof req.query.type === 'string' ? req.query.type : '';
  const search = typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

  const filtered = state.assets.filter((a) => {
    if (floorId && floorId !== 'ALL' && a.floorId !== floorId) return false;
    if (status && status !== 'ALL' && a.status !== status) return false;
    if (type && type !== 'ALL' && a.type !== type) return false;
    if (
      search &&
      !a.code.toLowerCase().includes(search) &&
      !a.name.toLowerCase().includes(search) &&
      !a.zoneName.toLowerCase().includes(search)
    ) {
      return false;
    }
    return true;
  });

  res.json({ total: filtered.length, data: filtered });
});

app.post('/api/v1/assets', requireWriteAuth, (req: Request, res: Response) => {
  const body = req.body as Partial<Asset>;
  if (!body || typeof body.code !== 'string' || typeof body.name !== 'string') {
    res.status(400).json({ error: 'Field code dan name wajib diisi.' });
    return;
  }
  const code = body.code.trim().slice(0, 64);
  const name = body.name.trim().slice(0, 140);
  if (!code || !name) {
    res.status(400).json({ error: 'Field code dan name tidak boleh kosong.' });
    return;
  }

  const created: Asset = {
    id: `ast-${crypto.randomUUID().slice(0, 8)}`,
    code,
    name,
    type: body.type || 'APAR',
    brand: typeof body.brand === 'string' ? body.brand.slice(0, 80) : 'Gunnebo',
    capacity: typeof body.capacity === 'string' ? body.capacity.slice(0, 40) : '6 kg',
    mediaType: typeof body.mediaType === 'string' ? body.mediaType.slice(0, 60) : 'Dry Chemical Powder',
    purchaseDate: typeof body.purchaseDate === 'string' ? body.purchaseDate : new Date().toISOString().slice(0, 10),
    expiryDate: typeof body.expiryDate === 'string' ? body.expiryDate : '2027-12-31',
    lastInspectionDate: typeof body.lastInspectionDate === 'string' ? body.lastInspectionDate : new Date().toISOString().slice(0, 10),
    nextInspectionDate: typeof body.nextInspectionDate === 'string' ? body.nextInspectionDate : '2027-01-31',
    buildingId: body.buildingId || state.buildings[0].id,
    floorId: body.floorId || state.buildings[0].floors[0].id,
    zoneId: body.zoneId || state.buildings[0].floors[0].zones[0].id,
    zoneName: typeof body.zoneName === 'string' ? body.zoneName.slice(0, 80) : 'Lobi Utama',
    position:
      body.position &&
      Number.isFinite(body.position.x) &&
      Number.isFinite(body.position.y) &&
      Number.isFinite(body.position.z)
        ? body.position
        : { x: 0, y: 0, z: 0 },
    status: 'normal',
    documents: [],
  };

  state.assets.unshift(created);
  broadcastEvent('asset:created', created);
  res.status(201).json({ data: created });
});

app.patch('/api/v1/assets/:id/position', requireWriteAuth, (req: Request, res: Response) => {
  const asset = state.assets.find((a) => a.id === req.params.id);
  if (!asset) {
    res.status(404).json({ error: 'Aset tidak ditemukan.' });
    return;
  }
  const { x, y, z, floorId } = req.body as { x?: number; y?: number; z?: number; floorId?: string };
  if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
    res.status(400).json({ error: 'Koordinat x, y, z numerik wajib diisi.' });
    return;
  }
  asset.position = { x: Number(x), y: Number(y), z: Number(z) };
  if (typeof floorId === 'string' && floorId.trim()) {
    asset.floorId = floorId.trim();
  }
  broadcastEvent('asset:moved', { id: asset.id, position: asset.position, floorId: asset.floorId });
  res.json({ data: asset });
});

// ---------------------------------------------------------------------------
// IoT Devices & Telemetry Ingest (MQTT Bridge Webhook / REST)
// ---------------------------------------------------------------------------
app.get('/api/v1/iot/devices', (_req: Request, res: Response) => {
  res.json({ total: state.devices.length, data: state.devices });
});

function findFloorName(floorId: string): string {
  for (const building of state.buildings) {
    const floor = building.floors.find((f) => f.id === floorId);
    if (floor) return floor.name;
  }
  return 'Lantai 1';
}

app.post('/api/v1/iot/telemetry', requireWriteAuth, (req: Request, res: Response) => {
  const { deviceUid, value, batteryPct, rssiDbm, rssi } = req.body as {
    deviceUid?: string;
    value?: number;
    batteryPct?: number;
    rssiDbm?: number;
    rssi?: number;
  };
  if (typeof deviceUid !== 'string' || !Number.isFinite(value)) {
    res.status(400).json({ error: 'deviceUid (string) dan value (number) wajib diisi.' });
    return;
  }
  const device = state.devices.find((d) => d.deviceUid === deviceUid || d.id === deviceUid);
  if (!device) {
    res.status(404).json({ error: 'Perangkat IoT tidak ditemukan.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const nowMs = Date.now();
  device.currentValue = Number(value);
  device.lastSeenAt = nowIso;
  device.status = 'online';
  if (Number.isFinite(batteryPct)) {
    device.batteryPct = Math.max(0, Math.min(100, Number(batteryPct)));
  }
  const incomingRssi = Number.isFinite(rssiDbm) ? Number(rssiDbm) : Number.isFinite(rssi) ? Number(rssi) : undefined;
  if (incomingRssi !== undefined) {
    device.rssiDbm = incomingRssi;
  }
  device.history.push({
    timestamp: nowIso,
    value: device.currentValue,
    unit: device.unit,
    batteryPct: device.batteryPct,
    rssiDbm: device.rssiDbm,
  });
  if (device.history.length > 48) {
    device.history.shift();
  }

  const triggeredAlerts: AlertItem[] = [];
  const asset = state.assets.find((a) => a.id === device.assetId);
  for (const rule of state.alertRules) {
    if (!rule.enabled) continue;
    const evaluation = evaluateAlertRule(rule, device, nowMs, {
      offlineMinutes: 0,
      bypassCooldown: true,
    });
    if (evaluation.triggered && asset) {
      const alert: AlertItem = {
        id: `alt-${crypto.randomUUID().slice(0, 8)}`,
        ruleId: rule.id,
        ruleName: rule.name,
        assetId: asset.id,
        assetCode: asset.code,
        assetName: asset.name,
        buildingId: asset.buildingId,
        floorId: asset.floorId,
        floorName: findFloorName(asset.floorId),
        zoneName: asset.zoneName,
        deviceId: device.id,
        severity: rule.severity,
        state: 'open',
        readingValue: evaluation.readingLabel,
        message: evaluation.reason || `${rule.name} terpicu pada ${asset.code} (${evaluation.readingLabel}).`,
        createdAt: nowIso,
      };
      rule.lastTriggeredAt = nowIso;
      state.alerts.unshift(alert);
      triggeredAlerts.push(alert);
      if (rule.severity === 'critical') {
        asset.status = 'critical';
      } else if (asset.status === 'normal') {
        asset.status = 'warning';
      }
      broadcastEvent('alert:triggered', alert);
    }
  }

  broadcastEvent('telemetry:update', {
    deviceUid: device.deviceUid,
    value: device.currentValue,
    unit: device.unit,
    timestamp: nowIso,
  });

  res.json({
    data: device,
    triggeredAlerts,
  });
});

// ---------------------------------------------------------------------------
// Alerts, Inspections & Maintenance Tickets
// ---------------------------------------------------------------------------
app.get('/api/v1/alerts', (_req: Request, res: Response) => {
  res.json({ total: state.alerts.length, data: state.alerts });
});

app.post('/api/v1/alerts/:id/ack', requireWriteAuth, (req: Request, res: Response) => {
  const alert = state.alerts.find((a) => a.id === req.params.id);
  if (!alert) {
    res.status(404).json({ error: 'Alert tidak ditemukan.' });
    return;
  }
  alert.state = 'acknowledged';
  alert.acknowledgedAt = new Date().toISOString();
  broadcastEvent('alert:updated', alert);
  res.json({ data: alert });
});

app.post('/api/v1/alerts/:id/resolve', requireWriteAuth, (req: Request, res: Response) => {
  const alert = state.alerts.find((a) => a.id === req.params.id);
  if (!alert) {
    res.status(404).json({ error: 'Alert tidak ditemukan.' });
    return;
  }
  alert.state = 'resolved';
  alert.resolvedAt = new Date().toISOString();
  broadcastEvent('alert:updated', alert);
  res.json({ data: alert });
});

app.get('/api/v1/inspections', (_req: Request, res: Response) => {
  res.json({ total: state.inspections.length, data: state.inspections });
});

app.post('/api/v1/inspections', requireWriteAuth, (req: Request, res: Response) => {
  const body = req.body as Partial<InspectionRecord>;
  const validOutcomes: InspectionRecord['outcome'][] = ['pass', 'action_needed', 'fail'];
  if (!body || typeof body.assetId !== 'string' || !body.outcome || !validOutcomes.includes(body.outcome)) {
    res.status(400).json({ error: 'assetId dan outcome (pass | action_needed | fail) wajib diisi.' });
    return;
  }
  const asset = state.assets.find((a) => a.id === body.assetId);
  if (!asset) {
    res.status(404).json({ error: 'Aset tidak ditemukan.' });
    return;
  }

  const nowIso = new Date().toISOString();
  const floorName = findFloorName(asset.floorId);
  const record: InspectionRecord = {
    id: `ins-${crypto.randomUUID().slice(0, 8)}`,
    assetId: asset.id,
    assetCode: asset.code,
    assetName: asset.name,
    floorId: asset.floorId,
    floorName,
    inspectorId: typeof body.inspectorId === 'string' ? body.inspectorId.slice(0, 64) : 'usr-inspector',
    inspectorName: typeof body.inspectorName === 'string' ? body.inspectorName.slice(0, 80) : 'Inspektur Lapangan',
    inspectedAt: nowIso,
    outcome: body.outcome,
    answers: Array.isArray(body.answers) ? body.answers : [],
    notes: typeof body.notes === 'string' ? body.notes.slice(0, 500) : '',
    syncedFromOffline: Boolean(body.syncedFromOffline),
  };

  state.inspections.unshift(record);

  let autoTicket: MaintenanceTicket | null = null;
  if (record.outcome === 'fail') {
    asset.status = 'critical';
    const createdTicket: MaintenanceTicket = {
      id: `tkt-${crypto.randomUUID().slice(0, 8)}`,
      code: `TKT-${String(state.tickets.length + 101)}`,
      assetId: asset.id,
      assetCode: asset.code,
      assetName: asset.name,
      floorName,
      source: 'inspection',
      priority: 'critical',
      status: 'open',
      actionType: 'Servis Berkala',
      title: `Tindak Lanjut Inspeksi Gagal — ${asset.code}`,
      description: record.notes || 'Temuan kegagalan inspeksi lapangan memerlukan perbaikan segera.',
      assigneeName: 'Tim Teknisi K3',
      estimatedCostIdr: 350000,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    autoTicket = createdTicket;
    state.tickets.unshift(createdTicket);
    broadcastEvent('ticket:created', createdTicket);
  }

  res.status(201).json({ data: record, autoTicket });
});

app.get('/api/v1/tickets', (_req: Request, res: Response) => {
  res.json({ total: state.tickets.length, data: state.tickets });
});

app.patch('/api/v1/tickets/:id/status', requireWriteAuth, (req: Request, res: Response) => {
  const ticket = state.tickets.find((t) => t.id === req.params.id);
  if (!ticket) {
    res.status(404).json({ error: 'Tiket tidak ditemukan.' });
    return;
  }
  const { status } = req.body as { status?: MaintenanceTicket['status'] };
  const validStatuses: MaintenanceTicket['status'][] = [
    'open',
    'assigned',
    'in_progress',
    'completed',
    'verified',
  ];
  if (!status || !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Status tiket tidak valid.' });
    return;
  }
  const nowIso = new Date().toISOString();
  ticket.status = status;
  ticket.updatedAt = nowIso;
  if (status === 'completed' || status === 'verified') {
    ticket.completedAt = nowIso;
  }
  broadcastEvent('ticket:updated', ticket);
  res.json({ data: ticket });
});

const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(
    `[FireGuard API] Listening on http://0.0.0.0:${PORT} (env=${NODE_ENV}, mode=${DATA_MODE})`
  );
});

const shutdown = () => {
  for (const client of sseClients) {
    client.end();
  }
  sseClients.clear();
  server.close(() => process.exit(0));
};

process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
