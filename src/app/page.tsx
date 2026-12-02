
'use client';

import { useState, useEffect } from 'react';
import { Task, TaskStatus, Division } from '@/types/sprinttrack';
import { KanbanColumn } from '@/components/kanban-column';
import { TaskDetailModal } from '@/components/task-detail-modal';
import { getSocket } from '@/lib/socket';
import { fetcher } from '@/lib/api';

const initialTasks: Task[] = [
  {
    id: 'T-101',
    title: 'Desain Mekanisme Penjepit Sensor Kebakaran',
    description: 'Rancang modul bracket penjepit menggunakan SolidWorks dan ekspor ke STL untuk 3D Print.',
    status: 'TODO',
    priority: 'HIGH',
    division: 'MEKANIK',
    assigneeId: 'u-1',
    assignee: { id: 'u-1', name: 'Budi Santoso', email: 'budi@abinara.its.ac.id', phone: '6281234567890', role: 'STAFF', division: 'MEKANIK' },
    deadline: '2026-11-25T17:00:00Z',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'T-102',
    title: 'Kalibrasi Pembacaan Sensor IMU BNO055 via I2C',
    description: 'Implementasi filter Kalman dan verifikasi stabilitas orientasi robot saat bergerak cepat.',
    status: 'IN_PROGRESS',
    priority: 'CRITICAL',
    division: 'ELEKTRIK',
    assigneeId: 'u-2',
    assignee: { id: 'u-2', name: 'Siti Rahma', email: 'siti@abinara.its.ac.id', phone: '6289876543210', role: 'STAFF', division: 'ELEKTRIK' },
    deadline: '2026-11-20T12:00:00Z',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'T-103',
    title: 'Algoritma Path Planning A* pada Navigasi Maze',
    description: 'Optimasi waktu pencarian rute pada peta grid 2D dan pengujian integrasi dengan ROS2 node.',
    status: 'REVIEW',
    priority: 'MEDIUM',
    division: 'PEMROGRAMAN',
    assigneeId: 'u-3',
    assignee: { id: 'u-3', name: 'Ahmad Faiz', email: 'faiz@abinara.its.ac.id', phone: '6281122334455', role: 'STAFF', division: 'PEMROGRAMAN' },
    deadline: '2026-11-19T23:59:00Z',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'T-104',
    title: 'Wiring Harness Motor Servo Dynamixel',
    description: 'Penyusunan kabel daya dan sinyal TTL pada kaki robot sisi kanan.',
    status: 'DONE',
    priority: 'LOW',
    division: 'ELEKTRIK',
    assigneeId: 'u-2',
    assignee: { id: 'u-2', name: 'Siti Rahma', email: 'siti@abinara.its.ac.id', phone: '6289876543210', role: 'STAFF', division: 'ELEKTRIK' },
    deadline: '2026-11-18T10:00:00Z',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  },
];

export default function KanbanPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [selectedDivision, setSelectedDivision] = useState<Division | 'ALL'>('ALL');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [recentlyUpdatedTaskIds, setRecentlyUpdatedTaskIds] = useState<string[]>([]);
  const [isSocketConnected, setIsSocketConnected] = useState(false);

  // Mengambil data tugas dari Backend
  useEffect(() => {
    const fetchTasks = async () => {
      try {
        const response = await fetcher<{ data: Task[] }>('/tasks');
        setTasks(response.data);
      } catch (error) {
        console.warn('Gagal mengambil data tugas:', error);
        setTasks(initialTasks);
      } finally {
        setIsLoading(false);
      }
    };

    fetchTasks();
  }, []);

  // Real-time update listener via WebSocket
  useEffect(() => {
    const socket = getSocket();
    const highlightTimers = new Map<string, ReturnType<typeof setTimeout>>();

    setIsSocketConnected(socket.connected);

    const handleConnect = () => {
      setIsSocketConnected(true);
    };

    const handleDisconnect = () => {
      setIsSocketConnected(false);
    };

    const handleTaskUpdated = (
      updatedTask: Partial<Task> & { taskId?: string; id?: string }
    ) => {
      const targetId = updatedTask.taskId || updatedTask.id;
      if (!targetId) return;

      const { taskId, id, ...taskUpdates } = updatedTask;

      setTasks((prev) =>
        prev.map((task) =>
          task.id === targetId
            ? {
                ...task,
                ...taskUpdates,
                updatedAt: taskUpdates.updatedAt || new Date().toISOString(),
              }
            : task
        )
      );

      setRecentlyUpdatedTaskIds((prev) =>
        prev.includes(targetId) ? prev : [...prev, targetId]
      );

      const previousTimer = highlightTimers.get(targetId);
      if (previousTimer) clearTimeout(previousTimer);

      const timer = setTimeout(() => {
        setRecentlyUpdatedTaskIds((prev) =>
          prev.filter((id) => id !== targetId)
        );
        highlightTimers.delete(targetId);
      }, 2500);

      highlightTimers.set(targetId, timer);
    };

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('task:updated', handleTaskUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('task:updated', handleTaskUpdated);

      highlightTimers.forEach((timer) => clearTimeout(timer));
      highlightTimers.clear();
    };
  }, []);

  // Filter tugas berdasarkan divisi
  const filteredTasks = tasks.filter((task) =>
    selectedDivision === 'ALL' ? true : task.division === selectedDivision
  );

  const columns: { status: TaskStatus; title: string }[] = [
    { status: 'TODO', title: 'To Do' },
    { status: 'IN_PROGRESS', title: 'In Progress' },
    { status: 'REVIEW', title: 'Review' },
    { status: 'DONE', title: 'Done' },
  ];

  const divisionTabs: { value: Division | 'ALL'; label: string }[] = [
    { value: 'ALL', label: 'Semua Divisi' },
    { value: 'MEKANIK', label: 'Mekanik' },
    { value: 'ELEKTRIK', label: 'Elektrik' },
    { value: 'PEMROGRAMAN', label: 'Pemrograman' },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {!isSocketConnected && (
        <div className="flex items-center gap-2 px-4 py-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm">
          <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
          Menghubungkan kembali ke server realtime...
        </div>
      )}

      {isLoading ? (
        // Skeleton loading
        <div className="flex gap-4 overflow-x-auto animate-pulse pb-4">
          {Array.from({ length: 4 }).map((_, index) => (
            <div
              key={index}
              className="bg-gray-100 rounded-xl border border-gray-200 p-4 min-h-[500px] min-w-[280px] flex-1"
            >
              <div className="h-5 w-1/2 bg-gray-300 rounded mb-6"></div>
              <div className="space-y-4">
                <div className="h-24 bg-gray-200 rounded-lg"></div>
                <div className="h-24 bg-gray-200 rounded-lg"></div>
                <div className="h-24 bg-gray-200 rounded-lg"></div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          {/* Header Dashboard */}
          <div className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
                Papan Kanban Sprint 1
              </h1>
              <p className="text-sm text-gray-500 mt-1">
                Tim Robotik Abinara-1
              </p>
              <p className="text-xs text-gray-500 mt-1">
                Periode Sprint: 18–25 November 2026
              </p>
            </div>

            {/* Filter Divisi */}
            <div className="flex flex-wrap gap-2">
              {divisionTabs.map((tab) => (
                <button
                  key={tab.value}
                  onClick={() => setSelectedDivision(tab.value)}
                  className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                    selectedDivision === tab.value
                      ? 'bg-blue-600 text-white shadow-sm'
                      : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {/* Grid Kanban */}
          <div className="overflow-x-auto pb-4">
            <div className="flex gap-4 min-w-max lg:min-w-0 lg:grid lg:grid-cols-4">
              {columns.map((col) => (
                <div key={col.status} className="w-[280px] lg:w-auto">
                  <KanbanColumn
                    status={col.status}
                    title={col.title}
                    tasks={filteredTasks.filter((t) => t.status === col.status)}
                    onTaskClick={(task) => setSelectedTask(task)}
                    recentlyUpdatedTaskIds={recentlyUpdatedTaskIds}
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Modal Detail Tugas */}
          <TaskDetailModal
            task={selectedTask}
            onClose={() => setSelectedTask(null)}
            onStatusChange={(taskId, newStatus) => {
              setTasks((prev) =>
                prev.map((t) => (t.id === taskId ? { ...t, status: newStatus } : t))
              );
              setSelectedTask(null);
            }}
          />
        </>
      )}
    </div>
  );
}
