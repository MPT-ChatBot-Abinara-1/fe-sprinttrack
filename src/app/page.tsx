'use client';

import { ProtectedRoute } from '@/components/protected-route';
import { useEffect, useState } from 'react';
import type { ActivityLog, Division, Task, TaskStatus } from '@/types/sprinttrack';
import { KanbanColumn } from '@/components/kanban-column';
import { TaskDetailModal } from '@/components/task-detail-modal';
import { fetcher } from '@/lib/api';
import { getUser } from '@/lib/auth';
import { getSocket } from '@/lib/socket';
import { isTaskAtRisk } from '@/lib/utils';
import { AlertOctagon, Filter, X } from 'lucide-react';

function createInitialTasks(): Task[] {
  const now = Date.now();
  const hours = (h: number) => new Date(now + h * 3_600_000).toISOString();

  return [
    {
      id: 'T-101',
      code: 101,
      title: 'Desain Mekanisme Penjepit Sensor Kebakaran',
      description:
        'Rancang modul bracket penjepit menggunakan SolidWorks dan ekspor ke STL untuk 3D Print.',
      status: 'TODO',
      priority: 'HIGH',
      division: 'MEKANIK',
      assigneeId: 'u-1',
      assignee: {
        id: 'u-1',
        name: 'Budi Santoso',
        email: 'budi@abinara.its.ac.id',
        phone: '6281234567890',
        role: 'STAFF',
        division: 'MEKANIK',
      },
      deadline: hours(14),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      id: 'T-102',
      code: 102,
      title: 'Kalibrasi Pembacaan Sensor IMU BNO055 via I2C',
      description:
        'Implementasi filter Kalman dan verifikasi stabilitas orientasi robot saat bergerak cepat.',
      status: 'IN_PROGRESS',
      priority: 'CRITICAL',
      division: 'ELEKTRIK',
      assigneeId: 'u-2',
      assignee: {
        id: 'u-2',
        name: 'Siti Rahma',
        email: 'siti@abinara.its.ac.id',
        phone: '6289876543210',
        role: 'STAFF',
        division: 'ELEKTRIK',
      },
      deadline: hours(30),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      id: 'T-103',
      code: 103,
      title: 'Algoritma Path Planning A* pada Navigasi Maze',
      description:
        'Optimasi waktu pencarian rute pada peta grid 2D dan pengujian integrasi dengan ROS2 node.',
      status: 'REVIEW',
      priority: 'MEDIUM',
      division: 'PEMROGRAMAN',
      assigneeId: 'u-3',
      assignee: {
        id: 'u-3',
        name: 'Ahmad Faiz',
        email: 'faiz@abinara.its.ac.id',
        phone: '6281122334455',
        role: 'STAFF',
        division: 'PEMROGRAMAN',
      },
      deadline: hours(36),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      id: 'T-104',
      code: 104,
      title: 'Wiring Harness Motor Servo Dynamixel',
      description:
        'Penyusunan kabel daya dan sinyal TTL pada kaki robot sisi kanan.',
      status: 'DONE',
      priority: 'LOW',
      division: 'ELEKTRIK',
      assigneeId: 'u-2',
      assignee: {
        id: 'u-2',
        name: 'Siti Rahma',
        email: 'siti@abinara.its.ac.id',
        phone: '6289876543210',
        role: 'STAFF',
        division: 'ELEKTRIK',
      },
      deadline: hours(-24),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
    {
      id: 'T-105',
      code: 105,
      title: 'Integrasi Sensor Ultrasonik HC-SR04 pada Chasis',
      description:
        'Pemasangan 4 sensor jarak untuk deteksi dinding koridor sebelum uji coba labirin.',
      status: 'TODO',
      priority: 'MEDIUM',
      division: 'ELEKTRIK',
      assigneeId: 'u-2',
      assignee: {
        id: 'u-2',
        name: 'Siti Rahma',
        email: 'siti@abinara.its.ac.id',
        phone: '6289876543210',
        role: 'STAFF',
        division: 'ELEKTRIK',
      },
      deadline: hours(36),
      createdAt: new Date(now).toISOString(),
      updatedAt: new Date(now).toISOString(),
    },
  ];
}

export default function KanbanPage() {
  const [tasks, setTasks] = useState<Task[]>(() => createInitialTasks());
  const [selectedDivision, setSelectedDivision] = useState<Division | 'ALL'>('ALL');
  const [showOnlyRiskyTasks, setShowOnlyRiskyTasks] = useState(false);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  const [blockerTargetTask, setBlockerTargetTask] = useState<Task | null>(null);
  const [blockerNote, setBlockerNote] = useState('');
  const [isSubmittingBlocker, setIsSubmittingBlocker] = useState(false);
  const [blockerError, setBlockerError] = useState('');

  // Fetch real tasks from GET /tasks when authenticated, falling back cleanly to sample data
  useEffect(() => {
    let active = true;

    async function loadTasks() {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) return;

      try {
        const response = await fetcher<{ data?: Task[] }>('/tasks');
        const fetched = Array.isArray(response?.data) ? response.data : [];
        if (active && fetched.length > 0) {
          setTasks(fetched);
        }
      } catch {
        // Keep starter Abinara-1 sample tasks when backend is offline or unauthenticated
      }
    }

    loadTasks();

    return () => {
      active = false;
    };
  }, []);

  // FR-07: Real-time update listener via WebSocket
  useEffect(() => {
    const socket = getSocket();

    const handleTaskUpdated = (
      updatedTask: Partial<Task> & { taskId?: string; id?: string; code?: number }
    ) => {
      const targetId = updatedTask.taskId || updatedTask.id;
      if (!targetId && updatedTask.code === undefined) return;

      const matchesTask = (t: Task) =>
        (targetId !== undefined && t.id === targetId) ||
        (updatedTask.code !== undefined &&
          (t.code === updatedTask.code || t.id === `T-${updatedTask.code}`));

      setTasks((prev) =>
        prev.map((t) => (matchesTask(t) ? ({ ...t, ...updatedTask } as Task) : t))
      );

      setSelectedTask((prev) =>
        prev && matchesTask(prev) ? ({ ...prev, ...updatedTask } as Task) : prev
      );
    };

    socket.on('task:updated', handleTaskUpdated);

    return () => {
      socket.off('task:updated', handleTaskUpdated);
    };
  }, []);

  // Escape closes blocker dialog
  useEffect(() => {
    if (!blockerTargetTask) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBlockerTargetTask(null);
        setBlockerNote('');
        setBlockerError('');
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [blockerTargetTask]);

  const appendLogToTask = (taskId: string, newLog: ActivityLog) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, logs: [...(t.logs ?? []), newLog] } : t
      )
    );
    setSelectedTask((prev) =>
      prev && prev.id === taskId
        ? { ...prev, logs: [...(prev.logs ?? []), newLog] }
        : prev
    );
  };

  const openBlockerDialog = (task: Task) => {
    setBlockerTargetTask(task);
    setBlockerNote('');
    setBlockerError('');
  };

  const handleSubmitBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockerTargetTask) return;

    const trimmed = blockerNote.trim();
    if (!trimmed) {
      setBlockerError('Mohon jelaskan kendala yang dihadapi.');
      return;
    }

    const message = `[BLOCKER]: ${trimmed}`;
    const currentUser = getUser();
    const localLog: ActivityLog = {
      id: `blocker-${Date.now()}`,
      taskId: blockerTargetTask.id,
      userId: currentUser?.id || 'local-user',
      user: currentUser ?? undefined,
      message,
      createdAt: new Date().toISOString(),
    };

    // Update local task state immediately so the BLOCKER badge appears right away
    appendLogToTask(blockerTargetTask.id, localLog);

    setIsSubmittingBlocker(true);
    setBlockerError('');

    try {
      await fetcher(`/tasks/${blockerTargetTask.id}/logs`, {
        method: 'POST',
        body: JSON.stringify({ message }),
      });

      setBlockerTargetTask(null);
      setBlockerNote('');
    } catch (error) {
      setBlockerError(
        error instanceof Error
          ? `${error.message}. Label BLOCKER tetap ditampilkan secara lokal.`
          : 'Gagal mengirim laporan ke server. Label BLOCKER tetap ditampilkan secara lokal.'
      );
    } finally {
      setIsSubmittingBlocker(false);
    }
  };

  // FR-08: Filter papan Kanban per divisi + Early Warning risk filter
  const divisionFilteredTasks = tasks.filter((task) =>
    selectedDivision === 'ALL' ? true : task.division === selectedDivision
  );

  const riskyCount = divisionFilteredTasks.filter((task) =>
    isTaskAtRisk(task.deadline, task.status)
  ).length;

  const filteredTasks = divisionFilteredTasks.filter((task) =>
    showOnlyRiskyTasks ? isTaskAtRisk(task.deadline, task.status) : true
  );

  const columns: { status: TaskStatus; title: string }[] = [
    { status: 'TODO', title: 'To Do' },
    { status: 'IN_PROGRESS', title: 'In Progress' },
    { status: 'REVIEW', title: 'Review' },
    { status: 'DONE', title: 'Done' },
  ];

  return (
    <ProtectedRoute>
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        {/* Header Dashboard & Filter Divisi (FR-08) */}
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
              Papan Kanban Sprint 1
            </h1>
            <p className="text-xs text-gray-600 mt-1">
              Pantau dan perbarui status tugas teknis Tim Robotik Abinara secara real-time.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center space-x-2">
              <Filter className="w-4 h-4 text-gray-600" aria-hidden="true" />
              <label
                htmlFor="division-filter"
                className="text-xs font-semibold text-gray-700"
              >
                Filter Divisi:
              </label>
              <select
                id="division-filter"
                value={selectedDivision}
                onChange={(e) =>
                  setSelectedDivision(e.target.value as Division | 'ALL')
                }
                className="text-xs font-medium border border-gray-300 rounded-lg px-3 py-1.5 bg-white text-gray-900 shadow-sm cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-600"
              >
                <option value="ALL">Semua Divisi</option>
                <option value="MEKANIK">Mekanik</option>
                <option value="ELEKTRIK">Elektrik</option>
                <option value="PEMROGRAMAN">Pemrograman</option>
              </select>
            </div>

            <button
              type="button"
              aria-pressed={showOnlyRiskyTasks}
              onClick={() => setShowOnlyRiskyTasks((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 ${
                showOnlyRiskyTasks
                  ? 'bg-red-700 text-white border-red-800 hover:bg-red-800'
                  : 'bg-white text-gray-800 border-gray-300 hover:bg-gray-50'
              }`}
            >
              🔥 Tugas Berisiko ({riskyCount})
            </button>
          </div>
        </div>

        {/* Grid 4 Kolom Kanban (FR-06) */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {columns.map((col) => (
            <KanbanColumn
              key={col.status}
              status={col.status}
              title={col.title}
              tasks={filteredTasks.filter((t) => t.status === col.status)}
              onTaskClick={(task) => setSelectedTask(task)}
              onReportBlocker={openBlockerDialog}
            />
          ))}
        </div>

        {/* Drawer / Modal Detail Tugas (FR-09, FR-10, FR-11) */}
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onLogAdded={appendLogToTask}
          onReportBlocker={openBlockerDialog}
          onStatusChange={(taskId, newStatus, revisionNote) => {
            setTasks((prev) =>
              prev.map((t) =>
                t.id === taskId
                  ? {
                      ...t,
                      status: newStatus,
                      ...(revisionNote !== undefined
                        ? { reviewDecision: 'REJECTED', revisionNote }
                        : newStatus === 'DONE'
                          ? { reviewDecision: 'APPROVED', revisionNote: undefined }
                          : {}),
                    }
                  : t
              )
            );
            setSelectedTask(null);
          }}
        />

        {/* Modal Lapor Blocker */}
        {blockerTargetTask && (
          <div
            className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4"
            role="dialog"
            aria-modal="true"
            aria-labelledby="blocker-modal-title"
          >
            <div className="bg-white rounded-xl shadow-xl w-full max-w-md border border-gray-200 overflow-hidden">
              <div className="flex items-start justify-between gap-3 p-4 border-b border-gray-200">
                <div className="flex items-center gap-2">
                  <AlertOctagon
                    className="w-5 h-5 text-red-700 shrink-0"
                    aria-hidden="true"
                  />
                  <div>
                    <h2
                      id="blocker-modal-title"
                      className="text-base font-bold text-gray-900"
                    >
                      Lapor Blocker
                    </h2>
                    <p className="text-xs text-gray-600 line-clamp-1">
                      {blockerTargetTask.title}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setBlockerTargetTask(null);
                    setBlockerNote('');
                    setBlockerError('');
                  }}
                  aria-label="Tutup dialog lapor blocker"
                  className="p-1 rounded-lg text-gray-600 hover:text-gray-900 hover:bg-gray-100 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>

              <form onSubmit={handleSubmitBlocker} className="p-4 space-y-4">
                <div>
                  <label
                    htmlFor="blocker-note"
                    className="block text-sm font-semibold text-gray-800 mb-1.5"
                  >
                    Apa kendala yang Anda hadapi saat ini?
                  </label>
                  <textarea
                    id="blocker-note"
                    rows={3}
                    value={blockerNote}
                    onChange={(e) => setBlockerNote(e.target.value)}
                    placeholder="Contoh: Kabel konektor motor belum tersedia di lab..."
                    className="w-full p-3 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-red-600"
                  />
                </div>

                {blockerError && (
                  <p
                    role="alert"
                    className="text-xs font-medium text-[#991b1b] bg-[#fee2e2] border border-red-300 rounded-md p-2.5"
                  >
                    {blockerError}
                  </p>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBlockerTargetTask(null);
                      setBlockerNote('');
                      setBlockerError('');
                    }}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold border border-gray-300 text-gray-800 hover:bg-gray-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                  >
                    Tutup
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingBlocker}
                    className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-red-700 text-white hover:bg-red-800 disabled:opacity-50 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
                  >
                    {isSubmittingBlocker ? 'Mengirim...' : 'Kirim Blocker'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
