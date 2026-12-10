'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { UserRole, Division } from '@/types/sprinttrack';
import { fetcher } from '@/lib/api';

export default function RegisterPage() {
  const router = useRouter();
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
    role: 'STAFF' as UserRole,
    division: 'MEKANIK' as Division,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'error' | 'success'; text: string } | null>(null);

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

  const inputClass =
    'w-full h-10 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.08] text-[13px] text-white placeholder:text-white/40 hover:border-white/[0.14] focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15 transition-colors';

  return (
    <div className="min-h-[calc(100vh-4rem)] flex items-center justify-center p-4 py-8">
      <div className="w-full max-w-md rounded-[18px] bg-[#12121A] border border-white/[0.08] p-8 space-y-6">
        <div>
          <p className="text-[11px] uppercase tracking-[0.06em] text-white/35">
            TEAM ONBOARDING
          </p>
          <h1 className="text-[22px] font-medium text-white mt-1">
            Daftar Anggota Tim
          </h1>
          <p className="text-[12px] text-white/55 mt-1">
            Daftarkan akun dan nomor WhatsApp aktif Anda untuk integrasi bot SprintTrack.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="reg-name" className="block text-[12px] font-medium text-white/80 mb-1">
              Nama Lengkap
            </label>
            <input
              id="reg-name"
              type="text"
              required
              placeholder="Masukkan nama lengkap"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="reg-email" className="block text-[12px] font-medium text-white/80 mb-1">
              Email ITS
            </label>
            <input
              id="reg-email"
              type="email"
              required
              placeholder="nama@abinara.its.ac.id"
              value={formData.email}
              onChange={(e) => setFormData({ ...formData, email: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="reg-phone" className="block text-[12px] font-medium text-white/80 mb-1">
              Nomor WhatsApp Aktif
            </label>
            <input
              id="reg-phone"
              type="tel"
              required
              placeholder="081234567890"
              value={formData.phone}
              onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="reg-password" className="block text-[12px] font-medium text-white/80 mb-1">
              Kata Sandi
            </label>
            <input
              id="reg-password"
              type="password"
              required
              placeholder="••••••••"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="reg-role" className="block text-[12px] font-medium text-white/80 mb-1">
                Peran (Role)
              </label>
              <select
                id="reg-role"
                value={formData.role}
                onChange={(e) => setFormData({ ...formData, role: e.target.value as UserRole })}
                className={inputClass}
              >
                <option value="STAFF">Staff (Developer)</option>
                <option value="STAFF_AHLI">Staff Ahli (Reviewer)</option>
                <option value="GM">General Manager</option>
              </select>
            </div>

            <div>
              <label htmlFor="reg-division" className="block text-[12px] font-medium text-white/80 mb-1">
                Divisi
              </label>
              <select
                id="reg-division"
                value={formData.division}
                onChange={(e) => setFormData({ ...formData, division: e.target.value as Division })}
                className={inputClass}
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
                  ? 'border-[#F0615E]/30 bg-[#F0615E]/10 text-[#FCA5A5]'
                  : 'border-[#34D058]/30 bg-[#34D058]/10 text-[#4ADE80]'
              }`}
            >
              {feedback.text}
            </p>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full h-10 rounded-[12px] bg-[#B9A6F7] text-[#14102A] text-[13px] font-semibold hover:brightness-105 hover:shadow-[0_0_24px_rgba(185,166,247,0.35)] active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
          >
            {isSubmitting ? 'Mendaftar...' : 'Daftar Sekarang'}
          </button>
        </form>

        <p className="text-center text-[12px] text-white/55">
          Sudah memiliki akun?{' '}
          <Link href="/login" className="text-[#B9A6F7] font-medium hover:underline">
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
