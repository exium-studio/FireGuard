import fs from 'node:fs';
import path from 'node:path';
import PptxGenJS from 'pptxgenjs';

// Exium Terang Merah K3 Color Palette (without leading # for PptxGenJS)
const C = {
  canvas: 'F0F0F0',
  surface: 'FFFFFF',
  subtle: 'F7F7F7',
  border: 'DFDFDF',
  borderStrong: 'C8C8C8',
  ink: '171717',
  inkMuted: '4A4A4A',
  inkSubtle: '737373',
  red: 'D92828',
  redDark: 'A61B1B',
  redSoft: 'FEF2F2',
  redBorder: 'FECACA',
  green: '15803D',
  greenSoft: 'F0FDF4',
  amber: 'B45309',
  amberSoft: 'FFFBEB',
  dark: '1A1A1A',
  white: 'FFFFFF',
};

const FONT = 'Calibri';

const CARD_SHADOW: PptxGenJS.ShadowProps = {
  type: 'outer',
  blur: 6,
  offset: 2,
  angle: 90,
  color: '000000',
  opacity: 0.06,
};

const FRAME_SHADOW: PptxGenJS.ShadowProps = {
  type: 'outer',
  blur: 10,
  offset: 3,
  angle: 90,
  color: '000000',
  opacity: 0.12,
};

function addChrome(
  slide: PptxGenJS.Slide,
  slideNum: number,
  eyebrow: string,
  title: string,
  subtitle: string
): void {
  slide.background = { color: C.canvas };

  // Subtle top red accent strip
  slide.addShape('rect', {
    x: 0,
    y: 0,
    w: 13.333,
    h: 0.06,
    fill: { color: C.red },
    line: { color: C.red, width: 0 },
  });

  // Eyebrow label
  slide.addText(eyebrow.toUpperCase(), {
    x: 0.6,
    y: 0.28,
    w: 9.0,
    h: 0.24,
    fontFace: FONT,
    fontSize: 9.5,
    bold: true,
    color: C.red,
    charSpacing: 1.4,
    margin: 0,
  });

  // Slide title
  slide.addText(title, {
    x: 0.6,
    y: 0.52,
    w: 12.1,
    h: 0.48,
    fontFace: FONT,
    fontSize: 23,
    bold: true,
    color: C.ink,
    margin: 0,
  });

  // Subtitle
  slide.addText(subtitle, {
    x: 0.6,
    y: 1.0,
    w: 12.1,
    h: 0.3,
    fontFace: FONT,
    fontSize: 11.5,
    color: C.inkMuted,
    margin: 0,
  });

  // Hairline divider
  slide.addShape('line', {
    x: 0.6,
    y: 1.38,
    w: 12.133,
    h: 0,
    line: { color: C.border, width: 0.75 },
  });

  // Footer
  slide.addText('FireGuard — Smart Fire Safety Asset Management 3D & IoT', {
    x: 0.6,
    y: 7.08,
    w: 8.5,
    h: 0.25,
    fontFace: FONT,
    fontSize: 9,
    color: C.inkSubtle,
    margin: 0,
  });
  slide.addText(`${String(slideNum).padStart(2, '0')} / 12`, {
    x: 11.4,
    y: 7.08,
    w: 1.333,
    h: 0.25,
    fontFace: FONT,
    fontSize: 9.5,
    bold: true,
    color: C.inkMuted,
    align: 'right',
    margin: 0,
  });
}

function addCard(
  slide: PptxGenJS.Slide,
  x: number,
  y: number,
  w: number,
  h: number,
  opts?: { fill?: string; borderColor?: string; radius?: number }
): void {
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h,
    rectRadius: opts?.radius ?? 0.08,
    fill: { color: opts?.fill ?? C.surface },
    line: { color: opts?.borderColor ?? C.border, width: 0.85 },
    shadow: CARD_SHADOW,
  });
}

function addFramedImage(
  slide: PptxGenJS.Slide,
  imgPath: string,
  x: number,
  y: number,
  w: number,
  h: number,
  caption?: string
): void {
  const pad = 0.08;
  const captionH = caption ? 0.3 : 0;
  slide.addShape('roundRect', {
    x,
    y,
    w,
    h: h + captionH,
    rectRadius: 0.08,
    fill: { color: C.surface },
    line: { color: C.borderStrong, width: 0.9 },
    shadow: FRAME_SHADOW,
  });
  slide.addImage({
    path: imgPath,
    x: x + pad,
    y: y + pad,
    w: w - pad * 2,
    h: h - pad * 2,
    sizing: { type: 'contain', w: w - pad * 2, h: h - pad * 2 },
  });
  if (caption) {
    slide.addText(caption, {
      x: x + 0.12,
      y: y + h - 0.02,
      w: w - 0.24,
      h: 0.26,
      fontFace: FONT,
      fontSize: 9,
      italic: true,
      color: C.inkSubtle,
      align: 'center',
      margin: 0,
    });
  }
}

async function main() {
  const shotsDir = path.resolve('.playwright-cli/pitch-build/shots');
  const shot = (name: string) => {
    const p = path.join(shotsDir, name);
    if (!fs.existsSync(p)) throw new Error(`Missing screenshot: ${p}`);
    return p;
  };

  const pptx = new PptxGenJS();
  pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5 in
  pptx.author = 'FireGuard Team';
  pptx.company = 'FireGuard';
  pptx.subject = 'Pitch Deck — Smart Fire Safety Asset Management 3D & IoT';
  pptx.title = 'FireGuard — Pitch Deck Klien (Exium Merah K3)';

  // ===========================================================================
  // SLIDE 1 — COVER EKSEKUTIF
  // ===========================================================================
  {
    const s = pptx.addSlide();
    s.background = { color: C.canvas };

    // Left vertical red accent bar
    s.addShape('rect', {
      x: 0,
      y: 0,
      w: 0.16,
      h: 7.5,
      fill: { color: C.red },
      line: { color: C.red, width: 0 },
    });

    // Brand badge
    s.addShape('roundRect', {
      x: 0.68,
      y: 0.72,
      w: 0.56,
      h: 0.56,
      rectRadius: 0.12,
      fill: { color: C.red },
      line: { color: C.redDark, width: 0.5 },
    });
    s.addText('FG', {
      x: 0.68,
      y: 0.72,
      w: 0.56,
      h: 0.56,
      fontFace: FONT,
      fontSize: 16,
      bold: true,
      color: C.white,
      align: 'center',
      valign: 'middle',
      margin: 0,
    });
    s.addText('FireGuard', {
      x: 1.36,
      y: 0.76,
      w: 3.2,
      h: 0.48,
      fontFace: FONT,
      fontSize: 22,
      bold: true,
      color: C.ink,
      valign: 'middle',
      margin: 0,
    });

    // Eyebrow pill
    s.addShape('roundRect', {
      x: 0.68,
      y: 1.62,
      w: 3.9,
      h: 0.34,
      rectRadius: 0.16,
      fill: { color: C.redSoft },
      line: { color: C.redBorder, width: 0.75 },
    });
    s.addText('SMART FIRE SAFETY ASSET MANAGEMENT', {
      x: 0.68,
      y: 1.62,
      w: 3.9,
      h: 0.34,
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: C.redDark,
      align: 'center',
      valign: 'middle',
      charSpacing: 1,
      margin: 0,
    });

    // Hero headline
    s.addText('Pantau Keselamatan\nGedung Secara 3D\n& IoT Real-Time', {
      x: 0.68,
      y: 2.12,
      w: 5.5,
      h: 2.15,
      fontFace: FONT,
      fontSize: 36,
      bold: true,
      color: C.ink,
      lineSpacingMultiple: 1.08,
      margin: 0,
    });

    // Subtitle
    s.addText(
      'Platform terpadu untuk manajemen APAR, Hydrant, Detektor, dan Sprinkler dengan Digital Twin 3D, sensor IoT 24/7, serta aplikasi Mobile PWA offline-first bagi seluruh segmen gedung.',
      {
        x: 0.68,
        y: 4.38,
        w: 5.25,
        h: 1.1,
        fontFace: FONT,
        fontSize: 12.5,
        color: C.inkMuted,
        lineSpacingMultiple: 1.35,
        margin: 0,
      }
    );

    // 3 Value Pill Chips
    const chips = ['Denah 3D Interaktif', 'Sensor IoT 24/7', 'Siap Audit K3'];
    chips.forEach((txt, idx) => {
      const cx = 0.68 + idx * 1.82;
      s.addShape('roundRect', {
        x: cx,
        y: 5.68,
        w: 1.7,
        h: 0.38,
        rectRadius: 0.1,
        fill: { color: C.surface },
        line: { color: C.borderStrong, width: 0.8 },
      });
      s.addText(txt, {
        x: cx,
        y: 5.68,
        w: 1.7,
        h: 0.38,
        fontFace: FONT,
        fontSize: 9.5,
        bold: true,
        color: C.ink,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });
    });

    // Audience footer text
    s.addText('Perkantoran  ·  Pabrik & Gudang  ·  Rumah Sakit  ·  Hotel & Mal  ·  Fasilitas Publik', {
      x: 0.68,
      y: 6.72,
      w: 6.5,
      h: 0.3,
      fontFace: FONT,
      fontSize: 9.5,
      color: C.inkSubtle,
      margin: 0,
    });

    // Right Hero Live App Frame (exact 1.6:1 ratio: 6.55 x 4.09)
    addFramedImage(
      s,
      shot('01-dashboard-light.png'),
      6.32,
      1.15,
      6.45,
      4.15,
      'Tampilan Asli — Dashboard Kepatuhan FireGuard (Exium Design System)'
    );

    // Floating Accent Stat Card bottom-right
    addCard(s, 6.32, 5.82, 6.45, 1.05, { fill: C.surface, borderColor: C.borderStrong });
    const heroStats = [
      { v: '93,5%', l: 'Rata-rata Kepatuhan K3' },
      { v: '< 1 Mnt', l: 'Respons Alert IoT' },
      { v: '100%', l: 'Siap Mode Offline QR' },
    ];
    heroStats.forEach((st, idx) => {
      const sx = 6.52 + idx * 2.08;
      s.addText(st.v, {
        x: sx,
        y: 5.95,
        w: 1.95,
        h: 0.42,
        fontFace: FONT,
        fontSize: 21,
        bold: true,
        color: C.red,
        margin: 0,
      });
      s.addText(st.l, {
        x: sx,
        y: 6.4,
        w: 1.95,
        h: 0.3,
        fontFace: FONT,
        fontSize: 9.5,
        color: C.inkMuted,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 2 — TANTANGAN KESELAMATAN GEDUNG SAAT INI
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      2,
      '01 · Latar Belakang & Permasalahan',
      'Mengapa Pengelolaan Alat Keselamatan Manual Berisiko Tinggi?',
      'Banyak pengelola gedung masih mengandalkan kartu gantung kertas dan spreadsheet terpisah yang rentan kelalaian.'
    );

    const problems = [
      {
        num: '01',
        tag: 'INSPEKSI LAMBAT',
        title: 'Kartu Gantung Kertas & Spreadsheet Rawan Manipulasi',
        desc: 'Rekapitulasi manual puluhan hingga ratusan APAR dan hydrant memakan waktu berhari-hari, tidak disertai bukti foto/GPS, dan rentan terlewat jadwal inspeksi bulanan.',
        metric: '3–5 Hari',
        metricSub: 'rata-rata rekap laporan audit manual',
      },
      {
        num: '02',
        tag: 'RISIKO KEDALUWARSA',
        title: 'Tekanan Turun & Media Expired Tidak Terdeteksi Dini',
        desc: 'Penurunan tekanan tabung, kebocoran media, atau APAR yang dipindahkan dari bracket sering baru diketahui saat jadwal cek bulan berikutnya—terlambat saat darurat.',
        metric: '24/7 Blindspot',
        metricSub: 'tanpa pemantauan sensor kontinu',
      },
      {
        num: '03',
        tag: 'NAVIGASI DARURAT',
        title: 'Sulit Melacak Lokasi Unit Bermasalah di Gedung Multi-Lantai',
        desc: 'Daftar teks Excel tidak memberi konteks spasial. Teknisi baru atau petugas keamanan kesulitan menemukan titik unit bermasalah di koridor dan ruang utilitas.',
        metric: 'Lambat',
        metricSub: 'saat melokalisasi aset di lapangan',
      },
      {
        num: '04',
        tag: 'KEPATUHAN AUDIT',
        title: 'Temuan Berulang Audit K3, Disnaker & Asuransi Properti',
        desc: 'Bukti inspeksi yang tercecer, tiket perbaikan yang tidak tuntas, dan dokumen kedaluwarsa memicu temuan audit Permenaker 04/1980, NFPA 10, hingga risiko klaim asuransi.',
        metric: 'Tinggi',
        metricSub: 'dampak finansial & reputasi gedung',
      },
    ];

    problems.forEach((p, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 0.6 + col * 6.22;
      const y = 1.62 + row * 2.66;
      const w = 5.92;
      const h = 2.42;

      addCard(s, x, y, w, h);

      // Red pill number
      s.addShape('roundRect', {
        x: x + 0.24,
        y: y + 0.22,
        w: 0.44,
        h: 0.34,
        rectRadius: 0.08,
        fill: { color: C.red },
        line: { color: C.red, width: 0 },
      });
      s.addText(p.num, {
        x: x + 0.24,
        y: y + 0.22,
        w: 0.44,
        h: 0.34,
        fontFace: FONT,
        fontSize: 11,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      s.addText(p.tag, {
        x: x + 0.8,
        y: y + 0.25,
        w: 2.8,
        h: 0.28,
        fontFace: FONT,
        fontSize: 9.5,
        bold: true,
        color: C.red,
        charSpacing: 1,
        margin: 0,
      });

      s.addText(p.title, {
        x: x + 0.24,
        y: y + 0.68,
        w: w - 0.48,
        h: 0.52,
        fontFace: FONT,
        fontSize: 14,
        bold: true,
        color: C.ink,
        margin: 0,
      });

      s.addText(p.desc, {
        x: x + 0.24,
        y: y + 1.24,
        w: 3.7,
        h: 0.98,
        fontFace: FONT,
        fontSize: 10,
        color: C.inkMuted,
        lineSpacingMultiple: 1.28,
        margin: 0,
      });

      // Right metric callout box
      s.addShape('roundRect', {
        x: x + 4.08,
        y: y + 1.24,
        w: 1.62,
        h: 0.94,
        rectRadius: 0.08,
        fill: { color: C.redSoft },
        line: { color: C.redBorder, width: 0.7 },
      });
      s.addText(p.metric, {
        x: x + 4.14,
        y: y + 1.32,
        w: 1.5,
        h: 0.36,
        fontFace: FONT,
        fontSize: 13.5,
        bold: true,
        color: C.redDark,
        align: 'center',
        margin: 0,
      });
      s.addText(p.metricSub, {
        x: x + 4.14,
        y: y + 1.69,
        w: 1.5,
        h: 0.42,
        fontFace: FONT,
        fontSize: 8.5,
        color: C.inkMuted,
        align: 'center',
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 3 — SOLUSI EKOSISTEM TERPADU FIREGUARD
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      3,
      '02 · Solusi Terpadu FireGuard',
      'Satu Platform Terintegrasi: Admin Web 3D, Sensor IoT & Mobile PWA',
      'Menyatukan visibilitas manajemen, deteksi otomatis 24/7, dan eksekusi cepat petugas lapangan dalam satu ekosistem.'
    );

    const pillars = [
      {
        badge: 'PILAR 01',
        title: 'Admin Web & Digital Twin 3D',
        accent: C.red,
        bullets: [
          'Dashboard kepatuhan real-time & tren bulanan',
          'Denah 3D multi-lantai (Tunggal, Exploded, 2D)',
          'Auto-fokus kamera 3D saat terjadi alert kritis',
          'Pembuat 3D otomatis dari denah 2D & impor .GLB',
          'Ekspor laporan audit PDF & Excel 1-klik',
        ],
      },
      {
        badge: 'PILAR 02',
        title: 'Jaringan Sensor IoT 24/7',
        accent: C.ink,
        bullets: [
          'Sensor tekanan APAR/Hydrant, berat & reed/tilt',
          'Detektor asap, gas & suhu ruang utilitas/server',
          'Protokol standar MQTT & HTTP terenkripsi',
          'Mesin aturan alert dengan histeresis & cooldown',
          'Eskalasi otomatis ke tim K3 & manajemen gedung',
        ],
      },
      {
        badge: 'PILAR 03',
        title: 'Mobile PWA Lapangan Offline',
        accent: C.redDark,
        bullets: [
          'Pemindaian QR Code instan pada setiap unit alat',
          'Checklist inspeksi standar Permenaker & NFPA',
          'Lampiran foto kondisi, koordinat & tanda tangan',
          'Bekerja penuh tanpa internet (IndexedDB Sync)',
          'Otomatis buat tiket perbaikan saat gagal inspeksi',
        ],
      },
    ];

    pillars.forEach((pl, idx) => {
      const x = 0.6 + idx * 4.14;
      const y = 1.62;
      const w = 3.86;
      const h = 3.82;

      addCard(s, x, y, w, h);

      // Top bar inside card
      s.addShape('roundRect', {
        x: x + 0.22,
        y: y + 0.22,
        w: 1.05,
        h: 0.3,
        rectRadius: 0.08,
        fill: { color: pl.accent },
        line: { color: pl.accent, width: 0 },
      });
      s.addText(pl.badge, {
        x: x + 0.22,
        y: y + 0.22,
        w: 1.05,
        h: 0.3,
        fontFace: FONT,
        fontSize: 9,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        charSpacing: 1,
        margin: 0,
      });

      s.addText(pl.title, {
        x: x + 0.22,
        y: y + 0.64,
        w: w - 0.44,
        h: 0.5,
        fontFace: FONT,
        fontSize: 15.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });

      s.addShape('line', {
        x: x + 0.22,
        y: y + 1.2,
        w: w - 0.44,
        h: 0,
        line: { color: C.border, width: 0.75 },
      });

      const textRuns = pl.bullets.map((b) => ({
        text: b,
        options: {
          bullet: { code: '2022', color: C.red },
          paraSpaceAfter: 8,
          fontFace: FONT,
          fontSize: 10.5,
          color: C.inkMuted,
        },
      }));
      s.addText(textRuns, {
        x: x + 0.22,
        y: y + 1.34,
        w: w - 0.44,
        h: 2.3,
        valign: 'top',
        margin: 0,
      });
    });

    // Bottom end-to-end flow strip
    addCard(s, 0.6, 5.68, 12.133, 1.15, { fill: C.dark, borderColor: C.dark });
    s.addText('ALUR OPERASIONAL END-TO-END FIREGUARD', {
      x: 0.85,
      y: 5.8,
      w: 5.0,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: 'FCA5A5',
      charSpacing: 1.2,
      margin: 0,
    });

    const flowSteps = [
      '1. Sensor / QR Deteksi Anomali',
      '2. Alert & Fokus Lokasi 3D',
      '3. Tiket & Aksi Teknisi Mobile',
      '4. Verifikasi & Laporan Audit',
    ];
    flowSteps.forEach((step, idx) => {
      const fx = 0.85 + idx * 2.95;
      s.addShape('roundRect', {
        x: fx,
        y: 6.14,
        w: 2.68,
        h: 0.48,
        rectRadius: 0.08,
        fill: { color: idx === 1 ? C.red : '2A2A2A' },
        line: { color: idx === 1 ? C.red : '404040', width: 0.75 },
      });
      s.addText(step, {
        x: fx + 0.08,
        y: 6.14,
        w: 2.52,
        h: 0.48,
        fontFace: FONT,
        fontSize: 10,
        bold: true,
        color: C.white,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });
      if (idx < flowSteps.length - 1) {
        s.addText('→', {
          x: fx + 2.68,
          y: 6.14,
          w: 0.27,
          h: 0.48,
          fontFace: FONT,
          fontSize: 14,
          bold: true,
          color: 'A3A3A3',
          align: 'center',
          valign: 'middle',
          margin: 0,
        });
      }
    });
  }

  // ===========================================================================
  // SLIDE 4 — DASHBOARD KEPATUHAN EKSEKUTIF
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      4,
      '03 · Visibilitas Manajemen',
      'Dashboard Kepatuhan Eksekutif Real-Time',
      'Seluruh status keselamatan gedung, tren kepatuhan bulanan, dan alert kritis tersaji ringkas dalam satu layar.'
    );

    // Left large live screenshot (7.75 x 4.95 -> crisp 1.6:1 desktop)
    addFramedImage(
      s,
      shot('01-dashboard-light.png'),
      0.6,
      1.6,
      7.75,
      4.95,
      'Tampilan Asli — Dashboard FireGuard dengan Banner Alert Kritis & Grafik Kepatuhan'
    );

    // Right 3 highlight cards
    const highlights = [
      {
        title: '6 KPI Kesiapan Seketika',
        desc: 'Pantau Total Aset, Kondisi Normal, Jatuh Tempo (<30 hari), Kritis/Expired, Alert Aktif, hingga Sensor Offline secara instan.',
      },
      {
        title: 'Tren Kepatuhan Permenaker & NFPA',
        desc: 'Grafik tren bulanan membantu manajemen gedung mengevaluasi konsistensi inspeksi serta distribusi 8 jenis alat keselamatan.',
      },
      {
        title: 'Filter Lantai, Zona & Aksi Cepat',
        desc: 'Saring kondisi per lantai atau ruangan spesifik, lalu lompat langsung ke titik aset di Denah 3D dengan satu klik Fokus 3D.',
      },
    ];

    highlights.forEach((hl, idx) => {
      const y = 1.6 + idx * 1.78;
      addCard(s, 8.6, y, 4.13, 1.6);
      s.addShape('rect', {
        x: 8.6,
        y: y + 0.22,
        w: 0.08,
        h: 0.42,
        fill: { color: C.red },
        line: { color: C.red, width: 0 },
      });
      s.addText(hl.title, {
        x: 8.85,
        y: y + 0.2,
        w: 3.7,
        h: 0.36,
        fontFace: FONT,
        fontSize: 13,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(hl.desc, {
        x: 8.85,
        y: y + 0.62,
        w: 3.7,
        h: 0.85,
        fontFace: FONT,
        fontSize: 10,
        color: C.inkMuted,
        lineSpacingMultiple: 1.3,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 5 — DIGITAL TWIN GEDUNG & DENAH 3D INTERAKTIF
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      5,
      '04 · Visualisasi Spasial 3D',
      'Digital Twin Gedung & Denah 3D Multi-Lantai Interaktif',
      'Temukan posisi persis alat keselamatan dalam hitungan detik melalui model 3D gedung yang mudah dikelola tim internal.'
    );

    // Left feature column
    const features3D = [
      {
        title: 'Auto-Fokus Kamera Alert Kritis',
        desc: 'Saat sensor memicu alert, kamera 3D menyorot tepat ke marker aset yang berdenyut merah lengkap dengan status tekanan/berat.',
      },
      {
        title: '4 Mode Tampilan Instan',
        desc: 'Beralih mulus antara mode Lantai Tunggal, Semua Lantai, Exploded View (terpisah vertikal), hingga Denah 2D top-down.',
      },
      {
        title: 'Buat 3D dari Denah 2D & Impor .GLB',
        desc: 'Gambar dinding dari denah 2D untuk ekstrusi 3D otomatis, kalibrasi skala meter, atau unggah model arsitektur .GLB/.GLTF.',
      },
      {
        title: 'Publikasi Versi ke Mobile',
        desc: 'Admin menempatkan/menggeser titik aset di web dan mempublikasikan versi denah terbaru langsung ke aplikasi petugas lapangan.',
      },
    ];

    features3D.forEach((f, idx) => {
      const y = 1.58 + idx * 1.32;
      addCard(s, 0.6, y, 4.45, 1.18);
      s.addText(f.title, {
        x: 0.82,
        y: y + 0.14,
        w: 4.02,
        h: 0.3,
        fontFace: FONT,
        fontSize: 12,
        bold: true,
        color: idx === 0 ? C.red : C.ink,
        margin: 0,
      });
      s.addText(f.desc, {
        x: 0.82,
        y: y + 0.46,
        w: 4.02,
        h: 0.64,
        fontFace: FONT,
        fontSize: 9.5,
        color: C.inkMuted,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
    });

    // Right stacked screenshots: Top main 3D view, bottom inset exploded view
    addFramedImage(
      s,
      shot('02-building-3d.png'),
      5.28,
      1.58,
      7.45,
      3.15,
      'Fokus 3D Lantai 1 — Marker Aset Kritis & Kontrol Dock Frosted-Glass'
    );
    addFramedImage(
      s,
      shot('03-building-3d-exploded.png'),
      5.28,
      5.08,
      7.45,
      1.75,
      'Exploded View Multi-Lantai — Memantau Seluruh Lantai Gedung Secara Bersamaan'
    );
  }

  // ===========================================================================
  // SLIDE 6 — MONITORING SENSOR IOT & MESIN ALERT CERDAS
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      6,
      '05 · Telemetri & Deteksi Dini',
      'Monitoring Sensor IoT 24/7 & Aturan Alert Otomatis',
      'Mencegah kelalaian dengan pemantauan kondisi alat secara kontinu dan notifikasi terarah bebas spam.'
    );

    // Top 2 live screenshots side-by-side
    addFramedImage(
      s,
      shot('04-iot-devices.png'),
      0.6,
      1.58,
      6.0,
      3.55,
      'Daftar Perangkat IoT, Status Baterai, Sinyal RSSI & Broker MQTT'
    );
    addFramedImage(
      s,
      shot('05-alert-rules.png'),
      6.73,
      1.58,
      6.0,
      3.55,
      'Mesin Aturan Alert: Ambang Batas, Histeresis, Cooldown & Eskalasi'
    );

    // Bottom 4 capability cards
    const iotCaps = [
      {
        t: 'Multi-Jenis Sensor',
        d: 'Dukung sensor tekanan bar, load-cell berat, reed/tilt bracket, asap, gas & suhu.',
      },
      {
        t: 'Provisioning Cepat',
        d: 'Wizard pendaftaran MQTT/HTTP dengan token perangkat unik & kalibrasi offset.',
      },
      {
        t: 'Anti False-Alarm',
        d: 'Filter histeresis, jeda cooldown, dan jam tenang mencegah notifikasi berulang.',
      },
      {
        t: 'Eskalasi Otomatis',
        d: 'Alert tak dikonfirmasi otomatis dieskalasi ke Manajer Gedung & Kepala HSE.',
      },
    ];

    iotCaps.forEach((cap, idx) => {
      const x = 0.6 + idx * 3.09;
      addCard(s, x, 5.56, 2.88, 1.32);
      s.addText(cap.t, {
        x: x + 0.18,
        y: 5.7,
        w: 2.52,
        h: 0.3,
        fontFace: FONT,
        fontSize: 11.5,
        bold: true,
        color: C.red,
        margin: 0,
      });
      s.addText(cap.d, {
        x: x + 0.18,
        y: 6.02,
        w: 2.52,
        h: 0.76,
        fontFace: FONT,
        fontSize: 9.5,
        color: C.inkMuted,
        lineSpacingMultiple: 1.25,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 7 — INSPEKSI LAPANGAN MOBILE PWA & MODE OFFLINE
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      7,
      '06 · Operasional Lapangan',
      'Aplikasi Mobile PWA: Inspeksi QR Cepat & Siap Tanpa Sinyal',
      'Dirancang khusus untuk inspektur K3 dan teknisi agar inspeksi lapangan lebih cepat, akurat, dan tetap berjalan di basement.'
    );

    // Left: Two real Mobile Screenshots in authentic 390:844 phone frames
    addFramedImage(
      s,
      shot('09-mobile-home.png'),
      0.68,
      1.6,
      2.46,
      5.05,
      'Beranda Petugas & Alert'
    );
    addFramedImage(
      s,
      shot('10-mobile-scan.png'),
      3.42,
      1.6,
      2.46,
      5.05,
      'Scan QR & Checklist K3'
    );

    // Right: 4 Step Workflow + Offline Highlight Banner
    const mobileSteps = [
      {
        step: '01',
        title: 'Scan QR Code Unit di Lokasi',
        desc: 'Arahkan kamera ponsel ke stiker QR pada APAR/Hydrant untuk langsung memuat riwayat dan formulir inspeksi aset tersebut.',
      },
      {
        step: '02',
        title: 'Checklist Standar Permenaker & NFPA',
        desc: 'Petugas mencentang kondisi fisik, segel pin, tekanan, selang, dan aksesibilitas dalam hitungan detik—tanpa kertas.',
      },
      {
        step: '03',
        title: 'Bukti Foto, GPS & Tanda Tangan Digital',
        desc: 'Setiap inspeksi dilengkapi bukti foto langsung, stempel waktu & lokasi, serta tanda tangan petugas di layar ponsel.',
      },
      {
        step: '04',
        title: 'Offline-First IndexedDB & Auto-Sync',
        desc: 'Saat berada di basement atau area tanpa sinyal, hasil inspeksi tersimpan aman di perangkat dan otomatis tersinkron saat online.',
      },
    ];

    mobileSteps.forEach((ms, idx) => {
      const y = 1.6 + idx * 1.32;
      addCard(s, 6.26, y, 6.47, 1.18);
      s.addShape('roundRect', {
        x: 6.46,
        y: y + 0.24,
        w: 0.46,
        h: 0.46,
        rectRadius: 0.1,
        fill: { color: idx === 3 ? C.amberSoft : C.redSoft },
        line: { color: idx === 3 ? 'FCD34D' : C.redBorder, width: 0.8 },
      });
      s.addText(ms.step, {
        x: 6.46,
        y: y + 0.24,
        w: 0.46,
        h: 0.46,
        fontFace: FONT,
        fontSize: 12,
        bold: true,
        color: idx === 3 ? C.amber : C.redDark,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });
      s.addText(ms.title, {
        x: 7.08,
        y: y + 0.16,
        w: 5.45,
        h: 0.3,
        fontFace: FONT,
        fontSize: 12.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(ms.desc, {
        x: 7.08,
        y: y + 0.48,
        w: 5.45,
        h: 0.62,
        fontFace: FONT,
        fontSize: 9.8,
        color: C.inkMuted,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 8 — MANAJEMEN ASET, TIKET OTOMATIS & LAPORAN AUDIT 1-KLIK
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      8,
      '07 · Tata Kelola & Kepatuhan',
      'Inventaris Aset QR, Tiket Otomatis & Laporan Audit 1-Klik',
      'Memangkas pekerjaan administrasi K3 dengan alur otomatis dari temuan inspeksi hingga laporan siap serah auditor.'
    );

    addFramedImage(
      s,
      shot('06-assets-qr.png'),
      0.6,
      1.58,
      6.0,
      3.55,
      'Manajemen Aset: Filter Lantai/Status, Impor CSV & Cetak Stiker QR Massal'
    );
    addFramedImage(
      s,
      shot('07-reports.png'),
      6.73,
      1.58,
      6.0,
      3.55,
      'Pusat Laporan Kepatuhan: Ekspor PDF & Excel Otomatis + Konfigurasi Kanal Notifikasi'
    );

    const cards = [
      {
        title: 'Inventaris Terpusat & Cetak QR Massal',
        desc: 'Impor ratusan data aset via CSV, kelola tanggal kedaluwarsa media & sertifikat, serta cetak lembar stiker QR siap tempel.',
      },
      {
        title: 'Tiket Perawatan Terhubung ke Inspeksi',
        desc: 'Setiap hasil inspeksi "Gagal" otomatis menerbitkan tiket perawatan prioritas kritis lengkap dengan estimasi biaya & verifikasi foto.',
      },
      {
        title: 'Laporan PDF & Excel Siap Audit',
        desc: 'Unduh laporan kepatuhan bulanan, daftar aset kedaluwarsa, dan rekap perawatan dalam format PDF/Excel dalam satu klik.',
      },
    ];

    cards.forEach((c, idx) => {
      const x = 0.6 + idx * 4.14;
      addCard(s, x, 5.56, 3.86, 1.32);
      s.addText(c.title, {
        x: x + 0.2,
        y: 5.7,
        w: 3.46,
        h: 0.34,
        fontFace: FONT,
        fontSize: 11.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(c.desc, {
        x: x + 0.2,
        y: 6.06,
        w: 3.46,
        h: 0.74,
        fontFace: FONT,
        fontSize: 9.5,
        color: C.inkMuted,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 9 — KEAMANAN, RBAC 5 PERAN & EXIUM DESIGN SYSTEM
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      9,
      '08 · Keamanan & Pengalaman Pengguna',
      'Kontrol Akses 5 Peran (RBAC), Audit Trail & Desain Exium Adaptif',
      'Hak akses terpisah sesuai tugas organisasi dengan antarmuka modern yang dapat menyesuaikan identitas merek klien.'
    );

    // Left screenshot: Exium Dark + Blue Customization
    addFramedImage(
      s,
      shot('08-theme-exium-dark.png'),
      0.6,
      1.6,
      6.45,
      4.15,
      'Kustomisasi Langsung Exium UI: Mode Gelap/Terang, Palet Warna & Radius Sudut'
    );

    // Bottom-left callout under screenshot
    addCard(s, 0.6, 6.12, 6.45, 0.76, { fill: C.redSoft, borderColor: C.redBorder });
    s.addText('Siap White-Label & Identitas Perusahaan', {
      x: 0.82,
      y: 6.2,
      w: 6.0,
      h: 0.26,
      fontFace: FONT,
      fontSize: 11,
      bold: true,
      color: C.redDark,
      margin: 0,
    });
    s.addText('Palet aksen, mode terang/gelap, dan bahasa dapat disesuaikan agar selaras dengan standar visual korporat klien.', {
      x: 0.82,
      y: 6.47,
      w: 6.0,
      h: 0.3,
      fontFace: FONT,
      fontSize: 9.5,
      color: C.inkMuted,
      margin: 0,
    });

    // Right RBAC Matrix Table
    addCard(s, 7.28, 1.6, 5.45, 5.28);
    s.addText('Matriks Hak Akses 5 Peran (RBAC)', {
      x: 7.52,
      y: 1.8,
      w: 4.95,
      h: 0.34,
      fontFace: FONT,
      fontSize: 13.5,
      bold: true,
      color: C.ink,
      margin: 0,
    });

    const rbacRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Peran', options: { bold: true, color: C.white, fill: { color: C.dark }, fontSize: 10 } },
        { text: 'Cakupan Akses Utama', options: { bold: true, color: C.white, fill: { color: C.dark }, fontSize: 10 } },
      ],
      [
        { text: 'Super Admin', options: { bold: true, color: C.redDark, fontSize: 9.5 } },
        { text: 'Akses penuh seluruh gedung, 3D, IoT, RBAC & Audit Log', options: { color: C.inkMuted, fontSize: 9.5 } },
      ],
      [
        { text: 'Admin Gedung', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Kelola denah 3D, aset, perangkat IoT, aturan alert & tiket', options: { color: C.inkMuted, fontSize: 9.5 } },
      ],
      [
        { text: 'Inspektur K3', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Inspeksi lapangan QR, checklist, foto bukti & tindak lanjut tiket', options: { color: C.inkMuted, fontSize: 9.5 } },
      ],
      [
        { text: 'Petugas Keamanan', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Pantau dashboard, denah 3D read-only & respons alert cepat', options: { color: C.inkMuted, fontSize: 9.5 } },
      ],
      [
        { text: 'Auditor Kepatuhan', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Akses read-only penuh riwayat inspeksi & ekspor laporan audit', options: { color: C.inkMuted, fontSize: 9.5 } },
      ],
    ];

    s.addTable(rbacRows, {
      x: 7.52,
      y: 2.26,
      w: 4.97,
      colW: [1.55, 3.42],
      border: { type: 'solid', pt: 0.6, color: C.border },
      fill: { color: C.surface },
      fontFace: FONT,
      margin: [0.08, 0.1, 0.08, 0.1],
      rowH: [0.42, 0.72, 0.72, 0.72, 0.72, 0.72],
      valign: 'middle',
    });

    s.addText('Setiap aksi penting (konfirmasi alert, perubahan 3D, persetujuan inspeksi) tercatat otomatis di Audit Trail.', {
      x: 7.52,
      y: 6.32,
      w: 4.97,
      h: 0.44,
      fontFace: FONT,
      fontSize: 9.5,
      italic: true,
      color: C.inkSubtle,
      margin: 0,
    });
  }

  // ===========================================================================
  // SLIDE 10 — ARSITEKTUR ENTERPRISE & SIAP DEPLOY
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      10,
      '09 · Arsitektur & Infrastruktur',
      'Arsitektur Full-Stack Modern — Siap Cloud, Dokploy & On-Premise',
      'Terkemas penuh dalam Docker Compose berstandar produksi sehingga cepat dipasang di server milik klien maupun cloud.'
    );

    // Architecture Diagram Box
    addCard(s, 0.6, 1.6, 12.133, 3.62, { fill: C.surface });
    s.addText('TOPOLOGI LAYANAN PRODUKSI FIREGUARD (DOCKER COMPOSE)', {
      x: 0.85,
      y: 1.76,
      w: 8.0,
      h: 0.25,
      fontFace: FONT,
      fontSize: 9.5,
      bold: true,
      color: C.red,
      charSpacing: 1.1,
      margin: 0,
    });

    // Layer 1: Edge / Frontend
    addCard(s, 0.85, 2.18, 2.75, 2.74, { fill: C.redSoft, borderColor: C.redBorder });
    s.addText('KLIEN & GATEWAY', {
      x: 1.0,
      y: 2.34,
      w: 2.45,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: C.redDark,
      margin: 0,
    });
    s.addText('Frontend Web & PWA\nNginx Proxy (:3400)', {
      x: 1.0,
      y: 2.66,
      w: 2.45,
      h: 0.65,
      fontFace: FONT,
      fontSize: 13,
      bold: true,
      color: C.ink,
      margin: 0,
    });
    s.addText('• Admin Web + 3D Three.js\n• Mobile PWA Offline-First\n• Reverse Proxy /api & /mqtt\n• HTTPS Otomatis (Traefik)', {
      x: 1.0,
      y: 3.42,
      w: 2.45,
      h: 1.35,
      fontFace: FONT,
      fontSize: 9.5,
      color: C.inkMuted,
      lineSpacingMultiple: 1.35,
      margin: 0,
    });

    // Arrow 1 -> 2
    s.addText('→', {
      x: 3.62,
      y: 3.22,
      w: 0.42,
      h: 0.5,
      fontFace: FONT,
      fontSize: 22,
      bold: true,
      color: C.red,
      align: 'center',
      margin: 0,
    });

    // Layer 2: Backend API + SSE
    addCard(s, 4.06, 2.18, 3.0, 2.74, { fill: C.subtle, borderColor: C.borderStrong });
    s.addText('APPLICATION CORE', {
      x: 4.22,
      y: 2.34,
      w: 2.68,
      h: 0.24,
      fontFace: FONT,
      fontSize: 9,
      bold: true,
      color: C.inkSubtle,
      margin: 0,
    });
    s.addText('Backend API & SSE\nNode Express (:3401)', {
      x: 4.22,
      y: 2.66,
      w: 2.68,
      h: 0.65,
      fontFace: FONT,
      fontSize: 13,
      bold: true,
      color: C.ink,
      margin: 0,
    });
    s.addText('• REST API Aset, Inspeksi & Tiket\n• Real-Time SSE Alert Stream\n• Evaluator Aturan & Histeresis\n• Bearer Token & CORS Allowlist\n• Container Non-Root Aman', {
      x: 4.22,
      y: 3.42,
      w: 2.68,
      h: 1.4,
      fontFace: FONT,
      fontSize: 9.5,
      color: C.inkMuted,
      lineSpacingMultiple: 1.32,
      margin: 0,
    });

    // Arrow 2 -> 3
    s.addText('→', {
      x: 7.08,
      y: 3.22,
      w: 0.42,
      h: 0.5,
      fontFace: FONT,
      fontSize: 22,
      bold: true,
      color: C.red,
      align: 'center',
      margin: 0,
    });

    // Layer 3: 4 Data & Messaging Services (2x2 grid)
    const dataSvcs = [
      { n: 'PostgreSQL 16 + TimescaleDB', d: 'Data relasional aset + time-series telemetri sensor' },
      { n: 'Eclipse Mosquitto MQTT', d: 'Broker IoT TCP 1883 & WS 9001 terautentikasi' },
      { n: 'Redis 7 Cache & Pub/Sub', d: 'Cooldown alert cepat, sesi & antrean event' },
      { n: 'S3 Object Storage (MinIO)', d: 'Simpan model 3D .GLB, foto inspeksi & PDF' },
    ];
    dataSvcs.forEach((ds, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const dx = 7.52 + col * 2.52;
      const dy = 2.18 + row * 1.43;
      addCard(s, dx, dy, 2.38, 1.3, { fill: C.surface, borderColor: C.borderStrong });
      s.addText(ds.n, {
        x: dx + 0.14,
        y: dy + 0.16,
        w: 2.1,
        h: 0.44,
        fontFace: FONT,
        fontSize: 10.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(ds.d, {
        x: dx + 0.14,
        y: dy + 0.64,
        w: 2.1,
        h: 0.56,
        fontFace: FONT,
        fontSize: 8.8,
        color: C.inkMuted,
        lineSpacingMultiple: 1.2,
        margin: 0,
      });
    });

    // Bottom 3 enterprise pillars
    const infraPoints = [
      {
        t: 'Deploy 1-Klik di Dokploy / Server Internal',
        d: 'Seluruh 6 layanan + inisialisasi database & bucket berjalan otomatis lewat satu berkas Docker Compose.',
      },
      {
        t: 'Kepemilikan Data Penuh (On-Premise Ready)',
        d: 'Cocok untuk industri dan rumah sakit dengan kebijakan privasi ketat—data dapat disimpan di server klien sendiri.',
      },
      {
        t: 'Keamanan Produksi Bawaan',
        d: 'Kredensial dikelola via Environment Variable, broker MQTT tanpa akses anonim, dan autentikasi API berbasis token.',
      },
    ];
    infraPoints.forEach((ip, idx) => {
      const x = 0.6 + idx * 4.14;
      addCard(s, x, 5.48, 3.86, 1.38);
      s.addText(ip.t, {
        x: x + 0.2,
        y: 5.62,
        w: 3.46,
        h: 0.36,
        fontFace: FONT,
        fontSize: 11.5,
        bold: true,
        color: C.redDark,
        margin: 0,
      });
      s.addText(ip.d, {
        x: x + 0.2,
        y: 6.02,
        w: 3.46,
        h: 0.72,
        fontFace: FONT,
        fontSize: 9.5,
        color: C.inkMuted,
        lineSpacingMultiple: 1.24,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 11 — PENERAPAN LINTAS SEGMEN GEDUNG & DAMPAK ROI
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      11,
      '10 · Relevansi Lintas Industri & Dampak Bisnis',
      'Dirancang Fleksibel untuk Semua Segmen Gedung dengan ROI Terukur',
      'Satu standar keselamatan modern yang langsung beradaptasi pada kebutuhan operasional berbagai tipe fasilitas.'
    );

    // Left table: 5 Building Segments
    addCard(s, 0.6, 1.6, 8.15, 5.26);
    const segRows: PptxGenJS.TableRow[] = [
      [
        { text: 'Segmen Gedung', options: { bold: true, color: C.white, fill: { color: C.dark }, fontSize: 10 } },
        { text: 'Tantangan Utama', options: { bold: true, color: C.white, fill: { color: C.dark }, fontSize: 10 } },
        { text: 'Nilai Utama FireGuard', options: { bold: true, color: C.white, fill: { color: C.dark }, fontSize: 10 } },
      ],
      [
        { text: 'Perkantoran & Komersial', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Ratusan unit tersebar di banyak lantai & tenant', options: { color: C.inkMuted, fontSize: 9.5 } },
        { text: 'Denah 3D multi-lantai + laporan kepatuhan bulanan instan', options: { color: C.ink, fontSize: 9.5 } },
      ],
      [
        { text: 'Pabrik & Gudang Industri', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Area luas berisiko tinggi & audit K3/ISO ketat', options: { color: C.inkMuted, fontSize: 9.5 } },
        { text: 'Sensor IoT 24/7 (tekanan/gas/suhu) + eskalasi cepat', options: { color: C.ink, fontSize: 9.5 } },
      ],
      [
        { text: 'Rumah Sakit & Kesehatan', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Tuntutan akreditasi KARS & zero downtime keselamatan', options: { color: C.inkMuted, fontSize: 9.5 } },
        { text: 'Bukti foto/GPS/tanda tangan terarsip & zero missed expiry', options: { color: C.ink, fontSize: 9.5 } },
      ],
      [
        { text: 'Hotel & Pusat Belanja', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Area basement/parkir tanpa sinyal & mobilitas tinggi', options: { color: C.inkMuted, fontSize: 9.5 } },
        { text: 'Mobile PWA Offline-First + panduan rute aset ke teknisi', options: { color: C.ink, fontSize: 9.5 } },
      ],
      [
        { text: 'Kampus & Fasilitas Publik', options: { bold: true, color: C.ink, fontSize: 9.5 } },
        { text: 'Banyak gedung terpisah & pergantian petugas rutin', options: { color: C.inkMuted, fontSize: 9.5 } },
        { text: 'Antarmuka intuitif Exium UI + kontrol peran RBAC 5 level', options: { color: C.ink, fontSize: 9.5 } },
      ],
    ];

    s.addTable(segRows, {
      x: 0.8,
      y: 1.82,
      w: 7.75,
      colW: [2.1, 2.7, 2.95],
      border: { type: 'solid', pt: 0.6, color: C.border },
      fill: { color: C.surface },
      fontFace: FONT,
      margin: [0.08, 0.1, 0.08, 0.1],
      rowH: [0.46, 0.86, 0.86, 0.86, 0.86, 0.86],
      valign: 'middle',
    });

    // Right 3 ROI Impact Cards
    const rois = [
      {
        val: '70%',
        label: 'Lebih Hemat Waktu Inspeksi',
        desc: 'Scan QR + rekap otomatis menggantikan pencatatan manual dan input Excel berulang.',
        color: C.red,
      },
      {
        val: '0 Unit',
        label: 'Terlewat Kedaluwarsa',
        desc: 'Pengingat otomatis H-30 dan status visual warna memastikan isi ulang dilakukan tepat waktu.',
        color: C.green,
      },
      {
        val: '< 1 Mnt',
        label: 'Lokalisasi Alert Kritis',
        desc: 'Auto-fokus 3D memangkas waktu pencarian titik aset bermasalah bagi tim keamanan & teknisi.',
        color: C.ink,
      },
    ];

    rois.forEach((r, idx) => {
      const y = 1.6 + idx * 1.8;
      addCard(s, 9.0, y, 3.73, 1.64);
      s.addText(r.val, {
        x: 9.24,
        y: y + 0.16,
        w: 3.25,
        h: 0.48,
        fontFace: FONT,
        fontSize: 28,
        bold: true,
        color: r.color,
        margin: 0,
      });
      s.addText(r.label, {
        x: 9.24,
        y: y + 0.68,
        w: 3.25,
        h: 0.28,
        fontFace: FONT,
        fontSize: 11.5,
        bold: true,
        color: C.ink,
        margin: 0,
      });
      s.addText(r.desc, {
        x: 9.24,
        y: y + 0.98,
        w: 3.25,
        h: 0.56,
        fontFace: FONT,
        fontSize: 9.2,
        color: C.inkMuted,
        lineSpacingMultiple: 1.22,
        margin: 0,
      });
    });
  }

  // ===========================================================================
  // SLIDE 12 — PETA JALAN IMPLEMENTASI 4 MINGGU & AJAKAN PILOT PROJECT
  // ===========================================================================
  {
    const s = pptx.addSlide();
    addChrome(
      s,
      12,
      '11 · Langkah Berikutnya',
      'Peta Jalan Implementasi 4 Minggu Menuju Gedung Siap Audit',
      'Mulai dari pilot project 1 gedung tanpa mengganggu operasional harian, lalu skalakan ke seluruh portofolio properti.'
    );

    const weeks = [
      {
        w: 'MINGGU 1',
        title: 'Survei & Pemetaan 3D',
        items: ['Audit inventaris aset eksisting', 'Konversi denah 2D ke model 3D', 'Setup server Cloud / Dokploy'],
      },
      {
        w: 'MINGGU 2',
        title: 'Tagging QR & Sensor IoT',
        items: ['Impor massal & cetak stiker QR', 'Pemasangan sensor IoT prioritas', 'Kalibrasi ambang batas alert'],
      },
      {
        w: 'MINGGU 3',
        title: 'Pelatihan Tim & Uji Coba',
        items: ['Training Admin, K3 & Keamanan', 'Simulasi inspeksi QR & offline', 'Uji skenario eskalasi darurat'],
      },
      {
        w: 'MINGGU 4',
        title: 'Go-Live & Evaluasi Audit',
        items: ['Operasional penuh real-time', 'Terbitkan laporan audit perdana', 'Review KPI & rencana ekspansi'],
      },
    ];

    weeks.forEach((wk, idx) => {
      const x = 0.6 + idx * 3.09;
      addCard(s, x, 1.62, 2.88, 2.72);
      s.addShape('roundRect', {
        x: x + 0.2,
        y: 1.82,
        w: 1.12,
        h: 0.3,
        rectRadius: 0.08,
        fill: { color: idx === 3 ? C.red : C.redSoft },
        line: { color: idx === 3 ? C.red : C.redBorder, width: 0.75 },
      });
      s.addText(wk.w, {
        x: x + 0.2,
        y: 1.82,
        w: 1.12,
        h: 0.3,
        fontFace: FONT,
        fontSize: 9,
        bold: true,
        color: idx === 3 ? C.white : C.redDark,
        align: 'center',
        valign: 'middle',
        margin: 0,
      });

      s.addText(wk.title, {
        x: x + 0.2,
        y: 2.24,
        w: 2.48,
        h: 0.42,
        fontFace: FONT,
        fontSize: 13,
        bold: true,
        color: C.ink,
        margin: 0,
      });

      const runs = wk.items.map((it) => ({
        text: it,
        options: {
          bullet: { code: '2022', color: C.red },
          paraSpaceAfter: 6,
          fontFace: FONT,
          fontSize: 9.8,
          color: C.inkMuted,
        },
      }));
      s.addText(runs, {
        x: x + 0.2,
        y: 2.76,
        w: 2.48,
        h: 1.42,
        valign: 'top',
        margin: 0,
      });
    });

    // Executive CTA Banner
    addCard(s, 0.6, 4.62, 12.133, 2.22, { fill: C.red, borderColor: C.redDark });
    s.addText('SIAP MENINGKATKAN KEPATUHAN K3 & KESELAMATAN GEDUNG ANDA?', {
      x: 0.95,
      y: 4.86,
      w: 7.8,
      h: 0.28,
      fontFace: FONT,
      fontSize: 10,
      bold: true,
      color: 'FECACA',
      charSpacing: 1.2,
      margin: 0,
    });
    s.addText('Jadwalkan Demo Langsung & Pilot Project FireGuard', {
      x: 0.95,
      y: 5.18,
      w: 8.2,
      h: 0.56,
      fontFace: FONT,
      fontSize: 24,
      bold: true,
      color: C.white,
      margin: 0,
    });
    s.addText(
      'Tim kami siap membantu pemetaan 1 lantai percontohan secara langsung dengan data gedung Anda — termasuk uji coba sensor IoT, aplikasi Mobile QR, dan simulasi laporan audit.',
      {
        x: 0.95,
        y: 5.78,
        w: 7.8,
        h: 0.8,
        fontFace: FONT,
        fontSize: 11,
        color: 'FEE2E2',
        lineSpacingMultiple: 1.3,
        margin: 0,
      }
    );

    // Editable Contact Card on right inside CTA banner
    addCard(s, 9.1, 4.88, 3.35, 1.7, { fill: C.white, borderColor: C.white });
    s.addText('Hubungi Tim Kami', {
      x: 9.3,
      y: 5.04,
      w: 2.95,
      h: 0.3,
      fontFace: FONT,
      fontSize: 12.5,
      bold: true,
      color: C.ink,
      margin: 0,
    });
    s.addText(
      'Email: sales@fireguard.id\nWhatsApp: +62 812-0000-0000\nDemo Live: fireguard.domain-anda.com',
      {
        x: 9.3,
        y: 5.42,
        w: 2.95,
        h: 0.98,
        fontFace: FONT,
        fontSize: 10,
        color: C.inkMuted,
        lineSpacingMultiple: 1.45,
        margin: 0,
      }
    );
  }

  // Save to BOTH deliverable locations
  const artifactDir = path.resolve('.aistudio/artifacts/computer_use');
  const publicPitchDir = path.resolve('public/pitch');
  fs.mkdirSync(artifactDir, { recursive: true });
  fs.mkdirSync(publicPitchDir, { recursive: true });

  const artifactPptx = path.join(artifactDir, 'FireGuard_Pitch_Deck_Exium.pptx');
  const publicPptx = path.join(publicPitchDir, 'FireGuard_Pitch_Deck_Exium.pptx');

  await pptx.writeFile({ fileName: artifactPptx });
  fs.copyFileSync(artifactPptx, publicPptx);

  const stat = fs.statSync(artifactPptx);
  console.log(
    `[PPTX] Generated 12-slide Exium Light Merah K3 pitch deck: ${artifactPptx} (${(stat.size / 1024 / 1024).toFixed(2)} MB)`
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
