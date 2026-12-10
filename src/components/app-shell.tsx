'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  ChevronsUpDown,
  Copy,
  Check,
  Kanban,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { AUTH_EVENT, clearSession, getUser } from '@/lib/auth';
import type { User } from '@/types/sprinttrack';

export const SEARCH_EVENT = 'sprinttrack:search';
export const TOGGLE_RISKY_EVENT = 'sprinttrack:toggle-risky';

const BOT_COMMANDS = [
  { cmd: 'update T-101 in_progress', desc: 'Ubah status tugas milikmu secara real-time' },
  { cmd: 'selesai #T-101', desc: 'Ajukan tugas ke kolom Review Staff Ahli' },
  { cmd: 'log T-101 Selesai merakit sensor', desc: 'Catat progres aktivitas ke log tugas' },
  { cmd: 'tugas', desc: 'Lihat daftar tugas aktif kamu di sprint ini' },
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
  const [searchQuery, setSearchQuery] = useState('');
  const [botGuideOpen, setBotGuideOpen] = useState(false);
  const [copiedCmd, setCopiedCmd] = useState<string | null>(null);

  const isAuthPage = pathname === '/login' || pathname === '/register';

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

  // Clean standalone dark layout for auth pages
  if (isAuthPage) {
    return (
      <div className="relative min-h-screen bg-[#07070B] text-white overflow-hidden">
        <div
          aria-hidden="true"
          className="pointer-events-none fixed -top-40 right-[-120px] h-[500px] w-[500px] rounded-full opacity-90 blur-[120px]"
          style={{
            background:
              'radial-gradient(circle, rgba(124,92,255,0.34) 0%, rgba(124,92,255,0) 70%)',
          }}
        />
        <header className="relative z-10 h-16 border-b border-white/[0.06] bg-[#0A0A10]/70 backdrop-blur-md">
          <div className="max-w-7xl mx-auto h-full px-6 flex items-center justify-between">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] rounded-md"
            >
              <span className="h-7 w-7 rounded-lg bg-[#B9A6F7] text-[#14102A] flex items-center justify-center font-bold text-xs">
                ST
              </span>
              <span className="text-[20px] font-semibold tracking-tight text-white">
                SprintTrack
              </span>
              <span className="text-[11px] font-medium px-2 py-0.5 rounded-[6px] border border-white/[0.08] bg-white/[0.04] text-white/70">
                Abinara-1
              </span>
            </Link>

            <div className="flex items-center gap-2">
              <Link
                href="/login"
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                  pathname === '/login'
                    ? 'bg-[#171722] text-white border border-white/[0.12]'
                    : 'text-white/65 hover:text-white hover:bg-white/[0.04]'
                }`}
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className={`px-3.5 py-2 rounded-[10px] text-[13px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                  pathname === '/register'
                    ? 'bg-[#B9A6F7] text-[#14102A]'
                    : 'border border-white/[0.08] text-white/80 hover:text-white hover:border-white/[0.16]'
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

  const sidebarContent = (
    <div className="flex flex-col h-full p-4 bg-[#0E0E15] border-r border-white/[0.06]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-2 py-1.5 mb-5">
        <Link
          href="/"
          className="flex items-center gap-2.5 min-w-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] rounded-md"
        >
          <span className="h-7 w-7 rounded-lg bg-[#B9A6F7] text-[#14102A] flex items-center justify-center font-bold text-xs shrink-0">
            ST
          </span>
          <div className="min-w-0">
            <p className="text-[19px] font-semibold leading-[1.1] tracking-tight text-white truncate">
              SprintTrack
            </p>
            <p className="text-[10px] text-white/45 tracking-wide uppercase mt-0.5">
              Abinara-1 ITS
            </p>
          </div>
        </Link>
        <span
          aria-hidden="true"
          className="h-7 w-7 rounded-[8px] flex items-center justify-center text-white/40"
        >
          <ChevronsUpDown className="w-4 h-4" strokeWidth={1.5} />
        </span>
      </div>

      {/* Menu Section */}
      <div className="flex-1 space-y-1">
        <p className="px-3 pb-2 text-[11px] font-normal uppercase tracking-[0.06em] text-white/35">
          MENU
        </p>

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
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-[10px] text-[13px] font-normal transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                  isActive
                    ? 'bg-[#171722] text-white font-medium border border-white/[0.06]'
                    : 'text-white/55 hover:text-white/85 hover:bg-white/[0.04]'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-white/50'}`}
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Bottom Promo / WhatsApp Bot Card (Aivora accent gradient card) */}
      <div
        className="relative overflow-hidden rounded-[18px] border border-white/[0.08] p-4 text-center mt-4"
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
          <p className="text-[11px] text-white/65 leading-[1.45] mt-1">
            Update status &amp; log progres langsung lewat chat WhatsApp.
          </p>
          <button
            type="button"
            onClick={() => setBotGuideOpen(true)}
            className="mt-3 text-[12px] font-medium text-[#B9A6F7] hover:text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] rounded px-2 py-1"
          >
            Lihat Perintah Bot
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="relative min-h-screen flex bg-[#07070B] text-white print:block print:bg-white print:text-black">
      {/* Atmospheric top-right radial purple glow */}
      <div
        aria-hidden="true"
        className="print:hidden pointer-events-none fixed -top-44 right-[-100px] h-[520px] w-[520px] rounded-full blur-[110px] z-0"
        style={{
          background:
            'radial-gradient(circle, rgba(124,92,255,0.32) 0%, rgba(124,92,255,0) 70%)',
        }}
      />

      {/* Desktop Sidebar */}
      <aside className="print:hidden hidden lg:block w-[240px] shrink-0 sticky top-0 h-screen z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {sidebarOpen && (
        <div className="print:hidden fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[260px] max-w-[85vw] h-full">
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Tutup menu"
              className="absolute top-3.5 right-3.5 z-20 h-8 w-8 rounded-[10px] bg-white/[0.06] text-white/70 hover:text-white flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Canvas */}
      <div className="relative z-10 flex-1 min-w-0 flex flex-col bg-[#0A0A10]/85 print:bg-white">
        {/* Topbar */}
        <header className="print:hidden sticky top-0 z-30 h-16 border-b border-white/[0.06] bg-[#0A0A10]/75 backdrop-blur-md">
          <div className="h-full px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-3">
            {/* Left: Mobile menu + User Switcher */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Buka navigasi"
                className="lg:hidden h-9 w-9 rounded-[10px] border border-white/[0.08] bg-white/[0.03] text-white/75 hover:text-white hover:bg-[#171722] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
              >
                <Menu className="w-4 h-4" strokeWidth={1.5} />
              </button>

              {user ? (
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="h-7 w-7 rounded-full bg-[#171722] border border-white/10 text-[11px] font-semibold text-[#B9A6F7] flex items-center justify-center shrink-0">
                    {getInitials(user.name)}
                  </div>
                  <div className="hidden sm:block min-w-0">
                    <p className="text-[12px] font-medium text-white leading-tight truncate">
                      {user.name}
                    </p>
                    <p className="text-[10px] text-white/55 leading-tight truncate">
                      {user.role.replace('_', ' ')} · {user.division}
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link
                    href="/login"
                    className="px-3 py-1.5 rounded-[10px] border border-white/[0.08] bg-white/[0.03] text-[12px] font-medium text-white/80 hover:text-white hover:border-white/[0.16] transition-colors"
                  >
                    Masuk
                  </Link>
                  <Link
                    href="/register"
                    className="px-3 py-1.5 rounded-[10px] bg-[#B9A6F7] text-[#14102A] text-[12px] font-medium hover:brightness-105 transition"
                  >
                    Daftar
                  </Link>
                </div>
              )}
            </div>

            {/* Right: Search + Actions */}
            <div className="flex items-center gap-2.5">
              <div className="relative hidden md:block w-[220px]">
                <Search
                  className="w-3.5 h-3.5 text-white/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  placeholder="Cari tugas..."
                  aria-label="Cari tugas di papan Kanban"
                  className="w-full h-9 pl-8 pr-3 rounded-[10px] border border-white/[0.06] bg-white/[0.03] text-[12px] text-white placeholder:text-white/45 hover:border-white/[0.12] focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15 transition-colors"
                />
              </div>

              <button
                type="button"
                onClick={handleRiskBellClick}
                title="Filter tugas berisiko deadline"
                aria-label="Filter tugas berisiko deadline"
                className="h-9 w-9 rounded-[10px] border border-white/[0.06] bg-white/[0.03] text-white/70 hover:text-white hover:border-white/[0.14] hover:bg-[#171722] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
              >
                <Bell className="w-[17px] h-[17px]" strokeWidth={1.5} />
              </button>

              <button
                type="button"
                onClick={() => setBotGuideOpen(true)}
                className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-white/[0.08] bg-white/[0.04] text-[12px] font-medium text-white hover:border-[#B9A6F7]/40 hover:bg-[#171722] shadow-[0_6px_20px_rgba(124,92,255,0.22)] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#B9A6F7]" strokeWidth={1.5} />
                <span className="hidden sm:inline">Bot WA</span>
              </button>

              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Keluar"
                  aria-label="Keluar dari akun"
                  className="h-9 px-2.5 rounded-[10px] border border-white/[0.06] bg-white/[0.03] text-white/65 hover:text-white hover:border-white/[0.14] hover:bg-[#171722] inline-flex items-center gap-1.5 text-[12px] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
                >
                  <LogOut className="w-3.5 h-3.5" strokeWidth={1.5} />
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
          className="print:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setBotGuideOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-[18px] bg-[#12121A] border border-white/[0.1] p-5 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="h-8 w-8 rounded-full bg-[#7C5CFF]/20 border border-[#B9A6F7]/30 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#B9A6F7]" strokeWidth={1.5} />
                </span>
                <div>
                  <h2 id="bot-guide-title" className="text-[15px] font-medium text-white">
                    Perintah WhatsApp Bot SprintTrack
                  </h2>
                  <p className="text-[11px] text-white/55">
                    Kirim langsung ke nomor Bot Abinara-1 untuk sinkronisasi instan.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBotGuideOpen(false)}
                aria-label="Tutup panduan bot"
                className="h-8 w-8 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.06] flex items-center justify-center"
              >
                <X className="w-4 h-4" strokeWidth={1.5} />
              </button>
            </div>

            <div className="space-y-2">
              {BOT_COMMANDS.map((item) => (
                <div
                  key={item.cmd}
                  className="flex items-center justify-between gap-2 rounded-[12px] border border-white/[0.06] bg-[#0E0E15] px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <code className="text-[12px] font-medium text-[#B9A6F7] break-all">
                      {item.cmd}
                    </code>
                    <p className="text-[11px] text-white/55 mt-0.5">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleCopyCommand(item.cmd)}
                    aria-label={`Salin perintah ${item.cmd}`}
                    className="h-8 w-8 rounded-[8px] border border-white/[0.06] bg-white/[0.03] text-white/65 hover:text-white hover:bg-[#171722] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    {copiedCmd === item.cmd ? (
                      <Check className="w-3.5 h-3.5 text-[#4ADE80]" strokeWidth={1.75} />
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
