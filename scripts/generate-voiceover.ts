import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export interface SceneScript {
  id: string;
  index: number;
  chapterTitle: string;
  chapterSubtitle: string;
  narration: string;
}

export const PITCH_SCENES: SceneScript[] = [
  {
    id: 'scene-1',
    index: 1,
    chapterTitle: '01 · Dashboard Kepatuhan Eksekutif',
    chapterSubtitle: 'Pemantauan alat keselamatan lintas segmen gedung secara real-time',
    narration:
      'Selamat datang di FireGuard, platform manajemen alat keselamatan gedung berbasis Denah 3D dan sensor IoT real-time. Untuk perkantoran, pabrik, rumah sakit, hingga mal, seluruh APAR, hydrant, dan detektor selalu terpantau siap pakai dan memenuhi audit K3.',
  },
  {
    id: 'scene-2',
    index: 2,
    chapterTitle: '02 · Digital Twin & Denah 3D Interaktif',
    chapterSubtitle: 'Auto-fokus alert kritis, navigasi multi-lantai, Exploded View & 2D',
    narration:
      'Saat tekanan APAR turun di bawah ambang batas, klik Fokus 3D untuk langsung menyorot titik aset yang bermasalah. Tim Anda bisa memutar model multi-lantai, membuka tampilan exploded, hingga beralih ke denah dua dimensi dalam sekejap.',
  },
  {
    id: 'scene-3',
    index: 3,
    chapterTitle: '03 · Sensor IoT & Aturan Alert Otomatis',
    chapterSubtitle: 'Monitoring tekanan, berat, dan bracket 24/7 dengan eskalasi cerdas',
    narration:
      'Sensor IoT tekanan, berat, dan bracket memantau setiap unit dua puluh empat jam penuh. Setiap anomali langsung memicu alert otomatis sesuai aturan histeresis dan eskalasi tanpa menunggu inspeksi manual.',
  },
  {
    id: 'scene-4',
    index: 4,
    chapterTitle: '04 · Mobile PWA Lapangan & Mode Offline',
    chapterSubtitle: 'Scan QR cepat, checklist Permenaker & NFPA, tetap aktif tanpa sinyal',
    narration:
      'Di lapangan, inspektur cukup memindai QR Code lewat aplikasi Mobile FireGuard. Checklist standar Permenaker dan NFPA, foto bukti, serta tanda tangan digital berjalan mulus meski tanpa sinyal internet di basement.',
  },
  {
    id: 'scene-5',
    index: 5,
    chapterTitle: '05 · Laporan Audit 1-Klik & Exium UI',
    chapterSubtitle: 'Ekspor PDF & Excel siap audit serta kustomisasi tema korporat',
    narration:
      'Tiket perbaikan otomatis dan laporan audit PDF maupun Excel tersedia dalam satu klik. Antarmuka Exium Design System juga fleksibel disesuaikan dengan mode gelap dan warna korporat perusahaan Anda.',
  },
  {
    id: 'scene-6',
    index: 6,
    chapterTitle: '06 · Siap Pilot Project di Gedung Anda',
    chapterSubtitle: 'FireGuard — Smart Fire Safety Asset Management 3D & IoT',
    narration:
      'Tingkatkan kepatuhan K3, hilangkan risiko kegagalan audit, dan percepat respons darurat bersama FireGuard. Mari jadwalkan demo langsung dan pilot project di gedung Anda hari ini.',
  },
];

function probeDurationSec(filePath: string): number {
  const out = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ],
    { encoding: 'utf8' }
  ).trim();
  const num = Number.parseFloat(out);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error(`Invalid audio duration for ${filePath}: ${out}`);
  }
  return num;
}

async function synthesizeWithEdgeTts(text: string, outFile: string): Promise<void> {
  const tts = new MsEdgeTTS();
  await tts.setMetadata('id-ID-ArdiNeural', OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3);
  const { audioStream } = tts.toStream(text, { rate: '+12%', pitch: '+0Hz' });
  await new Promise<void>((resolve, reject) => {
    const chunks: Buffer[] = [];
    audioStream.on('data', (chunk: Buffer) => chunks.push(chunk));
    audioStream.on('end', () => {
      fs.writeFileSync(outFile, Buffer.concat(chunks));
      resolve();
    });
    audioStream.on('error', reject);
  });
}

async function synthesizeWithGoogleFallback(text: string, outFile: string): Promise<void> {
  // Split into <= 180 char chunks along sentence boundaries for reliable fallback TTS
  const parts = text
    .split(/(?<=[.!?])\s+/)
    .flatMap((s) => (s.length <= 180 ? [s] : s.split(/(?<=,)\s+/)))
    .filter(Boolean);
  const buffers: Buffer[] = [];
  for (const part of parts) {
    const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=tw-ob&tl=id&q=${encodeURIComponent(part)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0' },
    });
    if (!res.ok) throw new Error(`Fallback TTS HTTP ${res.status}`);
    buffers.push(Buffer.from(await res.arrayBuffer()));
  }
  fs.writeFileSync(outFile, Buffer.concat(buffers));
}

async function main() {
  const outDir = path.resolve('.playwright-cli/pitch-build/audio');
  fs.mkdirSync(outDir, { recursive: true });

  const manifest: Array<SceneScript & { audioFile: string; durationSec: number; paddedDurationSec: number }> = [];
  let totalSec = 0;

  for (const scene of PITCH_SCENES) {
    const rawMp3 = path.join(outDir, `${scene.id}.mp3`);
    let engine = 'edge-neural';
    try {
      await synthesizeWithEdgeTts(scene.narration, rawMp3);
      if (fs.statSync(rawMp3).size < 2000) {
        throw new Error('Empty Edge TTS audio output');
      }
    } catch (err) {
      console.warn(`[TTS] Edge TTS unavailable for ${scene.id}, using Google id-ID fallback:`, (err as Error).message);
      engine = 'google-id-fallback';
      await synthesizeWithGoogleFallback(scene.narration, rawMp3);
    }

    const durationSec = probeDurationSec(rawMp3);
    // Add natural 0.55s breath tail after each chapter (0.9s on final outro)
    const padTail = scene.index === PITCH_SCENES.length ? 1.1 : 0.6;
    const paddedDurationSec = Number((durationSec + padTail).toFixed(2));
    totalSec += paddedDurationSec;

    console.log(
      `[TTS] ${scene.id} (${engine}): ${durationSec.toFixed(2)}s -> clip target ${paddedDurationSec.toFixed(2)}s`
    );
    manifest.push({
      ...scene,
      audioFile: rawMp3,
      durationSec: Number(durationSec.toFixed(2)),
      paddedDurationSec,
    });
  }

  const manifestPath = path.join(outDir, 'manifest.json');
  fs.writeFileSync(
    manifestPath,
    JSON.stringify({ totalDurationSec: Number(totalSec.toFixed(2)), scenes: manifest }, null, 2)
  );
  console.log(`[TTS] All ${manifest.length} chapters synthesized! Total target duration: ${totalSec.toFixed(2)}s`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
