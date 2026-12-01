
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

export function Navbar() {
  const pathname = usePathname();

  const navLinks = [
    { href: '/', label: 'Papan Kanban' },
    { href: '/analytics', label: 'Analitik & Burndown' },
  ];

  return (
    <header className="border-b border-gray-200 bg-white sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link href="/" className="flex items-center space-x-2 shrink-0">
            <span className="text-xl font-bold tracking-tight text-blue-600">
              SprintTrack
            </span>
            <span className="text-xs px-2 py-0.5 rounded bg-blue-100 text-blue-800 font-medium">
              Abinara-1
            </span>
          </Link>

          <nav className="flex flex-wrap items-center gap-2 sm:gap-4">
            {navLinks.map((link) => {
              const isActive = pathname === link.href;

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`text-xs sm:text-sm font-medium px-2 py-2 border-b-2 transition-colors ${
                    isActive
                      ? 'text-blue-600 border-blue-600'
                      : 'text-gray-700 border-transparent hover:text-blue-600'
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center space-x-2">
            <Link
              href="/login"
              className="text-xs sm:text-sm font-medium px-3 py-2 rounded-lg border border-gray-300 hover:bg-gray-50 transition-colors"
            >
              Masuk
            </Link>
            <Link
              href="/register"
              className="text-xs sm:text-sm font-medium px-3 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors"
            >
              Daftar
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}
