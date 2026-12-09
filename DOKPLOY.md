# Panduan Deploy FireGuard ke Dokploy

Stack `docker-compose.yml` ini dirancang khusus agar langsung siap dijalankan di **Dokploy** (Docker Compose + Traefik HTTPS otomatis) dan mencakup seluruh komponen:

1. **`frontend`** — Aplikasi Web Admin + PWA Mobile (Vite build + Nginx reverse proxy untuk `/api`, SSE `/api/v1/events/stream`, dan MQTT WebSocket `/mqtt`).
2. **`backend`** — Server API Express + SSE Real-Time Engine + Evaluator Aturan Alert (`server.ts`, non-root container).
3. **`postgres`** — PostgreSQL 16 + TimescaleDB dengan skema awal otomatis (`docker/postgres/init.sql`).
4. **`redis`** — Redis 7 dengan autentikasi password & persistensi AOF.
5. **`mosquitto`** — Broker MQTT Eclipse Mosquitto 2 (TCP `1883` + WebSocket `9001`, autentikasi otomatis dari environment variable).
6. **`minio` + `minio-init`** — Penyimpanan objek S3-compatible untuk model 3D `.glb`, foto inspeksi, dan laporan PDF, lengkap dengan pembuatan bucket otomatis.

---

## Langkah Deploy di Dokploy

1. **Buat Layanan Compose**
   - Di dashboard Dokploy, pilih proyek Anda lalu klik **Create Service -> Compose**.
   - Pilih provider **Git** dan arahkan ke repository ini, dengan **Compose Path**: `./docker-compose.yml`.

2. **Isi Environment Variables**
   - Buka tab **Environment** di Dokploy.
   - Salin isi `.env.example`, lalu isi seluruh password kuat untuk:
     - `APP_URL` (contoh: `https://fireguard.perusahaan.co.id`)
     - `POSTGRES_PASSWORD`
     - `REDIS_PASSWORD`
     - `MQTT_PASSWORD`
     - `MINIO_ROOT_PASSWORD`
     - `API_AUTH_TOKEN` (opsional, direkomendasikan untuk mengamankan endpoint tulis backend)

3. **Konfigurasi Domain & HTTPS (Traefik)**
   - Buka tab **Domains** di Dokploy, lalu tambahkan domain utama:
     - **Service Name**: `frontend`
     - **Container Port**: `3400`
     - **HTTPS**: Aktifkan (Let's Encrypt)
   - *(Opsional)* Jika ingin mempublikasikan endpoint backend di subdomain terpisah (mis. `api.domain-anda.com`):
     - **Service Name**: `backend`
     - **Container Port**: `3401`
     - **HTTPS**: Aktifkan
   - *(Opsional)* Untuk membuka konsol web MinIO di subdomain terpisah:
     - **Service Name**: `minio`
     - **Container Port**: `9001`
     - **HTTPS**: Aktifkan

4. **Deploy & Verifikasi**
   - Klik **Deploy**.
   - Setelah seluruh kontainer berstatus *healthy*, verifikasi melalui:
     - `https://domain-anda.com/` atau `http://<IP-SERVER>:3400` — Aplikasi FireGuard (Admin Web + Mode Mobile).
     - `https://domain-anda.com/api/v1/health` atau `http://<IP-SERVER>:3401/api/v1/health` — Status kesehatan backend dan integrasi layanan.

---

## Uji Coba Lokal (Tanpa Dokploy)

Jika ingin menguji di mesin lokal, buat network eksternal sekali lalu jalankan Compose (frontend di port `3400`, backend di port `3401`):

```bash
docker network create dokploy-network || true
cp .env.example .env
# Isi password di file .env
docker compose up -d --build
```

- Frontend Web + Mobile PWA: `http://localhost:3400`
- Backend REST API + SSE: `http://localhost:3401/api/v1/health`
