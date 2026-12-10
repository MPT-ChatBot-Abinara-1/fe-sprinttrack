'use client';

import { useEffect, useMemo, useState } from 'react';
import { useTheme } from 'next-themes';
import CountdownTimer from '@/components/gm/countdown-timer';
import GMProtectedRoute from '@/components/gm/gm-protected-route';
import { Skeleton } from '@/components/ui/skeleton';
import { fetcher } from '@/lib/api';
import { hasTaskBlocker } from '@/lib/utils';
import type { Division, Task } from '@/types/sprinttrack';
import { Users, Network, Info } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

type DependencyStatus =
  | 'Siap Integrasi'
  | 'Dalam Pengerjaan'
  | 'Terkendala (Blocker)';

interface DependencyItem {
  id: string;
  name: string;
  status: DependencyStatus;
}

interface DivisionGroup {
  division: Division;
  tasks: DependencyItem[];
}

interface DeveloperWorkload {
  name: string;
  tasks: number;
}

const COMPETITION_DATE =
  process.env.NEXT_PUBLIC_COMPETITION_DATE || '2027-06-15T08:00:00+07:00';

const DIVISIONS: Division[] = ['MEKANIK', 'ELEKTRIK', 'PEMROGRAMAN'];

const FALLBACK_DEPENDENCIES: DivisionGroup[] = [
  {
    division: 'MEKANIK',
    tasks: [
      { id: 'fb-m1', name: 'Bracket Design', status: 'Siap Integrasi' },
      { id: 'fb-m2', name: 'Gripper', status: 'Dalam Pengerjaan' },
      { id: 'fb-m3', name: 'Robot Legs', status: 'Terkendala (Blocker)' },
    ],
  },
  {
    division: 'ELEKTRIK',
    tasks: [
      { id: 'fb-e1', name: 'Wiring Harness', status: 'Siap Integrasi' },
      { id: 'fb-e2', name: 'LiPo Battery Power', status: 'Dalam Pengerjaan' },
      {
        id: 'fb-e3',
        name: 'Fire Sensor & IMU BNO055',
        status: 'Terkendala (Blocker)',
      },
    ],
  },
  {
    division: 'PEMROGRAMAN',
    tasks: [
      { id: 'fb-p1', name: 'Maze Navigation', status: 'Dalam Pengerjaan' },
      { id: 'fb-p2', name: 'A* Path Planning', status: 'Siap Integrasi' },
      {
        id: 'fb-p3',
        name: 'Inverse Kinematics Servo Control',
        status: 'Dalam Pengerjaan',
      },
    ],
  },
];

const FALLBACK_DEVELOPERS: DeveloperWorkload[] = [
  { name: 'Budi Santoso', tasks: 4 },
  { name: 'Siti Rahma', tasks: 3 },
  { name: 'Ahmad Faiz', tasks: 2 },
  { name: 'Rina Putri', tasks: 5 },
];

function getDependencyStatus(task: Task): DependencyStatus {
  if (hasTaskBlocker(task)) {
    return 'Terkendala (Blocker)';
  }
  if (task.status === 'DONE') {
    return 'Siap Integrasi';
  }
  return 'Dalam Pengerjaan';
}

function getStatusBadgeClasses(status: DependencyStatus): string {
  switch (status) {
    case 'Siap Integrasi':
      return 'bg-emerald-500/15 text-emerald-700 dark:text-[#4ADE80] border border-emerald-500/30';
    case 'Dalam Pengerjaan':
      return 'bg-amber-500/15 text-amber-800 dark:text-[#F2C94C] border border-amber-500/30';
    case 'Terkendala (Blocker)':
      return 'bg-red-500/15 text-red-700 dark:text-[#FCA5A5] border border-red-500/30';
  }
}

export default function GMDashboardPage() {
  const { resolvedTheme } = useTheme();
  const isDark = resolvedTheme !== 'light';

  const [liveTasks, setLiveTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isUsingFallback, setIsUsingFallback] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function loadDashboardTasks() {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('token') : null;

      if (!token) {
        if (active) {
          setIsUsingFallback(true);
          setFallbackReason(
            'Menampilkan data contoh Abinara-1 karena sesi login belum memiliki token server aktif.'
          );
          setIsLoading(false);
        }
        return;
      }

      try {
        const response = await fetcher<{ data: Task[] }>('/tasks');
        const tasks = Array.isArray(response?.data) ? response.data : [];

        if (!active) return;

        if (tasks.length === 0) {
          setIsUsingFallback(true);
          setFallbackReason(
            'Menampilkan data contoh Abinara-1 karena belum ada tugas aktif yang tercatat di server.'
          );
        } else {
          setLiveTasks(tasks);
          setIsUsingFallback(false);
          setFallbackReason(null);
        }
      } catch (err) {
        if (!active) return;
        const message =
          err instanceof Error ? err.message : 'Server tidak dapat dijangkau';
        setIsUsingFallback(true);
        setFallbackReason(
          `Menampilkan data contoh Abinara-1 karena data tugas gagal dimuat (${message}).`
        );
      } finally {
        if (active) {
          setIsLoading(false);
        }
      }
    }

    loadDashboardTasks();

    return () => {
      active = false;
    };
  }, []);

  const dependencies: DivisionGroup[] = useMemo(() => {
    if (isUsingFallback || liveTasks.length === 0) {
      return FALLBACK_DEPENDENCIES;
    }

    return DIVISIONS.map((division) => ({
      division,
      tasks: liveTasks
        .filter((task) => task.division === division)
        .map((task) => ({
          id: task.id,
          name: task.title,
          status: getDependencyStatus(task),
        })),
    }));
  }, [isUsingFallback, liveTasks]);

  const developers: DeveloperWorkload[] = useMemo(() => {
    if (isUsingFallback || liveTasks.length === 0) {
      return FALLBACK_DEVELOPERS;
    }

    const workloadMap = new Map<string, number>();

    for (const task of liveTasks) {
      const assigneeName = task.assignee?.name?.trim() || 'Belum Ditugaskan';
      if (!workloadMap.has(assigneeName)) {
        workloadMap.set(assigneeName, 0);
      }
      if (task.status !== 'DONE') {
        workloadMap.set(assigneeName, (workloadMap.get(assigneeName) ?? 0) + 1);
      }
    }

    return Array.from(workloadMap.entries())
      .map(([name, tasks]) => ({ name, tasks }))
      .sort((a, b) => b.tasks - a.tasks);
  }, [isUsingFallback, liveTasks]);

  const statusCounts = useMemo(() => {
    const counts: Record<DependencyStatus, number> = {
      'Siap Integrasi': 0,
      'Dalam Pengerjaan': 0,
      'Terkendala (Blocker)': 0,
    };

    for (const group of dependencies) {
      for (const task of group.tasks) {
        counts[task.status] += 1;
      }
    }

    return counts;
  }, [dependencies]);

  const gridStroke = isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.10)';
  const axisStroke = isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.20)';
  const tickFill = isDark ? 'rgba(255,255,255,0.68)' : '#334155';
  const barFill = isDark ? '#B9A6F7' : '#6D4AFF';

  return (
    <GMProtectedRoute>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--text-disabled)]">
              EXECUTIVE OVERVIEW
            </p>
            <h1 className="text-[24px] font-semibold text-[var(--text-primary)] mt-1">
              Executive Dashboard
            </h1>
            <p className="text-[12px] text-[var(--text-muted)] mt-1">
              General Manager — Robot SAR Abinara-1
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <CountdownTimer targetDate={COMPETITION_DATE} />

          <div className="bg-[var(--surface-1)] rounded-[18px] border border-[var(--border-subtle)] p-5">
            <div className="flex items-center gap-2 mb-3">
              <Network className="text-[var(--accent-ink)]" size={18} strokeWidth={1.5} aria-hidden="true" />
              <h2 className="text-[14px] font-semibold text-[var(--text-primary)]">
                Inter-Division Dependencies
              </h2>
            </div>

            <p className="text-[12px] text-[var(--text-muted)]">
              Pemantauan progres kesiapan integrasi dan kendala lintas divisi.
            </p>

            {isLoading ? (
              <div className="mt-4 flex flex-wrap gap-2">
                <Skeleton className="h-7 w-28 rounded-[6px]" />
                <Skeleton className="h-7 w-32 rounded-[6px]" />
                <Skeleton className="h-7 w-32 rounded-[6px]" />
              </div>
            ) : (
              <div className="mt-4 flex flex-wrap gap-2">
                <span className="bg-emerald-500/15 text-emerald-700 dark:text-[#4ADE80] border border-emerald-500/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                  Siap Integrasi: {statusCounts['Siap Integrasi']}
                </span>
                <span className="bg-amber-500/15 text-amber-800 dark:text-[#F2C94C] border border-amber-500/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                  Dalam Pengerjaan: {statusCounts['Dalam Pengerjaan']}
                </span>
                <span className="bg-red-500/15 text-red-700 dark:text-[#FCA5A5] border border-red-500/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                  Terkendala (Blocker): {statusCounts['Terkendala (Blocker)']}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Dependency Matrix */}
        <section
          aria-labelledby="dependency-matrix-heading"
          className="bg-[var(--surface-1)] rounded-[18px] border border-[var(--border-subtle)] p-5"
        >
          <h2
            id="dependency-matrix-heading"
            className="text-[15px] font-semibold text-[var(--text-primary)] mb-4"
          >
            Dependency Matrix
          </h2>

          {isLoading ? (
            <div role="status" aria-busy="true" className="space-y-5">
              <span className="sr-only">Memuat matriks ketergantungan...</span>
              {[0, 1, 2].map((g) => (
                <div key={g} className="space-y-2.5">
                  <Skeleton className="h-3.5 w-24" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {[0, 1, 2].map((c) => (
                      <div
                        key={c}
                        className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-3.5 space-y-2.5"
                      >
                        <Skeleton className="h-4 w-3/4" />
                        <Skeleton className="h-5 w-28 rounded-[6px]" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-5">
              {dependencies.map((division) => (
                <div key={division.division}>
                  <h3 className="text-[11px] font-semibold uppercase tracking-[0.06em] text-[var(--text-muted)] mb-2.5">
                    {division.division}
                  </h3>

                  {division.tasks.length === 0 ? (
                    <p className="text-[12px] text-[var(--text-muted)] border border-dashed border-[var(--border-strong)] rounded-[12px] p-3">
                      Belum ada tugas terdaftar pada divisi {division.division}.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      {division.tasks.map((task) => (
                        <div
                          key={task.id}
                          className="task-card border border-[var(--border-subtle)] p-3.5"
                        >
                          <p className="text-[13px] font-medium text-[var(--text-primary)] mb-2.5">
                            {task.name}
                          </p>

                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-[6px] text-[11px] font-medium ${getStatusBadgeClasses(
                              task.status
                            )}`}
                          >
                            {task.status}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Team Workload */}
        <section
          aria-labelledby="workload-heading"
          className="bg-[var(--surface-1)] rounded-[18px] border border-[var(--border-subtle)] p-5"
        >
          <div className="flex items-center gap-2 mb-1.5">
            <Users className="text-[var(--accent-ink)]" size={18} strokeWidth={1.5} aria-hidden="true" />
            <h2 id="workload-heading" className="text-[15px] font-semibold text-[var(--text-primary)]">
              Beban Kerja Anggota Tim
            </h2>
          </div>

          <p className="text-[12px] text-[var(--text-muted)] mb-5">
            Perbandingan jumlah tugas aktif (belum selesai) per anggota tim.
          </p>

          {isLoading ? (
            <Skeleton className="h-72 w-full rounded-[14px]" />
          ) : developers.length === 0 ? (
            <p className="text-[12px] text-[var(--text-muted)] border border-dashed border-[var(--border-strong)] rounded-[12px] p-6 text-center">
              Belum ada data beban kerja anggota tim yang tersedia.
            </p>
          ) : (
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={developers}
                  margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} />
                  <XAxis
                    dataKey="name"
                    stroke={axisStroke}
                    tick={{ fill: tickFill, fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke={axisStroke}
                    tick={{ fill: tickFill, fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: isDark ? '#12121A' : '#FFFFFF',
                      border: `1px solid ${isDark ? 'rgba(255,255,255,0.14)' : 'rgba(15,23,42,0.16)'}`,
                      borderRadius: '12px',
                      color: isDark ? '#FFFFFF' : '#0F172A',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="tasks"
                    name="Tugas Aktif"
                    fill={barFill}
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {isUsingFallback && fallbackReason && (
          <div
            role="status"
            className="flex items-start gap-3 bg-amber-500/10 border border-amber-500/25 rounded-[14px] p-4"
          >
            <Info
              className="text-amber-700 dark:text-[#F2C94C] shrink-0 mt-0.5"
              size={18}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-[12px] text-amber-800 dark:text-[#F2C94C]">{fallbackReason}</p>
          </div>
        )}
      </div>
    </GMProtectedRoute>
  );
}
