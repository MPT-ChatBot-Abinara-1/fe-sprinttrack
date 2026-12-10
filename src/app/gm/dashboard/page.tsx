'use client';

import { useEffect, useMemo, useState } from 'react';
import CountdownTimer from '@/components/gm/countdown-timer';
import GMProtectedRoute from '@/components/gm/gm-protected-route';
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
      return 'bg-[#34D058]/15 text-[#4ADE80] border border-[#34D058]/30';
    case 'Dalam Pengerjaan':
      return 'bg-[#F5C518]/15 text-[#F2C94C] border border-[#F5C518]/30';
    case 'Terkendala (Blocker)':
      return 'bg-[#F0615E]/15 text-[#FCA5A5] border border-[#F0615E]/30';
  }
}

export default function GMDashboardPage() {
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

  return (
    <GMProtectedRoute>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
          <div>
            <p className="text-[12px] font-normal uppercase tracking-[0.04em] text-white/35">
              EXECUTIVE OVERVIEW
            </p>
            <h1 className="text-[24px] font-medium text-white mt-1">
              Executive Dashboard
            </h1>
            <p className="text-[12px] text-white/55 mt-1">
              General Manager — Robot SAR Abinara-1
            </p>
          </div>
          {isLoading && (
            <p className="text-[12px] font-medium text-white/55" role="status">
              Memuat data tugas terbaru...
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <CountdownTimer targetDate={COMPETITION_DATE} />

          <div className="bg-[#0E0E15] rounded-[18px] border border-white/[0.06] p-5">
            <div className="flex items-center gap-2 mb-3">
              <Network className="text-[#B9A6F7]" size={18} strokeWidth={1.5} aria-hidden="true" />
              <h2 className="text-[14px] font-medium text-white">
                Inter-Division Dependencies
              </h2>
            </div>

            <p className="text-[12px] text-white/55">
              Pemantauan progres kesiapan integrasi dan kendala lintas divisi.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              <span className="bg-[#34D058]/15 text-[#4ADE80] border border-[#34D058]/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                Siap Integrasi: {statusCounts['Siap Integrasi']}
              </span>
              <span className="bg-[#F5C518]/15 text-[#F2C94C] border border-[#F5C518]/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                Dalam Pengerjaan: {statusCounts['Dalam Pengerjaan']}
              </span>
              <span className="bg-[#F0615E]/15 text-[#FCA5A5] border border-[#F0615E]/30 px-3 py-1 rounded-[6px] text-[11px] font-medium">
                Terkendala (Blocker): {statusCounts['Terkendala (Blocker)']}
              </span>
            </div>
          </div>
        </div>

        {/* Dependency Matrix */}
        <section
          aria-labelledby="dependency-matrix-heading"
          className="bg-[#0E0E15] rounded-[18px] border border-white/[0.06] p-5"
        >
          <h2
            id="dependency-matrix-heading"
            className="text-[15px] font-medium text-white mb-4"
          >
            Dependency Matrix
          </h2>

          <div className="space-y-5">
            {dependencies.map((division) => (
              <div key={division.division}>
                <h3 className="text-[11px] font-medium uppercase tracking-[0.06em] text-white/45 mb-2.5">
                  {division.division}
                </h3>

                {division.tasks.length === 0 ? (
                  <p className="text-[12px] text-white/50 border border-dashed border-white/[0.08] rounded-[12px] p-3">
                    Belum ada tugas terdaftar pada divisi {division.division}.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {division.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="task-card border border-white/[0.06] p-3.5"
                      >
                        <p className="text-[13px] font-medium text-white mb-2.5">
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
        </section>

        {/* Team Workload */}
        <section
          aria-labelledby="workload-heading"
          className="bg-[#0E0E15] rounded-[18px] border border-white/[0.06] p-5"
        >
          <div className="flex items-center gap-2 mb-1.5">
            <Users className="text-[#B9A6F7]" size={18} strokeWidth={1.5} aria-hidden="true" />
            <h2 id="workload-heading" className="text-[15px] font-medium text-white">
              Beban Kerja Anggota Tim
            </h2>
          </div>

          <p className="text-[12px] text-white/55 mb-5">
            Perbandingan jumlah tugas aktif (belum selesai) per anggota tim.
          </p>

          {developers.length === 0 ? (
            <p className="text-[12px] text-white/55 border border-dashed border-white/[0.08] rounded-[12px] p-6 text-center">
              Belum ada data beban kerja anggota tim yang tersedia.
            </p>
          ) : (
            <div className="w-full h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={developers}
                  margin={{ top: 10, right: 20, left: 0, bottom: 5 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                  <XAxis
                    dataKey="name"
                    stroke="rgba(255,255,255,0.12)"
                    tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 12 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    stroke="rgba(255,255,255,0.12)"
                    tick={{ fill: 'rgba(255,255,255,0.65)', fontSize: 12 }}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#12121A',
                      border: '1px solid rgba(255,255,255,0.12)',
                      borderRadius: '12px',
                      color: '#FFFFFF',
                      fontSize: '12px',
                    }}
                  />
                  <Bar
                    dataKey="tasks"
                    name="Tugas Aktif"
                    fill="#B9A6F7"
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
            className="flex items-start gap-3 bg-[#F5C518]/10 border border-[#F5C518]/25 rounded-[14px] p-4"
          >
            <Info
              className="text-[#F2C94C] shrink-0 mt-0.5"
              size={18}
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <p className="text-[12px] text-[#F2C94C]">{fallbackReason}</p>
          </div>
        )}
      </div>
    </GMProtectedRoute>
  );
}
