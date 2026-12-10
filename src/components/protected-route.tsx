
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';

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
      <div className="flex min-h-[70vh] items-center justify-center">
        <p className="text-[13px] text-white/55">Memeriksa autentikasi...</p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  return <>{children}</>;
}
