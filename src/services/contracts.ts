import type {
  AlertItem,
  AlertRule,
  Asset,
  Building,
  InspectionRecord,
  IoTDevice,
  MaintenanceTicket,
} from './types';

export type DataMode = 'mock' | 'api';

export function getDataMode(): DataMode {
  const envMode = import.meta.env?.VITE_DATA_MODE;
  return envMode === 'api' ? 'api' : 'mock';
}

export function getApiBaseUrl(): string {
  return import.meta.env?.VITE_API_BASE_URL || 'http://localhost:8000/api/v1';
}

export interface AssetServiceContract {
  list(): Promise<Asset[]>;
  create(asset: Asset): Promise<Asset>;
  update(id: string, patch: Partial<Asset>): Promise<Asset>;
  remove(id: string): Promise<void>;
}

export interface DeviceServiceContract {
  list(): Promise<IoTDevice[]>;
  register(device: IoTDevice): Promise<IoTDevice>;
  updateCalibration(id: string, offset: number, scale: number, baseline: number): Promise<void>;
  revoke(id: string): Promise<void>;
}

export interface AlertServiceContract {
  listAlerts(): Promise<AlertItem[]>;
  listRules(): Promise<AlertRule[]>;
  acknowledge(alertId: string, actorName: string): Promise<void>;
  escalate(alertId: string): Promise<void>;
  resolve(alertId: string): Promise<void>;
}

export interface BuildingServiceContract {
  list(): Promise<Building[]>;
  publishFloorVersion(buildingId: string, floorId: string, notes: string): Promise<void>;
}

export interface InspectionServiceContract {
  list(): Promise<InspectionRecord[]>;
  submit(record: InspectionRecord): Promise<InspectionRecord>;
}

export interface TicketServiceContract {
  list(): Promise<MaintenanceTicket[]>;
  create(ticket: MaintenanceTicket): Promise<MaintenanceTicket>;
  updateStatus(ticketId: string, status: MaintenanceTicket['status']): Promise<void>;
}

/**
 * Factory generik untuk jalur REST API saat beralih dari Mode Demo (Mock) ke Backend Nyata.
 */
export async function apiFetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${getApiBaseUrl()}${path}`, {
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    throw new Error(`API error ${res.status}: ${res.statusText}`);
  }
  return (await res.json()) as T;
}

export type RealtimeEvent =
  | { type: 'telemetry'; deviceId: string; value: number; batteryPct: number; rssiDbm: number; timestamp: string }
  | { type: 'device_offline'; deviceId: string; offlineMinutes: number; timestamp: string }
  | { type: 'alert'; alert: AlertItem };

export interface RealtimeClient {
  connect(onEvent: (ev: RealtimeEvent) => void): void;
  disconnect(): void;
  isConnected(): boolean;
}

export class WebSocketRealtimeClient implements RealtimeClient {
  private ws: WebSocket | null = null;
  private url: string;

  constructor(url = import.meta.env?.VITE_WS_URL || 'ws://localhost:8000/realtime') {
    this.url = url;
  }

  connect(onEvent: (ev: RealtimeEvent) => void): void {
    this.ws = new WebSocket(this.url);
    this.ws.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(String(msg.data)) as RealtimeEvent;
        onEvent(parsed);
      } catch {
        // abaikan payload tidak valid
      }
    };
  }

  disconnect(): void {
    this.ws?.close();
    this.ws = null;
  }

  isConnected(): boolean {
    return this.ws?.readyState === WebSocket.OPEN;
  }
}
