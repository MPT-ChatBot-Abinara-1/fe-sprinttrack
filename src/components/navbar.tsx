'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AUTH_EVENT, clearSession, getUser } from '@/lib/auth';
import type { User } from '@/types/sprinttrack';
import { LogOut, Menu, X } from 'lucide-react';

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const syncUser = () => {
      setUser(getUser());
    };

    syncUser();
    window.addEventListener(AUTH_EVENT, syncUser);
    window.addEventListener('storage', syncUser);

    return () => {
      window.removeEventListener(AUTH_EVENT, syncUser);
      window.removeEventListener('storage', syncUser);
    };
  }, [pathname]);

  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileMenuOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileMenuOpen]);

  const canAccessGM = user?.role === 'GM' || user?.role === 'STAFF_AHLI';

  const handleLogout = () => {
    clearSession();
    setUser(null);
    setMobileMenuOpen(false);
    router.push('/login');
  };

  const navItems = [
    { href: '/', label: 'Papan Kanban' },
    { href: '/analytics', label: 'Analitik & Burndown' },
    ...(canAccessGM ? [{ href: '/gm/dashboard', label: 'Dasbor GM' }] : []),
  ];

  const getLinkClasses = (href: string) => {
    const isActive = pathname === href;
    return `text-sm font-medium px-2 py-1.5 rounded-md transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600 ${
      isActive
        ? 'text-blue-700 bg-blue-50 font-semibold'
        : 'text-gray-700 hover:text-blue-700 hover:bg-gray-50'
    }`;
  };

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center space-x-6">
          <Link
            href="/"
            className="flex items-center space-x-2 rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
          >
            <span className="text-xl font-bold tracking-tight text-blue-700">
              SprintTrack
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-900 font-medium">
              Abinara-1
            </span>
          </Link>

          <nav aria-label="Navigasi utama" className="hidden md:flex items-center space-x-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className={getLinkClasses(item.href)}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="hidden md:flex items-center space-x-3">
          {user ? (
            <>
              <span className="text-xs font-medium text-gray-700 bg-gray-100 border border-gray-200 px-2.5 py-1 rounded-md">
                {user.name} · {user.role}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-sm font-medium px-3.5 py-2 rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-100 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Keluar
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-medium px-4 py-2 rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-50 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                Masuk
              </Link>
              <Link
                href="/register"
                className="text-sm font-medium px-4 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800 transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
              >
                Daftar
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileMenuOpen((prev) => !prev)}
          aria-expanded={mobileMenuOpen}
          aria-controls="mobile-nav-menu"
          aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
          className="md:hidden p-2 rounded-lg border border-gray-300 text-gray-700 hover:bg-gray-100 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
        >
          {mobileMenuOpen ? (
            <X className="w-5 h-5" aria-hidden="true" />
          ) : (
            <Menu className="w-5 h-5" aria-hidden="true" />
          )}
        </button>
      </div>

      {mobileMenuOpen && (
        <div
          id="mobile-nav-menu"
          className="md:hidden border-t border-gray-200 bg-white px-4 py-3 space-y-3"
        >
          <nav aria-label="Navigasi seluler" className="flex flex-col space-y-1">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                aria-current={pathname === item.href ? 'page' : undefined}
                className={getLinkClasses(item.href)}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="pt-2 border-t border-gray-200 flex flex-col gap-2">
            {user ? (
              <>
                <span className="text-xs font-medium text-gray-700">
                  Masuk sebagai {user.name} ({user.role})
                </span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center justify-center gap-1.5 text-sm font-medium px-4 py-2 rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-100 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                  Keluar
                </button>
              </>
            ) : (
              <div className="flex gap-2">
                <Link
                  href="/login"
                  className="flex-1 text-center text-sm font-medium px-4 py-2 rounded-lg border border-gray-300 text-gray-800 hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                >
                  Masuk
                </Link>
                <Link
                  href="/register"
                  className="flex-1 text-center text-sm font-medium px-4 py-2 rounded-lg bg-blue-700 text-white hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
                >
                  Daftar
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
