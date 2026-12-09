import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { useFireGuardStore } from './store/useFireGuardStore';
import {
  applyExiumThemeToDocument,
  useExiumThemeStore,
} from './design-system/exiumTokens';
import { AdminLayout } from './components/admin/AdminLayout';
import { MobileAppShell } from './components/mobile/MobileAppShell';

export default function App() {
  const {
    viewMode,
    darkMode,
    autoTelemetryEnabled,
    runTelemetryTick,
    initOfflineQueue,
    toastMessage,
    clearToast,
  } = useFireGuardStore();

  const { paletteId, radiusLabel } = useExiumThemeStore();

  // Sinkronisasi token Exium Design System (palet warna, radius, dark mode)
  useEffect(() => {
    applyExiumThemeToDocument(paletteId, radiusLabel, darkMode);
  }, [paletteId, radiusLabel, darkMode]);

  // Muat antrean offline IndexedDB saat aplikasi dibuka
  useEffect(() => {
    void initOfflineQueue();
  }, [initOfflineQueue]);

  // Simulator telemetri berkala (setiap 5 detik saat diaktifkan)
  useEffect(() => {
    if (!autoTelemetryEnabled) return;
    const timer = window.setInterval(() => {
      runTelemetryTick();
    }, 5000);
    return () => window.clearInterval(timer);
  }, [autoTelemetryEnabled, runTelemetryTick]);

  // Auto-dismiss toast notifications
  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => clearToast(), 4500);
    return () => window.clearTimeout(t);
  }, [toastMessage, clearToast]);

  return (
    <>
      {viewMode === 'admin' ? <AdminLayout /> : <MobileAppShell />}

      {/* Global Feedback Toast (Exium Surface / Glass) */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed ${
            viewMode === 'mobile'
              ? 'bottom-20 right-4 left-4 sm:left-auto sm:right-5 md:bottom-5'
              : 'bottom-5 right-5'
          } z-[60] max-w-sm px-4 py-3 exium-animate-dialog border text-xs font-medium flex items-center gap-3 no-print ${
            toastMessage.tone === 'danger'
              ? 'bg-[#c31313] text-white border-[#951313]'
              : toastMessage.tone === 'success'
                ? 'bg-[#166534] text-white border-[#14532d]'
                : 'bg-[#1b1b1b] text-[#f1f1f1] border-[#2e2e2e]'
          }`}
          style={{
            borderRadius: 'var(--exium-radius-component)',
            boxShadow: 'var(--exium-shadow-lg)',
          }}
        >
          <span className="leading-snug">{toastMessage.text}</span>
          <button
            type="button"
            onClick={clearToast}
            aria-label="Tutup notifikasi"
            className="p-1 rounded hover:bg-white/15 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
