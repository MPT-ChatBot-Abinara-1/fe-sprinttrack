import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex flex-col items-center justify-center p-4 text-center">
      <p className="text-[11px] uppercase tracking-[0.06em] text-[var(--text-disabled)]">
        ERROR 404
      </p>
      <h2 className="text-[28px] font-medium text-[var(--text-primary)] mt-1">
        Halaman Tidak Ditemukan
      </h2>
      <p className="text-[13px] text-[var(--text-muted)] mt-2">
        Halaman yang Anda tuju tidak tersedia di SprintTrack.
      </p>
      <Link
        href="/"
        className="mt-6 h-9 px-4 inline-flex items-center rounded-[12px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[13px] font-medium hover:brightness-105 transition"
      >
        Kembali ke Kanban
      </Link>
    </div>
  );
}
