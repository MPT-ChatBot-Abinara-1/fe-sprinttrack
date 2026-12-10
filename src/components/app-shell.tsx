'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Copy,
  Check,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AUTH_EVENT, clearSession, getUser } from '@/lib/auth';
import type { User } from '@/types/sprinttrack';
import { AnimatedThemeToggler } from '@/registry/magicui/animated-theme-toggler';
import { Meteors } from '@/registry/magicui/meteors';

export const SEARCH_EVENT = 'sprinttrack:search';
export const TOGGLE_RISKY_EVENT = 'sprinttrack:toggle-risky';

const SIDEBAR_STORAGE_KEY = 'sprinttrack:sidebar-collapsed';

const BOT_COMMANDS = [
  { cmd: 'tugas', desc: 'Tampilkan papan Kanban tugas sprint aktif (+ pintasan angka 1-4)' },
  { cmd: 'update T-1 in_progress', desc: 'Ubah status tugas milikmu secara real-time (todo, in_progress, review, done)' },
  { cmd: 'selesai #T-1', desc: 'Alias cepat ajukan tugas ke kolom Review Staff Ahli' },
  { cmd: 'log T-1 Selesai merakit sensor api', desc: 'Catat progres aktivitas ke log tugas (minimal 3 kata)' },
  { cmd: 'help', desc: 'Tampilkan menu bantuan & daftar perintah bot' },
  { cmd: 'ping', desc: 'Cek status koneksi WhatsApp Bot SprintTrack' },
];

function getInitials(name?: string | null): string {
  if (!name) return 'AB';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [botGuideOpen, setBotGuideOpen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const isAuthPage = pathname === '/login' || pathname === '/register';

  useEffect(() => {
    try {
      const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
      if (saved === '1') setSidebarCollapsed(true);
    } catch {
      // Ignore storage access issues
    }
  }, []);

  useEffect(() => {
    const syncUser = () => setUser(getUser());
    syncUser();

    window.addEventListener(AUTH_EVENT, syncUser);
    window.addEventListener('storage', syncUser);
    return () => {
      window.removeEventListener(AUTH_EVENT, syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, [pathname]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSidebarOpen(false);
        setBotGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const toggleSidebarCollapsed = () => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_STORAGE_KEY, next ? '1' : '0');
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    window.dispatchEvent(new CustomEvent<string>(SEARCH_EVENT, { detail: value }));
    if (pathname !== '/' && value.trim()) {
      router.push('/');
    }
  };

  const handleRiskBellClick = () => {
    if (pathname !== '/') {
      router.push('/');
      setTimeout(() => {
        window.dispatchEvent(new Event(TOGGLE_RISKY_EVENT));
      }, 150);
    } else {
      window.dispatchEvent(new Event(TOGGLE_RISKY_EVENT));
    }
  };

  const handleLogout = () => {
    clearSession();
    setUser(null);
    setSidebarOpen(false);
    router.replace('/login');
  };

  const handleCopyCommand = async (cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd);
      setCopiedCmd(cmd);
      setTimeout(() => setCopiedCmd((prev) => (prev === cmd ? null : prev)), 1500);
    } catch {
      // Clipboard unavailable
    }
  };

  const canAccessGM = user?.role === 'GM' || user?.role === 'STAFF_AHLI';

  const navItems = [
    { href: '/', label: 'Kanban', icon: Kanban, visible: true },
    { href: '/analytics', label: 'Analytics', icon: BarChart3, visible: true },
    { href: '/gm/dashboard', label: 'Dasbor GM', icon: LayoutDashboard, visible: canAccessGM },
  ].filter((item) => item.visible);

  // Standalone layout for /login and /register (theme-aware)
  if (isAuthPage) {
    return (
      <div className="relative min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-40 right-[-120px] h-[500px] w-[500px] rounded-full opacity-50 dark:opacity-90 blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(124,92,255,0.34) 0%, rgba(124,92,255,0) 70%)',
          }}
        />
        <header className="relative z-20 h-16 border-b border-[var(--border-subtle)] bg-[var(--surface-1)]/80 backdrop-blur-md">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-2">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-md"
            >
              <span className="h-7 w-7 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-text)] flex items-center justify-center font-bold text-xs">
                ST
              </span>
              <span className="text-[19px] font-semibold tracking-tight text-[var(--text-primary)]">
                SprintTrack
              </span>
              <span className="hidden sm:inline text-[11px] font-medium px-2 py-0.5 rounded-[6px] border border-[var(--border-subtle)] bg-[var(--surface-3)] text-[var(--text-secondary)]">
                Abinara-1
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <AnimatedThemeToggler />
              <Link
                href="/login"
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  pathname === '/login'
                    ? 'bg-[var(--surface-3)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]'
                }`}
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  pathname === '/register'
                    ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                    : 'border border-[var(--border-strong)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]'
                }`}
              >
                Daftar
              </Link>
            </div>
          </div>
        </header>
        <main className="relative z-10">{children}</main>
      </div>
    );
  }

  const renderSidebarContent = (collapsed: boolean, isMobile = false) => (
    <div
      className={`flex flex-col h-full bg-[var(--surface-1)] border-r border-[var(--border-subtle)] transition-[padding] duration-200 ${
        collapsed ? 'px-2.5 py-4' : 'p-4'
      }`}
    >
      {/* Brand Header + Collapse Toggle */}
      <div
        className={`flex items-center mb-5 ${
          collapsed ? 'flex-col gap-2.5 justify-center' : 'justify-between px-1.5 py-1'
        }`}
      >
        <Link
          href="/"
          title="SprintTrack Abinara-1"
          className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] rounded-md"
        >
          <span className="h-8 w-8 rounded-lg bg-[var(--accent-primary)] text-[var(--accent-primary-text)] flex items-center justify-center font-bold text-xs shrink-0">
            ST
          </span>
          {!collapsed && (
            <div className="min-w-0">
              <p className="text-[18px] font-semibold leading-[1.1] tracking-tight text-[var(--text-primary)] truncate">
                SprintTrack
              </p>
              <p className="text-[10px] text-[var(--text-muted)] tracking-wide uppercase mt-0.5">
                Abinara-1 ITS
              </p>
            </div>
          )}
        </Link>

        {!isMobile && (
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas sidebar' : 'Kecilkan sidebar'}
            title={collapsed ? 'Perluas sidebar' : 'Kecilkan sidebar'}
            className="h-8 w-8 rounded-[9px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] hover:border-[var(--border-strong)] flex items-center justify-center transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            {collapsed ? (
              <PanelLeftOpen className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <PanelLeftClose className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
            )}
          </button>
        )}
      </div>

      {/* Menu Section */}
      <div className="flex-1 space-y-1">
        {!collapsed ? (
          <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-[var(--text-disabled)]">
            MENU
          </p>
        ) : (
          <div className="h-px bg-[var(--border-subtle)] mx-2 mb-3" />
        )}

        <nav className="space-y-1" aria-label="Navigasi utama">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);

            return (
              <Link
                key={item.href}
                href={item.href}
                title={collapsed ? item.label : undefined}
                aria-label={collapsed ? item.label : undefined}
                aria-current={isActive ? 'page' : undefined}
                className={`relative flex items-center rounded-[10px] text-[13px] transition-colors min-h-[40px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                  collapsed ? 'justify-center px-2' : 'gap-2.5 px-3 py-2.5'
                } ${
                  isActive
                    ? 'bg-[var(--surface-3)] text-[var(--text-primary)] font-medium border border-[var(--border-strong)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]/60 border border-transparent'
                }`}
              >
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 top-2 bottom-2 w-[3px] rounded-r-full bg-[var(--accent-primary)]"
                  />
                )}
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-[var(--accent-ink)]' : 'text-[var(--text-muted)]'
                  }`}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Promo / WhatsApp Bot Card */}
      {collapsed ? (
        <button
          type="button"
          onClick={() => setBotGuideOpen(true)}
          title="Lihat Perintah Bot WhatsApp"
          aria-label="Lihat Perintah Bot WhatsApp"
          className="mt-4 mx-auto h-10 w-10 rounded-[12px] border border-[var(--border-strong)] bg-[var(--accent-soft)] text-[var(--accent-ink)] hover:brightness-110 flex items-center justify-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
        >
          <Sparkles className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
        </button>
      ) : (
        <div
          className="relative overflow-hidden rounded-[18px] border border-white/[0.1] p-4 text-center mt-4"
          style={{
            background: 'linear-gradient(160deg, #3B2F6B 0%, #1A1530 100%)',
          }}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-10 left-1/2 -translate-x-1/2 h-28 w-44 rounded-full blur-2xl"
            style={{
              background:
                'radial-gradient(circle, rgba(124,92,255,0.45) 0%, rgba(124,92,255,0) 75%)',
            }}
          />
          <div className="relative z-10 flex flex-col items-center">
            <div className="h-8 w-8 rounded-full bg-white/10 border border-white/15 flex items-center justify-center mb-2.5">
              <Sparkles className="w-4 h-4 text-[#B9A6F7]" strokeWidth={1.5} aria-hidden="true" />
            </div>
            <p className="text-[14px] font-medium text-white">Bot WhatsApp</p>
            <p className="text-[11px] text-white/70 leading-[1.45] mt-1">
              Update status &amp; log progres langsung lewat chat WhatsApp.
            </p>
            <button
              type="button"
              onClick={() => setBotGuideOpen(true)}
              className="mt-3 text-[12px] font-medium text-[#D2C4FF] hover:text-white transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] rounded px-2 py-1"
            >
              Lihat Perintah Bot
            </button>
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="relative min-h-screen flex bg-[var(--bg-base)] text-[var(--text-primary)] print:block print:bg-white print:text-black">
      {/* Theme-synced Meteors background on post-login pages */}
      <div className="print:hidden pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <Meteors number={30} />
      </div>

      {/* Atmospheric top-right radial purple glow (subtle in light, luminous in dark) */}
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none fixed -top-44 right-[-100px] h-[520px] w-[520px] rounded-full blur-[110px] z-0 opacity-35 dark:opacity-100"
        style={{
          background:
            'radial-gradient(circle, rgba(124,92,255,0.30) 0%, rgba(124,92,255,0) 70%)',
        }}
      />

      {/* Desktop Sidebar (collapsible 240px <-> 72px) */}
      <aside
        className={`print:hidden hidden lg:block shrink-0 sticky top-0 h-screen z-20 transition-[width] duration-200 ${
          sidebarCollapsed ? 'w-[72px]' : 'w-[240px]'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed, false)}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="print:hidden fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] h-full">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-3.5 right-3.5 z-20 h-8 w-8 rounded-[10px] bg-[var(--surface-3)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            {renderSidebarContent(false, true)}
          </aside>
        </div>
      )}

      {/* Main Canvas (transparent so post-login Meteors glide smoothly behind content) */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col bg-transparent print:bg-white">
        {/* Topbar */}
        <header className="print:hidden sticky top-0 z-30 h-16 border-b border-[var(--border-subtle)] bg-[var(--surface-1)]/85 backdrop-blur-md">
          <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile menu + User Switcher */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka navigasi"
                className="lg:hidden h-9 w-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                <Menu className="w-4 h-4" strokeWidth={1.5} />
              </button>

              {user ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-8 w-8 rounded-full bg-[var(--surface-3)] border border-[var(--border-strong)] text-[11px] font-semibold text-[var(--accent-ink)] flex items-center justify-center shrink-0">
                    {getInitials(user.name)}
                  </div>
                  <div className="hidden sm:block min-w-0">
                    <p className="text-[12px] font-medium text-[var(--text-primary)] leading-tight truncate">
                      {user.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)] leading-tight truncate">
                      {user.role.replace('_', ' ')} · {user.division}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="px-3 py-1.5 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-2)] text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    className="px-3 py-1.5 rounded-[10px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[12px] font-medium hover:brightness-105 transition"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </div>

            {/* Right: Search + Theme Toggler + Actions */}
            <div className="flex items-center gap-2">
              <div className="relative hidden md:block w-[210px] lg:w-[230px]">
                <Search
                  className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Cari tugas atau #T-1..."
                  aria-label="Cari tugas di papan Kanban"
                  className="w-full h-9 pl-8 pr-3 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] hover:border-[var(--border-strong)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)] transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={handleRiskBellClick}
                title="Filter tugas berisiko deadline"
                aria-label="Filter tugas berisiko deadline"
                className="h-9 w-9 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-3)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                <Bell className="w-[17px] h-[17px]" strokeWidth={1.5} aria-hidden="true" />
              </button>

              <AnimatedThemeToggler />

              <button
                type="button"
                onClick={() => setBotGuideOpen(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-2)] text-[12px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-primary)] hover:bg-[var(--surface-3)] shadow-[0_6px_18px_rgba(124,92,255,0.16)] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.5} aria-hidden="true" />
                <span className="hidden sm:inline">Bot WA</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  aria-label="Keluar dari akun"
                  className="h-9 px-2.5 rounded-[10px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-3)] inline-flex items-center gap-1.5 text-[12px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} aria-hidden="true" />
                  <span className="hidden xl:inline">Keluar</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="flex-1 min-w-0">{children}</main>
      </div>

      {/* Bot Command Guide Modal */}
      {botGuideOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bot-guide-title"
          className="print:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBotGuideOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-[18px] bg-[var(--surface-2)] border border-[var(--border-strong)] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-full bg-[var(--accent-soft)] border border-[var(--accent-primary)]/30 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[var(--accent-ink)]" strokeWidth={1.5} aria-hidden="true" />
                </span>
                <div>
                  <h2 id="bot-guide-title" className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Perintah WhatsApp Bot SprintTrack
                  </h2>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Kirim via chat pribadi ke nomor Bot Abinara-1 untuk sinkronisasi instan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBotGuideOpen(false)}
                aria-label="Tutup panduan bot"
                className="h-8 w-8 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {BOT_COMMANDS.map((item) => (
                <div
                  key={item.cmd}
                  className="flex items-center justify-between gap-2 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-1)] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <code className="text-[12px] font-semibold text-[var(--accent-ink)] break-all">
                      {item.cmd}
                    </code>
                    <p className="text-[11px] text-[var(--text-muted)] mt-0.5">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(item.cmd)}
                    aria-label={`Salin perintah ${item.cmd}`}
                    className="h-8 w-8 rounded-[8px] border border-[var(--border-subtle)] bg-[var(--surface-2)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center shrink-0"
                  >
                    {copiedCmd === item.cmd ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" strokeWidth={1.75} />
                    ) : (
                      <Copy className="w-3.5 h-3.5" strokeWidth={1.5} />
                    )}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
