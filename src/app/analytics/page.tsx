'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import Link from 'next/link';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { Download, CheckCircle, AlertTriangle } from 'lucide-react';
import { ProtectedRoute } from '@/components/protected-route';
import { fetcher } from '@/lib/api';
import type { Division } from '@/types/sprinttrack';

/* ---------- Tipe data sesuai respons be-sprinttrack (sprint.controller.ts) ---------- */
// Catatan: BurndownPoint di types/sprinttrack.ts TIDAK sama dengan respons API
// (API: day, date, ideal, actual). Karena itu tipe API didefinisikan di sini.
interface ActiveSprint {
  id: string;
  name: string;
  startDate: string;
  endDate: string;
  isActive: boolean;
}

interface BurndownApiPoint {
  day: string; // "Hari 1", "Hari 2", ...
  date: string; // "YYYY-MM-DD" (WIB)
  ideal: number;
  actual: number | null; // null = hari itu belum terjadi
}

interface DivisionBlocker {
  taskCode: string;
  taskTitle: string;
  message: string;
  createdAt: string;
}

interface DivisionReport {
  division: Division;
  totalTasks: number;
  totalDone: number;
  totalPending: number;
  completionRate: number;
  blockers: DivisionBlocker[];
}

interface SprintReport {
  sprint: ActiveSprint;
  summary: {
    totalTasks: number;
    totalDone: number;
    totalPending: number;
    completionRate: number;
    kpiTargetMet: boolean;
    averageReviewTime: number; // jam; 0 = belum ada data
    reviewTargetMet: boolean;
  };
  divisions: DivisionReport[];
  generatedAt: string;
}

/* ---------- Konstanta & fungsi bantu ---------- */
const DIVISION_LABEL: Record<Division, string> = {
  MEKANIK: 'Mekanik',
  ELEKTRIK: 'Elektrik',
  PEMROGRAMAN: 'Pemrograman',
};

// Sembunyikan Navbar saat dicetak, dan atur margin kertas.
const PRINT_CSS = `
@page { margin: 16mm; }
@media print { body > header { display: none !important; } }
`;

const focusRing =
  'focus:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A10]';

const TZ = 'Asia/Jakarta'; // backend menghitung hari dalam WIB

function fmtNum(n: number): string {
  return n.toLocaleString('id-ID', { maximumFractionDigits: 1 });
}

function fmtDate(iso: string): string {
  return new Date(iso).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: TZ,
  });
}

function fmtDateTime(iso: string): string {
  return new Date(iso).toLocaleString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TZ,
  });
}

function fmtDateKey(key: string): string {
  return new Date(`${key}T12:00:00+07:00`).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    timeZone: TZ,
  });
}

function errorMessage(err: unknown): string {
  if (err instanceof TypeError) return 'Tidak dapat terhubung ke server. Periksa koneksi internet Anda.';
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

function KpiCard(props: { title: string; value: string; valueClass: string; children: ReactNode }) {
  return (
    <div className="bg-[#12121A] p-5 rounded-[14px] border border-white/[0.06]">
      <p className="text-[12px] font-medium text-white/60">{props.title}</p>
      <p className={`text-[26px] font-semibold mt-1.5 tracking-tight ${props.valueClass}`}>{props.value}</p>
      <div className="mt-1.5">{props.children}</div>
    </div>
  );
}

/* ---------- Tooltip kustom: bandingkan ideal vs aktual pada hari itu ---------- */
function BurndownTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: BurndownApiPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const p = payload[0].payload;

  let selisih = '';
  if (p.actual !== null) {
    const diff = p.actual - p.ideal;
    if (Math.abs(diff) < 0.05) selisih = 'Tepat sesuai rencana';
    else if (diff > 0) selisih = `Tertinggal ${fmtNum(diff)} tugas dari rencana`;
    else selisih = `Lebih cepat ${fmtNum(Math.abs(diff))} tugas dari rencana`;
  }

  return (
    <div className="rounded-[12px] border border-white/[0.12] bg-[#12121A] p-3 text-xs shadow-xl">
      <p className="font-semibold text-white">
        {p.day} <span className="font-normal text-white/55">({fmtDateKey(p.date)})</span>
      </p>
      <p className="mt-1 text-white/70">Ideal: {fmtNum(p.ideal)} tugas tersisa</p>
      <p className="text-[#B9A6F7] font-semibold">
        Aktual: {p.actual === null ? 'belum ada data' : `${fmtNum(p.actual)} tugas tersisa`}
      </p>
      {selisih && <p className="mt-1 text-white/65">{selisih}</p>}
    </div>
  );
}

/* ---------- Halaman ---------- */
// Dibungkus ProtectedRoute (dari main): tanpa token, pengguna dialihkan ke /login.
// Isi halaman dipisah ke AnalyticsContent supaya baru aktif (mengambil data) setelah lolos pengecekan.
export default function AnalyticsPage() {
  return (
    <ProtectedRoute>
      <AnalyticsContent />
    </ProtectedRoute>
  );
}

function AnalyticsContent() {
  const [sprints, setSprints] = useState<ActiveSprint[]>([]);
  const [selectedSprintId, setSelectedSprintId] = useState('');
  const [burndownData, setBurndownData] = useState<BurndownApiPoint[]>([]);
  const [summaryReport, setSummaryReport] = useState<SprintReport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState('');
  const [exportError, setExportError] = useState('');
  const [needsLogin, setNeedsLogin] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  // 1) Ambil sprint aktif
  useEffect(() => {
    let ignore = false;

    async function loadSprint() {
      setIsLoading(true);
      setError('');
      setNeedsLogin(false);

      // Semua endpoint sprint butuh token login
      if (!localStorage.getItem('token')) {
        setNeedsLogin(true);
        setIsLoading(false);
        return;
      }

      try {
        const res = await fetcher<{ data: ActiveSprint }>('/sprints/active');
        if (ignore) return;
        setSprints([res.data]);
        setSelectedSprintId(res.data.id);
      } catch (err) {
        if (ignore) return;
        setError(errorMessage(err));
        setIsLoading(false);
      }
    }

    loadSprint();
    return () => {
      ignore = true;
    };
  }, [reloadKey]);

  // 2) Ambil burndown + laporan untuk sprint terpilih
  useEffect(() => {
    if (!selectedSprintId) return;
    let ignore = false;

    async function loadData() {
      setIsLoading(true);
      setError('');
      try {
        const [burndown, report] = await Promise.all([
          fetcher<{ data: BurndownApiPoint[] }>(`/sprints/${selectedSprintId}/burndown`),
          fetcher<{ data: SprintReport }>(`/sprints/${selectedSprintId}/report`),
        ]);
        if (ignore) return;
        setBurndownData(burndown.data);
        setSummaryReport(report.data);
      } catch (err) {
        if (!ignore) setError(errorMessage(err));
      } finally {
        if (!ignore) setIsLoading(false);
      }
    }

    loadData();
    return () => {
      ignore = true;
    };
  }, [selectedSprintId, reloadKey]);

  // Ekspor: ambil laporan terbaru, lalu buka tampilan cetak (pilih "Simpan sebagai PDF")
  const handleExport = async () => {
    if (!selectedSprintId || isExporting) return;
    setExportError('');
    setIsExporting(true);
    try {
      const res = await fetcher<{ data: SprintReport }>(`/sprints/${selectedSprintId}/report`);
      flushSync(() => setSummaryReport(res.data)); // pastikan layar cetak sudah terisi data terbaru
      window.print();
    } catch (err) {
      setExportError(errorMessage(err));
    } finally {
      setIsExporting(false);
    }
  };

  /* ---- Turunan data untuk tampilan ---- */
  const summary = summaryReport?.summary;
  const hasTasks = (summary?.totalTasks ?? 0) > 0;
  const actualCount = burndownData.filter((p) => p.actual !== null).length;
  const chartEmpty = burndownData.length === 0 || !hasTasks || actualCount === 0;

  return (
    <>
      <style>{PRINT_CSS}</style>

      {/* ===== Tampilan layar (disembunyikan saat dicetak) ===== */}
      <div className="print:hidden px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Header & pemilih sprint */}
        <div className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-normal uppercase tracking-[0.04em] text-white/35">
              INSIGHTS &amp; REPORT
            </p>
            <h1 className="text-[24px] font-medium text-white tracking-tight mt-1">
              Analitik &amp; Laporan Sprint
            </h1>
            <p className="text-[12px] text-white/55 mt-1">
              Visualisasi Burndown Chart dan rekap performa lintas divisi Tim Robotik Abinara.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {sprints.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="sprint-select" className="text-[12px] font-medium text-white/60">
                  Sprint:
                </label>
                <select
                  id="sprint-select"
                  value={selectedSprintId}
                  onChange={(e) => setSelectedSprintId(e.target.value)}
                  className={`h-9 text-[12px] font-medium border border-white/[0.08] rounded-[10px] px-3 bg-[#12121A] text-white cursor-pointer ${focusRing}`}
                >
                  {sprints.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                      {s.isActive ? ' (aktif)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={handleExport}
              disabled={!selectedSprintId || isLoading || isExporting}
              className={`inline-flex items-center justify-center gap-2 h-9 px-4 bg-[#B9A6F7] text-[#14102A] rounded-[12px] text-[13px] font-medium hover:brightness-105 hover:shadow-[0_0_24px_rgba(185,166,247,0.35)] transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${focusRing}`}
            >
              {isExporting ? <Spinner /> : <Download className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />}
              {isExporting ? 'Menyiapkan…' : 'Unduh Laporan PDF'}
            </button>
          </div>
        </div>

        {exportError && (
          <p role="alert" className="rounded-[12px] border border-[#F0615E]/30 bg-[#F0615E]/10 px-4 py-3 text-[13px] font-medium text-[#FCA5A5]">
            Gagal menyiapkan laporan: {exportError}
          </p>
        )}

        {/* ---- Belum login ---- */}
        {needsLogin && (
          <div role="alert" className="rounded-[14px] border border-[#F5C518]/30 bg-[#F5C518]/10 p-6 text-[13px] text-[#F2C94C]">
            <p className="font-medium">Masuk terlebih dahulu untuk melihat analitik sprint.</p>
            <Link
              href="/login"
              className={`mt-3 inline-flex items-center h-9 px-4 rounded-[10px] bg-[#B9A6F7] text-[#14102A] font-medium hover:brightness-105 cursor-pointer ${focusRing}`}
            >
              Ke halaman masuk
            </Link>
          </div>
        )}

        {/* ---- Gagal memuat ---- */}
        {!needsLogin && error && (
          <div role="alert" className="rounded-[14px] border border-[#F0615E]/30 bg-[#F0615E]/10 p-6 text-[13px] text-[#FCA5A5]">
            <p className="font-medium">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((k) => k + 1)}
              className={`mt-3 h-9 px-4 rounded-[10px] border border-[#F0615E]/40 text-[#FCA5A5] font-medium hover:bg-[#F0615E]/15 cursor-pointer ${focusRing}`}
            >
              Coba lagi
            </button>
          </div>
        )}

        {/* ---- Memuat ---- */}
        {!needsLogin && !error && isLoading && (
          <div role="status" aria-busy="true" className="space-y-6">
            <span className="sr-only">Memuat data analitik…</span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-28 rounded-[14px] bg-[#12121A] border border-white/[0.06] animate-pulse motion-reduce:animate-none" />
              ))}
            </div>
            <div className="h-96 rounded-[18px] bg-[#12121A] border border-white/[0.06] animate-pulse motion-reduce:animate-none" />
          </div>
        )}

        {/* ---- Konten ---- */}
        {!needsLogin && !error && !isLoading && summary && (
          <>
            {/* Kartu ringkasan metrik (KPI) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <KpiCard
                title="Tingkat Penyelesaian (Target ≥ 80%)"
                value={hasTasks ? `${fmtNum(summary.completionRate)}%` : '—'}
                valueClass={!hasTasks ? 'text-white/70' : summary.kpiTargetMet ? 'text-[#4ADE80]' : 'text-[#F0615E]'}
              >
                {hasTasks ? (
                  <>
                    <p className="text-[12px] text-white/55">
                      {summary.totalDone} dari {summary.totalTasks} tugas telah selesai
                    </p>
                    <p
                      className={`mt-1 flex items-center gap-1 text-[12px] font-medium ${
                        summary.kpiTargetMet ? 'text-[#4ADE80]' : 'text-[#F0615E]'
                      }`}
                    >
                      {summary.kpiTargetMet ? (
                        <CheckCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {summary.kpiTargetMet ? 'Target tercapai' : 'Di bawah target'}
                    </p>
                  </>
                ) : (
                  <p className="text-[12px] text-white/55">Belum ada tugas pada sprint ini</p>
                )}
              </KpiCard>

              <KpiCard
                title="Tugas Pending / Tertunda"
                value={`${summary.totalPending} Tugas`}
                valueClass="text-[#F59E42]"
              >
                <p className="text-[12px] text-white/55">
                  {summary.totalPending === 0
                    ? 'Semua tugas selesai'
                    : (summaryReport?.divisions ?? [])
                        .map((d) => `${DIVISION_LABEL[d.division]} ${d.totalPending}`)
                        .join(' · ')}
                </p>
              </KpiCard>

              <KpiCard
                title="Kecepatan Respons Review"
                value={
                  summary.averageReviewTime === 0 ? '—' : summary.reviewTargetMet ? '< 24 Jam' : '≥ 24 Jam'
                }
                valueClass={
                  summary.averageReviewTime === 0
                    ? 'text-white/70'
                    : summary.reviewTargetMet
                      ? 'text-[#B9A6F7]'
                      : 'text-[#F0615E]'
                }
              >
                <p className="text-[12px] text-white/55">
                  {summary.averageReviewTime === 0
                    ? 'Belum ada tugas yang selesai melalui review'
                    : `Rata-rata ${fmtNum(summary.averageReviewTime)} jam (target < 24 jam)`}
                </p>
              </KpiCard>
            </div>

            {/* Grafik Burndown */}
            <section aria-labelledby="burndown-heading" className="bg-[#0E0E15] p-6 rounded-[18px] border border-white/[0.06] space-y-4">
              <div>
                <h2 id="burndown-heading" className="text-[15px] font-medium text-white">
                  Burndown Chart
                </h2>
                <p className="text-[12px] text-white/55 mt-0.5">
                  Perbandingan garis ideal dengan sisa tugas aktual per hari. Garis aktual yang berada di atas
                  garis ideal berarti pekerjaan tertinggal dari rencana.
                </p>
              </div>

              {chartEmpty ? (
                <div className="flex h-80 flex-col items-center justify-center rounded-[14px] border border-dashed border-white/[0.1] px-4 text-center">
                  <p className="text-[14px] font-medium text-white">Belum ada data pengerjaan</p>
                  <p className="mt-1 max-w-md text-[12px] text-white/55">
                    {!hasTasks
                      ? 'Sprint ini belum memiliki tugas. Grafik akan muncul setelah tugas ditambahkan dan mulai dikerjakan.'
                      : 'Sprint belum dimulai. Grafik akan muncul setelah hari pertama berjalan.'}
                  </p>
                </div>
              ) : (
                <>
                  {actualCount === 1 && (
                    <p className="text-[12px] text-white/65">
                      Sprint baru dimulai. Garis aktual akan bertambah satu titik setiap hari.
                    </p>
                  )}
                  <div className="h-80 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={burndownData} margin={{ top: 10, right: 30, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                        <XAxis
                          dataKey="day"
                          stroke="rgba(255,255,255,0.12)"
                          tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }}
                          label={{
                            value: 'Hari kalender sprint',
                            position: 'insideBottom',
                            offset: -12,
                            fontSize: 12,
                            fill: 'rgba(255,255,255,0.55)',
                          }}
                        />
                        <YAxis
                          allowDecimals={false}
                          stroke="rgba(255,255,255,0.12)"
                          tick={{ fontSize: 12, fill: 'rgba(255,255,255,0.65)' }}
                          label={{
                            value: 'Sisa tugas',
                            angle: -90,
                            position: 'insideLeft',
                            fontSize: 12,
                            fill: 'rgba(255,255,255,0.55)',
                          }}
                        />
                        <Tooltip content={<BurndownTooltip />} />
                        <Legend
                          verticalAlign="top"
                          height={36}
                          wrapperStyle={{ fontSize: '12px' }}
                          formatter={(value: string) => <span style={{ color: 'rgba(255,255,255,0.75)' }}>{value}</span>}
                        />
                        {/* Ideal: putus-putus abu-abu netral */}
                        <Line
                          type="linear"
                          dataKey="ideal"
                          name="Garis Ideal (putus-putus)"
                          stroke="#9ca3af"
                          strokeDasharray="5 5"
                          strokeWidth={2}
                          dot={false}
                        />
                        {/* Aktual: solid tebal aksen lavender/biru terang */}
                        <Line
                          type="linear"
                          dataKey="actual"
                          name="Sisa Aktual (garis tebal)"
                          stroke="#B9A6F7"
                          strokeWidth={3}
                          dot={{ r: 4, fill: '#B9A6F7' }}
                          activeDot={{ r: 6, fill: '#FFFFFF' }}
                          connectNulls={false}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>

                  {/* Versi tabel untuk pembaca layar */}
                  <table className="sr-only">
                    <caption>Data burndown per hari</caption>
                    <thead>
                      <tr>
                        <th>Hari</th>
                        <th>Tanggal</th>
                        <th>Ideal</th>
                        <th>Aktual</th>
                      </tr>
                    </thead>
                    <tbody>
                      {burndownData.map((p) => (
                        <tr key={p.date}>
                          <td>{p.day}</td>
                          <td>{fmtDateKey(p.date)}</td>
                          <td>{fmtNum(p.ideal)}</td>
                          <td>{p.actual === null ? 'belum ada data' : fmtNum(p.actual)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </>
              )}
            </section>
          </>
        )}
      </div>

      {/* ===== Tampilan cetak / PDF (hanya muncul saat dicetak) ===== */}
      {summaryReport && <PrintReport report={summaryReport} />}
    </>
  );
}

/* ---------- Laporan siap cetak: rekap performa per divisi ---------- */
function PrintReport({ report }: { report: SprintReport }) {
  const { sprint, summary, divisions } = report;
  const th = 'border border-gray-700 px-2 py-1 text-left font-semibold';
  const td = 'border border-gray-700 px-2 py-1';
  const blockers = divisions.flatMap((d) => d.blockers.map((b) => ({ ...b, division: d.division })));

  return (
    <section className="hidden print:block text-black text-sm pr-1">
      <h1 className="text-xl font-bold">Laporan Performa Sprint</h1>
      <p className="mt-1">
        {sprint.name} · Periode {fmtDate(sprint.startDate)} – {fmtDate(sprint.endDate)}
      </p>
      <p className="text-xs">Dibuat: {fmtDateTime(report.generatedAt)}</p>

      <h2 className="mt-6 mb-2 text-base font-bold">Ringkasan</h2>
      <table className="w-full border-collapse">
        <tbody>
          <tr>
            <th className={th}>Total tugas</th>
            <td className={td}>{summary.totalTasks}</td>
          </tr>
          <tr>
            <th className={th}>Tugas selesai</th>
            <td className={td}>{summary.totalDone}</td>
          </tr>
          <tr>
            <th className={th}>Tugas tertunda</th>
            <td className={td}>{summary.totalPending}</td>
          </tr>
          <tr>
            <th className={th}>Tingkat penyelesaian</th>
            <td className={td}>
              {fmtNum(summary.completionRate)}% (target ≥ 80%: {summary.kpiTargetMet ? 'tercapai' : 'belum tercapai'})
            </td>
          </tr>
          <tr>
            <th className={th}>Rata-rata waktu review</th>
            <td className={td}>
              {summary.averageReviewTime === 0
                ? 'Belum ada data'
                : `${fmtNum(summary.averageReviewTime)} jam (target < 24 jam: ${
                    summary.reviewTargetMet ? 'tercapai' : 'belum tercapai'
                  })`}
            </td>
          </tr>
        </tbody>
      </table>

      <h2 className="mt-6 mb-2 text-base font-bold">Rekapitulasi per Divisi</h2>
      <table className="w-full border-collapse">
        <thead>
          <tr>
            <th className={th}>Divisi</th>
            <th className={th}>Total</th>
            <th className={th}>Selesai</th>
            <th className={th}>Tertunda</th>
            <th className={th}>Penyelesaian</th>
          </tr>
        </thead>
        <tbody>
          {divisions.map((d) => (
            <tr key={d.division}>
              <td className={td}>{DIVISION_LABEL[d.division]}</td>
              <td className={td}>{d.totalTasks}</td>
              <td className={td}>{d.totalDone}</td>
              <td className={td}>{d.totalPending}</td>
              <td className={td}>{fmtNum(d.completionRate)}%</td>
            </tr>
          ))}
        </tbody>
      </table>

      <h2 className="mt-6 mb-2 text-base font-bold">Kendala (Blocker) Tercatat</h2>
      {blockers.length === 0 ? (
        <p>Tidak ada kendala yang tercatat pada sprint ini.</p>
      ) : (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={th}>Divisi</th>
              <th className={th}>Tugas</th>
              <th className={th}>Kendala</th>
              <th className={th}>Waktu</th>
            </tr>
          </thead>
          <tbody>
            {blockers.map((b, i) => (
              <tr key={`${b.taskCode}-${i}`}>
                <td className={td}>{DIVISION_LABEL[b.division]}</td>
                <td className={td}>
                  {b.taskCode} · {b.taskTitle}
                </td>
                <td className={td}>{b.message}</td>
                <td className={td}>{fmtDateTime(b.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
