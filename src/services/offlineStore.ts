import type { InspectionRecord } from './types';

const DB_NAME = 'fireguard_offline_db';
const STORE_NAME = 'pending_inspections';
const FALLBACK_KEY = 'fireguard_pending_inspections_v1';

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function queueOfflineInspection(record: InspectionRecord): Promise<void> {
  const db = await openDb();
  if (!db) {
    const existing = readLocalFallback();
    existing.push(record);
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(existing));
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function getOfflineInspections(): Promise<InspectionRecord[]> {
  const db = await openDb();
  if (!db) return readLocalFallback();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as InspectionRecord[]) || []);
    req.onerror = () => resolve(readLocalFallback());
  });
}

export async function clearOfflineInspections(): Promise<void> {
  const db = await openDb();
  if (!db) {
    localStorage.removeItem(FALLBACK_KEY);
    return;
  }
  await new Promise<void>((resolve) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => resolve();
  });
}

function readLocalFallback(): InspectionRecord[] {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? (JSON.parse(raw) as InspectionRecord[]) : [];
  } catch {
    return [];
  }
}
