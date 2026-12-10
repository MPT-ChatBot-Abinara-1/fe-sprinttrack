'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const router = useRouter();
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkAuthentication = () => {
      const token = localStorage.getItem('token');

      if (token) {
        setIsAuthenticated(true);
      } else {
        router.replace('/login');
      }

      setIsChecking(false);
    };

    checkAuthentication();
  }, [router]);

  if (isChecking) {
    return (
      <div role="status" aria-busy="true" className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <span className="sr-only">Memeriksa autentikasi...</span>
        <div className="flex items-end justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-3 w-28" />
            <Skeleton className="h-7 w-44" />
          </div>
          <Skeleton className="h-9 w-28 rounded-[12px]" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="rounded-[18px] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3 space-y-3 min-h-[420px]"
            >
              <Skeleton className="h-6 w-28" />
              <Skeleton className="h-28 w-full rounded-[14px]" />
              <Skeleton className="h-28 w-full rounded-[14px]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
