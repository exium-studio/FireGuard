import { create } from 'zustand';
import {
  CHECKLIST_TEMPLATES,
  INITIAL_ALERT_RULES,
  INITIAL_ALERTS,
  INITIAL_ASSETS,
  INITIAL_AUDIT_LOGS,
  INITIAL_BROKER_CONFIG,
  INITIAL_BUILDINGS,
  INITIAL_DEVICES,
  INITIAL_INSPECTIONS,
  INITIAL_MQTT_LOGS,
  INITIAL_NOTIFICATIONS,
  INITIAL_REPORT_SCHEDULES,
  INITIAL_SCHEDULES,
  INITIAL_TICKETS,
  INITIAL_USERS,
} from '../services/mockData';
import {
  computeNextTelemetryTick,
  type SimulatorScenarioId,
} from '../services/iotSimulator';
import {
  clearOfflineInspections,
  getOfflineInspections,
  queueOfflineInspection,
} from '../services/offlineStore';
import type {
  AdminModule,
  AlertItem,
  AlertRule,
  AppViewMode,
  Asset,
  AssetStatus,
  AuditLogEntry,
  Building,
  ChecklistTemplate,
  Floor,
  InspectionRecord,
  InspectionSchedule,
  IoTDevice,
  MaintenanceTicket,
  MobileTab,
  MqttBrokerConfig,
  MqttLogEntry,
  NotificationChannelConfig,
  ReportSchedule,
  TicketStatus,
  UserAccount,
  UserRole,
  Vec3,
  WallSegment2D,
} from '../services/types';
import {
  canAccessModule,
  computeAssetStatus,
  evaluateAlertRule,
} from '../utils/fireguardRules';

interface CameraFocusRequest {
  assetId: string;
  floorId: string;
  nonce: number;
}

interface FireGuardState {
  // UI & Navigation
  viewMode: AppViewMode;
  activeModule: AdminModule;
  mobileTab: MobileTab;
  darkMode: boolean;
  activeRole: UserRole;
  activeUserId: string;
  selectedBuildingId: string;
  selectedFloorId: string; // 'ALL' or floorId
  autoFocus3DOnAlert: boolean;
  cameraFocusRequest: CameraFocusRequest | null;
  toastMessage: { id: number; text: string; tone: 'info' | 'success' | 'danger' } | null;

  // Offline PWA Demo
  isOfflineDemo: boolean;
  pendingOfflineInspections: InspectionRecord[];

  // Simulator
  autoTelemetryEnabled: boolean;

  // Domain Data
  buildings: Building[];
  assets: Asset[];
  devices: IoTDevice[];
  alertRules: AlertRule[];
  alerts: AlertItem[];
  checklistTemplates: ChecklistTemplate[];
  schedules: InspectionSchedule[];
  inspections: InspectionRecord[];
  tickets: MaintenanceTicket[];
  users: UserAccount[];
  brokerConfig: MqttBrokerConfig;
  mqttLogs: MqttLogEntry[];
  notifications: NotificationChannelConfig[];
  reportSchedules: ReportSchedule[];
  auditLogs: AuditLogEntry[];

  // Actions
  setViewMode: (mode: AppViewMode) => void;
  setActiveModule: (mod: AdminModule) => void;
  setMobileTab: (tab: MobileTab) => void;
  toggleDarkMode: () => void;
  setActiveRole: (role: UserRole) => void;
  setSelectedFloorId: (floorId: string) => void;
  setAutoFocus3DOnAlert: (val: boolean) => void;
  focusAssetIn3D: (assetId: string, switchTo3DModule?: boolean) => void;
  showToast: (text: string, tone?: 'info' | 'success' | 'danger') => void;
  clearToast: () => void;

  // Buildings & 3D
  addFloor: (buildingId: string, name: string, width: number, depth: number, floorColor: string) => void;
  updateFloor: (buildingId: string, floorId: string, patch: Partial<Floor>) => void;
  deleteFloor: (buildingId: string, floorId: string) => void;
  setFloorWalls: (buildingId: string, floorId: string, walls: WallSegment2D[]) => void;
  setFloorCustomGlb: (buildingId: string, floorId: string, url: string, fileName: string) => void;
  publishFloorToMobile: (buildingId: string, floorId: string, notes: string) => void;
  rollbackFloorVersion: (buildingId: string, floorId: string, version: number) => void;

  // Assets
  addAsset: (asset: Omit<Asset, 'id' | 'documents'>) => Asset;
  updateAsset: (id: string, patch: Partial<Asset>) => void;
  moveAssetPosition: (id: string, position: Vec3, floorId?: string) => void;
  deleteAsset: (id: string) => void;
  importAssetsBatch: (newAssets: Omit<Asset, 'id' | 'documents'>[]) => void;

  // IoT Devices & Broker
  registerDevice: (device: IoTDevice) => void;
  updateDeviceCalibration: (id: string, offset: number, scale: number, baseline: number) => void;
  revokeDevice: (id: string) => void;
  updateBrokerConfig: (patch: Partial<MqttBrokerConfig>) => void;
  appendMqttLog: (entry: Omit<MqttLogEntry, 'id'>) => void;
  setAutoTelemetryEnabled: (enabled: boolean) => void;
  runTelemetryTick: () => void;
  triggerSimulatorScenario: (scenario: SimulatorScenarioId) => void;
  resetDemoSimulation: () => void;

  // Alerts & Rules
  acknowledgeAlert: (alertId: string) => void;
  escalateAlert: (alertId: string) => void;
  resolveAlert: (alertId: string) => void;
  addAlertRule: (rule: Omit<AlertRule, 'id'>) => void;
  updateAlertRule: (id: string, patch: Partial<AlertRule>) => void;
  deleteAlertRule: (id: string) => void;

  // Inspections & Offline Sync
  initOfflineQueue: () => Promise<void>;
  toggleOfflineDemo: () => Promise<void>;
  submitInspection: (record: Omit<InspectionRecord, 'id'>) => Promise<{ queuedOffline: boolean }>;
  approveInspection: (inspectionId: string) => void;
  addSchedule: (sch: Omit<InspectionSchedule, 'id'>) => void;
  toggleSchedule: (id: string) => void;

  // Tickets
  createTicket: (ticket: Omit<MaintenanceTicket, 'id' | 'code' | 'createdAt' | 'updatedAt'>) => void;
  updateTicketStatus: (
    ticketId: string,
    status: TicketStatus,
    patch?: Partial<MaintenanceTicket>
  ) => void;

  // Notifications, Reports & Users
  updateNotificationChannel: (
    id: NotificationChannelConfig['id'],
    patch: Partial<NotificationChannelConfig>
  ) => void;
  toggleReportSchedule: (id: string) => void;
  addUser: (user: Omit<UserAccount, 'id' | 'lastActiveAt'>) => void;
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserActive: (userId: string) => void;
}

function getActiveUser(users: UserAccount[], role: UserRole): UserAccount {
  return users.find((u) => u.role === role) || users[0];
}

function makeAudit(
  actor: UserAccount,
  action: string,
  module: string,
  target: string,
  details: string
): AuditLogEntry {
  return {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actorName: actor.name,
    actorRole: actor.role,
    action,
    module,
    target,
    details,
  };
}

export const useFireGuardStore = create<FireGuardState>((set, get) => ({
  viewMode: 'admin',
  activeModule: 'dashboard',
  mobileTab: 'home',
  darkMode: false,
  activeRole: 'super_admin',
  activeUserId: 'usr-1',
  selectedBuildingId: 'bld-a',
  selectedFloorId: 'fl-1',
  autoFocus3DOnAlert: true,
  cameraFocusRequest: null,
  toastMessage: null,

  isOfflineDemo: false,
  pendingOfflineInspections: [],
  autoTelemetryEnabled: false,

  buildings: INITIAL_BUILDINGS,
  assets: INITIAL_ASSETS,
  devices: INITIAL_DEVICES,
  alertRules: INITIAL_ALERT_RULES,
  alerts: INITIAL_ALERTS,
  checklistTemplates: CHECKLIST_TEMPLATES,
  schedules: INITIAL_SCHEDULES,
  inspections: INITIAL_INSPECTIONS,
  tickets: INITIAL_TICKETS,
  users: INITIAL_USERS,
  brokerConfig: INITIAL_BROKER_CONFIG,
  mqttLogs: INITIAL_MQTT_LOGS,
  notifications: INITIAL_NOTIFICATIONS,
  reportSchedules: INITIAL_REPORT_SCHEDULES,
  auditLogs: INITIAL_AUDIT_LOGS,

  setViewMode: (mode) => set({ viewMode: mode }),

  setActiveModule: (mod) => {
    const role = get().activeRole;
    if (!canAccessModule(role, mod)) {
      get().showToast('Peran aktif tidak memiliki akses ke modul tersebut.', 'danger');
      return;
    }
    set({ activeModule: mod });
  },

  setMobileTab: (tab) => set({ mobileTab: tab }),

  toggleDarkMode: () => {
    const next = !get().darkMode;
    if (typeof document !== 'undefined') {
      document.documentElement.classList.toggle('dark', next);
    }
    set({ darkMode: next });
  },

  setActiveRole: (role) => {
    const user = getActiveUser(get().users, role);
    const currentMod = get().activeModule;
    const nextMod = canAccessModule(role, currentMod) ? currentMod : 'dashboard';
    set({
      activeRole: role,
      activeUserId: user.id,
      activeModule: nextMod,
    });
    get().showToast(`Beralih peran aktif: ${user.name}`, 'info');
  },

  setSelectedFloorId: (floorId) => set({ selectedFloorId: floorId }),
  setAutoFocus3DOnAlert: (val) => set({ autoFocus3DOnAlert: val }),

  focusAssetIn3D: (assetId, switchTo3DModule = true) => {
    const asset = get().assets.find((a) => a.id === assetId);
    if (!asset) return;
    set((s) => ({
      activeModule:
        switchTo3DModule && s.viewMode === 'admin' ? 'building3d' : s.activeModule,
      mobileTab: s.viewMode === 'mobile' ? 'map' : s.mobileTab,
      selectedFloorId: asset.floorId,
      cameraFocusRequest: {
        assetId: asset.id,
        floorId: asset.floorId,
        nonce: Date.now(),
      },
    }));
  },

  showToast: (text, tone = 'info') =>
    set({ toastMessage: { id: Date.now(), text, tone } }),
  clearToast: () => set({ toastMessage: null }),

  addFloor: (buildingId, name, width, depth, floorColor) => {
    const actor = getActiveUser(get().users, get().activeRole);
    set((state) => {
      const buildings = state.buildings.map((b) => {
        if (b.id !== buildingId) return b;
        const maxLevel = b.floors.reduce((m, f) => Math.max(m, f.level), 0);
        const level = maxLevel + 1;
        const hw = width / 2;
        const hd = depth / 2;
        const newFloor: Floor = {
          id: `fl-${Date.now()}`,
          buildingId,
          level,
          name,
          elevationY: (level - 1) * 4.0,
          width,
          depth,
          floorColor,
          scaleMetersPerUnit: 1.0,
          publishedVersion: 1,
          versions: [
            {
              version: 1,
              publishedAt: new Date().toISOString(),
              publishedBy: actor.name,
              notes: 'Lantai baru dibuat',
              wallCount: 4,
              assetCount: 0,
            },
          ],
          zones: [
            {
              id: `z-${level}-utama`,
              name: 'Area Utama',
              color: '#3B82F6',
              bounds: { x: 0, z: 0, width: width - 2, depth: depth - 2 },
            },
          ],
          walls: [
            { id: `w-${level}-n`, x1: -hw, z1: -hd, x2: hw, z2: -hd, height: 3.2, thickness: 0.25 },
            { id: `w-${level}-s`, x1: -hw, z1: hd, x2: hw, z2: hd, height: 3.2, thickness: 0.25, hasDoor: true },
            { id: `w-${level}-w`, x1: -hw, z1: -hd, x2: -hw, z2: hd, height: 3.2, thickness: 0.25 },
            { id: `w-${level}-e`, x1: hw, z1: -hd, x2: hw, z2: hd, height: 3.2, thickness: 0.25 },
          ],
        };
        return { ...b, floors: [...b.floors, newFloor] };
      });
      return {
        buildings,
        auditLogs: [
          makeAudit(actor, 'Tambah Lantai', 'Gedung & Denah 3D', name, `Menambahkan ${name} (${width}m x ${depth}m).`),
          ...state.auditLogs,
        ],
      };
    });
    get().showToast(`Lantai "${name}" berhasil ditambahkan.`, 'success');
  },

  updateFloor: (buildingId, floorId, patch) => {
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id !== buildingId
          ? b
          : {
              ...b,
              floors: b.floors.map((f) => (f.id === floorId ? { ...f, ...patch } : f)),
            }
      ),
    }));
  },

  deleteFloor: (buildingId, floorId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const bld = get().buildings.find((b) => b.id === buildingId);
    if (!bld || bld.floors.length <= 1) {
      get().showToast('Minimal harus ada 1 lantai dalam gedung.', 'danger');
      return;
    }
    const target = bld.floors.find((f) => f.id === floorId);
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id !== buildingId
          ? b
          : { ...b, floors: b.floors.filter((f) => f.id !== floorId) }
      ),
      selectedFloorId:
        state.selectedFloorId === floorId
          ? bld.floors.find((f) => f.id !== floorId)?.id || 'fl-1'
          : state.selectedFloorId,
      auditLogs: [
        makeAudit(actor, 'Hapus Lantai', 'Gedung & Denah 3D', target?.name || floorId, 'Menghapus lantai dari gedung.'),
        ...state.auditLogs,
      ],
    }));
    get().showToast('Lantai berhasil dihapus.', 'info');
  },

  setFloorWalls: (buildingId, floorId, walls) => {
    const actor = getActiveUser(get().users, get().activeRole);
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id !== buildingId
          ? b
          : {
              ...b,
              floors: b.floors.map((f) => (f.id === floorId ? { ...f, walls } : f)),
            }
      ),
      auditLogs: [
        makeAudit(actor, 'Ekstrusi Denah 2D ke 3D', 'Gedung & Denah 3D', floorId, `Memperbarui ${walls.length} segmen dinding 3D.`),
        ...state.auditLogs,
      ],
    }));
    get().showToast('Model dinding 3D berhasil diekstrusi dari denah 2D.', 'success');
  },

  setFloorCustomGlb: (buildingId, floorId, url, fileName) => {
    const actor = getActiveUser(get().users, get().activeRole);
    get().updateFloor(buildingId, floorId, { customGlbUrl: url, customGlbName: fileName });
    set((s) => ({
      auditLogs: [
        makeAudit(actor, 'Unggah Model GLB', 'Gedung & Denah 3D', fileName, `Model 3D kustom diterapkan pada lantai ${floorId}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Model 3D "${fileName}" berhasil dimuat.`, 'success');
  },

  publishFloorToMobile: (buildingId, floorId, notes) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const assetCount = get().assets.filter((a) => a.floorId === floorId).length;
    set((state) => ({
      buildings: state.buildings.map((b) =>
        b.id !== buildingId
          ? b
          : {
              ...b,
              floors: b.floors.map((f) => {
                if (f.id !== floorId) return f;
                const nextVer = f.publishedVersion + 1;
                return {
                  ...f,
                  publishedVersion: nextVer,
                  versions: [
                    ...f.versions,
                    {
                      version: nextVer,
                      publishedAt: new Date().toISOString(),
                      publishedBy: actor.name,
                      notes: notes || `Publikasi versi ${nextVer} ke aplikasi mobile`,
                      wallCount: f.walls.length,
                      assetCount,
                    },
                  ],
                };
              }),
            }
      ),
      auditLogs: [
        makeAudit(actor, 'Publikasi Denah 3D', 'Gedung & Denah 3D', floorId, notes || 'Publikasi versi terbaru ke mobile.'),
        ...state.auditLogs,
      ],
    }));
    get().showToast('Denah 3D berhasil dipublikasikan ke Aplikasi Mobile.', 'success');
  },

  rollbackFloorVersion: (buildingId, floorId, version) => {
    const actor = getActiveUser(get().users, get().activeRole);
    get().updateFloor(buildingId, floorId, { publishedVersion: version });
    set((s) => ({
      auditLogs: [
        makeAudit(actor, 'Rollback Versi Denah', 'Gedung & Denah 3D', `${floorId} v${version}`, `Mengembalikan denah aktif ke versi ${version}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Versi denah dikembalikan ke v${version}.`, 'info');
  },

  addAsset: (assetInput) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const created: Asset = {
      ...assetInput,
      id: `ast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      documents: [],
    };
    set((s) => ({
      assets: [created, ...s.assets],
      auditLogs: [
        makeAudit(actor, 'Tambah Aset', 'Aset', created.code, `Menambahkan ${created.name} di ${created.zoneName}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Aset ${created.code} berhasil disimpan.`, 'success');
    return created;
  },

  updateAsset: (id, patch) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().assets.find((a) => a.id === id);
    set((s) => ({
      assets: s.assets.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      auditLogs: [
        makeAudit(actor, 'Ubah Aset', 'Aset', target?.code || id, 'Memperbarui informasi aset.'),
        ...s.auditLogs,
      ],
    }));
  },

  moveAssetPosition: (id, position, floorId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().assets.find((a) => a.id === id);
    set((s) => ({
      assets: s.assets.map((a) =>
        a.id === id
          ? { ...a, position, floorId: floorId ?? a.floorId }
          : a
      ),
      auditLogs: [
        makeAudit(
          actor,
          'Ubah Posisi 3D',
          'Gedung & Denah 3D',
          target?.code || id,
          `Koordinat baru (${position.x.toFixed(1)}, ${position.y.toFixed(1)}, ${position.z.toFixed(1)}).`
        ),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Posisi ${target?.code ?? 'aset'} diperbarui di Denah 3D.`, 'success');
  },

  deleteAsset: (id) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().assets.find((a) => a.id === id);
    set((s) => ({
      assets: s.assets.filter((a) => a.id !== id),
      auditLogs: [
        makeAudit(actor, 'Hapus Aset', 'Aset', target?.code || id, `Menghapus aset ${target?.name || id}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Aset ${target?.code || ''} telah dihapus.`, 'info');
  },

  importAssetsBatch: (newAssets) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const created: Asset[] = newAssets.map((a, idx) => ({
      ...a,
      id: `ast-csv-${Date.now()}-${idx}`,
      documents: [],
    }));
    set((s) => ({
      assets: [...created, ...s.assets],
      auditLogs: [
        makeAudit(actor, 'Impor CSV Aset', 'Aset', `${created.length} aset`, 'Impor massal aset dari file CSV.'),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`${created.length} aset berhasil diimpor dari CSV.`, 'success');
  },

  registerDevice: (device) => {
    const actor = getActiveUser(get().users, get().activeRole);
    set((s) => ({
      devices: [device, ...s.devices],
      assets: s.assets.map((a) =>
        a.id === device.assetId ? { ...a, iotDeviceId: device.id } : a
      ),
      auditLogs: [
        makeAudit(actor, 'Daftar Perangkat IoT', 'Perangkat IoT', device.deviceUid, `Menghubungkan ${device.model} ke aset ${device.assetId}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Perangkat ${device.deviceUid} berhasil didaftarkan.`, 'success');
  },

  updateDeviceCalibration: (id, offset, scale, baseline) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().devices.find((d) => d.id === id);
    set((s) => ({
      devices: s.devices.map((d) =>
        d.id === id
          ? {
              ...d,
              calibrationOffset: offset,
              calibrationScale: scale,
              baselineValue: baseline,
            }
          : d
      ),
      auditLogs: [
        makeAudit(actor, 'Kalibrasi Sensor', 'Perangkat IoT', target?.deviceUid || id, `Offset=${offset}, Skala=${scale}, Baseline=${baseline}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Kalibrasi ${target?.deviceUid || 'sensor'} disimpan.`, 'success');
  },

  revokeDevice: (id) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().devices.find((d) => d.id === id);
    set((s) => ({
      devices: s.devices.map((d) =>
        d.id === id ? { ...d, status: 'revoked' } : d
      ),
      auditLogs: [
        makeAudit(actor, 'Cabut Kredensial IoT', 'Perangkat IoT', target?.deviceUid || id, 'Token MQTT dicabut dan perangkat dinonaktifkan.'),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Kredensial ${target?.deviceUid || 'perangkat'} dicabut.`, 'info');
  },

  updateBrokerConfig: (patch) => {
    const actor = getActiveUser(get().users, get().activeRole);
    set((s) => ({
      brokerConfig: { ...s.brokerConfig, ...patch },
      auditLogs: [
        makeAudit(actor, 'Ubah Pengaturan Broker', 'Perangkat IoT', patch.host || s.brokerConfig.host, 'Memperbarui konfigurasi broker MQTT.'),
        ...s.auditLogs,
      ],
    }));
    get().showToast('Konfigurasi broker MQTT berhasil disimpan.', 'success');
  },

  appendMqttLog: (entry) =>
    set((s) => ({
      mqttLogs: [
        { ...entry, id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
        ...s.mqttLogs.slice(0, 49),
      ],
    })),

  setAutoTelemetryEnabled: (enabled) => set({ autoTelemetryEnabled: enabled }),

  runTelemetryTick: () => {
    const state = get();
    const nowIso = new Date().toISOString();
    const newLogs: MqttLogEntry[] = [];

    const updatedDevices = state.devices.map((dev) => {
      if (dev.status !== 'online') return dev;
      const tick = computeNextTelemetryTick(dev);
      const reading = {
        timestamp: nowIso,
        value: tick.value,
        unit: dev.unit,
        batteryPct: tick.batteryPct,
        rssiDbm: tick.rssiDbm,
      };
      if (Math.random() < 0.35) {
        newLogs.push({
          id: `log-${Date.now()}-${dev.id}`,
          timestamp: nowIso,
          topic: dev.mqttTopic,
          deviceUid: dev.deviceUid,
          payload: {
            value: tick.value,
            unit: dev.unit,
            battery_pct: tick.batteryPct,
            rssi_dbm: tick.rssiDbm,
          },
          direction: 'IN',
        });
      }
      return {
        ...dev,
        currentValue: tick.value,
        rssiDbm: tick.rssiDbm,
        lastSeenAt: nowIso,
        history: [...dev.history.slice(-19), reading],
      };
    });

    set((s) => ({
      devices: updatedDevices,
      mqttLogs: [...newLogs, ...s.mqttLogs].slice(0, 50),
    }));
  },

  triggerSimulatorScenario: (scenario) => {
    const state = get();
    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    let targetUid = 'FG-PRS-202';
    let nextValue = 8.4;
    let nextStatus: IoTDevice['status'] = 'online';
    let customOfflineMins = 0;

    switch (scenario) {
      case 'low_pressure':
        targetUid = 'FG-PRS-202';
        nextValue = 8.4;
        break;
      case 'weight_leak':
        targetUid = 'FG-WGT-102';
        nextValue = 5.3; // baseline 6.5 -> ~18.5% drop
        break;
      case 'apar_moved':
        targetUid = 'FG-TILT-103';
        nextValue = 1;
        break;
      case 'gas_leak':
        targetUid = 'FG-GAS-303';
        nextValue = 245;
        break;
      case 'smoke_high':
        targetUid = 'FG-SMK-205';
        nextValue = 86;
        break;
      case 'device_offline':
        targetUid = 'FG-WGT-302';
        nextValue = 8.3;
        nextStatus = 'offline';
        customOfflineMins = 38;
        break;
    }

    const dev = state.devices.find((d) => d.deviceUid === targetUid);
    if (!dev) return;

    const updatedDevice: IoTDevice = {
      ...dev,
      currentValue: nextValue,
      status: nextStatus,
      lastSeenAt:
        nextStatus === 'offline'
          ? new Date(nowMs - customOfflineMins * 60_000).toISOString()
          : nowIso,
      history: [
        ...dev.history.slice(-19),
        {
          timestamp: nowIso,
          value: nextValue,
          unit: dev.unit,
          batteryPct: dev.batteryPct,
          rssiDbm: dev.rssiDbm,
        },
      ],
    };

    const asset = state.assets.find((a) => a.id === dev.assetId);
    const building = state.buildings[0];
    const floor = building?.floors.find((f) => f.id === (asset?.floorId ?? dev.floorId));

    // Evaluasi aturan alert yang cocok
    const matchingRule = state.alertRules.find((r) => {
      if (!r.enabled) return false;
      if (scenario === 'device_offline') return r.operator === 'offline_minutes';
      return r.sensorType === updatedDevice.sensorType;
    });

    let createdAlert: AlertItem | null = null;
    let createdTicket: MaintenanceTicket | null = null;

    if (matchingRule && asset) {
      const evalRes = evaluateAlertRule(matchingRule, updatedDevice, nowMs, {
        offlineMinutes: customOfflineMins,
        bypassCooldown: true,
      });

      if (evalRes.triggered) {
        createdAlert = {
          id: `alrt-sim-${Date.now()}`,
          ruleId: matchingRule.id,
          ruleName: matchingRule.name,
          assetId: asset.id,
          assetCode: asset.code,
          assetName: asset.name,
          deviceId: updatedDevice.id,
          buildingId: asset.buildingId,
          floorId: asset.floorId,
          floorName: floor?.name || asset.floorId,
          zoneName: asset.zoneName,
          severity: matchingRule.severity,
          state: 'open',
          message: evalRes.reason || matchingRule.description,
          readingValue: evalRes.readingLabel,
          createdAt: nowIso,
        };

        if (matchingRule.severity === 'critical') {
          createdTicket = {
            id: `tkt-sim-${Date.now()}`,
            code: `TKT-2026-0${42 + state.tickets.length}`,
            assetId: asset.id,
            assetCode: asset.code,
            assetName: asset.name,
            floorName: `Lantai ${floor?.level ?? 1}`,
            source: 'iot_alert',
            priority: 'critical',
            status: 'open',
            actionType: scenario === 'low_pressure' || scenario === 'weight_leak' ? 'Isi Ulang' : 'Perbaikan Sensor',
            title: `[Auto-IoT] ${matchingRule.name} — ${asset.code}`,
            description: `${evalRes.reason || matchingRule.description}. Dibuat otomatis oleh aturan alert IoT.`,
            vendorName: 'PT Proteksi Api Nusantara',
            estimatedCostIdr: 450000,
            createdAt: nowIso,
            updatedAt: nowIso,
          };
        }
      }
    }

    const nextAssetStatus: AssetStatus =
      nextStatus === 'offline'
        ? 'offline'
        : createdAlert?.severity === 'critical'
          ? 'critical'
          : 'warning';

    const logEntry: MqttLogEntry = {
      id: `log-sim-${Date.now()}`,
      timestamp: nowIso,
      topic: updatedDevice.mqttTopic,
      deviceUid: updatedDevice.deviceUid,
      payload: {
        scenario,
        value: nextValue,
        unit: updatedDevice.unit,
        status: nextStatus,
        battery_pct: updatedDevice.batteryPct,
      },
      direction: 'IN',
    };

    set((s) => ({
      devices: s.devices.map((d) => (d.id === updatedDevice.id ? updatedDevice : d)),
      assets: s.assets.map((a) =>
        a.id === dev.assetId ? { ...a, status: nextAssetStatus } : a
      ),
      alerts: createdAlert ? [createdAlert, ...s.alerts] : s.alerts,
      tickets: createdTicket ? [createdTicket, ...s.tickets] : s.tickets,
      mqttLogs: [logEntry, ...s.mqttLogs].slice(0, 50),
      cameraFocusRequest:
        s.autoFocus3DOnAlert && asset && s.activeModule === 'building3d'
          ? { assetId: asset.id, floorId: asset.floorId, nonce: Date.now() }
          : s.cameraFocusRequest,
      selectedFloorId:
        s.autoFocus3DOnAlert && asset && s.activeModule === 'building3d'
          ? asset.floorId
          : s.selectedFloorId,
    }));

    get().showToast(
      createdAlert
        ? `SIMULASI ALERT: ${createdAlert.ruleName} pada ${createdAlert.assetCode} (${createdAlert.readingValue})`
        : `Simulasi dikirim ke ${targetUid}`,
      createdAlert?.severity === 'critical' ? 'danger' : 'info'
    );
  },

  resetDemoSimulation: () => {
    set({
      assets: INITIAL_ASSETS,
      devices: INITIAL_DEVICES,
      alerts: INITIAL_ALERTS,
      tickets: INITIAL_TICKETS,
      mqttLogs: INITIAL_MQTT_LOGS,
    });
    get().showToast('Data simulasi IoT & alert dikembalikan ke kondisi awal demo.', 'info');
  },

  acknowledgeAlert: (alertId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().alerts.find((a) => a.id === alertId);
    set((s) => ({
      alerts: s.alerts.map((a) =>
        a.id === alertId
          ? {
              ...a,
              state: 'acknowledged',
              acknowledgedBy: actor.name,
              acknowledgedAt: new Date().toISOString(),
            }
          : a
      ),
      auditLogs: [
        makeAudit(actor, 'Konfirmasi Alert', 'Alert', target?.assetCode || alertId, `Alert "${target?.ruleName}" dikonfirmasi.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Alert ${target?.assetCode || ''} telah dikonfirmasi.`, 'success');
  },

  escalateAlert: (alertId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().alerts.find((a) => a.id === alertId);
    set((s) => ({
      alerts: s.alerts.map((a) =>
        a.id === alertId ? { ...a, state: 'escalated', severity: 'critical' } : a
      ),
      auditLogs: [
        makeAudit(actor, 'Eskalasi Alert', 'Alert', target?.assetCode || alertId, 'Alert dieskalasi ke Super Admin & Grup Tanggap Darurat.'),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Alert ${target?.assetCode || ''} dieskalasi ke tim darurat.`, 'danger');
  },

  resolveAlert: (alertId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().alerts.find((a) => a.id === alertId);
    const nowIso = new Date().toISOString();
    set((s) => {
      const nextAlerts = s.alerts.map((a) =>
        a.id === alertId ? { ...a, state: 'resolved' as const, resolvedAt: nowIso } : a
      );
      const nextAssets = s.assets.map((asset) => {
        if (!target || asset.id !== target.assetId) return asset;
        const stillHasCritical = nextAlerts.some(
          (al) => al.assetId === asset.id && al.state !== 'resolved' && al.severity === 'critical'
        );
        const stillHasWarning = nextAlerts.some(
          (al) => al.assetId === asset.id && al.state !== 'resolved' && al.severity === 'warning'
        );
        return {
          ...asset,
          status: computeAssetStatus(asset, {
            hasCriticalAlert: stillHasCritical,
            hasWarningAlert: stillHasWarning,
            nowIso,
          }),
        };
      });
      return {
        alerts: nextAlerts,
        assets: nextAssets,
        auditLogs: [
          makeAudit(actor, 'Selesaikan Alert', 'Alert', target?.assetCode || alertId, 'Alert ditandai selesai.'),
          ...s.auditLogs,
        ],
      };
    });
    get().showToast('Alert ditandai selesai.', 'success');
  },

  addAlertRule: (rule) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const created: AlertRule = { ...rule, id: `rule-${Date.now()}` };
    set((s) => ({
      alertRules: [created, ...s.alertRules],
      auditLogs: [
        makeAudit(actor, 'Tambah Aturan Alert', 'Aturan Alert', created.name, `Ambang ${created.threshold} ${created.unit}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Aturan "${created.name}" berhasil ditambahkan.`, 'success');
  },

  updateAlertRule: (id, patch) => {
    set((s) => ({
      alertRules: s.alertRules.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  },

  deleteAlertRule: (id) => {
    set((s) => ({
      alertRules: s.alertRules.filter((r) => r.id !== id),
    }));
    get().showToast('Aturan alert dihapus.', 'info');
  },

  initOfflineQueue: async () => {
    const pending = await getOfflineInspections();
    set({ pendingOfflineInspections: pending });
  },

  toggleOfflineDemo: async () => {
    const currentlyOffline = get().isOfflineDemo;
    if (!currentlyOffline) {
      set({ isOfflineDemo: true });
      get().showToast('Mode Offline aktif — hasil inspeksi disimpan lokal ke IndexedDB.', 'info');
      return;
    }

    // Kembali Online -> sinkronisasi antrean otomatis!
    const pending = await getOfflineInspections();
    set({ isOfflineDemo: false });

    if (pending.length > 0) {
      for (const rec of pending) {
        const syncedRecord: InspectionRecord = { ...rec, syncedFromOffline: true };
        await applyInspectionToStore(get, set, syncedRecord);
      }
      await clearOfflineInspections();
      set({ pendingOfflineInspections: [] });
      get().showToast(
        `Kembali Online — ${pending.length} inspeksi offline berhasil disinkronkan!`,
        'success'
      );
    } else {
      get().showToast('Mode Online aktif kembali.', 'success');
    }
  },

  submitInspection: async (input) => {
    const record: InspectionRecord = {
      ...input,
      id: `insp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    };

    if (get().isOfflineDemo) {
      await queueOfflineInspection(record);
      const pending = await getOfflineInspections();
      set({ pendingOfflineInspections: pending });
      get().showToast(
        `Tersimpan Offline (${pending.length} Menunggu Sinkron).`,
        'info'
      );
      return { queuedOffline: true };
    }

    await applyInspectionToStore(get, set, record);
    get().showToast(
      record.outcome === 'fail'
        ? `Inspeksi ${record.assetCode} GAGAL — Tiket Perawatan otomatis dibuat.`
        : `Inspeksi ${record.assetCode} berhasil dikirim.`,
      record.outcome === 'fail' ? 'danger' : 'success'
    );
    return { queuedOffline: false };
  },

  approveInspection: (inspectionId) => {
    const actor = getActiveUser(get().users, get().activeRole);
    set((s) => ({
      inspections: s.inspections.map((i) =>
        i.id === inspectionId
          ? { ...i, approvedBy: actor.name, approvedAt: new Date().toISOString() }
          : i
      ),
      auditLogs: [
        makeAudit(actor, 'Persetujuan Inspeksi', 'Inspeksi', inspectionId, 'Inspeksi disetujui oleh admin.'),
        ...s.auditLogs,
      ],
    }));
    get().showToast('Hasil inspeksi telah disetujui.', 'success');
  },

  addSchedule: (sch) => {
    set((s) => ({
      schedules: [{ ...sch, id: `sch-${Date.now()}` }, ...s.schedules],
    }));
    get().showToast('Jadwal inspeksi berulang ditambahkan.', 'success');
  },

  toggleSchedule: (id) => {
    set((s) => ({
      schedules: s.schedules.map((sc) =>
        sc.id === id ? { ...sc, active: !sc.active } : sc
      ),
    }));
  },

  createTicket: (ticketInput) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const nowIso = new Date().toISOString();
    const code = `TKT-2026-0${42 + get().tickets.length}`;
    const created: MaintenanceTicket = {
      ...ticketInput,
      id: `tkt-${Date.now()}`,
      code,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    set((s) => ({
      tickets: [created, ...s.tickets],
      auditLogs: [
        makeAudit(actor, 'Buat Tiket Perawatan', 'Tiket Perawatan', code, created.title),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Tiket perawatan ${code} berhasil dibuat.`, 'success');
  },

  updateTicketStatus: (ticketId, status, patch) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const nowIso = new Date().toISOString();
    const target = get().tickets.find((t) => t.id === ticketId);
    set((s) => {
      const nextTickets = s.tickets.map((t) =>
        t.id === ticketId
          ? {
              ...t,
              ...patch,
              status,
              updatedAt: nowIso,
              completedAt:
                status === 'completed' || status === 'verified'
                  ? t.completedAt || nowIso
                  : t.completedAt,
            }
          : t
      );
      // Jika diverifikasi, pulihkan status aset ke normal bila tidak ada alert open
      const nextAssets =
        status === 'verified' && target
          ? s.assets.map((a) => (a.id === target.assetId ? { ...a, status: 'normal' as const } : a))
          : s.assets;

      return {
        tickets: nextTickets,
        assets: nextAssets,
        auditLogs: [
          makeAudit(actor, 'Perbarui Status Tiket', 'Tiket Perawatan', target?.code || ticketId, `Status diubah menjadi ${status}.`),
          ...s.auditLogs,
        ],
      };
    });
    get().showToast(`Status tiket ${target?.code || ''} diperbarui.`, 'success');
  },

  updateNotificationChannel: (id, patch) => {
    set((s) => ({
      notifications: s.notifications.map((n) => (n.id === id ? { ...n, ...patch } : n)),
    }));
  },

  toggleReportSchedule: (id) => {
    set((s) => ({
      reportSchedules: s.reportSchedules.map((r) =>
        r.id === id ? { ...r, active: !r.active } : r
      ),
    }));
  },

  addUser: (userInput) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const created: UserAccount = {
      ...userInput,
      id: `usr-${Date.now()}`,
      lastActiveAt: new Date().toISOString(),
    };
    set((s) => ({
      users: [created, ...s.users],
      auditLogs: [
        makeAudit(actor, 'Tambah Pengguna', 'Pengguna & RBAC', created.email, `Peran: ${created.role}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast(`Pengguna ${created.name} ditambahkan.`, 'success');
  },

  updateUserRole: (userId, role) => {
    const actor = getActiveUser(get().users, get().activeRole);
    const target = get().users.find((u) => u.id === userId);
    set((s) => ({
      users: s.users.map((u) => (u.id === userId ? { ...u, role } : u)),
      auditLogs: [
        makeAudit(actor, 'Ubah Peran Pengguna', 'Pengguna & RBAC', target?.email || userId, `Peran diubah ke ${role}.`),
        ...s.auditLogs,
      ],
    }));
    get().showToast('Peran pengguna diperbarui.', 'success');
  },

  toggleUserActive: (userId) => {
    set((s) => ({
      users: s.users.map((u) => (u.id === userId ? { ...u, active: !u.active } : u)),
    }));
  },
}));

async function applyInspectionToStore(
  get: () => FireGuardState,
  set: (fn: (s: FireGuardState) => Partial<FireGuardState>) => void,
  record: InspectionRecord
) {
  const state = get();
  const actor = getActiveUser(state.users, state.activeRole);
  const nowIso = new Date().toISOString();
  const nextStatus: AssetStatus =
    record.outcome === 'fail'
      ? 'critical'
      : record.outcome === 'action_needed'
        ? 'warning'
        : 'normal';

  let autoTicket: MaintenanceTicket | null = null;
  if (record.outcome === 'fail') {
    const code = `TKT-2026-0${42 + state.tickets.length}`;
    autoTicket = {
      id: `tkt-insp-${Date.now()}-${Math.random().toString(36).slice(2, 4)}`,
      code,
      assetId: record.assetId,
      assetCode: record.assetCode,
      assetName: record.assetName,
      floorName: record.floorName.split('—')[0].trim(),
      source: 'inspection',
      priority: 'critical',
      status: 'open',
      actionType: 'Servis Berkala',
      title: `[Auto-Inspeksi] Tindak lanjut gagal inspeksi ${record.assetCode}`,
      description: record.notes || 'Hasil inspeksi lapangan menyatakan kondisi gagal.',
      assigneeId: 'usr-3',
      assigneeName: 'Andi Wijaya',
      vendorName: 'PT Proteksi Api Nusantara',
      estimatedCostIdr: 350000,
      beforePhotoUrl: record.photoDataUrl,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
  }

  set((s) => ({
    inspections: [record, ...s.inspections],
    assets: s.assets.map((a) =>
      a.id === record.assetId
        ? {
            ...a,
            status: nextStatus,
            lastInspectionDate: nowIso.slice(0, 10),
            nextInspectionDate: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10),
          }
        : a
    ),
    tickets: autoTicket ? [autoTicket, ...s.tickets] : s.tickets,
    auditLogs: [
      makeAudit(
        actor,
        record.syncedFromOffline ? 'Sinkron Inspeksi Offline' : 'Kirim Inspeksi',
        'Inspeksi',
        record.assetCode,
        `Hasil: ${record.outcome.toUpperCase()}${autoTicket ? ` (Auto-tiket ${autoTicket.code})` : ''}.`
      ),
      ...s.auditLogs,
    ],
  }));
}
