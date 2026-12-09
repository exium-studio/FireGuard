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
  Smartphone,
  Sun,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useFireGuardStore } from '../../store/useFireGuardStore';
import type { AdminModule, UserRole } from '../../services/types';
import { canAccessModule, ROLE_LABELS } from '../../utils/fireguardRules';
import { DashboardView } from './DashboardView';
import { Building3DView } from './Building3DView';
import { AssetsView } from './AssetsView';
import { IoTDevicesView } from './IoTDevicesView';
import { AlertRulesView } from './AlertRulesView';
import { InspectionsView, TicketsView } from './InspectionsTicketsView';
import { ReportsView, UsersAuditView } from './ReportsUsersView';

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

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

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
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="h-14 px-5 flex items-center gap-2.5 border-b border-slate-200 dark:border-slate-800 shrink-0">
        <div className="w-8 h-8 rounded-lg bg-red-600 flex items-center justify-center text-white shrink-0">
          <Flame className="w-4 h-4" />
        </div>
        <span className="text-base font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap">
          FireGuard
        </span>
      </div>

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
              className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-red-600 text-white font-semibold'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="truncate">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Bottom Workspace Controls: Role Switcher & Theme */}
      <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2.5 text-xs">
        <div>
          <label
            htmlFor="admin-role-select"
            className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1"
          >
            Simulasi Peran (Demo RBAC)
          </label>
          <select
            id="admin-role-select"
            value={activeRole}
            onChange={(e) => setActiveRole(e.target.value as UserRole)}
            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200"
          >
            {(Object.keys(ROLE_LABELS) as UserRole[]).map((r) => (
              <option key={r} value={r}>
                {ROLE_LABELS[r]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-[11px] text-slate-500 dark:text-slate-400">
            Mode Demo Lokal
          </span>
          <button
            type="button"
            onClick={toggleDarkMode}
            aria-label={darkMode ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
            className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8F9FA] dark:bg-[#0B0F17] text-slate-900 dark:text-slate-100">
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
            className="flex-1 bg-slate-950/50"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Clean SaaS Top Bar (Breadcrumb Left — Primary Action Right) */}
        <header className="h-14 shrink-0 px-4 lg:px-6 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4 sticky top-0 z-30 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400 truncate">
              <span className="hidden sm:inline whitespace-nowrap">Gedung A — Menara Nusantara</span>
              <span className="hidden sm:inline" aria-hidden="true">/</span>
              <span className="font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                {activeNavMeta.label}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('mobile')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 dark:bg-orange-600 hover:bg-slate-800 dark:hover:bg-orange-700 text-white text-xs font-semibold whitespace-nowrap transition-colors"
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
            className="bg-red-600 text-white px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs no-print"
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
                className="px-2.5 py-1 rounded bg-white text-red-700 font-semibold hover:bg-red-50 whitespace-nowrap"
              >
                Fokus 3D
              </button>
              <button
                type="button"
                onClick={() => acknowledgeAlert(topCritical.id)}
                className="px-2.5 py-1 rounded bg-red-800 text-white font-semibold hover:bg-red-900 whitespace-nowrap"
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
    </div>
  );
};
