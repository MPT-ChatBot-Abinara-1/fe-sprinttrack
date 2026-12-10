'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Eye, EyeOff } from 'lucide-react';
import { fetcher } from '@/lib/api';
import { saveSession } from '@/lib/auth';
import type { User } from '@/types/sprinttrack';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { MagicCard } from '@/registry/magicui/magic-card';

export default function LoginPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === 'dark' : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const response = await fetcher<{
        token?: string;
        user?: User;
        data?: { token?: string; user?: User };
      }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });

      const token = response.data?.token ?? response.token;
      const user = response.data?.user ?? response.user;

      if (!token || !user) {
        throw new Error('Respons login tidak valid.');
      }

      saveSession(token, user);
      router.push('/');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Login gagal.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full flex items-center justify-center p-4">
      <Card className="w-full max-w-md rounded-[18px] border-none bg-transparent p-0 shadow-none">
        <MagicCard
          gradientColor={isDark ? '#262626' : '#D9D9D955'}
          gradientFrom="#9E7AFF"
          gradientTo="#FE8BBB"
          className="p-0"
        >
          <CardHeader className="border-b border-[var(--border-subtle)] p-6">
            <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-disabled)]">
              WORKFLOW ACCESS
            </p>
            <CardTitle className="mt-1">Masuk ke SprintTrack</CardTitle>
            <CardDescription>
              Gunakan akun tim robotik Abinara yang terikat dengan peran dan divisi Anda.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="login-email">Email</Label>
                <Input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nama@abinara.its.ac.id"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="login-password">Kata Sandi</Label>
                <div className="relative">
                  <Input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    placeholder="Masukkan kata sandi"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute right-1.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-[8px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {errorMessage && (
                <p
                  role="alert"
                  className="rounded-[10px] border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-700 dark:text-[#FCA5A5]"
                >
                  {errorMessage}
                </p>
              )}
            </CardContent>

            <CardFooter className="flex-col gap-4 border-t border-[var(--border-subtle)] p-6">
              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Memproses...' : 'Masuk'}
              </Button>

              <p className="text-center text-[12px] text-[var(--text-muted)]">
                Belum punya akun?{' '}
                <Link
                  href="/register"
                  className="text-[var(--accent-ink)] font-medium hover:underline"
                >
                  Daftar di sini
                </Link>
              </p>
            </CardFooter>
          </form>
        </MagicCard>
      </Card>
    </div>
  );
}
