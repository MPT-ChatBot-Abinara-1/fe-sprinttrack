'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUser } from '@/lib/auth';
import { Skeleton } from '@/components/ui/skeleton';

interface GMProtectedRouteProps {
  children: React.ReactNode;
}

export default function GMProtectedRoute({
  children,
}: GMProtectedRouteProps) {
  const router = useRouter();
  const [isChecking, setIsChecking] = useState(true);
  const [isAuthorized, setIsAuthorized] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('token');
    const user = getUser();

    if (!token || !user) {
      router.replace('/login');
      return;
    }

    if (user.role !== 'GM' && user.role !== 'STAFF_AHLI') {
      router.replace('/');
      return;
    }

    setIsAuthorized(true);
    setIsChecking(false);
  }, [router]);

  if (isChecking) {
    return (
      <div role="status" aria-busy="true" className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <span className="sr-only">Memeriksa hak akses...</span>
        <div className="space-y-2">
          <Skeleton className="h-3 w-32" />
          <Skeleton className="h-7 w-56" />
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <Skeleton className="h-36 rounded-[18px]" />
          <Skeleton className="h-36 rounded-[18px]" />
        </div>
        <Skeleton className="h-64 rounded-[18px]" />
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}
