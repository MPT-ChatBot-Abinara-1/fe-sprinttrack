'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { fetcher } from '@/lib/api';
import { saveSession } from '@/lib/auth';
import type { User } from '@/types/sprinttrack';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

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
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-[18px] bg-[#12121A] border border-white/[0.08] p-8 space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.06em] text-white/35">
            WORKFLOW ACCESS
          </p>
          <h1 className="text-[22px] font-medium text-white mt-1">
            Masuk ke SprintTrack
          </h1>
          <p className="text-[12px] text-white/55 mt-1">
            Gunakan akun tim robotik Abinara yang terikat dengan peran dan divisi Anda.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="login-email" className="block text-[12px] font-medium text-white/80 mb-1.5">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              placeholder="nama@abinara.its.ac.id"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full h-10 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.08] text-[13px] text-white placeholder:text-white/40 hover:border-white/[0.14] focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15 transition-colors"
            />
          </div>

          <div>
            <label htmlFor="login-password" className="block text-[12px] font-medium text-white/80 mb-1.5">
              Kata Sandi
            </label>
            <input
              id="login-password"
              type="password"
              required
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-10 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.08] text-[13px] text-white placeholder:text-white/40 hover:border-white/[0.14] focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15 transition-colors"
            />
          </div>

          {errorMessage && (
            <p
              role="alert"
              className="rounded-[10px] border border-[#F0615E]/30 bg-[#F0615E]/10 px-3 py-2 text-[12px] text-[#FCA5A5]"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-[12px] bg-[#B9A6F7] text-[#14102A] text-[13px] font-semibold hover:brightness-105 hover:shadow-[0_0_24px_rgba(185,166,247,0.35)] active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
          >
            {isSubmitting ? 'Memproses...' : 'Masuk'}
          </button>
        </form>

        <p className="text-center text-[12px] text-white/55">
          Belum punya akun?{' '}
          <Link href="/register" className="text-[#B9A6F7] font-medium hover:underline">
            Daftar di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
