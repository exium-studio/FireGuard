import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

interface ManifestScene {
  id: string;
  index: number;
  chapterTitle: string;
  audioFile: string;
  durationSec: number;
  paddedDurationSec: number;
}

interface AudioManifest {
  totalDurationSec: number;
  scenes: ManifestScene[];
}

function probeDuration(filePath: string): number {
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
  const n = Number.parseFloat(out);
  return Number.isFinite(n) && n > 0 ? n : 10;
}

function runFfmpeg(args: string[]): void {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args], { stdio: 'inherit' });
}

function main() {
  const buildDir = path.resolve('.playwright-cli/pitch-build');
  const manifestPath = path.join(buildDir, 'audio/manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as AudioManifest;

  const segDir = path.join(buildDir, 'segments');
  const frameDir = path.join(buildDir, 'frames');
  fs.mkdirSync(segDir, { recursive: true });
  fs.mkdirSync(frameDir, { recursive: true });

  const segmentPaths: string[] = [];

  for (const scene of manifest.scenes) {
    const rawVideo = path.join(buildDir, 'video', `${scene.id}.webm`);
    if (!fs.existsSync(rawVideo)) {
      throw new Error(`Missing recorded clip: ${rawVideo}`);
    }

    const vidDur = probeDuration(rawVideo);
    const targetDur = scene.paddedDurationSec;
    const segOut = path.join(segDir, `${scene.id}.mp4`);

    // Smoothly align video duration to narration target duration:
    // If recorded clip is slightly longer/shorter, gently scale PTS within [0.85, 1.25],
    // and pad/trim cleanly so audio & video match to the millisecond.
    const ratio = targetDur / vidDur;
    const clampedPts = Math.max(0.85, Math.min(1.25, ratio));

    const vFilters = [
      `setpts=${clampedPts.toFixed(4)}*PTS`,
      'fps=30',
      'scale=1280:720:force_original_aspect_ratio=decrease,pad=1280:720:(ow-iw)/2:(oh-ih)/2:color=#e8e8e8',
      `tpad=stop_mode=clone:stop_duration=4`,
      `trim=duration=${targetDur.toFixed(2)}`,
      'setpts=PTS-STARTPTS',
    ];

    if (scene.index === 1) {
      vFilters.push('fade=t=in:st=0:d=0.45');
    }
    if (scene.index === manifest.scenes.length) {
      const fadeOutStart = Math.max(0, targetDur - 0.6);
      vFilters.push(`fade=t=out:st=${fadeOutStart.toFixed(2)}:d=0.55`);
    }

    const aFilter = [
      'aresample=48000',
      'aformat=channel_layouts=stereo',
      'adelay=200|200',
      'loudnorm=I=-16:TP=-1.5:LRA=11',
      `apad=whole_dur=${targetDur.toFixed(2)}`,
      `atrim=duration=${targetDur.toFixed(2)}`,
    ].join(',');

    runFfmpeg([
      '-i',
      rawVideo,
      '-i',
      scene.audioFile,
      '-filter_complex',
      `[0:v]${vFilters.join(',')}[v];[1:a]${aFilter}[a]`,
      '-map',
      '[v]',
      '-map',
      '[a]',
      '-c:v',
      'libx264',
      '-profile:v',
      'high',
      '-level',
      '4.1',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '20',
      '-preset',
      'medium',
      '-c:a',
      'aac',
      '-b:a',
      '160k',
      '-ar',
      '48000',
      '-ac',
      '2',
      '-shortest',
      segOut,
    ]);

    // Extract mid-scene keyframe for visual verification
    const mid = (targetDur * 0.48).toFixed(2);
    runFfmpeg([
      '-ss',
      mid,
      '-i',
      segOut,
      '-frames:v',
      '1',
      path.join(frameDir, `${scene.id}.png`),
    ]);

    console.log(
      `[Master] ${scene.id}: rawVid=${vidDur.toFixed(2)}s -> synced=${probeDuration(segOut).toFixed(2)}s (target=${targetDur.toFixed(2)}s)`
    );
    segmentPaths.push(segOut);
  }

  // Concatenate all 6 mastered segments cleanly
  const concatList = path.join(segDir, 'concat.txt');
  fs.writeFileSync(
    concatList,
    segmentPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n')
  );

  const masterOut = path.join(buildDir, 'FireGuard_Demo_Pitch_ID.mp4');
  runFfmpeg([
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    concatList,
    '-c',
    'copy',
    '-movflags',
    '+faststart',
    masterOut,
  ]);

  // Build 3x2 visual verification contact sheet
  const contactSheet = path.join(buildDir, 'video-contact-sheet.png');
  runFfmpeg([
    '-i',
    path.join(frameDir, 'scene-1.png'),
    '-i',
    path.join(frameDir, 'scene-2.png'),
    '-i',
    path.join(frameDir, 'scene-3.png'),
    '-i',
    path.join(frameDir, 'scene-4.png'),
    '-i',
    path.join(frameDir, 'scene-5.png'),
    '-i',
    path.join(frameDir, 'scene-6.png'),
    '-filter_complex',
    '[0:v]scale=480:270[v0];[1:v]scale=480:270[v1];[2:v]scale=480:270[v2];[3:v]scale=480:270[v3];[4:v]scale=480:270[v4];[5:v]scale=480:270[v5];[v0][v1][v2]hstack=inputs=3[top];[v3][v4][v5]hstack=inputs=3[bot];[top][bot]vstack=inputs=2[out]',
    '-map',
    '[out]',
    contactSheet,
  ]);

  // Publish final MP4 deliverable to both artifacts/computer_use and public/pitch
  const artifactDir = path.resolve('.aistudio/artifacts/computer_use');
  const publicPitchDir = path.resolve('public/pitch');
  fs.mkdirSync(artifactDir, { recursive: true });
  fs.mkdirSync(publicPitchDir, { recursive: true });

  const artifactMp4 = path.join(artifactDir, 'FireGuard_Demo_Pitch_ID.mp4');
  const publicMp4 = path.join(publicPitchDir, 'FireGuard_Demo_Pitch_ID.mp4');
  fs.copyFileSync(masterOut, artifactMp4);
  fs.copyFileSync(masterOut, publicMp4);

  const info = execFileSync(
    'ffprobe',
    [
      '-v',
      'error',
      '-show_entries',
      'format=duration,size:stream=codec_name,codec_type,width,height,sample_rate,channels',
      '-of',
      'json',
      artifactMp4,
    ],
    { encoding: 'utf8' }
  );
  console.log('[Master] Final MP4 ready:', artifactMp4);
  console.log(info);
}

main();
