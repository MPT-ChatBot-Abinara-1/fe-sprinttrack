
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { getUser } from '@/lib/auth';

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
      <div className="flex min-h-[70vh] items-center justify-center">
        <p className="text-[13px] text-white/55">Memeriksa hak akses...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return null;
  }

  return <>{children}</>;
}
