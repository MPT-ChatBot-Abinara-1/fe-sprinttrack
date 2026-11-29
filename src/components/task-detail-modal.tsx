'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { fetcher } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { formatDeadline } from '@/lib/utils';
import type { ActivityLog, Task, TaskStatus, User } from '@/types/sprinttrack';
import { X, Send, CheckCircle, AlertTriangle } from 'lucide-react';

interface TaskDetailModalProps {
  task: Task | null;
  onClose: () => void;
  onStatusChange?: (taskId: string, newStatus: TaskStatus) => void;
  /** Dipanggil setelah log (manual maupun otomatis) bertambah, agar halaman menyimpannya di state tugas. */
  onLogAdded?: (taskId: string, log: ActivityLog) => void;
}

/* ---------- Konstanta tampilan ---------- */
const STATUS_OPTIONS: { value: TaskStatus; label: string }[] = [
  { value: 'TODO', label: 'To Do' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'REVIEW', label: 'Review' },
  { value: 'DONE', label: 'Done' },
];

const STATUS_LABEL: Record<TaskStatus, string> = {
  TODO: 'To Do',
  IN_PROGRESS: 'In Progress',
  REVIEW: 'Review',
  DONE: 'Done',
};

// Warna lencana divisi disamakan dengan task-card.tsx
const DIVISION_BADGE: Record<string, string> = {
  MEKANIK: 'bg-amber-100 text-amber-800 border-amber-200',
  ELEKTRIK: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  PEMROGRAMAN: 'bg-purple-100 text-purple-800 border-purple-200',
};

// Dibuat lebih gelap dari task-card agar kontras teks memenuhi WCAG AA
const PRIORITY_BADGE: Record<string, string> = {
  LOW: 'bg-gray-100 text-gray-700',
  MEDIUM: 'bg-blue-100 text-blue-800',
  HIGH: 'bg-orange-100 text-orange-800',
  CRITICAL: 'bg-red-100 text-red-800',
};

const CANT_DONE_MESSAGE = 'Status Selesai/Done memerlukan persetujuan dari Staff Ahli';
const NETWORK_ERROR = 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
const LOGIN_REQUIRED = 'Masuk terlebih dahulu untuk melakukan aksi ini.';

/* ---------- Fungsi bantu ---------- */
function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof TypeError) return NETWORK_ERROR; // fetch gagal terhubung
  if (err instanceof Error && err.message) return err.message;
  return 'Terjadi kesalahan tak terduga. Silakan coba lagi.';
}

function Spinner() {
  return (
    <svg
      className="h-4 w-4 animate-spin motion-reduce:animate-none"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" className="opacity-25" />
      <path d="M4 12a8 8 0 018-8" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
  );
}

export function TaskDetailModal({ task, onClose, onStatusChange, onLogAdded }: TaskDetailModalProps) {
  // ---- State (semua hook HARUS berada di atas "if (!task) return null") ----
  const [user, setUser] = useState<User | null>(null);
  const [logInput, setLogInput] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [logError, setLogError] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState<TaskStatus | null>(null);
  const [statusError, setStatusError] = useState('');
  const [revisionNote, setRevisionNote] = useState('');
  const [isRejecting, setIsRejecting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  const isOpen = task !== null;
  const taskId = task?.id ?? null;

  // Komponen ini selalu "hidup" walau modal tertutup, jadi isian harus
  // dikosongkan setiap kali tugas yang dibuka berganti.
  useEffect(() => {
    setUser(getUser()); // baca siapa yang login (dari localStorage, lihat #10)
    setLogInput('');
    setLogError('');
    setStatusError('');
    setRevisionNote('');
    setIsRejecting(false);
  }, [taskId]);

  // Kunci scroll halaman di belakang modal (overflow: hidden)
  useEffect(() => {
    if (!isOpen) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [isOpen]);

  // Fokus masuk ke modal saat dibuka, dan kembali ke elemen sebelumnya saat ditutup
  useEffect(() => {
    if (!isOpen) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialogRef.current?.focus();
    return () => previouslyFocused?.focus();
  }, [isOpen]);

  // Tombol Escape menutup modal; Tab berputar di dalam modal (focus trap)
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;

      const focusables = dialogRef.current.querySelectorAll<HTMLElement>(
        'button:not([disabled]), textarea:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])'
      );
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;

      if (e.shiftKey && (active === first || active === dialogRef.current)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!task) return null;

  // GM dan Staff Ahli boleh menandai Done. STAFF (dan pengguna belum login) tidak.
  const canMarkDone = user?.role === 'STAFF_AHLI' || user?.role === 'GM';

  // Riwayat dari yang terbaru
  const sortedLogs = [...(task.logs ?? [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
  );

  // Susun objek log lengkap. Field yang tidak dikirim server diisi dari data lokal.
  const buildLog = (message: string, fromServer?: Partial<ActivityLog>): ActivityLog => ({
    id: fromServer?.id ?? `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    taskId: task.id,
    userId: fromServer?.userId ?? user?.id ?? '',
    user: fromServer?.user ?? user ?? undefined,
    message: fromServer?.message ?? message,
    createdAt: fromServer?.createdAt ?? new Date().toISOString(),
  });

  /* ---------- Pull task: ubah status mandiri ---------- */
  const handleUpdateStatus = async (status: TaskStatus) => {
    if (!task) return;
    if (status === task.status || updatingStatus) return; // status sama / sedang memproses
    if (status === 'DONE' && !canMarkDone) return; // dijaga juga di sisi klien

    if (!user) {
      setStatusError(LOGIN_REQUIRED);
      return;
    }

    setStatusError('');
    setUpdatingStatus(status);
    const previous = task.status;

    try {
      await fetcher(`/tasks/${task.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });

      // 1) perbarui kartu di papan Kanban
      onStatusChange?.(task.id, status);
      // 2) catatan otomatis di riwayat (hanya tampilan; pencatatan permanen tugas backend)
      onLogAdded?.(
        task.id,
        buildLog(
          `Status diubah dari ${STATUS_LABEL[previous]} ke ${STATUS_LABEL[status]} oleh ${user.name}`
        )
      );
    } catch (err) {
      setStatusError(errorMessage(err));
    } finally {
      setUpdatingStatus(null);
    }
  };

  /* ---------- Kirim log aktivitas ---------- */
  const handleAddLog = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!task || isSubmitting) return; // cegah submit ganda

    const message = logInput.trim();
    if (!message) {
      setLogError('Catatan tidak boleh kosong.');
      return;
    }
    if (!user) {
      setLogError(LOGIN_REQUIRED);
      return;
    }

    setLogError('');
    setIsSubmitting(true);
    try {
      const res = await fetcher<{ log?: Partial<ActivityLog> }>(`/tasks/${task.id}/logs`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });
      onLogAdded?.(task.id, buildLog(message, res?.log));
      setLogInput('');
    } catch (err) {
      setLogError(errorMessage(err)); // teks tetap di kotak agar bisa dikirim ulang
    } finally {
      setIsSubmitting(false);
    }
  };

  /* ---------- Alur review Staff Ahli (FR-11), belum tersambung ke API ---------- */
  const handleApprove = () => {
    // TODO (Dev): Panggil endpoint POST /api/v1/tasks/:id/review { decision: 'APPROVED' }
    console.log('Approve tugas:', task.id);
  };

  const handleReject = () => {
    if (!revisionNote.trim()) {
      alert('Catatan revisi wajib diisi jika menolak tugas!');
      return;
    }
    // TODO (Dev): Panggil endpoint POST /api/v1/tasks/:id/review { decision: 'REJECTED', revisionNote }
    console.log('Reject tugas:', task.id, revisionNote);
    setIsRejecting(false);
    setRevisionNote('');
  };

  const focusRing =
    'focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2';

  return (
    // Klik backdrop menutup modal. Memakai onMouseDown + cek target supaya
    // menyeret teks dari dalam modal sampai ke luar tidak menutupnya.
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="task-modal-title"
        tabIndex={-1}
        className="bg-white rounded-xl shadow-xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden focus:outline-none"
      >
        {/* Header: lencana divisi, prioritas, judul, tombol tutup */}
        <div className="flex items-start justify-between gap-3 p-4 border-b border-gray-200">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`text-xs px-2 py-0.5 rounded-full border font-medium ${
                  DIVISION_BADGE[task.division] || 'bg-gray-100 text-gray-800 border-gray-200'
                }`}
              >
                {task.division}
              </span>
              <span
                className={`text-xs px-2 py-0.5 rounded-full font-semibold uppercase ${
                  PRIORITY_BADGE[task.priority] || 'bg-gray-100 text-gray-700'
                }`}
              >
                Prioritas {task.priority}
              </span>
            </div>
            <h2 id="task-modal-title" className="text-xl font-bold text-gray-900 mt-2">
              {task.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail tugas"
            className={`shrink-0 min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 cursor-pointer ${focusRing}`}
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Isi */}
        <div className="p-6 space-y-6 overflow-y-auto flex-1 text-sm text-gray-700">
          {/* Penanggung jawab + deadline */}
          <div className="grid grid-cols-2 gap-4 p-3 bg-gray-50 rounded-lg">
            <div>
              <p className="text-xs text-gray-600">Penanggung Jawab</p>
              <p className="font-semibold text-gray-900">{task.assignee?.name || '-'}</p>
              <p className="text-xs text-gray-600 mt-0.5 break-all">
                {task.assignee?.phone ? `WA: ${task.assignee.phone}` : 'Kontak belum tersedia'}
              </p>
            </div>
            <div>
              <p className="text-xs text-gray-600">Deadline</p>
              <p className="font-semibold text-gray-900">{formatDeadline(task.deadline)}</p>
            </div>
          </div>

          {/* Deskripsi & spesifikasi (FR-09) */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-1">Deskripsi & Spesifikasi Teknis</h3>
            <p className="text-gray-700 whitespace-pre-wrap">{task.description || 'Tidak ada deskripsi'}</p>
          </div>

          {/* Pull task: ubah status (FR-10) */}
          <div className="p-4 border border-gray-200 rounded-lg space-y-3">
            <h3 className="font-semibold text-gray-900">Ubah Status Tugas</h3>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Status tugas">
              {STATUS_OPTIONS.map(({ value, label }) => {
                const isActive = task.status === value;
                const isLocked = value === 'DONE' && !canMarkDone;
                const isLoading = updatingStatus === value;

                const stateClass = isActive
                  ? 'bg-blue-600 text-white border-blue-800 cursor-default'
                  : isLocked
                    ? 'bg-gray-100 text-gray-600 border-gray-300 cursor-not-allowed'
                    : 'bg-white text-gray-800 border-gray-400 hover:bg-gray-50 cursor-pointer';

                return (
                  <button
                    key={value}
                    type="button"
                    onClick={() => handleUpdateStatus(value)}
                    aria-pressed={isActive}
                    aria-disabled={isLocked || updatingStatus !== null}
                    title={isLocked ? CANT_DONE_MESSAGE : undefined}
                    className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-lg text-sm font-semibold border-2 transition-colors ${stateClass} ${focusRing}`}
                  >
                    {isLoading && <Spinner />}
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Tooltip tidak muncul di layar sentuh (tablet/HP di bengkel), jadi alasannya ditulis juga */}
            {!canMarkDone && <p className="text-xs text-gray-600">{CANT_DONE_MESSAGE}.</p>}

            {statusError && (
              <p role="alert" className="text-xs font-medium text-red-700">
                {statusError}
              </p>
            )}
          </div>

          {/* Alur review Staff Ahli (FR-11) */}
          {task.status === 'REVIEW' && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg space-y-3">
              <h3 className="font-semibold text-amber-900 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-amber-600" aria-hidden="true" />
                Tindakan Review (Staff Ahli)
              </h3>
              <p className="text-xs text-amber-800">
                Tugas ini menunggu persetujuan Staff Ahli sebelum dapat ditandai selesai.
              </p>
              {!isRejecting ? (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleApprove}
                    className={`flex items-center gap-1 min-h-[44px] px-4 bg-green-700 text-white rounded-lg text-xs font-semibold hover:bg-green-800 cursor-pointer ${focusRing}`}
                  >
                    <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                    Approve (Done)
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsRejecting(true)}
                    className={`min-h-[44px] px-4 bg-red-700 text-white rounded-lg text-xs font-semibold hover:bg-red-800 cursor-pointer ${focusRing}`}
                  >
                    Reject (Revisi)
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  <label htmlFor="revision-note" className="sr-only">
                    Catatan revisi
                  </label>
                  <textarea
                    id="revision-note"
                    placeholder="Masukkan catatan revisi wajib..."
                    value={revisionNote}
                    onChange={(e) => setRevisionNote(e.target.value)}
                    className="w-full p-2 border border-gray-300 rounded text-xs placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600"
                    rows={2}
                  />
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleReject}
                      className={`min-h-[44px] px-4 bg-red-700 text-white rounded text-xs font-semibold cursor-pointer ${focusRing}`}
                    >
                      Kirim Penolakan
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsRejecting(false)}
                      className={`min-h-[44px] px-4 border border-gray-400 rounded text-xs cursor-pointer ${focusRing}`}
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Log aktivitas (FR-10): form + timeline */}
          <section aria-labelledby="log-heading" className="space-y-3">
            <h3 id="log-heading" className="font-semibold text-gray-900">
              Log Aktivitas
            </h3>

            <form onSubmit={handleAddLog} noValidate className="space-y-2">
              <label htmlFor="log-input" className="sr-only">
                Catatan progres pengerjaan
              </label>
              <textarea
                id="log-input"
                rows={3}
                placeholder="Contoh: Telah menyelesaikan perakitan gear motor servo"
                value={logInput}
                onChange={(e) => {
                  setLogInput(e.target.value);
                  if (logError) setLogError('');
                }}
                disabled={isSubmitting}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600 disabled:bg-gray-100 disabled:cursor-not-allowed"
              />
              {logError && (
                <p role="alert" className="text-xs font-medium text-red-700">
                  {logError}
                </p>
              )}
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className={`inline-flex items-center justify-center gap-2 min-h-[44px] px-4 bg-blue-600 text-white rounded-lg text-sm font-semibold hover:bg-blue-700 cursor-pointer disabled:bg-blue-400 disabled:cursor-not-allowed ${focusRing}`}
                >
                  {isSubmitting ? <Spinner /> : <Send className="w-4 h-4" aria-hidden="true" />}
                  {isSubmitting ? 'Mengirim…' : 'Kirim Log'}
                </button>
              </div>
            </form>

            {sortedLogs.length === 0 ? (
              <p className="text-xs text-gray-600 border-2 border-dashed border-gray-200 rounded-lg p-4 text-center">
                Belum ada aktivitas pada tugas ini.
              </p>
            ) : (
              <ol className="space-y-4 border-l-2 border-gray-200 pl-4">
                {sortedLogs.map((log) => (
                  <li key={log.id} className="relative">
                    <span
                      className="absolute -left-[22px] top-1.5 h-2.5 w-2.5 rounded-full bg-blue-600"
                      aria-hidden="true"
                    />
                    <div className="flex flex-wrap items-baseline gap-x-2 text-xs">
                      <span className="font-semibold text-gray-900">{log.user?.name ?? 'Pengguna'}</span>
                      <time dateTime={log.createdAt} className="text-gray-600">
                        {formatTimestamp(log.createdAt)}
                      </time>
                    </div>
                    <p className="mt-0.5 text-sm text-gray-700 whitespace-pre-wrap break-words">
                      {log.message}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
