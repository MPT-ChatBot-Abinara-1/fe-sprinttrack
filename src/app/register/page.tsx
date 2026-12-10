'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import { Eye, EyeOff } from 'lucide-react';
import type { UserRole, Division } from '@/types/sprinttrack';
import { fetcher } from '@/lib/api';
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

export default function RegisterPage() {
  const router = useRouter();
  const { resolvedTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'STAFF' as UserRole,
    division: 'MEKANIK' as Division,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  const isDark = mounted ? resolvedTheme === 'dark' : true;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setFeedback(null);

    try {
      await fetcher('/auth/register', {
        method: 'POST',
        body: JSON.stringify(formData),
      });

      setFeedback({ type: 'success', text: 'Pendaftaran berhasil! Mengalihkan ke halaman masuk...' });
      setTimeout(() => router.push('/login'), 1000);
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'Pendaftaran gagal.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const selectClass =
    'w-full h-10 px-3 rounded-[10px] bg-[var(--surface-1)] border border-[var(--border-strong)] text-[13px] text-[var(--text-primary)] hover:border-[var(--border-hover)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)] transition-colors';

  return (
    <div className="relative min-h-[calc(100vh-4rem)] w-full flex items-center justify-center p-4 py-8">
      <Card className="w-full max-w-md rounded-[18px] border-none bg-transparent p-0 shadow-none">
        <MagicCard
          gradientColor={isDark ? '#262626' : '#D9D9D955'}
          gradientFrom="#9E7AFF"
          gradientTo="#FE8BBB"
          className="p-0"
        >
          <CardHeader className="border-b border-[var(--border-subtle)] p-6">
            <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-disabled)]">
              TEAM ONBOARDING
            </p>
            <CardTitle className="mt-1">Daftar Anggota Tim</CardTitle>
            <CardDescription>
              Daftarkan akun dan nomor WhatsApp aktif Anda untuk integrasi bot SprintTrack.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="p-6 space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="reg-name">Nama Lengkap</Label>
                <Input
                  id="reg-name"
                  type="text"
                  required
                  placeholder="Masukkan nama lengkap"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-email">Email ITS</Label>
                <Input
                  id="reg-email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="nama@abinara.its.ac.id"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-phone">Nomor WhatsApp Aktif</Label>
                <Input
                  id="reg-phone"
                  type="tel"
                  required
                  placeholder="081234567890"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="reg-password">Kata Sandi</Label>
                <div className="relative">
                  <Input
                    id="reg-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    autoComplete="new-password"
                    placeholder="Minimal 6 karakter"
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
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

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="reg-role">Peran (Role)</Label>
                  <select
                    id="reg-role"
                    value={formData.role}
                    onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                    className={selectClass}
                  >
                    <option value="STAFF">Staff (Developer)</option>
                    <option value="STAFF_AHLI">Staff Ahli (Reviewer)</option>
                    <option value="GM">General Manager</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="reg-division">Divisi</Label>
                  <select
                    id="reg-division"
                    value={formData.division}
                    onChange={(e) => setFormData({ ...formData, division: e.target.value as Division })}
                    className={selectClass}
                  >
                    <option value="MEKANIK">Mekanik</option>
                    <option value="ELEKTRIK">Elektrik</option>
                    <option value="PEMROGRAMAN">Pemrograman</option>
                  </select>
                </div>
              </div>

              {feedback && (
                <p
                  role={feedback.type === 'error' ? 'alert' : 'status'}
                  className={`rounded-[10px] px-3 py-2 text-[12px] border ${
                    feedback.type === 'error'
                      ? 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-[#FCA5A5]'
                      : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-[#4ADE80]'
                  }`}
                >
                  {feedback.text}
                </p>
              )}
            </CardContent>

            <CardFooter className="flex-col gap-4 border-t border-[var(--border-subtle)] p-6">
              <Button type="submit" disabled={isSubmitting} className="w-full">
                {isSubmitting ? 'Mendaftar...' : 'Daftar Sekarang'}
              </Button>

              <p className="text-center text-[12px] text-[var(--text-muted)]">
                Sudah memiliki akun?{' '}
                <Link
                  href="/login"
                  className="text-[var(--accent-ink)] font-medium hover:underline"
                >
                  Masuk di sini
                </Link>
              </p>
            </CardFooter>
          </form>
        </MagicCard>
      </Card>
    </div>
  );
}
