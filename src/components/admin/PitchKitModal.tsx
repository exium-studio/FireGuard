import React, { useRef } from 'react';
import { Download, FileSpreadsheet, Play, Presentation, Volume2, X } from 'lucide-react';

interface PitchKitModalProps {
  open: boolean;
  onClose: () => void;
}

const VIDEO_CHAPTERS = [
  { label: '01 · Dashboard Eksekutif', timeSec: 0, timeLabel: '0:00' },
  { label: '02 · Digital Twin 3D', timeSec: 15.96, timeLabel: '0:16' },
  { label: '03 · Sensor IoT & Alert', timeSec: 28.78, timeLabel: '0:29' },
  { label: '04 · Mobile PWA & Offline', timeSec: 40.78, timeLabel: '0:41' },
  { label: '05 · Audit 1-Klik & Exium UI', timeSec: 53.48, timeLabel: '0:53' },
  { label: '06 · Penutup & Pilot Project', timeSec: 64.64, timeLabel: '1:05' },
];

export const PitchKitModal: React.FC<PitchKitModalProps> = ({ open, onClose }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  if (!open) return null;

  const jumpToChapter = (sec: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = sec;
    void el.play().catch(() => {
      // Ignore autoplay restriction if triggered programmatically
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pitch-kit-title"
    >
      <div
        className="w-full max-w-4xl bg-[var(--exium-bg-body)] border border-[var(--exium-border)] shadow-2xl overflow-hidden exium-animate-dialog max-h-[92vh] flex flex-col"
        style={{ borderRadius: 'var(--exium-radius-container)' }}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-[var(--exium-border)] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 exium-btn-solid flex items-center justify-center shrink-0">
              <Presentation className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2
                id="pitch-kit-title"
                className="font-display text-base font-bold text-[var(--exium-fg)] truncate"
              >
                Pitch Kit Klien FireGuard
              </h2>
              <p className="text-xs text-[var(--exium-fg-subtle)] truncate">
                Video Demo Ber-Suara (Bahasa Indonesia · 76 dtk) &amp; Presentasi PowerPoint 12 Slide
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Pitch Kit"
            className="p-1.5 border border-[var(--exium-border)] text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)] transition-colors"
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Video Player */}
          <div
            className="bg-black overflow-hidden border border-[var(--exium-border)]"
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            <video
              ref={videoRef}
              controls
              playsInline
              preload="metadata"
              poster="/pitch/poster.png"
              className="w-full aspect-video block bg-black"
              src="/pitch/FireGuard_Demo_Pitch_ID.mp4"
            >
              Browser Anda tidak mendukung pemutar video HTML5.
            </video>
          </div>

          {/* Interactive Chapter Jump Bar */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--exium-fg-subtle)] flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5" />
                Navigasi Bab Video Narasi (ID-ID Neural)
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[var(--exium-fg-subtle)]">
                1280×720 · H.264 + AAC
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {VIDEO_CHAPTERS.map((ch) => (
                <button
                  key={ch.label}
                  type="button"
                  onClick={() => jumpToChapter(ch.timeSec)}
                  className="px-2.5 py-2 text-left border border-[var(--exium-border)] bg-[var(--exium-bg-subtle)] hover:bg-[var(--exium-an0)] transition-colors flex items-center justify-between gap-2"
                  style={{ borderRadius: 'var(--exium-radius-component)' }}
                >
                  <span className="text-[11px] font-medium text-[var(--exium-fg)] truncate flex items-center gap-1.5">
                    <Play className="w-3 h-3 shrink-0" style={{ color: 'var(--exium-accent-solid)' }} />
                    <span className="truncate">{ch.label}</span>
                  </span>
                  <span className="text-[10px] font-mono tabular-nums text-[var(--exium-fg-subtle)] shrink-0">
                    {ch.timeLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Download Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <a
              href="/pitch/FireGuard_Demo_Pitch_ID.mp4"
              download="FireGuard_Demo_Pitch_ID.mp4"
              className="exium-btn-solid px-4 py-3 flex items-center justify-between gap-3 text-xs font-semibold"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Download className="w-4 h-4 shrink-0" />
                <div className="min-w-0">
                  <div className="truncate">Unduh Video Demo Ber-Suara (.MP4)</div>
                  <div className="text-[10px] opacity-85 font-normal truncate">
                    76 detik · Narasi Bahasa Indonesia · Siap WhatsApp &amp; Zoom
                  </div>
                </div>
              </div>
            </a>

            <a
              href="/pitch/FireGuard_Pitch_Deck_Exium.pptx"
              download="FireGuard_Pitch_Deck_Exium.pptx"
              className="px-4 py-3 border border-[var(--exium-border-strong)] bg-[var(--exium-bg-subtle)] hover:bg-[var(--exium-an0)] text-[var(--exium-fg)] flex items-center justify-between gap-3 text-xs font-semibold transition-colors"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileSpreadsheet
                  className="w-4 h-4 shrink-0"
                  style={{ color: 'var(--exium-accent-solid)' }}
                />
                <div className="min-w-0">
                  <div className="truncate">Unduh Pitch Deck PowerPoint (.PPTX)</div>
                  <div className="text-[10px] text-[var(--exium-fg-subtle)] font-normal truncate">
                    12 Slide 16:9 · Gaya Exium Merah K3 · Editable penuh
                  </div>
                </div>
              </div>
              <Download className="w-4 h-4 shrink-0 text-[var(--exium-fg-subtle)]" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
