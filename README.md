# FireGuard — Smart Fire Safety Asset Management (3D Floorplan & IoT)

Aplikasi demo fungsional **FireGuard** dalam Bahasa Indonesia yang mencakup dua antarmuka terpisah sesuai PRD:
1. **Admin Web**: Dashboard kepatuhan K3, Editor & Viewer Denah 3D Interaktif (Three.js), Inventaris 40 Aset + Cetak QR + Impor CSV, Konfigurasi Perangkat IoT & Broker MQTT + Simulator 6 Skenario, Mesin Aturan Alert, Inspeksi K3, Tiket Perawatan, Laporan PDF/Excel, dan RBAC 5 Peran + Audit Log.
2. **Aplikasi Mobile (PWA Lapangan)**: Beranda tugas & alert, Scan QR + Form Inspeksi Digital + Kanvas Tanda Tangan + Antrean Offline IndexedDB, Denah 3D/2D Baca-Saja (tanpa editor 3D & tanpa konfigurasi IoT), Tugas Teknisi, dan Profil.

---

## Mode Demo vs Backend Nyata

Konfigurasi lingkungan diatur melalui `.env`:
- `VITE_DATA_MODE=mock` (bawaan Mode Demo lokal) atau `api`
- `VITE_API_BASE_URL=http://localhost:8000/api/v1`
- `VITE_WS_URL=ws://localhost:8000/realtime`

---

## Kontrak Endpoint Backend (Siap Integrasi)

### 1. Autentikasi & RBAC
- `POST /api/v1/auth/login` — Autentikasi JWT & profil peran (`super_admin`, `building_admin`, `inspector`, `security`, `auditor`)
- `GET /api/v1/users` | `POST /api/v1/users` | `PATCH /api/v1/users/:id/role`
- `GET /api/v1/audit-logs`

### 2. Gedung & Denah 3D
- `GET /api/v1/buildings`
- `POST /api/v1/buildings/:buildingId/floors`
- `PATCH /api/v1/buildings/:buildingId/floors/:floorId` (ekstrusi dinding 2D→3D, kalibrasi skala, warna lantai)
- `POST /api/v1/buildings/:buildingId/floors/:floorId/model-glb` (unggah `.glb`/`.gltf`)
- `POST /api/v1/buildings/:buildingId/floors/:floorId/publish` (publikasi versi ke Mobile)

### 3. Aset Keselamatan
- `GET /api/v1/assets` | `POST /api/v1/assets` | `PATCH /api/v1/assets/:id` | `DELETE /api/v1/assets/:id`
- `POST /api/v1/assets/import-csv`

### 4. Perangkat IoT & Broker MQTT
- `GET /api/v1/devices` | `POST /api/v1/devices/provision` (menerbitkan kredensial MQTT unik sekali tampil)
- `PATCH /api/v1/devices/:id/calibration`
- `POST /api/v1/devices/:id/revoke`
- `PUT /api/v1/mqtt/broker-config`
- Pola Topik MQTT: `fireguard/{org}/{building}/{device_id}/{telemetry|status|event|cmd}`

### 5. Aturan Alert & Operasional
- `GET /api/v1/alert-rules` | `POST /api/v1/alert-rules` | `PATCH /api/v1/alert-rules/:id`
- `GET /api/v1/alerts` | `POST /api/v1/alerts/:id/acknowledge` | `POST /api/v1/alerts/:id/escalate` | `POST /api/v1/alerts/:id/resolve`

### 6. Inspeksi, Tiket Perawatan & Laporan
- `GET /api/v1/inspections` | `POST /api/v1/inspections` (mendukung sinkronisasi batch offline IndexedDB)
- `POST /api/v1/inspections/:id/approve`
- `GET /api/v1/tickets` | `POST /api/v1/tickets` | `PATCH /api/v1/tickets/:id/status`
- `GET /api/v1/reports/export?type=compliance&format=pdf|xlsx`

### 7. WebSocket Real-Time
- `WS /realtime` — Mengirim event `{ type: "telemetry" | "device_offline" | "alert", ... }` ke `WebSocketRealtimeClient` di `src/services/contracts.ts`.
