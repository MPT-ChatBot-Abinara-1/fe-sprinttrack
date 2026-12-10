'use client';

import { ProtectedRoute } from '@/components/protected-route';
import { useEffect, useMemo, useState } from 'react';
import type {
  ActivityLog,
  Division,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '@/types/sprinttrack';
import { KanbanColumn } from '@/components/kanban-column';
import { TaskDetailModal } from '@/components/task-detail-modal';
import { SEARCH_EVENT, TOGGLE_RISKY_EVENT } from '@/components/app-shell';
import { fetcher } from '@/lib/api';
import { AUTH_EVENT, getUser } from '@/lib/auth';
import { getSocket } from '@/lib/socket';
import { isTaskAtRisk } from '@/lib/utils';
import { AlertOctagon, Plus, X } from 'lucide-react';

interface StoryOption {
  id: string;
  title: string;
  deadline: string;
}

function toDatetimeLocalValue(isoOrDate: Date | string): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function KanbanPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stories, setStories] = useState<StoryOption[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedDivision, setSelectedDivision] = useState<Division | 'ALL'>('ALL');
  const [showOnlyRiskyTasks, setShowOnlyRiskyTasks] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);

  // Blocker Modal State
  const [blockerTargetTask, setBlockerTargetTask] = useState<Task | null>(null);
  const [blockerNote, setBlockerNote] = useState('');
  const [isSubmittingBlocker, setIsSubmittingBlocker] = useState(false);
  const [blockerError, setBlockerError] = useState('');

  // Create Task Modal State (GM / STAFF_AHLI only)
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTaskStoryId, setNewTaskStoryId] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDesc, setNewTaskDesc] = useState('');
  const [newTaskDivision, setNewTaskDivision] = useState<Division>('MEKANIK');
  const [newTaskAssigneeId, setNewTaskAssigneeId] = useState('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('MEDIUM');
  const [newTaskDeadline, setNewTaskDeadline] = useState('');
  const [isCreatingTask, setIsCreatingTask] = useState(false);
  const [createError, setCreateError] = useState('');

  const isManager =
    currentUser?.role === 'GM' || currentUser?.role === 'STAFF_AHLI';

  // Sync current user for RBAC
  useEffect(() => {
    const sync = () => setCurrentUser(getUser());
    sync();
    window.addEventListener(AUTH_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(AUTH_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  // Listen to Topbar Search & Risk Bell events
  useEffect(() => {
    const onSearch = (event: Event) => {
      const custom = event as CustomEvent<string>;
      setSearchQuery(typeof custom.detail === 'string' ? custom.detail : '');
    };
    const onToggleRisky = () => {
      setShowOnlyRiskyTasks((prev) => !prev);
    };

    window.addEventListener(SEARCH_EVENT, onSearch);
    window.addEventListener(TOGGLE_RISKY_EVENT, onToggleRisky);
    return () => {
      window.removeEventListener(SEARCH_EVENT, onSearch);
      window.removeEventListener(TOGGLE_RISKY_EVENT, onToggleRisky);
    };
  }, []);

  // Fetch real tasks, stories, and members from backend
  useEffect(() => {
    let active = true;

    async function loadBoardData() {
      const token =
        typeof window !== 'undefined' ? localStorage.getItem('token') : null;
      if (!token) {
        if (active) setIsLoadingTasks(false);
        return;
      }

      setIsLoadingTasks(true);
      setLoadError('');

      try {
        const taskRes = await fetcher<{ data?: Task[] }>('/tasks');
        if (!active) return;
        const fetchedTasks = Array.isArray(taskRes?.data) ? taskRes.data : [];
        setTasks(fetchedTasks);

        // Load stories & users in background for Create Task modal (GM / STAFF_AHLI)
        const [storiesRes, usersRes] = await Promise.allSettled([
          fetcher<{ data?: StoryOption[] }>('/stories'),
          fetcher<{ data?: User[] }>('/auth/users'),
        ]);

        if (!active) return;

        if (storiesRes.status === 'fulfilled' && Array.isArray(storiesRes.value?.data)) {
          setStories(storiesRes.value.data);
        } else {
          // Fallback: pull userStories from active sprint
          try {
            const sprintRes = await fetcher<{ data?: { userStories?: StoryOption[] } }>(
              '/sprints/active'
            );
            if (active && Array.isArray(sprintRes?.data?.userStories)) {
              setStories(sprintRes.data.userStories);
            }
          } catch {
            // Ignore if no active sprint
          }
        }

        if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value?.data)) {
          setMembers(usersRes.value.data);
        } else {
          // Fallback: collect known assignees from tasks + currentUser
          const map = new Map<string, User>();
          const me = getUser();
          if (me) map.set(me.id, me);
          for (const t of fetchedTasks) {
            if (t.assignee) map.set(t.assignee.id, t.assignee);
          }
          setMembers(Array.from(map.values()));
        }
      } catch (err) {
        if (!active) return;
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Gagal memuat daftar tugas dari server.'
        );
      } finally {
        if (active) setIsLoadingTasks(false);
      }
    }

    loadBoardData();
    return () => {
      active = false;
    };
  }, []);

  // Socket.IO Real-time listener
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

      setTasks((prev) => {
        const exists = prev.some(matchesTask);
        if (exists) {
          return prev.map((t) =>
            matchesTask(t) ? ({ ...t, ...updatedTask } as Task) : t
          );
        }
        // If a brand new full task was broadcasted from another session, prepend it
        if (updatedTask.id && updatedTask.title && updatedTask.status && updatedTask.division) {
          return [updatedTask as Task, ...prev];
        }
        return prev;
      });

      setSelectedTask((prev) =>
        prev && matchesTask(prev) ? ({ ...prev, ...updatedTask } as Task) : prev
      );
    };

    socket.on('task:updated', handleTaskUpdated);
    return () => {
      socket.off('task:updated', handleTaskUpdated);
    };
  }, []);

  // Escape closes modals
  useEffect(() => {
    if (!blockerTargetTask && !createModalOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setBlockerTargetTask(null);
        setBlockerNote('');
        setBlockerError('');
        setCreateModalOpen(false);
        setCreateError('');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [blockerTargetTask, createModalOpen]);

  // Members matching selected division in Create modal
  const divisionMembers = useMemo(
    () => members.filter((m) => m.division === newTaskDivision),
    [members, newTaskDivision]
  );

  // Keep assignee synced with selected division
  useEffect(() => {
    if (divisionMembers.length === 0) {
      setNewTaskAssigneeId('');
      return;
    }
    if (!divisionMembers.some((m) => m.id === newTaskAssigneeId)) {
      setNewTaskAssigneeId(divisionMembers[0].id);
    }
  }, [divisionMembers, newTaskAssigneeId]);

  const selectedStory = useMemo(
    () => stories.find((s) => s.id === newTaskStoryId) ?? null,
    [stories, newTaskStoryId]
  );

  const appendLogToTask = (taskId: string, newLog: ActivityLog) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, logs: [newLog, ...(t.logs ?? [])] } : t
      )
    );
    setSelectedTask((prev) =>
      prev && prev.id === taskId
        ? { ...prev, logs: [newLog, ...(prev.logs ?? [])] }
        : prev
    );
  };

  const canReportBlockerForTask = (task: Task) =>
    isManager || Boolean(currentUser?.id && task.assigneeId === currentUser.id);

  const openBlockerDialog = (task: Task) => {
    if (!canReportBlockerForTask(task)) return;
    setBlockerTargetTask(task);
    setBlockerNote('');
    setBlockerError('');
  };

  const openCreateModal = () => {
    if (!isManager) return;
    const defaultStory = stories[0] ?? null;
    setNewTaskStoryId(defaultStory?.id ?? '');
    setNewTaskTitle('');
    setNewTaskDesc('');
    setNewTaskPriority('MEDIUM');
    setCreateError('');

    // Pick a valid default deadline: min(now + 24h, story.deadline - 1h)
    const nowPlus24h = Date.now() + 24 * 3_600_000;
    const storyLimit = defaultStory
      ? new Date(defaultStory.deadline).getTime() - 3_600_000
      : nowPlus24h;
    const targetMs = Math.max(Date.now() + 3_600_000, Math.min(nowPlus24h, storyLimit));
    setNewTaskDeadline(toDatetimeLocalValue(new Date(targetMs)));
    setCreateModalOpen(true);
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager || isCreatingTask) return;

    const trimmedTitle = newTaskTitle.trim();
    if (!trimmedTitle) {
      setCreateError('Judul tugas wajib diisi.');
      return;
    }
    if (!newTaskStoryId) {
      setCreateError('User Story induk wajib dipilih.');
      return;
    }
    if (!newTaskAssigneeId) {
      setCreateError(`Belum ada anggota pada divisi ${newTaskDivision}.`);
      return;
    }
    if (!newTaskDeadline) {
      setCreateError('Deadline tugas wajib diisi.');
      return;
    }

    setIsCreatingTask(true);
    setCreateError('');

    try {
      const response = await fetcher<{ data?: Task }>('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          storyId: newTaskStoryId,
          title: trimmedTitle,
          description: newTaskDesc.trim() || undefined,
          priority: newTaskPriority,
          division: newTaskDivision,
          assigneeId: newTaskAssigneeId,
          deadline: new Date(newTaskDeadline).toISOString(),
        }),
      });

      const created = response?.data;
      if (created) {
        setTasks((prev) =>
          prev.some((t) => t.id === created.id) ? prev : [created, ...prev]
        );
      }
      setCreateModalOpen(false);
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Gagal menyimpan tugas ke server.'
      );
    } finally {
      setIsCreatingTask(false);
    }
  };

  const handleSubmitBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockerTargetTask) return;

    const trimmed = blockerNote.trim();
    if (trimmed.length < 3) {
      setBlockerError('Mohon jelaskan kendala minimal 3 karakter.');
      return;
    }

    const message = `[BLOCKER]: ${trimmed}`;
    setIsSubmittingBlocker(true);
    setBlockerError('');

    try {
      const response = await fetcher<{ data?: ActivityLog }>(
        `/tasks/${encodeURIComponent(blockerTargetTask.id)}/logs`,
        {
          method: 'POST',
          body: JSON.stringify({ message }),
        }
      );
      if (response?.data) {
        appendLogToTask(blockerTargetTask.id, response.data);
      }
      setBlockerTargetTask(null);
      setBlockerNote('');
    } catch (err) {
      setBlockerError(
        err instanceof Error ? err.message : 'Gagal mengirim laporan blocker.'
      );
    } finally {
      setIsSubmittingBlocker(false);
    }
  };

  const divisionFiltered = tasks.filter((task) =>
    selectedDivision === 'ALL' ? true : task.division === selectedDivision
  );

  const searchFiltered = divisionFiltered.filter((task) => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      task.title.toLowerCase().includes(q) ||
      (task.description ?? '').toLowerCase().includes(q) ||
      (task.assignee?.name ?? '').toLowerCase().includes(q) ||
      task.id.toLowerCase().includes(q) ||
      (task.code !== undefined && `t-${task.code}`.includes(q))
    );
  });

  const riskyCount = searchFiltered.filter((task) =>
    isTaskAtRisk(task.deadline, task.status)
  ).length;

  const filteredTasks = showOnlyRiskyTasks
    ? searchFiltered.filter((task) => isTaskAtRisk(task.deadline, task.status))
    : searchFiltered;

  const columns: { status: TaskStatus; title: string }[] = [
    { status: 'TODO', title: 'To Do' },
    { status: 'IN_PROGRESS', title: 'In Progress' },
    { status: 'REVIEW', title: 'Review' },
    { status: 'DONE', title: 'Done' },
  ];

  const divisionOptions: Array<{ value: Division | 'ALL'; label: string }> = [
    { value: 'ALL', label: 'Semua' },
    { value: 'MEKANIK', label: 'Mekanik' },
    { value: 'ELEKTRIK', label: 'Elektrik' },
    { value: 'PEMROGRAMAN', label: 'Pemrograman' },
  ];

  return (
    <ProtectedRoute>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Page Header (Aivora Workflow Board) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-normal uppercase tracking-[0.04em] text-white/35">
              WORKFLOW BOARD
            </p>
            <h1 className="text-[24px] font-medium leading-[1.2] text-white mt-1">
              Kanban
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Division segmented tabs */}
            <div
              role="group"
              aria-label="Filter Divisi"
              className="inline-flex items-center p-1 rounded-[12px] bg-[#0E0E15] border border-white/[0.06]"
            >
              {divisionOptions.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setSelectedDivision(opt.value)}
                  className={`px-3 py-1.5 rounded-[8px] text-[12px] font-medium transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                    selectedDivision === opt.value
                      ? 'bg-[#171722] text-white'
                      : 'text-white/55 hover:text-white/85'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* Risky Tasks Filter Toggle */}
            <button
              type="button"
              aria-pressed={showOnlyRiskyTasks}
              onClick={() => setShowOnlyRiskyTasks((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 h-9 px-3.5 rounded-[12px] text-[12px] font-medium border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] ${
                showOnlyRiskyTasks
                  ? 'bg-[#F0615E]/20 text-[#FCA5A5] border-[#F0615E]/50'
                  : 'bg-[#0E0E15] text-white/75 border-white/[0.08] hover:border-white/[0.16] hover:text-white'
              }`}
            >
              🔥 Tugas Berisiko ({riskyCount})
            </button>

            {/* Primary CTA: Create (RBAC: GM & STAFF_AHLI only) */}
            {isManager && (
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[12px] bg-[#B9A6F7] text-[#14102A] text-[13px] font-medium hover:brightness-105 hover:shadow-[0_0_24px_rgba(185,166,247,0.35)] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7] focus-visible:ring-offset-2 focus-visible:ring-offset-[#0A0A10]"
              >
                <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                Create
              </button>
            )}
          </div>
        </div>

        {loadError && (
          <div
            role="alert"
            className="rounded-[12px] border border-[#F0615E]/30 bg-[#F0615E]/10 px-4 py-3 text-[12px] text-[#FCA5A5]"
          >
            {loadError}
          </div>
        )}

        {/* 4-Column Kanban Grid */}
        {isLoadingTasks ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-[520px] rounded-[18px] bg-[#0E0E15] border border-white/[0.06] animate-pulse motion-reduce:animate-none"
              />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
            {columns.map((col) => (
              <KanbanColumn
                key={col.status}
                status={col.status}
                title={col.title}
                tasks={filteredTasks.filter((t) => t.status === col.status)}
                onTaskClick={(task) => setSelectedTask(task)}
                onReportBlocker={openBlockerDialog}
                canReportBlockerForTask={canReportBlockerForTask}
                onAddTask={isManager && col.status === 'TODO' ? openCreateModal : undefined}
              />
            ))}
          </div>
        )}

        {/* Detail Modal */}
        <TaskDetailModal
          task={selectedTask}
          onClose={() => setSelectedTask(null)}
          onLogAdded={appendLogToTask}
          onReportBlocker={openBlockerDialog}
          onStatusChange={(taskId, newStatus, revisionNote, updatedTask) => {
            setTasks((prev) =>
              prev.map((t) => {
                if (t.id !== taskId) return t;
                if (updatedTask) return { ...t, ...updatedTask };
                if (revisionNote) {
                  return {
                    ...t,
                    status: newStatus,
                    reviewDecision: 'REJECTED',
                    revisionNote,
                  };
                }
                if (newStatus === 'DONE') {
                  return {
                    ...t,
                    status: newStatus,
                    reviewDecision: 'APPROVED',
                    revisionNote: undefined,
                  };
                }
                return { ...t, status: newStatus };
              })
            );
            setSelectedTask((prev) => {
              if (!prev || prev.id !== taskId) return prev;
              if (updatedTask) return { ...prev, ...updatedTask };
              return { ...prev, status: newStatus };
            });
          }}
        />

        {/* Quick Blocker Dialog */}
        {blockerTargetTask && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="blocker-dialog-title"
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => {
              setBlockerTargetTask(null);
              setBlockerNote('');
              setBlockerError('');
            }}
          >
            <div
              className="bg-[#12121A] border border-white/[0.1] rounded-[18px] w-full max-w-md overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-[#F0615E]" strokeWidth={1.75} />
                  <h2 id="blocker-dialog-title" className="text-[14px] font-medium text-white">
                    Lapor Kendala (Blocker)
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBlockerTargetTask(null);
                    setBlockerNote('');
                    setBlockerError('');
                  }}
                  aria-label="Tutup dialog lapor blocker"
                  className="h-8 w-8 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSubmitBlocker} className="p-5 space-y-4">
                <p className="text-[12px] text-white/60">
                  Tugas: <span className="font-medium text-white">{blockerTargetTask.title}</span>
                </p>

                <div>
                  <label
                    htmlFor="blocker-note-input"
                    className="block text-[12px] font-medium text-white/85 mb-1.5"
                  >
                    Apa kendala yang Anda hadapi saat ini?
                  </label>
                  <textarea
                    id="blocker-note-input"
                    rows={3}
                    value={blockerNote}
                    onChange={(e) => setBlockerNote(e.target.value)}
                    placeholder="Contoh: Kabel konektor sensor IMU putus, butuh komponen pengganti..."
                    className="w-full p-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15"
                  />
                </div>

                {blockerError && (
                  <p role="alert" className="text-[12px] text-[#FCA5A5]">
                    {blockerError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setBlockerTargetTask(null);
                      setBlockerNote('');
                      setBlockerError('');
                    }}
                    disabled={isSubmittingBlocker}
                    className="px-3.5 py-2 rounded-[10px] border border-white/[0.1] text-[12px] text-white/75 hover:bg-white/[0.04] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingBlocker || !blockerNote.trim()}
                    className="px-4 py-2 rounded-[10px] bg-[#F0615E] text-[#14102A] text-[12px] font-semibold hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {isSubmittingBlocker ? 'Mengirim...' : 'Simpan Blocker'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create Task Modal (GM / STAFF_AHLI only, persisted via POST /tasks) */}
        {createModalOpen && isManager && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-task-title"
            className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setCreateModalOpen(false)}
          >
            <div
              className="bg-[#12121A] border border-white/[0.1] rounded-[18px] w-full max-w-md overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.06]">
                <h2 id="create-task-title" className="text-[15px] font-medium text-white">
                  Buat Tugas Baru
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  aria-label="Tutup form buat tugas"
                  className="h-8 w-8 rounded-[10px] text-white/55 hover:text-white hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="p-5 space-y-4">
                <div>
                  <label htmlFor="new-task-story" className="block text-[12px] text-white/80 mb-1">
                    User Story Induk
                  </label>
                  <select
                    id="new-task-story"
                    required
                    value={newTaskStoryId}
                    onChange={(e) => setNewTaskStoryId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white focus:outline-none focus:border-[#B9A6F7]"
                  >
                    {stories.length === 0 ? (
                      <option value="">Belum ada User Story aktif</option>
                    ) : (
                      stories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title}
                        </option>
                      ))
                    )}
                  </select>
                  {selectedStory && (
                    <p className="text-[11px] text-white/50 mt-1">
                      Batas deadline Story:{' '}
                      {new Date(selectedStory.deadline).toLocaleString('id-ID')}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-task-title" className="block text-[12px] text-white/80 mb-1">
                    Judul Tugas
                  </label>
                  <input
                    id="new-task-title"
                    type="text"
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Contoh: Kalibrasi sensor api UVTron"
                    className="w-full h-9 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15"
                  />
                </div>

                <div>
                  <label htmlFor="new-task-desc" className="block text-[12px] text-white/80 mb-1">
                    Deskripsi
                  </label>
                  <textarea
                    id="new-task-desc"
                    rows={2}
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Spesifikasi singkat pengerjaan..."
                    className="w-full p-2.5 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white placeholder:text-white/45 focus:outline-none focus:border-[#B9A6F7] focus:ring-[3px] focus:ring-[#B9A6F7]/15"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="new-task-division" className="block text-[12px] text-white/80 mb-1">
                      Divisi
                    </label>
                    <select
                      id="new-task-division"
                      value={newTaskDivision}
                      onChange={(e) => setNewTaskDivision(e.target.value as Division)}
                      className="w-full h-9 px-2.5 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white focus:outline-none focus:border-[#B9A6F7]"
                    >
                      <option value="MEKANIK">Mekanik</option>
                      <option value="ELEKTRIK">Elektrik</option>
                      <option value="PEMROGRAMAN">Pemrograman</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="new-task-priority" className="block text-[12px] text-white/80 mb-1">
                      Prioritas
                    </label>
                    <select
                      id="new-task-priority"
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                      className="w-full h-9 px-2.5 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white focus:outline-none focus:border-[#B9A6F7]"
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="new-task-assignee" className="block text-[12px] text-white/80 mb-1">
                    Penanggung Jawab ({newTaskDivision})
                  </label>
                  <select
                    id="new-task-assignee"
                    required
                    value={newTaskAssigneeId}
                    onChange={(e) => setNewTaskAssigneeId(e.target.value)}
                    className="w-full h-9 px-2.5 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white focus:outline-none focus:border-[#B9A6F7]"
                  >
                    {divisionMembers.length === 0 ? (
                      <option value="">Tidak ada anggota di divisi {newTaskDivision}</option>
                    ) : (
                      divisionMembers.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} ({m.role.replace('_', ' ')})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label htmlFor="new-task-deadline" className="block text-[12px] text-white/80 mb-1">
                    Deadline
                  </label>
                  <input
                    id="new-task-deadline"
                    type="datetime-local"
                    required
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className="w-full h-9 px-3 rounded-[10px] bg-[#0E0E15] border border-white/[0.1] text-[12px] text-white focus:outline-none focus:border-[#B9A6F7]"
                  />
                </div>

                {createError && (
                  <p role="alert" className="text-[12px] text-[#FCA5A5]">
                    {createError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    disabled={isCreatingTask}
                    className="px-3.5 py-2 rounded-[10px] border border-white/[0.1] text-[12px] text-white/75 hover:bg-white/[0.04] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingTask || !newTaskStoryId || !newTaskAssigneeId}
                    className="px-4 py-2 rounded-[10px] bg-[#B9A6F7] text-[#14102A] text-[12px] font-semibold hover:brightness-105 disabled:opacity-50 cursor-pointer"
                  >
                    {isCreatingTask ? 'Menyimpan...' : 'Simpan Tugas'}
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
