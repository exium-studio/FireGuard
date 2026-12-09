# PRD: FireGuard (nama kerja)

**Platform Monitoring Alat Penyelamat Gedung dengan Denah 3D dan IoT**

Versi 1.0 · Desember 2026 · Status: Draft

---

## 1. Ringkasan Produk

FireGuard adalah sistem untuk memantau APAR, hydrant, detektor, dan alat penyelamat lain di gedung. Produk terdiri dari dua aplikasi:

- **Admin Web** adalah pusat kendali. **Semua pengaturan teknis ada di sini**: membuat denah 3D, menempatkan aset, mendaftarkan dan menyambungkan perangkat IoT, mengatur aturan alert, dan mengelola pengguna.
- **Aplikasi Mobile** dipakai di lapangan oleh inspektur, teknisi, dan petugas keamanan: scan QR, isi inspeksi, terima alert, lihat denah 3D (hanya baca), dan kerjakan tiket perbaikan.

Prinsip utama: **admin menyiapkan, mobile menjalankan.** Aplikasi mobile tidak punya fitur konfigurasi IoT maupun editor 3D.

## 2. Masalah dan Tujuan

| Masalah | Tujuan |
| --- | --- |
| Inspeksi APAR manual di kertas, sulit diaudit | Inspeksi digital dengan bukti foto, waktu, dan lokasi |
| Sulit tahu posisi dan kondisi aset di gedung besar | Denah 3D interaktif dengan status warna real-time |
| APAR kedaluwarsa atau bocor baru ketahuan saat inspeksi | Alert otomatis dari jadwal dan sensor IoT |
| Pelaporan audit K3 memakan waktu | Laporan PDF/Excel sekali klik |

**Metrik keberhasilan (6 bulan setelah rilis)**

- 95% inspeksi terjadwal selesai tepat waktu
- Waktu rata-rata dari alert sampai tiket ditangani kurang dari 30 menit
- 0 aset kedaluwarsa yang tidak terdeteksi
- Waktu penyusunan laporan audit turun lebih dari 70%

## 3. Pengguna dan Peran

| Peran | Platform | Hak utama |
| --- | --- | --- |
| Super Admin | Web | Semua akses, multi-gedung, pengaturan sistem |
| Admin Gedung | Web | Kelola denah 3D, aset, perangkat IoT, aturan alert, user, laporan |
| Inspektur/Teknisi | Mobile (dan Web terbatas) | Scan QR, inspeksi, kerjakan tiket, lihat denah |
| Petugas Keamanan | Mobile + layar monitor | Pantau alert dan denah, konfirmasi alert |
| Auditor/Viewer | Web | Lihat dan ekspor laporan, hanya baca |

## 4. Ruang Lingkup

**Termasuk:** manajemen gedung dan model 3D, manajemen aset dan QR, inspeksi berkala, tiket perawatan, integrasi IoT via MQTT, alert dan notifikasi, laporan, manajemen pengguna, aplikasi mobile lapangan.

**Tidak termasuk (rilis awal):** pengganti panel alarm kebakaran resmi (FACP), integrasi CCTV, rute evakuasi otomatis, multi-tenant SaaS billing. Sistem ini **melengkapi**, bukan menggantikan, sistem alarm bersertifikasi.

---

## 5. Kebutuhan Fungsional: Admin Web

### 5.1 Dashboard

- Kartu ringkasan: total aset, normal, mendekati jatuh tempo, expired, alert aktif, perangkat offline
- Grafik tren inspeksi dan kepatuhan bulanan
- Daftar alert terbaru dan inspeksi mendatang
- Filter gedung, lantai, zona

### 5.2 Manajemen Gedung dan Denah 3D (semua ada di admin)

**Master data:** gedung, lantai (nama, urutan, elevasi), zona/ruangan.

**Pembuat model 3D** dengan tiga cara input:

1. **Upload GLB/glTF** per gedung atau per lantai (maksimal 50 MB per file, otomatis dikompres Draco)
2. **Ekstrusi dari denah 2D**: upload SVG/PNG/DXF, admin menggambar atau melacak dinding, lalu sistem membuat blok 3D dengan tinggi tetap. Jalur ini untuk MVP.
3. **Impor IFC/BIM** (fase lanjut)

**Fitur editor 3D:**

- Kalibrasi skala (klik dua titik, masukkan jarak nyata dalam meter) dan titik asal per lantai
- Atur elevasi dan urutan lantai, pratinjau exploded view
- Pengaturan transparansi dinding dan warna ruangan
- **Penempatan aset**: pilih jenis aset, klik permukaan model (raycasting), koordinat `x, y, z` tersimpan otomatis
- Drag untuk memindahkan marker, hapus, duplikasi
- Toggle layer per jenis aset, pratinjau status warna
- Versi model (simpan riwayat, rollback), tombol "Publikasikan ke Mobile"
- Tampilan 2D/3D dapat diganti

### 5.3 Manajemen Aset

- CRUD aset: kode unik, jenis (APAR, hydrant, detektor asap, sprinkler, alarm, P3K, titik kumpul, dll.), merek, kapasitas, media pemadam, tanggal beli, tanggal kedaluwarsa, lokasi 3D
- Generate dan cetak **QR Code** (satuan atau massal, PDF siap tempel)
- Riwayat isi ulang, servis, pemindahan, penggantian
- Upload foto dan sertifikat
- Impor massal via CSV/Excel

### 5.4 Manajemen Perangkat IoT (semua ada di admin)

**Registrasi dan koneksi perangkat:**

- Daftarkan perangkat: ID, jenis (sensor tekanan, load cell/berat, reed/tilt, asap, gas, suhu), model, protokol (MQTT/HTTP), firmware
- **Provisioning**: sistem membuat kredensial unik per perangkat (client ID, username, password/token, sertifikat opsional) dan menampilkannya sekali, plus QR konfigurasi untuk dimasukkan ke perangkat
- **Pemetaan**: hubungkan perangkat ke aset tertentu (satu aset bisa punya beberapa sensor)
- **Uji koneksi**: tombol test yang menunggu pesan pertama dan menampilkan hasilnya
- Pengaturan broker MQTT (host, port, TLS) dan pengaturan topik
- Status perangkat: online/offline, baterai, kekuatan sinyal, terakhir terlihat, versi firmware
- Nonaktifkan, ganti, atau cabut kredensial perangkat
- Kalibrasi sensor (offset, faktor skala, baseline berat saat tabung penuh)

**Aturan alert (rule builder):**

- Pilih aset atau jenis aset, sensor, kondisi (kurang dari, lebih dari, turun persen dari baseline, tidak ada data selama X menit), tingkat keparahan, penerima, dan aturan eskalasi
- Template bawaan:
  - Tekanan di bawah batas minimum: **Kritis**
  - Berat turun lebih dari 10% dari baseline: **Kebocoran/Terpakai**
  - Tidak ada data lebih dari 30 menit: **Perangkat Offline**
  - Reed switch terbuka atau tilt: **APAR Berpindah/Diambil**
  - Gas melewati ambang: **Kebocoran Gas**
  - Asap/suhu melewati ambang: **Potensi Kebakaran**
- Jam tenang, cooldown agar alert tidak berulang, dan histeresis

**Monitor dan debug:** log pesan MQTT langsung (live tail), grafik historis per sensor, simulator data untuk demo dan pelatihan.

### 5.5 Inspeksi

- Template checklist per jenis aset (segel, jarum manometer, selang, pin, kondisi fisik, akses tidak terhalang, label)
- Jadwal berulang (mingguan, bulanan, tahunan), penugasan ke inspektur
- Pantau hasil inspeksi, persetujuan, dan inspeksi terlambat

### 5.6 Tiket Perawatan

- Dibuat otomatis dari inspeksi gagal atau alert; dapat dibuat manual
- Alur status: Open → Ditugaskan → Dikerjakan → Selesai → Diverifikasi
- Catat tindakan (isi ulang, ganti, servis), vendor, biaya, foto sebelum/sesudah

### 5.7 Notifikasi

- Kanal: in-app, push mobile, email, WhatsApp gateway, Telegram
- Eskalasi bertingkat jika alert tidak dikonfirmasi dalam X menit
- Pengaturan template pesan dan penerima per peran

### 5.8 Laporan

- Laporan inspeksi, kepatuhan, riwayat servis, aset expired, ketersediaan sensor, ringkasan alert
- Ekspor PDF dan Excel, penjadwalan laporan otomatis ke email
- Checklist mengacu pada Permenaker No. 04/MEN/1980, SNI, dan NFPA 10

### 5.9 Pengguna dan Sistem

- RBAC, audit log (siapa mengubah apa dan kapan), pengaturan organisasi, multi-gedung

---

## 6. Kebutuhan Fungsional: Aplikasi Mobile

Tidak ada konfigurasi IoT dan tidak ada editor 3D di mobile.

| Fitur | Detail |
| --- | --- |
| Login | Email/password, opsional biometrik, sesi aman |
| Beranda | Tugas hari ini, alert aktif, inspeksi terlambat |
| Scan QR | Buka detail aset dan form inspeksi langsung |
| Form inspeksi | Checklist, foto bukti, catatan, tanda tangan digital, timestamp, GPS, status Lulus/Perlu Tindakan/Gagal |
| Mode offline | Data inspeksi tersimpan lokal, sinkron otomatis saat online, penanganan konflik |
| Daftar tugas | Inspeksi terjadwal dan tiket yang ditugaskan |
| Tiket | Terima, kerjakan, unggah foto, tutup tiket |
| Alert | Push notification, daftar alert, tombol Konfirmasi dan Eskalasi |
| Denah 3D (baca saja) | Orbit/zoom, pilih lantai, marker berwarna, ketuk marker untuk detail, "Pandu ke aset ini" (fly-to), fallback 2D untuk perangkat lemah |
| Detail aset | Status, riwayat, nilai sensor terakhir dan grafik singkat |
| Profil | Bahasa, notifikasi, keluar |

**Strategi pengembangan mobile:** tahap awal berupa **PWA responsif** (kamera untuk QR, push web, cache offline) agar cepat dan satu basis kode. Jika perlu akses perangkat lebih dalam, lanjut ke **Flutter atau React Native** memakai API yang sama. Seluruh logika bisnis ada di backend sehingga klien bisa diganti tanpa mengubah sistem.

---

## 7. Spesifikasi Integrasi IoT

**Alur:** `Sensor ESP32 → MQTT (TLS) → Broker → Ingestion Service → Rule Engine → Database + WebSocket → Admin Web / Mobile / Notifikasi`

**Konvensi topik:**

```
fireguard/{org}/{building}/{device_id}/telemetry
fireguard/{org}/{building}/{device_id}/status
fireguard/{org}/{building}/{device_id}/event
fireguard/{org}/{building}/{device_id}/cmd      (opsional: kalibrasi, reboot)
```

**Contoh payload telemetry:**

```json
{
  "ts": "2026-12-08T09:15:00Z",
  "pressure": {"value": 12.4, "unit": "bar"},
  "weight": {"value": 5.82, "unit": "kg"},
  "moved": false,
  "battery": 87,
  "rssi": -61,
  "fw": "1.0.3"
}
```

**Persyaratan:**

- MQTT dengan TLS, kredensial unik per perangkat, ACL per topik
- Interval kirim default 5–15 menit (deep sleep), langsung kirim saat event (APAR berpindah, gas)
- Last Will and Testament untuk deteksi offline
- Validasi dan penolakan payload tidak valid, deduplikasi, penanganan timestamp terlambat
- Retensi data mentah 90 hari, agregat per jam disimpan 2 tahun
- Dukungan HTTP REST sebagai alternatif perangkat sederhana

---

## 8. Arsitektur dan Teknologi

| Lapisan | Pilihan |
| --- | --- |
| Admin Web | React/Next.js, Tailwind, React Three Fiber + drei, Recharts |
| Mobile | PWA (tahap awal), lalu Flutter/React Native bila perlu |
| Backend | NestJS/Node.js atau FastAPI, REST + WebSocket |
| Database | PostgreSQL + TimescaleDB untuk data sensor |
| Broker | EMQX atau Mosquitto |
| Job terjadwal | BullMQ atau Celery |
| Storage | S3/MinIO (model GLB, foto, dokumen) |
| Auth | JWT + refresh token, RBAC |
| Deploy | Docker, Nginx, HTTPS |

**Tabel inti:** organizations, buildings, floors (+model\_url, scale, origin), zones, asset\_types, assets (+pos\_x/y/z, floor\_id, qr\_code, status, expiry\_date), checklist\_templates, inspections, inspection\_items, inspection\_photos, maintenance\_tickets, iot\_devices (+credential\_hash, asset\_id, last\_seen, fw), sensor\_readings (hypertable), alert\_rules, alerts, notifications, users, roles, audit\_logs.

**Endpoint utama (ringkas):**

- `POST /auth/login`, `GET /me`
- `CRUD /buildings`, `/floors`, `POST /floors/{id}/model`, `PUT /floors/{id}/calibration`
- `CRUD /assets`, `PUT /assets/{id}/position`, `GET /assets/{id}/qr`
- `CRUD /devices`, `POST /devices/{id}/provision`, `POST /devices/{id}/test`, `GET /devices/{id}/readings`
- `CRUD /alert-rules`, `GET /alerts`, `POST /alerts/{id}/ack`
- `CRUD /inspections`, `POST /inspections/sync` (batch offline)
- `CRUD /tickets`, `GET /reports/{type}`
- `WS /realtime` (alert, status aset, status perangkat)

---

## 9. Kebutuhan Non-Fungsional

- **Performa:** model 3D dimuat per lantai, di bawah 5–10 MB per gedung setelah kompresi, 30 FPS di HP kelas menengah, alert tampil di denah kurang dari 3 detik setelah pesan diterima
- **Skala:** mulai 500 aset dan 300 perangkat per organisasi, rancang hingga 10.000
- **Keamanan:** TLS di semua jalur, enkripsi kata sandi, RBAC, audit log, kredensial perangkat dapat dicabut, pembatasan laju
- **Ketersediaan:** target 99,5%, backup harian
- **Offline:** inspeksi mobile berjalan penuh tanpa sinyal
- **Aksesibilitas dan bahasa:** Bahasa Indonesia (utama) dan Inggris, tidak mengandalkan warna saja (tambahkan ikon/label status)
- **Kompatibilitas:** Chrome, Edge, Safari, Firefox terbaru; Android 9+ dan iOS 15+

---

## 10. Roadmap

| Fase | Isi | Estimasi |
| --- | --- | --- |
| 1 (MVP) | Login/RBAC, gedung/lantai, model 3D (upload GLB + ekstrusi), penempatan aset, QR, inspeksi, mobile PWA scan dan inspeksi, laporan dasar | 8–12 minggu |
| 2 | Tiket perawatan, jadwal otomatis, notifikasi, mode offline penuh, editor 3D lanjutan | 4–6 minggu |
| 3 | Manajemen IoT (provisioning, MQTT, rule builder), alert real-time di denah, grafik sensor | 6–8 minggu |
| 4 | Emergency mode, rute evakuasi, impor IFC, integrasi panel alarm/CCTV, app native | Opsional |

## 11. Risiko

| Risiko | Mitigasi |
| --- | --- |
| Model 3D gedung belum tersedia | Mulai dari ekstrusi denah 2D; sediakan jasa pemodelan |
| Sinyal Wi-Fi/lapangan lemah | LoRaWAN untuk area luas, mode offline di mobile |
| Alert palsu menyebabkan kelelahan alert | Histeresis, cooldown, kalibrasi, tinjauan ambang berkala |
| Sensor berkala lupa dikalibrasi | Pengingat kalibrasi dan jadwal penggantian baterai |
| Dianggap pengganti alarm resmi | Pernyataan jelas di produk dan kontrak; integrasi lewat modul output panel |

## 12. Kriteria Penerimaan (MVP)

1. Admin dapat membuat gedung, 3 lantai, mengunggah model atau membuat ekstrusi, lalu mengkalibrasi skala.
2. Admin dapat menempatkan minimal 50 aset di model 3D dan posisinya tersimpan akurat.
3. QR yang dicetak membuka form inspeksi yang benar di mobile dalam kurang dari 3 detik.
4. Inspeksi dapat disimpan tanpa internet dan tersinkron otomatis.
5. Status aset di denah berubah warna sesuai hasil inspeksi dan tanggal kedaluwarsa.
6. Laporan kepatuhan dapat diekspor ke PDF dan Excel.
7. (Fase 3) Admin dapat mendaftarkan perangkat, menyambungkannya ke aset, dan alert muncul di denah dalam kurang dari 3 detik setelah ambang terlewati.

---

# Prompt untuk Google AI Studio

**Catatan penting:** Build mode di Google AI Studio terutama menghasilkan **frontend (React)**. Broker MQTT dan backend sungguhan tidak ikut berjalan di sana. Karena itu prompt di bawah memakai **data mock dan simulator IoT** di dalam aplikasi, dengan lapisan data yang dipisah (`services/`) agar nanti mudah diganti ke API dan MQTT asli. Gunakan prompt bertahap, jangan sekaligus, supaya hasilnya stabil.

## Prompt 0: Master (tempel pertama)

```
Buatkan aplikasi web "FireGuard", sistem monitoring alat penyelamat gedung (APAR, hydrant, detektor asap, sprinkler, alarm, P3K, titik kumpul) dengan denah 3D interaktif. Bahasa antarmuka: Bahasa Indonesia.

TEKNOLOGI
- React + TypeScript + Tailwind CSS
- three.js dengan @react-three/fiber dan @react-three/drei untuk 3D
- Recharts untuk grafik, lucide-react untuk ikon, zustand untuk state
- Semua data memakai mock data lokal. Pisahkan akses data di folder services/ (assetService, deviceService, alertService, inspectionService) dan simulator IoT di services/iotSimulator.ts, sehingga nanti bisa diganti API dan MQTT asli tanpa mengubah komponen UI.

DUA MODE TAMPILAN (dengan peralihan peran di header untuk demo)
1) ADMIN (layout desktop, sidebar kiri)
   Menu: Dashboard, Gedung & Denah 3D, Aset, Perangkat IoT, Aturan Alert, Inspeksi, Tiket Perawatan, Laporan, Pengguna.
   SEMUA konfigurasi denah 3D dan koneksi IoT hanya ada di mode Admin.
2) MOBILE (layout ponsel, lebar 390px, navigasi bawah)
   Tab: Beranda, Scan QR, Denah, Tugas, Profil.
   Mobile TIDAK memiliki editor 3D dan TIDAK memiliki pengaturan IoT. Denah 3D di mobile hanya baca.

STATUS ASET dan warna: normal (hijau), mendekati jatuh tempo (kuning), expired/alert (merah), offline (abu-abu). Selalu tambahkan ikon atau label, jangan hanya warna.

DATA AWAL: 1 gedung "Gedung A", 3 lantai, 40 aset campuran, 15 perangkat IoT, beberapa alert aktif, beberapa inspeksi terlambat.

Gaya visual: bersih, profesional, mode terang dengan opsi gelap, aksen merah-oranye untuk keselamatan. Responsif.

Kerjakan bertahap. Pada langkah pertama ini cukup siapkan struktur proyek, routing, state, mock data, layout Admin dan Mobile, serta Dashboard. Jangan membuat fitur lain dulu.
```

## Prompt 1: Denah 3D (Admin dan Mobile)

```
Tambahkan fitur Denah 3D.

ADMIN > Gedung & Denah 3D:
- Daftar gedung dan lantai (tambah, ubah, hapus, urutkan lantai, atur elevasi).
- Pembuat model: (a) upload file .glb/.gltf per lantai, (b) "Buat dari denah 2D": upload gambar denah, admin menggambar dinding dengan klik titik-titik di kanvas 2D, lalu aplikasi mengekstrusi menjadi dinding 3D dengan tinggi yang bisa diatur dan lantai berwarna. Siapkan satu gedung contoh yang dibuat prosedural sehingga aplikasi langsung berjalan tanpa upload.
- Kalibrasi skala: klik dua titik, masukkan jarak nyata dalam meter.
- Viewer 3D: orbit, zoom, pan; pilih lantai tunggal, semua lantai, atau exploded view; dinding bisa transparan; tombol ganti 2D/3D.
- Mode Penempatan Aset: pilih jenis aset, klik permukaan model (raycasting), simpan koordinat x,y,z; marker bisa dipindah dan dihapus; toggle layer per jenis aset.
- Marker 3D berwarna sesuai status, label muncul saat hover, klik membuka panel detail aset di samping, kamera terbang halus (fly-to) ke aset.
- Marker bermasalah berdenyut dengan cincin gelombang dan tetap terlihat menembus dinding (x-ray).

MOBILE > Denah: tampilan baca saja dengan pilihan lantai, ketuk marker untuk detail, tombol "Pandu ke aset" yang melakukan fly-to. Sediakan fallback 2D bila perangkat lemah.

Perhatikan performa: gunakan instancing untuk marker sejenis dan muat model per lantai.
```

## Prompt 2: Aset, QR, dan Inspeksi

```
Tambahkan:

ADMIN > Aset: tabel dengan pencarian dan filter, CRUD aset (kode unik, jenis, merek, kapasitas, tanggal beli, tanggal kedaluwarsa, lokasi, foto), tombol "Cetak QR" (satuan dan massal, tata letak siap cetak), impor CSV, halaman detail dengan tab Riwayat, Sensor, Dokumen.

ADMIN > Inspeksi: template checklist per jenis aset (segel, jarum manometer, selang, pin, kondisi fisik, akses tidak terhalang, label), jadwal berulang (mingguan/bulanan/tahunan), penugasan ke inspektur, daftar hasil dan inspeksi terlambat.

MOBILE > Scan QR: pindai QR memakai kamera (html5-qrcode), sediakan juga input kode manual dan tombol simulasi scan untuk demo. Hasil scan membuka detail aset dan form inspeksi: checklist, ambil/unggah foto, catatan, tanda tangan digital (kanvas), timestamp, GPS, hasil Lulus/Perlu Tindakan/Gagal.

Mode offline: simpan inspeksi ke IndexedDB bila offline, tampilkan lencana "Menunggu sinkron", sinkron otomatis saat online kembali. Sediakan tombol demo untuk mengaktifkan mode offline.

Inspeksi Gagal otomatis membuat Tiket Perawatan dan mengubah status aset di denah.
```

## Prompt 3: Perangkat IoT (Admin) dan Simulator

```
Tambahkan ADMIN > Perangkat IoT dengan seluruh alur koneksi:

1. Daftar perangkat: ID, jenis (sensor tekanan, load cell/berat, reed/tilt, asap, gas, suhu), aset terhubung, status online/offline, baterai, sinyal, terakhir terlihat, versi firmware.
2. Wizard "Daftarkan Perangkat": isi jenis dan model -> hubungkan ke aset (pilih dari daftar atau klik di denah 3D) -> generate kredensial MQTT unik (client ID, username, password) yang ditampilkan SEKALI beserta QR konfigurasi dan contoh payload JSON -> tombol "Uji Koneksi" yang menunggu pesan pertama dan menampilkan hasil.
3. Pengaturan broker: host, port, TLS, pola topik fireguard/{org}/{building}/{device_id}/telemetry|status|event.
4. Kalibrasi sensor: offset, faktor skala, baseline berat saat tabung penuh.
5. Cabut kredensial dan nonaktifkan perangkat.
6. Monitor langsung: log pesan seperti MQTT live tail, grafik historis per sensor (Recharts), indikator baterai dan sinyal.

Tambahkan ADMIN > Aturan Alert dengan rule builder: pilih aset/jenis aset, sensor, kondisi (kurang dari, lebih dari, turun % dari baseline, tidak ada data X menit), tingkat keparahan, penerima, eskalasi, cooldown. Sertakan template: tekanan rendah, kebocoran berat >10%, perangkat offline >30 menit, APAR berpindah, gas, asap/suhu.

Buat services/iotSimulator.ts yang mengirim telemetri palsu tiap beberapa detik dan sesekali memicu kejadian (tekanan turun, APAR diangkat, perangkat offline). Evaluasi aturan alert, ubah status aset, dan dorong ke UI lewat event emitter. Tambahkan panel "Simulator" di admin untuk memicu skenario secara manual saat demo.
```

## Prompt 4: Alert Real-time, Tiket, Notifikasi, Laporan

```
Tambahkan:
- Alert real-time: marker di denah 3D berdenyut, banner alert di atas, kamera bisa otomatis fokus ke titik bahaya (opsi dapat dimatikan), toast notifikasi, daftar alert dengan tombol Konfirmasi dan Eskalasi, jam eskalasi otomatis.
- Tiket Perawatan: alur Open > Ditugaskan > Dikerjakan > Selesai > Diverifikasi, penugasan teknisi, catatan tindakan, biaya, foto sebelum/sesudah. Dibuat otomatis dari alert dan inspeksi gagal.
- Pengaturan notifikasi (simulasi): in-app, push, email, WhatsApp, Telegram, dengan pratinjau template pesan.
- Laporan: inspeksi, kepatuhan, riwayat servis, aset expired, ketersediaan sensor, dengan ekspor PDF dan Excel (jsPDF dan SheetJS).
- Dashboard final: kartu ringkasan, tren kepatuhan, alert terbaru, inspeksi mendatang, filter gedung/lantai/zona.
- Pengguna dan peran: Super Admin, Admin Gedung, Inspektur, Keamanan, Auditor, dengan pembatasan menu sesuai peran.
```

## Prompt 5: Penyiapan Sambungan ke Backend Asli

```
Refaktor lapisan data agar siap disambungkan ke backend sebenarnya:
- Buat antarmuka TypeScript untuk setiap service dan implementasi MockService serta ApiService (fetch ke REST) yang dipilih lewat environment variable.
- Buat klien realtime abstrak (RealtimeClient) dengan implementasi SimulatorClient dan WebSocketClient.
- Dokumentasikan semua endpoint yang dipakai dalam README, termasuk bentuk request/response, sesuai daftar: /auth, /buildings, /floors, /assets, /devices, /alert-rules, /alerts, /inspections, /tickets, /reports, dan WS /realtime.
- Pisahkan konfigurasi (URL API, URL WebSocket) dalam file env.
- Pastikan seluruh aplikasi berjalan sama persis dengan MockService.
```

## Tips memakai prompt

- Tempel **Prompt 0 dulu**, cek hasilnya, lalu lanjut satu prompt per langkah. Jika ada yang rusak, minta perbaikan spesifik, misalnya "perbaiki raycasting penempatan aset di lantai 2".
- Setelah Prompt 3, uji dengan simulator sebelum melanjutkan.
- Untuk backend sungguhan (MQTT, database, notifikasi), gunakan hasil Prompt 5 sebagai dasar, lalu bangun terpisah dengan NestJS/FastAPI, PostgreSQL/TimescaleDB, dan EMQX sesuai bagian 8 dokumen ini.
- Jika model 3D gedung nyata sudah ada, siapkan file GLB dan uji di Prompt 1 lebih dulu sebelum fitur lain.
