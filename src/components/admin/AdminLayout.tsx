import React, { useState } from 'react';
import {
  AlertTriangle,
  BellRing,
  Building2,
  ClipboardCheck,
  Cpu,
  FileBarChart,
  Flame,
  LayoutDashboard,
  Menu,
  Moon,
  Package,
  Palette,
  Presentation,
  Smartphone,
  Sun,
  Users,
  Wrench,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import {
  EXIUM_COLOR_PALETTES,
  EXIUM_ROUNDED_PRESETS,
  useExiumThemeStore,
} from '../../design-system/exiumTokens';
import type { AdminModule, UserRole } from '../../services/types';
import { canAccessModule, ROLE_LABELS } from '../../utils/fireguardRules';
import { DashboardView } from './DashboardView';
import { Building3DView } from './Building3DView';
import { AssetsView } from './AssetsView';
import { IoTDevicesView } from './IoTDevicesView';
import { AlertRulesView } from './AlertRulesView';
import { InspectionsView, TicketsView } from './InspectionsTicketsView';
import { ReportsView, UsersAuditView } from './ReportsUsersView';
import { PitchKitModal } from './PitchKitModal';

const NAV_ITEMS: {
  id: AdminModule;
  label: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'building3d', label: 'Gedung & Denah 3D', icon: Building2 },
  { id: 'assets', label: 'Aset', icon: Package },
  { id: 'iot', label: 'Perangkat IoT', icon: Cpu },
  { id: 'rules', label: 'Aturan Alert', icon: BellRing },
  { id: 'inspections', label: 'Inspeksi', icon: ClipboardCheck },
  { id: 'tickets', label: 'Tiket Perawatan', icon: Wrench },
  { id: 'reports', label: 'Laporan & Notifikasi', icon: FileBarChart },
  { id: 'users', label: 'Pengguna & Audit', icon: Users },
];

export const AdminLayout: React.FC = () => {
  const {
    activeModule,
    setActiveModule,
    activeRole,
    setActiveRole,
    darkMode,
    toggleDarkMode,
    setViewMode,
    alerts,
    acknowledgeAlert,
    focusAssetIn3D,
  } = useFireGuardStore();

  const { paletteId, radiusLabel, setPaletteId, setRadiusLabel } = useExiumThemeStore();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [themeDrawerOpen, setThemeDrawerOpen] = useState(false);
  const [pitchKitOpen, setPitchKitOpen] = useState(false);

  const criticalOpenAlerts = alerts.filter(
    (a) => a.state === 'open' && a.severity === 'critical'
  );
  const topCritical = criticalOpenAlerts[0];

  const activeNavMeta = NAV_ITEMS.find((n) => n.id === activeModule) || NAV_ITEMS[0];

  const renderContent = () => {
    switch (activeModule) {
      case 'dashboard':
        return <DashboardView />;
      case 'building3d':
        return <Building3DView />;
      case 'assets':
        return <AssetsView />;
      case 'iot':
        return <IoTDevicesView />;
      case 'rules':
        return <AlertRulesView />;
      case 'inspections':
        return <InspectionsView />;
      case 'tickets':
        return <TicketsView />;
      case 'reports':
        return <ReportsView />;
      case 'users':
        return <UsersAuditView />;
    }
  };

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[var(--exium-bg-body)] border-r border-[var(--exium-border)]">
      {/* Brand Zone (56px Exium headerH) */}
      <div className="h-14 px-5 flex items-center gap-2.5 border-b border-[var(--exium-border)] shrink-0">
        <div className="w-8 h-8 exium-btn-solid flex items-center justify-center shrink-0">
          <Flame className="w-4 h-4" />
        </div>
        <span className="font-display text-base font-bold tracking-tight text-[var(--exium-fg)] whitespace-nowrap">
          FireGuard
        </span>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Menu utama admin" className="flex-1 overflow-y-auto p-3 space-y-1">
        {NAV_ITEMS.map((item) => {
          const allowed = canAccessModule(activeRole, item.id);
          if (!allowed) return null;
          const Icon = item.icon;
          const isActive = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setActiveModule(item.id);
                setMobileMenuOpen(false);
              }}
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'exium-btn-solid font-semibold'
                  : 'text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] hover:text-[var(--exium-fg)]'
              }`}
              style={!isActive ? { borderRadius: 'var(--exium-radius-component)' } : undefined}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Workspace Controls: RBAC Demo Switcher & Exium Theme Controls */}
      <div className="p-3.5 border-t border-[var(--exium-border)] space-y-2.5 text-xs">
        <div>
          <label
            htmlFor="admin-role-select"
            className="block text-[11px] font-medium text-[var(--exium-fg-subtle)] mb-1"
          >
            Simulasi Peran (Demo RBAC)
          </label>
          <select
            id="admin-role-select"
            value={activeRole}
            onChange={(e) => setActiveRole(e.target.value as UserRole)}
            className="w-full px-2.5 py-1.5 exium-input text-xs font-medium"
          >
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        {/* Collapsible Exium Theme Customizer */}
        {themeDrawerOpen && (
          <div
            className="p-2.5 bg-[var(--exium-bg-subtle)] border border-[var(--exium-border)] space-y-2.5"
            style={{ borderRadius: 'var(--exium-radius-component)' }}
          >
            <div>
              <div className="text-[11px] font-medium text-[var(--exium-fg-subtle)] mb-1.5">
                Palet Aksen Exium
              </div>
              <div className="flex items-center gap-1.5">
                {EXIUM_COLOR_PALETTES.map((p) => {
                  const selected = paletteId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      aria-label={`Pilih palet ${p.label}`}
                      title={p.label}
                      onClick={() => setPaletteId(p.id)}
                      className={`w-6 h-6 rounded-full border border-black/15 dark:border-white/25 transition-transform ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-[var(--exium-fg)] dark:ring-offset-[#232323] scale-105'
                          : 'opacity-85 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: p.solid }}
                    />
                  );
                })}
              </div>
            </div>

            <div>
              <div className="text-[11px] font-medium text-[var(--exium-fg-subtle)] mb-1.5">
                Radius Sudut Exium
              </div>
              <div className="grid grid-cols-4 gap-1">
                {EXIUM_ROUNDED_PRESETS.map((preset) => {
                  const selected = radiusLabel === preset.label;
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setRadiusLabel(preset.label)}
                      className={`py-1 text-[11px] font-semibold transition-colors ${
                        selected
                          ? 'exium-btn-solid'
                          : 'bg-[var(--exium-bg-body)] border border-[var(--exium-border)] text-[var(--exium-fg-muted)] hover:text-[var(--exium-fg)]'
                      }`}
                      style={
                        !selected
                          ? { borderRadius: 'var(--exium-radius-component)' }
                          : undefined
                      }
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-[var(--exium-fg-subtle)]">
            Exium UI · Mode Demo
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setThemeDrawerOpen((v) => !v)}
              aria-label="Kustomisasi tema Exium"
              aria-expanded={themeDrawerOpen}
              className={`p-1.5 border transition-colors ${
                themeDrawerOpen
                  ? 'exium-accent-subtle border-transparent'
                  : 'border-[var(--exium-border)] text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)]'
              }`}
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              <Palette className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleDarkMode}
              aria-label={darkMode ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
              className="p-1.5 border border-[var(--exium-border)] text-[var(--exium-fg-muted)] hover:bg-[var(--exium-an0)] transition-colors"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--exium-bg-canvas)] text-[var(--exium-fg)]">
      {/* Desktop Fixed Sidebar (248px) */}
      <aside className="hidden lg:block w-[248px] shrink-0 sticky top-0 h-screen no-print">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-[260px] h-full shadow-2xl">{sidebarContent}</div>
          <button
            type="button"
            aria-label="Tutup navigasi"
            className="flex-1 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean Exium Frosted Top Bar (56px headerH: Breadcrumb Left — Primary Action Right) */}
        <header className="h-14 shrink-0 px-4 lg:px-6 bg-[var(--exium-bg-body-alpha)] backdrop-blur-md border-b border-[var(--exium-border)] flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 exium-btn-adaptive"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-[var(--exium-fg-subtle)] truncate">
              <span className="hidden sm:inline whitespace-nowrap">
                Gedung A — Menara Nusantara
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[var(--exium-fg)] whitespace-nowrap">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPitchKitOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 border border-[var(--exium-border)] bg-[var(--exium-bg-body)] hover:bg-[var(--exium-an0)] text-xs font-semibold text-[var(--exium-fg)] whitespace-nowrap transition-colors"
              style={{ borderRadius: 'var(--exium-radius-component)' }}
            >
              <Presentation className="w-3.5 h-3.5" style={{ color: 'var(--exium-accent-solid)' }} />
              <span>Pitch Kit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('mobile')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 exium-btn-solid text-xs font-semibold whitespace-nowrap"
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>Buka Mode Mobile</span>
            </button>
          </div>
        </header>

        {/* Real-time Critical Alert Banner (only shown when critical open alert exists) */}
        {topCritical && (
          <div
            data-testid="critical-alert-banner"
            className="bg-[#c31313] text-white px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs no-print"
          >
            <div className="flex items-center gap-2 min-w-0">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span className="font-semibold whitespace-nowrap">
                ALERT KRITIS ({criticalOpenAlerts.length}):
              </span>
              <span className="font-mono font-semibold whitespace-nowrap">
                {topCritical.assetCode}
              </span>
              <span className="truncate">
                {topCritical.ruleName} — {topCritical.readingValue} ({topCritical.zoneName})
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => focusAssetIn3D(topCritical.assetId, true)}
                className="px-2.5 py-1 bg-white text-[#951313] font-semibold hover:bg-[#fdf2f2] whitespace-nowrap"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                Fokus 3D
              </button>
              <button
                type="button"
                onClick={() => acknowledgeAlert(topCritical.id)}
                className="px-2.5 py-1 bg-[#951313] text-white font-semibold hover:bg-[#601616] whitespace-nowrap"
                style={{ borderRadius: 'var(--exium-radius-component)' }}
              >
                Konfirmasi
              </button>
            </div>
          </div>
        )}

        {/* Active Module Viewport */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {renderContent()}
        </main>
      </div>

      <PitchKitModal open={pitchKitOpen} onClose={() => setPitchKitOpen(false)} />
    </div>
  );
};
