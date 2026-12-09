export type AppViewMode = 'admin' | 'mobile';

export type AdminModule =
  | 'dashboard'
  | 'building3d'
  | 'assets'
  | 'iot'
  | 'rules'
  | 'inspections'
  | 'tickets'
  | 'reports'
  | 'users';

export type MobileTab = 'home' | 'scan' | 'map' | 'tasks' | 'profile';

export type UserRole =
  | 'super_admin'
  | 'building_admin'
  | 'inspector'
  | 'security'
  | 'auditor';

export interface UserAccount {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  phone: string;
  buildingIds: string[];
  active: boolean;
  lastActiveAt: string;
}

export type AssetType =
  | 'APAR'
  | 'HYDRANT'
  | 'SMOKE_DETECTOR'
  | 'SPRINKLER'
  | 'FIRE_ALARM'
  | 'EMERGENCY_EXIT'
  | 'P3K'
  | 'ASSEMBLY_POINT';

export type AssetStatus = 'normal' | 'warning' | 'critical' | 'offline';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface WallSegment2D {
  id: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  height: number;
  thickness: number;
  hasDoor?: boolean;
}

export interface ZoneArea {
  id: string;
  name: string;
  color: string;
  bounds: { x: number; z: number; width: number; depth: number };
}

export interface FloorModelVersion {
  version: number;
  publishedAt: string;
  publishedBy: string;
  notes: string;
  wallCount: number;
  assetCount: number;
}

export interface Floor {
  id: string;
  buildingId: string;
  level: number;
  name: string;
  elevationY: number;
  width: number;
  depth: number;
  floorColor: string;
  scaleMetersPerUnit: number;
  customGlbUrl?: string;
  customGlbName?: string;
  walls: WallSegment2D[];
  zones: ZoneArea[];
  publishedVersion: number;
  versions: FloorModelVersion[];
}

export interface Building {
  id: string;
  name: string;
  code: string;
  address: string;
  totalAreaSqm: number;
  managerName: string;
  floors: Floor[];
}

export interface AssetDocument {
  id: string;
  name: string;
  type: 'Sertifikat' | 'Manual' | 'Hasil Uji' | 'Foto';
  uploadedAt: string;
  sizeKb: number;
}

export interface Asset {
  id: string;
  code: string;
  name: string;
  type: AssetType;
  brand: string;
  capacity: string;
  mediaType: string;
  purchaseDate: string;
  expiryDate: string;
  nextInspectionDate: string;
  lastInspectionDate: string;
  buildingId: string;
  floorId: string;
  zoneId: string;
  zoneName: string;
  position: Vec3;
  status: AssetStatus;
  iotDeviceId?: string;
  notes?: string;
  documents: AssetDocument[];
}

export type SensorType =
  | 'pressure'
  | 'weight'
  | 'reed_tilt'
  | 'smoke'
  | 'gas'
  | 'temperature';

export type DeviceProtocol = 'MQTT' | 'HTTP';

export interface SensorReading {
  timestamp: string;
  value: number;
  unit: string;
  batteryPct: number;
  rssiDbm: number;
}

export interface IoTDevice {
  id: string;
  deviceUid: string;
  name: string;
  sensorType: SensorType;
  model: string;
  protocol: DeviceProtocol;
  firmware: string;
  assetId: string;
  buildingId: string;
  floorId: string;
  status: 'online' | 'offline' | 'revoked';
  batteryPct: number;
  rssiDbm: number;
  lastSeenAt: string;
  currentValue: number;
  unit: string;
  baselineValue: number;
  calibrationOffset: number;
  calibrationScale: number;
  mqttTopic: string;
  history: SensorReading[];
}

export interface MqttBrokerConfig {
  host: string;
  port: number;
  useTls: boolean;
  orgSlug: string;
  topicPattern: string;
  keepAliveSec: number;
}

export interface MqttLogEntry {
  id: string;
  timestamp: string;
  topic: string;
  deviceUid: string;
  payload: Record<string, unknown>;
  direction: 'IN' | 'OUT';
}

export type AlertSeverity = 'critical' | 'warning' | 'info';
export type AlertState = 'open' | 'acknowledged' | 'escalated' | 'resolved';

export type RuleConditionOperator =
  | 'lt'
  | 'gt'
  | 'drop_percent'
  | 'offline_minutes'
  | 'eq_one';

export interface AlertRule {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  targetAssetType: AssetType | 'ALL';
  sensorType: SensorType;
  operator: RuleConditionOperator;
  threshold: number;
  unit: string;
  severity: AlertSeverity;
  cooldownMinutes: number;
  hysteresis: number;
  escalationMinutes: number;
  recipients: string[];
  quietHoursStart?: string;
  quietHoursEnd?: string;
  lastTriggeredAt?: string;
}

export interface AlertItem {
  id: string;
  ruleId: string;
  ruleName: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  deviceId?: string;
  buildingId: string;
  floorId: string;
  floorName: string;
  zoneName: string;
  severity: AlertSeverity;
  state: AlertState;
  message: string;
  readingValue: string;
  createdAt: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  resolvedAt?: string;
}

export type InspectionOutcome = 'pass' | 'action_needed' | 'fail';

export interface ChecklistItemDef {
  id: string;
  label: string;
  standardRef: string;
  required: boolean;
}

export interface ChecklistTemplate {
  assetType: AssetType;
  title: string;
  standard: string;
  items: ChecklistItemDef[];
}

export interface ChecklistAnswer {
  itemId: string;
  label: string;
  status: 'ok' | 'issue';
  note?: string;
}

export interface InspectionSchedule {
  id: string;
  title: string;
  assetType: AssetType | 'ALL';
  floorId: string | 'ALL';
  frequency: 'Mingguan' | 'Bulanan' | 'Tahunan';
  assigneeId: string;
  assigneeName: string;
  nextDueDate: string;
  active: boolean;
}

export interface InspectionRecord {
  id: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  floorId: string;
  floorName: string;
  inspectorId: string;
  inspectorName: string;
  inspectedAt: string;
  outcome: InspectionOutcome;
  answers: ChecklistAnswer[];
  notes: string;
  photoDataUrl?: string;
  signatureDataUrl?: string;
  gpsCoords?: string;
  approvedBy?: string;
  approvedAt?: string;
  syncedFromOffline?: boolean;
}

export type TicketStatus =
  | 'open'
  | 'assigned'
  | 'in_progress'
  | 'completed'
  | 'verified';

export type TicketActionType = 'Isi Ulang' | 'Ganti Unit' | 'Servis Berkala' | 'Perbaikan Sensor';

export interface MaintenanceTicket {
  id: string;
  code: string;
  assetId: string;
  assetCode: string;
  assetName: string;
  floorName: string;
  source: 'inspection' | 'iot_alert' | 'manual';
  priority: AlertSeverity;
  status: TicketStatus;
  actionType: TicketActionType;
  title: string;
  description: string;
  assigneeId?: string;
  assigneeName?: string;
  vendorName?: string;
  estimatedCostIdr: number;
  beforePhotoUrl?: string;
  afterPhotoUrl?: string;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}

export interface NotificationChannelConfig {
  id: 'in_app' | 'push' | 'email' | 'whatsapp' | 'telegram';
  label: string;
  enabled: boolean;
  target: string;
  minSeverity: AlertSeverity;
  template: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  module: string;
  target: string;
  details: string;
}

export interface ReportSchedule {
  id: string;
  reportType: string;
  frequency: 'Mingguan' | 'Bulanan';
  recipients: string;
  format: 'PDF' | 'Excel';
  active: boolean;
  nextRunAt: string;
}

export interface ProvisionedCredentials {
  clientId: string;
  username: string;
  token: string;
  brokerUrl: string;
  topicTelemetry: string;
  topicStatus: string;
  samplePayload: string;
}
