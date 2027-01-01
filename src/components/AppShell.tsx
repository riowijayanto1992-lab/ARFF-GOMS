import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Bell,
  BookOpen,
  ChevronDown,
  ClipboardCheck,
  FileText,
  Flame,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Settings,
  ShieldAlert,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { ModuleStatus, Permission, SystemNotification } from '../../shared/types.ts';
import { api, ApiClientError } from '../api/client.ts';
import { firebaseData } from '../firebase/dataService.ts';
import { useAuth } from '../context/AuthContext.tsx';
import { formatDateTime } from '../utils/format.ts';
import { resolveActiveAirportBreadcrumb } from '../utils/sourceLocator.ts';
import { ARFFLogo } from './ARFFLogo.tsx';
import { ArffSageLogo } from './ArffSageLogo.tsx';
import { StatusText } from './StatusText.tsx';

export interface NavItem {
  route: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  permission?: Permission;
  status?: ModuleStatus;
}

export const NAV_CORE: NavItem[] = [
  { route: '/dashboard', label: 'Dasbor Utama', icon: LayoutDashboard, permission: 'dashboard.read' },
];

export const NAV_KNOWLEDGE: NavItem[] = [
  { route: '/modules/regulatory-knowledge', label: 'Regulasi & Pustaka', icon: BookOpen, permission: 'documents.read' },
];

export const NAV_OPERATIONAL: NavItem[] = [
  { route: '/modules/exercise-management', label: 'Latihan Darurat', icon: Flame, permission: 'exercises.read' },
  { route: '/modules/safety-risk-management', label: 'Keselamatan & Risiko', icon: ShieldAlert, status: 'Planned' },
  { route: '/modules/budget-planning', label: 'Anggaran & Rencana', icon: Wallet, status: 'In Development' },
  { route: '/modules/readiness-compliance', label: 'Audit Kesiapsiagaan', icon: ClipboardCheck, status: 'Planned' },
];

export const NAV_GOVERNANCE: NavItem[] = [
  { route: '/documents', label: 'Manajemen Dokumen', icon: FileText, permission: 'documents.read' },
  { route: '/users', label: 'Manajemen Pengguna', icon: Users, permission: 'users.read' },
  { route: '/audit-trail', label: 'Audit Trail', icon: Activity, permission: 'audit.read' },
  { route: '/settings', label: 'Pengaturan Sistem', icon: Settings, permission: 'settings.read' },
];

const ROUTE_TITLES: Record<string, string> = {
  '/dashboard': 'Dasbor Utama',
  '/modules/exercise-management': 'Manajemen Latihan Darurat',
  '/modules/safety-risk-management': 'Keselamatan & Manajemen Risiko',
  '/modules/regulatory-knowledge': 'Regulasi & Pustaka Pengetahuan',
  '/modules/budget-planning': 'Anggaran & Perencanaan Operasional',
  '/modules/readiness-compliance': 'Audit Kesiapsiagaan & Kepatuhan',
  '/users': 'Manajemen Pengguna',
  '/roles': 'Peran & Hak Akses',
  '/profile': 'Profil Saya',
  '/audit-trail': 'Jejak Audit',
  '/documents': 'Manajemen Dokumen',
  '/settings': 'Pengaturan Sistem',
};

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'AC';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatWibClock(now: Date): { dateLabel: string; timeLabel: string } {
  const dateLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const timeLabel = new Intl.DateTimeFormat('id-ID', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(now);
  return { dateLabel, timeLabel };
}

export function AppShell({
  currentRoute,
  onNavigate,
  headerAction,
  children,
}: {
  currentRoute: string;
  onNavigate: (route: string) => void;
  headerAction?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { user, sessionMode, logout, can } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);

  const [now, setNow] = useState<Date>(() => new Date());

  const [notifications, setNotifications] = useState<SystemNotification[]>([]);
  const [notifLoaded, setNotifLoaded] = useState(false);
  const [notifLoading, setNotifLoading] = useState(false);
  const [notifError, setNotifError] = useState<string | null>(null);

  const notifRef = useRef<HTMLDivElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);

  const canReadDashboard = can('dashboard.read');

  // Update actual WIB clock every 15 seconds (no layout jitter via tabular-nums)
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15_000);
    return () => window.clearInterval(timer);
  }, []);

  // Reset notifications cleanly whenever account or session mode changes
  useEffect(() => {
    setNotifications([]);
    setNotifLoaded(false);
    setNotifError(null);
    setNotifOpen(false);
    setAccountOpen(false);
  }, [user?.uid, sessionMode]);

  // Close drawers/popovers on Escape or click outside
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileOpen(false);
        setAccountOpen(false);
        setNotifOpen(false);
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setNotifOpen(false);
      }
      if (accountRef.current && !accountRef.current.contains(target)) {
        setAccountOpen(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKey);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const loadNotifications = useCallback(async () => {
    if (!user || !canReadDashboard) return;
    setNotifLoading(true);
    setNotifError(null);
    try {
      const res =
        sessionMode === 'firebase'
          ? await firebaseData.getDashboard(user)
          : await api.system.dashboard();
      setNotifications(res.notifications);
      setNotifLoaded(true);
    } catch (err) {
      setNotifError(
        err instanceof ApiClientError
          ? err.message
          : 'Gagal memuat notifikasi sistem. Silakan coba kembali.'
      );
    } finally {
      setNotifLoading(false);
    }
  }, [user, sessionMode, canReadDashboard]);

  const toggleNotifications = () => {
    const next = !notifOpen;
    setNotifOpen(next);
    setAccountOpen(false);
    if (next && !notifLoaded && !notifLoading) {
      void loadNotifications();
    }
  };

  const visibleCore = NAV_CORE.filter((item) => !item.permission || can(item.permission));
  const visibleKnowledge = NAV_KNOWLEDGE.filter((item) => !item.permission || can(item.permission));
  const visibleOperational = NAV_OPERATIONAL.filter((item) => !item.permission || can(item.permission));
  const visibleGovernance = NAV_GOVERNANCE.filter((item) => !item.permission || can(item.permission));
  const pageTitle = ROUTE_TITLES[currentRoute] ?? 'ARFF SAGE';

  const { dateLabel, timeLabel } = formatWibClock(now);
  const currentYear = now.getFullYear();

  const handleSelect = (route: string) => {
    onNavigate(route);
    setMobileOpen(false);
    setNotifOpen(false);
    setAccountOpen(false);
  };

  const renderNavLink = (item: NavItem, collapsed: boolean) => {
    const Icon = item.icon;
    const active = currentRoute === item.route;
    return (
      <button
        key={item.route}
        type="button"
        onClick={() => handleSelect(item.route)}
        aria-current={active ? 'page' : undefined}
        title={collapsed ? item.label : undefined}
        className={`flex w-full items-start ${
          collapsed ? 'justify-center px-2 py-2.5' : 'gap-2.5 px-3 py-2.5'
        } rounded-lg text-left text-sm transition-colors duration-150 ${
          active
            ? 'bg-[#E6F8F7] font-semibold text-[#006B6B]'
            : 'text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101828]'
        }`}
      >
        <Icon
          className={`mt-0.5 h-[18px] w-[18px] shrink-0 ${
            active ? 'text-[#008B8B]' : 'text-[#667085]'
          }`}
          aria-hidden="true"
        />
        {!collapsed && (
          <span className="min-w-0 flex-1">
            <span className="block line-clamp-2 leading-snug">{item.label}</span>
            {item.status && item.status !== 'Available' && (
              <span
                className={`mt-0.5 block text-[11px] font-medium leading-tight ${
                  item.status === 'In Development' ? 'text-[#B45309]' : 'text-[#64748B]'
                }`}
              >
                {item.status === 'In Development' ? 'Dalam Pengembangan' : 'Direncanakan'}
              </span>
            )}
          </span>
        )}
      </button>
    );
  };

  const renderSidebarBody = (isMobile: boolean) => {
    const collapsed = isMobile ? false : sidebarCollapsed;
    return (
      <div className="flex h-full flex-col bg-white text-[#101828]">
        {isMobile ? (
          <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3.5">
            <div className="flex min-w-0 items-center gap-2.5">
              <ARFFLogo className="h-[34px]" />
              <span aria-hidden="true" className="h-6 w-px shrink-0 bg-[#E2E8F0]" />
              <div className="min-w-0">
                <ArffSageLogo variant="light" className="h-[34px]" />
                <p className="mt-0.5 truncate text-[10px] font-medium text-[#667085]">
                  CGK / WIII
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Tutup menu navigasi"
              className="rounded-lg p-2 text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101828] transition-colors duration-150"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : (
          <div
            className={`flex items-center border-b border-[#E2E8F0] px-3 py-2.5 ${
              collapsed ? 'justify-center' : 'justify-between'
            }`}
          >
            {!collapsed && (
              <span className="pl-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                Navigasi
              </span>
            )}
            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Perluas sidebar navigasi' : 'Ciutkan sidebar navigasi'}
              aria-expanded={!collapsed}
              title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#475467] hover:bg-[#F5F7FA] hover:text-[var(--color-brand-primary)] transition-colors duration-150"
            >
              {collapsed ? (
                <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}

        <nav
          aria-label="Navigasi utama"
          className="arff-sidebar-scroll flex-1 space-y-4 overflow-y-auto px-3 py-4"
        >
          {visibleCore.length > 0 && (
            <div className="space-y-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                  Menu Utama
                </p>
              )}
              {visibleCore.map((item) => renderNavLink(item, collapsed))}
            </div>
          )}

          {visibleKnowledge.length > 0 && (
            <div className="space-y-1 border-t border-[#E2E8F0] pt-3.5">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                  Regulasi &amp; Pengetahuan
                </p>
              )}
              {visibleKnowledge.map((item) => renderNavLink(item, collapsed))}
            </div>
          )}

          {visibleOperational.length > 0 && (
            <div className="space-y-1 border-t border-[#E2E8F0] pt-3.5">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                  Operasional &amp; Perencanaan
                </p>
              )}
              {visibleOperational.map((item) => renderNavLink(item, collapsed))}
            </div>
          )}

          {visibleGovernance.length > 0 && (
            <div className="space-y-1 border-t border-[#E2E8F0] pt-3.5">
              {!collapsed && (
                <p className="px-3 pb-1 text-[11px] font-semibold tracking-wider text-[#667085] uppercase">
                  Manajemen Sistem
                </p>
              )}
              {visibleGovernance.map((item) => renderNavLink(item, collapsed))}
            </div>
          )}
        </nav>

        <div className="shrink-0 border-t border-[#E2E8F0] p-3 space-y-2">
          <button
            type="button"
            onClick={() => void logout()}
            title={collapsed ? 'Keluar' : undefined}
            className={`flex w-full items-center ${
              collapsed ? 'justify-center px-2' : 'gap-2.5 px-3'
            } rounded-lg py-2 text-sm font-medium text-[#475467] hover:bg-red-50 hover:text-[#B91C1C] transition-colors duration-150`}
          >
            <LogOut className="h-[18px] w-[18px] shrink-0" aria-hidden="true" />
            {!collapsed && <span className="truncate">Keluar</span>}
          </button>
          {!collapsed && (
            <div className="px-3 pt-1">
              <p className="truncate text-xs font-medium text-[#101828]">
                PT Angkasa Pura Indonesia
              </p>
              <p className="mt-0.5 truncate text-[11px] text-[#667085]">
                Soekarno-Hatta · CGK / WIII
              </p>
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex min-h-screen w-full max-w-full flex-col bg-[#F5F7FA] text-[#101828]">
      {/* Top Navigation Header — Corporate Teal (#006573) */}
      <header className="sticky top-0 z-30 shrink-0 border-b border-white/15 bg-[var(--color-brand-primary)] text-white">
        <div className="flex h-[68px] items-center justify-between gap-4 px-4 sm:h-[76px] sm:px-6 lg:h-[92px] lg:px-6">
          {/* Left: Official ARFF Corps Crest + Approved ARFF SAGE identity */}
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="rounded-lg p-2 text-white/90 hover:bg-[var(--color-brand-primary-hover)] hover:text-white transition-colors duration-150 focus-visible:outline-[var(--color-brand-accent-light)] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => handleSelect('/dashboard')}
              aria-label="ARFF SAGE — Kembali ke Dasbor Utama"
              className="flex min-w-0 items-center gap-2.5 text-left rounded-lg focus-visible:outline-[var(--color-brand-accent-light)] sm:gap-3.5"
            >
              <ARFFLogo className="h-[36px] sm:h-[46px] lg:h-[56px] xl:h-[60px]" />
              <span
                aria-hidden="true"
                className="hidden h-7 w-px shrink-0 bg-white/20 sm:block lg:h-10"
              />
              <ArffSageLogo
                variant="header-plate"
                eager
                plateClassName="px-1.5 py-0.5 sm:px-2 sm:py-1"
                className="h-[30px] sm:h-[38px] lg:h-[48px] xl:h-[52px]"
              />
              <span className="sr-only">ARFF SAGE</span>
            </button>
          </div>

          {/* Right: Actual WIB Clock, Notification Center, Account Dropdown */}
          <div className="flex shrink-0 items-center gap-2 sm:gap-3 lg:gap-4">
            <div
              className="hidden flex-col items-end pr-3 text-right border-r border-white/15 xl:flex"
              aria-label="Tanggal dan waktu saat ini dalam zona waktu WIB"
            >
              <span className="text-xs font-medium text-white/90 whitespace-nowrap">
                {dateLabel}
              </span>
              <span className="mt-0.5 font-mono text-xs font-semibold text-[var(--color-brand-accent-light)] tabular-nums whitespace-nowrap">
                {timeLabel} WIB
              </span>
            </div>

            {canReadDashboard && (
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={toggleNotifications}
                  aria-label="Pusat Notifikasi"
                  aria-expanded={notifOpen}
                  aria-haspopup="dialog"
                  className="relative inline-flex h-10 w-10 items-center justify-center rounded-lg border border-white/20 bg-[var(--color-brand-primary-surface)] text-white hover:border-[var(--color-brand-accent-light)] hover:bg-[var(--color-brand-primary-hover)] transition-colors duration-150 focus-visible:outline-[var(--color-brand-accent-light)]"
                >
                  <Bell className="h-[18px] w-[18px]" aria-hidden="true" />
                  {notifLoaded && notifications.length > 0 && (
                    <span className="sr-only">{notifications.length} notifikasi tersedia</span>
                  )}
                </button>

                {notifOpen && (
                  <div
                    role="dialog"
                    aria-label="Pusat Notifikasi Sistem"
                    className="fixed left-4 right-4 top-[72px] z-40 max-w-sm rounded-xl border border-[#E2E8F0] bg-white text-[#101828] shadow-xl sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
                  >
                    <div className="flex items-center justify-between border-b border-[#E2E8F0] px-4 py-3">
                      <div>
                        <p className="font-display text-sm font-semibold text-[#101828]">
                          Pusat Notifikasi
                        </p>
                        <p className="text-[11px] text-[#667085] tabular-nums">
                          {notifLoaded
                            ? `${notifications.length} catatan sistem`
                            : 'Data aktual dari sistem'}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void loadNotifications()}
                        disabled={notifLoading}
                        aria-label="Muat ulang notifikasi"
                        className="rounded-lg p-1.5 text-[#475467] hover:bg-[#F5F7FA] hover:text-[var(--color-brand-primary)] disabled:opacity-50 transition-colors duration-150"
                      >
                        <RefreshCw
                          className={`h-4 w-4 ${notifLoading ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                      {notifLoading ? (
                        <p className="px-4 py-6 text-center text-xs text-[#667085]">
                          Data sedang dimuat...
                        </p>
                      ) : notifError ? (
                        <div className="px-4 py-5 text-center text-xs text-[#B91C1C]">
                          <p>{notifError}</p>
                          <button
                            type="button"
                            onClick={() => void loadNotifications()}
                            className="mt-2 font-semibold text-[var(--color-brand-primary)] hover:underline"
                          >
                            Coba kembali
                          </button>
                        </div>
                      ) : notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-[#667085]">
                          Tidak ada notifikasi aktif.
                        </p>
                      ) : (
                        <div className="divide-y divide-[#E2E8F0]">
                          {notifications.map((notif) => (
                            <div key={notif.id} className="px-4 py-3 text-xs">
                              <div className="flex items-center justify-between gap-2">
                                <StatusText
                                  label={
                                    notif.severity === 'critical'
                                      ? 'Kritis'
                                      : notif.severity === 'warning'
                                      ? 'Perhatian'
                                      : 'Informasi'
                                  }
                                  tone={
                                    notif.severity === 'critical'
                                      ? 'danger'
                                      : notif.severity === 'warning'
                                      ? 'warning'
                                      : 'info'
                                  }
                                />
                                <span className="font-mono text-[10.5px] text-[#667085] tabular-nums">
                                  {formatDateTime(notif.timestamp)}
                                </span>
                              </div>
                              <p className="mt-1 font-semibold text-[#101828]">{notif.title}</p>
                              <p className="mt-0.5 leading-relaxed text-[#475467]">
                                {notif.message}
                              </p>
                              {notif.targetRoute && (
                                <button
                                  type="button"
                                  onClick={() => handleSelect(notif.targetRoute!)}
                                  className="mt-1.5 font-semibold text-[#008B8B] hover:text-[#006B6B]"
                                >
                                  Buka halaman terkait
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {user && (
              <div ref={accountRef} className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setAccountOpen((prev) => !prev);
                    setNotifOpen(false);
                  }}
                  aria-expanded={accountOpen}
                  aria-haspopup="menu"
                  className="flex items-center gap-2.5 rounded-lg border border-white/20 bg-[var(--color-brand-primary-surface)] px-2 py-1.5 text-left hover:border-[var(--color-brand-accent-light)] hover:bg-[var(--color-brand-primary-hover)] transition-colors duration-150 focus-visible:outline-[var(--color-brand-accent-light)] sm:px-3"
                >
                  <span
                    className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-brand-primary-hover)] font-display text-xs font-bold text-white ring-1 ring-[var(--color-brand-accent-light)]/70"
                    aria-hidden="true"
                  >
                    {getInitials(user.displayName)}
                  </span>
                  <div className="hidden min-w-0 max-w-[165px] md:block">
                    <p className="truncate text-xs font-semibold text-white">
                      {user.displayName}
                    </p>
                    <p className="truncate text-[11px] text-slate-300">{user.roleName}</p>
                  </div>
                  <ChevronDown
                    className="hidden h-4 w-4 shrink-0 text-slate-300 sm:block"
                    aria-hidden="true"
                  />
                </button>

                {accountOpen && (
                  <div
                    role="menu"
                    aria-label="Menu akun pengguna"
                    className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-[#E2E8F0] bg-white py-2 text-[#101828] shadow-xl"
                  >
                    <div className="border-b border-[#E2E8F0] px-4 py-3">
                      <p className="truncate font-display text-sm font-semibold text-[#101828]">
                        {user.displayName}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#475467]">{user.email}</p>
                      <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[#667085]">
                        <span className="font-medium text-[var(--color-brand-primary)]">{user.roleName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono text-[#101828]">{user.activeAirportCode}</span>
                      </div>
                    </div>

                    <div className="px-2 py-1.5 space-y-0.5">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => handleSelect('/profile')}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101828] transition-colors duration-150"
                      >
                        <User className="h-4 w-4 text-[#667085]" aria-hidden="true" />
                        <span>Profil Saya</span>
                      </button>
                      {can('settings.read') && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => handleSelect('/settings')}
                          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#475467] hover:bg-[#F5F7FA] hover:text-[#101828] transition-colors duration-150"
                        >
                          <Settings className="h-4 w-4 text-[#667085]" aria-hidden="true" />
                          <span>Pengaturan Sistem</span>
                        </button>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => void logout()}
                        className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#B91C1C] hover:bg-red-50 transition-colors duration-150"
                      >
                        <LogOut className="h-4 w-4" aria-hidden="true" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Workspace Row: Collapsible White Sidebar + Main Content */}
      <div className="flex min-w-0 flex-1">
        <aside
          className={`hidden shrink-0 border-r border-[#E2E8F0] bg-white lg:sticky lg:top-[92px] lg:block lg:h-[calc(100vh-92px)] ${
            sidebarCollapsed ? 'w-[72px]' : 'w-[272px]'
          }`}
        >
          {renderSidebarBody(false)}
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex lg:hidden" role="dialog" aria-modal="true">
            <div
              className="fixed inset-0 bg-[var(--color-brand-primary-deep)]/60"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <aside className="relative z-10 h-full w-72 max-w-[85vw] shadow-2xl">
              {renderSidebarBody(true)}
            </aside>
          </div>
        )}

        <div className="flex min-w-0 flex-1 flex-col">
          {/* Quiet Contextual Breadcrumb + Optional Page Action */}
          <div className="border-b border-[#E2E8F0] bg-white px-4 py-3 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
              <div className="flex min-w-0 items-center gap-2 text-xs sm:text-sm">
                <span className="font-mono text-xs font-medium text-[#667085] whitespace-nowrap">
                  {resolveActiveAirportBreadcrumb(user?.activeAirportCode)}
                </span>
                <span className="text-[#CBD5E1]" aria-hidden="true">
                  /
                </span>
                <h1 className="truncate font-display text-sm font-semibold text-[#101828] sm:text-base">
                  {pageTitle}
                </h1>
              </div>
              {headerAction && <div className="shrink-0">{headerAction}</div>}
            </div>
          </div>

          <main className="mx-auto w-full min-w-0 max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
            {children}
          </main>

          {/* Minimalist Corporate Footer */}
          <footer className="shrink-0 border-t border-[#E2E8F0] bg-white px-4 py-5 sm:px-6 lg:px-8">
            <div className="mx-auto flex max-w-7xl flex-col gap-3 text-xs text-[#667085] sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-col items-start gap-1">
                <ArffSageLogo variant="light" className="h-9 sm:h-10" />
                <p className="text-[11px] text-[#667085]">
                  From Scrolling to Learning
                </p>
              </div>
              <div className="sm:text-right">
                <p className="font-medium text-[#475467]">
                  PT Angkasa Pura Indonesia · Bandara Internasional Soekarno-Hatta
                </p>
                <p className="mt-0.5 text-[11px] text-[#667085]">
                  © {currentYear} PT Angkasa Pura Indonesia
                </p>
              </div>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
