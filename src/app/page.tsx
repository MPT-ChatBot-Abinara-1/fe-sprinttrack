'use client';

import { ProtectedRoute } from '@/components/protected-route';
import { useEffect, useMemo, useState } from 'react';
import type {
  ActivityLog,
  Division,
  Sprint,
  Task,
  TaskPriority,
  TaskStatus,
  User,
} from '@/types/sprinttrack';
import { KanbanColumn } from '@/components/kanban-column';
import { TaskDetailModal } from '@/components/task-detail-modal';
import { SEARCH_EVENT, TOGGLE_RISKY_EVENT } from '@/components/app-shell';
import { Skeleton } from '@/components/ui/skeleton';
import { fetcher } from '@/lib/api';
import { AUTH_EVENT, getUser } from '@/lib/auth';
import { getSocket } from '@/lib/socket';
import { isTaskAtRisk } from '@/lib/utils';
import {
  AlertOctagon,
  AlertTriangle,
  CalendarRange,
  CheckCircle2,
  FolderPlus,
  Plus,
  X,
} from 'lucide-react';

interface StoryOption {
  id: string;
  title: string;
  description?: string | null;
  deadline: string;
  sprintId?: string;
  sprint?: {
    id: string;
    name: string;
    startDate: string;
    endDate: string;
    isActive: boolean;
  };
}

interface SprintWithCounts extends Sprint {
  totalUserStories?: number;
  totalTasks?: number;
  userStories?: StoryOption[];
}

function toDatetimeLocalValue(isoOrDate: Date | string): string {
  const d = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function KanbanBoardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6"
    >
      <span className="sr-only">Memuat papan Kanban...</span>
      {[0, 1, 2, 3].map((colIdx) => (
        <div
          key={colIdx}
          className="rounded-[18px] bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 space-y-3 min-h-[520px]"
        >
          <div className="flex items-center justify-between px-1.5 py-1.5">
            <div className="flex items-center gap-2">
              <Skeleton className="h-2.5 w-2.5 rounded-full" />
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-5 w-7 rounded-full" />
            </div>
            <Skeleton className="h-5 w-5 rounded-[6px]" />
          </div>

          {[0, 1, 2].map((cardIdx) => (
            <div
              key={cardIdx}
              className="rounded-[14px] border border-[var(--border-subtle)] bg-[var(--surface-2)] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <Skeleton className="h-3 w-20" />
                <div className="flex gap-1.5">
                  <Skeleton className="h-4 w-10 rounded-[6px]" />
                  <Skeleton className="h-4 w-16 rounded-[6px]" />
                </div>
              </div>
              <Skeleton className="h-4 w-4/5" />
              <div className="space-y-1.5">
                <Skeleton className="h-3 w-full" />
                <Skeleton className="h-3 w-2/3" />
              </div>
              <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-6 w-6 rounded-full" />
                  <Skeleton className="h-3 w-24" />
                </div>
                <Skeleton className="h-6 w-14 rounded-[6px]" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

export default function KanbanPage() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [sprints, setSprints] = useState<SprintWithCounts[]>([]);
  const [stories, setStories] = useState<StoryOption[]>([]);
  const [members, setMembers] = useState<User[]>([]);
  const [isLoadingTasks, setIsLoadingTasks] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [selectedDivision, setSelectedDivision] = useState<Division | 'ALL'>('ALL');
  const [selectedStoryFilter, setSelectedStoryFilter] = useState<string>('ALL');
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

  // Create User Story Modal State (GM / STAFF_AHLI only)
  const [storyModalOpen, setStoryModalOpen] = useState(false);
  const [storyReturnToTaskModal, setStoryReturnToTaskModal] = useState(false);
  const [newStorySprintId, setNewStorySprintId] = useState('');
  const [newStoryTitle, setNewStoryTitle] = useState('');
  const [newStoryDesc, setNewStoryDesc] = useState('');
  const [newStoryDeadline, setNewStoryDeadline] = useState('');
  const [isCreatingStory, setIsCreatingStory] = useState(false);
  const [storyError, setStoryError] = useState('');

  // Manage / Create Sprint Modal State (GM / STAFF_AHLI only)
  const [sprintModalOpen, setSprintModalOpen] = useState(false);
  const [sprintModalTab, setSprintModalTab] = useState<'create' | 'manage'>('create');
  const [newSprintName, setNewSprintName] = useState('');
  const [newSprintStart, setNewSprintStart] = useState('');
  const [newSprintEnd, setNewSprintEnd] = useState('');
  const [newSprintActive, setNewSprintActive] = useState(true);
  const [isSavingSprint, setIsSavingSprint] = useState(false);
  const [sprintError, setSprintError] = useState('');
  const [sprintFeedback, setSprintFeedback] = useState('');

  const isManager =
    currentUser?.role === 'GM' || currentUser?.role === 'STAFF_AHLI';

  const activeSprint = useMemo(
    () => sprints.find((s) => s.isActive) ?? sprints[0] ?? null,
    [sprints]
  );

  const isActiveSprintExpired = useMemo(() => {
    if (!activeSprint) return false;
    return new Date(activeSprint.endDate).getTime() < Date.now();
  }, [activeSprint]);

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

  // Fetch real tasks, sprints, stories, and members from backend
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

        const [sprintsRes, storiesRes, usersRes] = await Promise.allSettled([
          fetcher<{ data?: SprintWithCounts[] }>('/sprints'),
          fetcher<{ data?: StoryOption[] }>('/stories'),
          fetcher<{ data?: User[] }>('/auth/users'),
        ]);

        if (!active) return;

        let loadedSprints: SprintWithCounts[] = [];
        if (sprintsRes.status === 'fulfilled' && Array.isArray(sprintsRes.value?.data)) {
          loadedSprints = sprintsRes.value.data;
        } else {
          try {
            const activeRes = await fetcher<{ data?: SprintWithCounts }>('/sprints/active');
            if (active && activeRes?.data) {
              loadedSprints = [activeRes.data];
            }
          } catch {
            // No active sprint yet
          }
        }
        setSprints(loadedSprints);

        if (storiesRes.status === 'fulfilled' && Array.isArray(storiesRes.value?.data)) {
          setStories(storiesRes.value.data);
        } else if (loadedSprints[0]?.userStories) {
          setStories(loadedSprints[0].userStories);
        }

        if (usersRes.status === 'fulfilled' && Array.isArray(usersRes.value?.data)) {
          setMembers(usersRes.value.data);
        } else {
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

  // Close open dialogs on Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (storyModalOpen) {
          setStoryModalOpen(false);
          setStoryError('');
        } else if (sprintModalOpen) {
          setSprintModalOpen(false);
          setSprintError('');
          setSprintFeedback('');
        } else if (blockerTargetTask) {
          setBlockerTargetTask(null);
          setBlockerNote('');
          setBlockerError('');
        } else if (createModalOpen) {
          setCreateModalOpen(false);
          setCreateError('');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [blockerTargetTask, createModalOpen, storyModalOpen, sprintModalOpen]);

  // Real-time WebSocket Listener
  useEffect(() => {
    const socket = getSocket();

    const handleTaskStatusUpdated = (payload: {
      taskId?: string;
      code?: number;
      status: TaskStatus;
    }) => {
      const matches = (t: Task) =>
        (payload.taskId && t.id === payload.taskId) ||
        (typeof payload.code === 'number' && t.code === payload.code);

      setTasks((prev) =>
        prev.map((t) => (matches(t) ? { ...t, status: payload.status } : t))
      );
      setSelectedTask((prev) =>
        prev && matches(prev) ? { ...prev, status: payload.status } : prev
      );
    };

    const handleTaskCreated = (newTask: Task) => {
      if (!newTask?.id) return;
      setTasks((prev) => (prev.some((t) => t.id === newTask.id) ? prev : [newTask, ...prev]));
    };

    socket.on('task_status_updated', handleTaskStatusUpdated);
    socket.on('task_created', handleTaskCreated);

    return () => {
      socket.off('task_status_updated', handleTaskStatusUpdated);
      socket.off('task_created', handleTaskCreated);
    };
  }, []);

  const divisionMembers = useMemo(
    () => members.filter((m) => m.division === newTaskDivision),
    [members, newTaskDivision]
  );

  useEffect(() => {
    if (!createModalOpen) return;
    if (divisionMembers.length === 0) {
      setNewTaskAssigneeId('');
    } else if (!divisionMembers.some((m) => m.id === newTaskAssigneeId)) {
      setNewTaskAssigneeId(divisionMembers[0].id);
    }
  }, [createModalOpen, divisionMembers, newTaskAssigneeId]);

  const selectedStory = useMemo(
    () => stories.find((s) => s.id === newTaskStoryId) ?? null,
    [stories, newTaskStoryId]
  );

  const isSelectedStoryExpired = useMemo(() => {
    if (!selectedStory) return false;
    return new Date(selectedStory.deadline).getTime() <= Date.now();
  }, [selectedStory]);

  const selectedSprintForStory = useMemo(
    () => sprints.find((s) => s.id === newStorySprintId) ?? activeSprint,
    [sprints, newStorySprintId, activeSprint]
  );

  const isSelectedSprintForStoryExpired = useMemo(() => {
    if (!selectedSprintForStory) return false;
    return new Date(selectedSprintForStory.endDate).getTime() <= Date.now();
  }, [selectedSprintForStory]);

  const riskyCount = useMemo(
    () => tasks.filter((t) => isTaskAtRisk(t.deadline, t.status)).length,
    [tasks]
  );

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks.filter((t) => {
      const matchesDivision =
        selectedDivision === 'ALL' || t.division === selectedDivision;
      const matchesStory =
        selectedStoryFilter === 'ALL' || t.storyId === selectedStoryFilter;
      const matchesRisk =
        !showOnlyRiskyTasks || isTaskAtRisk(t.deadline, t.status);
      const codeTag = typeof t.code === 'number' ? `t-${t.code}` : '';
      const matchesSearch =
        !q ||
        t.title.toLowerCase().includes(q) ||
        (t.description ?? '').toLowerCase().includes(q) ||
        (t.assignee?.name ?? '').toLowerCase().includes(q) ||
        t.division.toLowerCase().includes(q) ||
        codeTag.includes(q.replace(/^#/, ''));
      return matchesDivision && matchesStory && matchesRisk && matchesSearch;
    });
  }, [tasks, selectedDivision, selectedStoryFilter, showOnlyRiskyTasks, searchQuery]);

  const columns: { status: TaskStatus; title: string }[] = [
    { status: 'TODO', title: 'To Do' },
    { status: 'IN_PROGRESS', title: 'In Progress' },
    { status: 'REVIEW', title: 'Review' },
    { status: 'DONE', title: 'Done' },
  ];

  const appendLogToTask = (taskId: string, log: ActivityLog) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId ? { ...t, logs: [log, ...(t.logs || [])] } : t
      )
    );
    setSelectedTask((prev) =>
      prev && prev.id === taskId
        ? { ...prev, logs: [log, ...(prev.logs || [])] }
        : prev
    );
  };

  const canReportBlockerForTask = (task: Task): boolean => {
    if (isManager) return true;
    return Boolean(currentUser?.id && task.assigneeId === currentUser.id);
  };

  const openBlockerDialog = (task: Task) => {
    if (!canReportBlockerForTask(task)) return;
    setBlockerTargetTask(task);
    setBlockerNote('');
    setBlockerError('');
  };

  const handleSubmitBlocker = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!blockerTargetTask) return;

    const trimmed = blockerNote.trim();
    if (!trimmed) {
      setBlockerError('Mohon jelaskan kendala yang sedang dihadapi.');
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
    } catch (error) {
      setBlockerError(
        error instanceof Error ? error.message : 'Gagal menyimpan laporan blocker.'
      );
    } finally {
      setIsSubmittingBlocker(false);
    }
  };

  const openCreateModal = () => {
    if (!isManager) return;
    const defaultDivision: Division =
      selectedDivision === 'ALL' ? 'MEKANIK' : selectedDivision;
    const validFutureStory =
      stories.find((s) => new Date(s.deadline).getTime() > Date.now()) ?? stories[0] ?? null;

    setNewTaskStoryId(validFutureStory?.id ?? '');
    setNewTaskTitle('');
    setNewTaskDesc('');
    setNewTaskDivision(defaultDivision);
    const matchingMembers = members.filter((m) => m.division === defaultDivision);
    setNewTaskAssigneeId(matchingMembers[0]?.id ?? '');
    setNewTaskPriority('MEDIUM');

    if (validFutureStory) {
      const storyMs = new Date(validFutureStory.deadline).getTime();
      const safeTargetMs = Math.min(
        storyMs - 60_000,
        Date.now() + 24 * 60 * 60 * 1000
      );
      setNewTaskDeadline(
        toDatetimeLocalValue(
          new Date(Math.max(Date.now() + 60 * 60 * 1000, safeTargetMs))
        )
      );
    } else {
      setNewTaskDeadline(
        toDatetimeLocalValue(new Date(Date.now() + 24 * 60 * 60 * 1000))
      );
    }

    setCreateError('');
    setCreateModalOpen(true);
  };

  const openStoryModal = (returnToTask = false) => {
    if (!isManager) return;
    const targetSprint = activeSprint ?? sprints[0] ?? null;
    setStoryReturnToTaskModal(returnToTask);
    setNewStorySprintId(targetSprint?.id ?? '');
    setNewStoryTitle('');
    setNewStoryDesc('');

    if (targetSprint) {
      const sprintEndMs = new Date(targetSprint.endDate).getTime();
      const targetMs = Math.min(
        sprintEndMs - 60_000,
        Date.now() + 3 * 24 * 60 * 60 * 1000
      );
      setNewStoryDeadline(
        toDatetimeLocalValue(
          new Date(Math.max(Date.now() + 2 * 60 * 60 * 1000, targetMs))
        )
      );
    } else {
      setNewStoryDeadline(
        toDatetimeLocalValue(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
      );
    }

    setStoryError('');
    setStoryModalOpen(true);
  };

  const openSprintModal = (tab: 'create' | 'manage' = 'create') => {
    if (!isManager) return;
    setSprintModalTab(tab);
    setNewSprintName(`Sprint ${sprints.length + 1} Abinara`);
    const now = new Date();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    setNewSprintStart(toDatetimeLocalValue(now));
    setNewSprintEnd(toDatetimeLocalValue(nextWeek));
    setNewSprintActive(true);
    setSprintError('');
    setSprintFeedback('');
    setSprintModalOpen(true);
  };

  const handleCreateStory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return;

    const title = newStoryTitle.trim();
    if (!title || !newStoryDeadline) {
      setStoryError('Judul User Story dan deadline wajib diisi.');
      return;
    }

    setIsCreatingStory(true);
    setStoryError('');

    try {
      const response = await fetcher<{ data?: StoryOption }>('/stories', {
        method: 'POST',
        body: JSON.stringify({
          sprintId: newStorySprintId || undefined,
          title,
          description: newStoryDesc.trim() || undefined,
          deadline: new Date(newStoryDeadline).toISOString(),
        }),
      });

      const created = response?.data;
      if (created) {
        setStories((prev) => [created, ...prev]);
        if (storyReturnToTaskModal) {
          setNewTaskStoryId(created.id);
          const storyMs = new Date(created.deadline).getTime();
          const safeTargetMs = Math.min(
            storyMs - 60_000,
            Date.now() + 24 * 60 * 60 * 1000
          );
          setNewTaskDeadline(
            toDatetimeLocalValue(
              new Date(Math.max(Date.now() + 60 * 60 * 1000, safeTargetMs))
            )
          );
          setCreateError('');
        }
      }

      setStoryModalOpen(false);
    } catch (error) {
      setStoryError(
        error instanceof Error ? error.message : 'Gagal membuat User Story baru.'
      );
    } finally {
      setIsCreatingStory(false);
    }
  };

  const handleCreateSprint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return;

    const name = newSprintName.trim();
    if (!name || !newSprintStart || !newSprintEnd) {
      setSprintError('Nama, tanggal mulai, dan tanggal selesai sprint wajib diisi.');
      return;
    }

    setIsSavingSprint(true);
    setSprintError('');
    setSprintFeedback('');

    try {
      const response = await fetcher<{ data?: SprintWithCounts }>('/sprints', {
        method: 'POST',
        body: JSON.stringify({
          name,
          startDate: new Date(newSprintStart).toISOString(),
          endDate: new Date(newSprintEnd).toISOString(),
          isActive: newSprintActive,
        }),
      });

      const created = response?.data;
      if (created) {
        setSprints((prev) => [
          created,
          ...prev.map((s) => (created.isActive ? { ...s, isActive: false } : s)),
        ]);
        setNewStorySprintId(created.id);
        setSprintFeedback(`Sprint "${created.name}" berhasil dibuat.`);
        setSprintModalTab('manage');
      }
    } catch (error) {
      setSprintError(
        error instanceof Error ? error.message : 'Gagal membuat Sprint baru.'
      );
    } finally {
      setIsSavingSprint(false);
    }
  };

  const handleExtendSprint = async (sprint: SprintWithCounts, extraDays = 7) => {
    if (!isManager || isSavingSprint) return;
    setIsSavingSprint(true);
    setSprintError('');
    setSprintFeedback('');

    const baseMs = Math.max(Date.now(), new Date(sprint.endDate).getTime());
    const extendedEnd = new Date(baseMs + extraDays * 24 * 60 * 60 * 1000);

    try {
      const response = await fetcher<{ data?: SprintWithCounts }>(
        `/sprints/${encodeURIComponent(sprint.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({
            endDate: extendedEnd.toISOString(),
            isActive: true,
          }),
        }
      );

      const updated = response?.data;
      if (updated) {
        setSprints((prev) =>
          prev.map((s) =>
            s.id === updated.id
              ? { ...s, ...updated, isActive: true }
              : { ...s, isActive: false }
          )
        );
        setSprintFeedback(
          `Sprint "${updated.name}" diperpanjang hingga ${formatShortDate(updated.endDate)}.`
        );
      }
    } catch (error) {
      setSprintError(
        error instanceof Error ? error.message : 'Gagal memperpanjang sprint.'
      );
    } finally {
      setIsSavingSprint(false);
    }
  };

  const handleActivateSprint = async (sprint: SprintWithCounts) => {
    if (!isManager || isSavingSprint || sprint.isActive) return;
    setIsSavingSprint(true);
    setSprintError('');
    setSprintFeedback('');

    try {
      const response = await fetcher<{ data?: SprintWithCounts }>(
        `/sprints/${encodeURIComponent(sprint.id)}`,
        {
          method: 'PATCH',
          body: JSON.stringify({ isActive: true }),
        }
      );
      const updated = response?.data;
      if (updated) {
        setSprints((prev) =>
          prev.map((s) =>
            s.id === updated.id
              ? { ...s, ...updated, isActive: true }
              : { ...s, isActive: false }
          )
        );
        setSprintFeedback(`Sprint "${updated.name}" sekarang aktif.`);
      }
    } catch (error) {
      setSprintError(
        error instanceof Error ? error.message : 'Gagal mengaktifkan sprint.'
      );
    } finally {
      setIsSavingSprint(false);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isManager) return;

    const title = newTaskTitle.trim();
    if (!title) {
      setCreateError('Judul tugas wajib diisi.');
      return;
    }
    if (!newTaskStoryId) {
      setCreateError('User Story induk wajib dipilih.');
      return;
    }
    if (!newTaskAssigneeId) {
      setCreateError(`Pilih penanggung jawab dari divisi ${newTaskDivision}.`);
      return;
    }
    if (!newTaskDeadline) {
      setCreateError('Deadline wajib diisi.');
      return;
    }

    setIsCreatingTask(true);
    setCreateError('');

    try {
      const response = await fetcher<{ data?: Task }>('/tasks', {
        method: 'POST',
        body: JSON.stringify({
          storyId: newTaskStoryId,
          title,
          description: newTaskDesc.trim() || undefined,
          division: newTaskDivision,
          priority: newTaskPriority,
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
    } catch (error) {
      setCreateError(
        error instanceof Error ? error.message : 'Gagal menyimpan tugas baru.'
      );
    } finally {
      setIsCreatingTask(false);
    }
  };

  const fieldClass =
    'w-full h-9 px-3 rounded-[10px] bg-[var(--surface-1)] border border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)] transition-colors';

  return (
    <ProtectedRoute>
      <div className="px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-[12px] font-medium uppercase tracking-[0.04em] text-[var(--text-disabled)]">
              WORKFLOW BOARD
            </p>
            <h1 className="text-[24px] font-semibold leading-[1.2] text-[var(--text-primary)] mt-1">
              Kanban
            </h1>
            {activeSprint && (
              <div className="flex flex-wrap items-center gap-2 mt-1.5 text-[12px] text-[var(--text-muted)]">
                <span className="font-medium text-[var(--text-secondary)]">
                  {activeSprint.name}
                </span>
                <span>·</span>
                <span>
                  {formatShortDate(activeSprint.startDate)} – {formatShortDate(activeSprint.endDate)}
                </span>
                {isActiveSprintExpired && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[11px] font-medium bg-amber-500/15 text-amber-800 dark:text-[#F2C94C] border border-amber-500/30">
                    <AlertTriangle className="w-3 h-3" aria-hidden="true" />
                    Sprint berakhir
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Division Filter */}
            <div
              role="group"
              aria-label="Filter divisi"
              className="flex flex-wrap items-center gap-1 p-1 rounded-[12px] bg-[var(--surface-1)] border border-[var(--border-subtle)]"
            >
              {(['ALL', 'MEKANIK', 'ELEKTRIK', 'PEMROGRAMAN'] as const).map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setSelectedDivision(div)}
                  className={`px-3 py-1.5 rounded-[9px] text-[12px] font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                    selectedDivision === div
                      ? 'bg-[var(--surface-3)] text-[var(--text-primary)] border border-[var(--border-strong)]'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)]/60 border border-transparent'
                  }`}
                >
                  {div === 'ALL' ? 'Semua' : div}
                </button>
              ))}
            </div>

            {/* Quick Early Warning Risk Filter */}
            <button
              type="button"
              onClick={() => setShowOnlyRiskyTasks((prev) => !prev)}
              aria-pressed={showOnlyRiskyTasks}
              className={`h-9 px-3 rounded-[10px] text-[12px] font-medium border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)] ${
                showOnlyRiskyTasks
                  ? 'bg-red-500/15 text-red-700 dark:text-[#FCA5A5] border-red-500/40'
                  : 'bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]'
              }`}
            >
              Tugas Berisiko ({riskyCount})
            </button>

            {/* Manager Actions (GM / STAFF_AHLI only) */}
            {isManager && (
              <>
                <button
                  type="button"
                  onClick={() => openSprintModal(isActiveSprintExpired ? 'manage' : 'create')}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-primary)] text-[12px] font-medium hover:bg-[var(--surface-3)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <CalendarRange className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.6} aria-hidden="true" />
                  <span>Sprint</span>
                </button>

                <button
                  type="button"
                  onClick={() => openStoryModal(false)}
                  className="inline-flex items-center gap-1.5 h-9 px-3 rounded-[10px] border border-[var(--border-strong)] bg-[var(--surface-1)] text-[var(--text-primary)] text-[12px] font-medium hover:bg-[var(--surface-3)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-[var(--accent-ink)]" strokeWidth={1.6} aria-hidden="true" />
                  <span>User Story</span>
                </button>

                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-1.5 h-9 px-4 rounded-[12px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[13px] font-semibold hover:brightness-105 hover:shadow-[0_0_24px_rgba(124,92,255,0.28)] active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
                >
                  <Plus className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
                  <span>Create</span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* User Story Filter Strip */}
        {!isLoadingTasks && stories.length > 0 && (
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            <span className="text-[11px] font-medium uppercase tracking-wide text-[var(--text-disabled)] shrink-0">
              Story:
            </span>
            <button
              type="button"
              onClick={() => setSelectedStoryFilter('ALL')}
              className={`px-2.5 py-1 rounded-[8px] text-[11px] font-medium border shrink-0 transition-colors ${
                selectedStoryFilter === 'ALL'
                  ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-primary)]/40'
                  : 'bg-[var(--surface-1)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]'
              }`}
            >
              Semua Story ({stories.length})
            </button>
            {stories.map((story) => {
              const expired = new Date(story.deadline).getTime() <= Date.now();
              const active = selectedStoryFilter === story.id;
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setSelectedStoryFilter(story.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[8px] text-[11px] font-medium border shrink-0 transition-colors ${
                    active
                      ? 'bg-[var(--accent-soft)] text-[var(--accent-ink)] border-[var(--accent-primary)]/40'
                      : 'bg-[var(--surface-1)] text-[var(--text-secondary)] border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <span className="max-w-[180px] truncate">{story.title}</span>
                  <span
                    className={`text-[10px] ${
                      expired ? 'text-red-600 dark:text-[#FCA5A5]' : 'text-[var(--text-muted)]'
                    }`}
                  >
                    · {formatShortDate(story.deadline)}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="rounded-[12px] border border-red-500/30 bg-red-500/10 px-4 py-3 text-[12px] text-red-700 dark:text-[#FCA5A5]"
          >
            {loadError}
          </div>
        )}

        {/* Kanban Grid (4 columns) or Skeleton */}
        {isLoadingTasks ? (
          <KanbanBoardSkeleton />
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
            className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => {
              setBlockerTargetTask(null);
              setBlockerNote('');
              setBlockerError('');
            }}
          >
            <div
              className="bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[18px] w-full max-w-md overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-red-600 dark:text-[#F0615E]" strokeWidth={1.75} />
                  <h2 id="blocker-dialog-title" className="text-[14px] font-semibold text-[var(--text-primary)]">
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
                  className="h-8 w-8 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleSubmitBlocker} className="p-5 space-y-4">
                <p className="text-[12px] text-[var(--text-muted)]">
                  Tugas:{' '}
                  <span className="font-medium text-[var(--text-primary)]">
                    {blockerTargetTask.title}
                  </span>
                </p>

                <div>
                  <label
                    htmlFor="blocker-note-input"
                    className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Apa kendala yang Anda hadapi saat ini?
                  </label>
                  <textarea
                    id="blocker-note-input"
                    rows={3}
                    value={blockerNote}
                    onChange={(e) => setBlockerNote(e.target.value)}
                    placeholder="Contoh: Kabel konektor sensor IMU putus, butuh komponen pengganti..."
                    className="w-full p-3 rounded-[10px] bg-[var(--surface-1)] border border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)]"
                  />
                </div>

                {blockerError && (
                  <p role="alert" className="text-[12px] text-red-600 dark:text-[#FCA5A5]">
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
                    className="px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSubmittingBlocker || !blockerNote.trim()}
                    className="px-4 py-2 rounded-[10px] bg-[#DC2626] dark:bg-[#F0615E] text-white dark:text-[#14102A] text-[12px] font-semibold hover:brightness-110 disabled:opacity-50"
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
            className="fixed inset-0 z-[60] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setCreateModalOpen(false)}
          >
            <div
              className="bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[18px] w-full max-w-md max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <h2 id="create-task-title" className="text-[15px] font-semibold text-[var(--text-primary)]">
                  Buat Tugas Baru
                </h2>
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  aria-label="Tutup form buat tugas"
                  className="h-8 w-8 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateTask} className="p-5 space-y-4 overflow-y-auto">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="new-task-story" className="text-[12px] font-medium text-[var(--text-secondary)]">
                      User Story Induk
                    </label>
                    <button
                      type="button"
                      onClick={() => openStoryModal(true)}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-ink)] hover:underline"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Buat Story Baru
                    </button>
                  </div>
                  <select
                    id="new-task-story"
                    required
                    value={newTaskStoryId}
                    onChange={(e) => setNewTaskStoryId(e.target.value)}
                    className={fieldClass}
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
                    <p
                      className={`text-[11px] mt-1 ${
                        isSelectedStoryExpired
                          ? 'text-red-600 dark:text-[#FCA5A5] font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Batas deadline Story:{' '}
                      {new Date(selectedStory.deadline).toLocaleString('id-ID')}
                      {isSelectedStoryExpired
                        ? ' (Sudah lewat — buat User Story baru untuk deadline mendatang)'
                        : ''}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="new-task-title" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Judul Tugas
                  </label>
                  <input
                    id="new-task-title"
                    type="text"
                    required
                    value={newTaskTitle}
                    onChange={(e) => setNewTaskTitle(e.target.value)}
                    placeholder="Contoh: Kalibrasi sensor api UVTron"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="new-task-desc" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Deskripsi
                  </label>
                  <textarea
                    id="new-task-desc"
                    rows={2}
                    value={newTaskDesc}
                    onChange={(e) => setNewTaskDesc(e.target.value)}
                    placeholder="Spesifikasi singkat pengerjaan..."
                    className="w-full p-2.5 rounded-[10px] bg-[var(--surface-1)] border border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="new-task-division" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Divisi
                    </label>
                    <select
                      id="new-task-division"
                      value={newTaskDivision}
                      onChange={(e) => setNewTaskDivision(e.target.value as Division)}
                      className={fieldClass}
                    >
                      <option value="MEKANIK">Mekanik</option>
                      <option value="ELEKTRIK">Elektrik</option>
                      <option value="PEMROGRAMAN">Pemrograman</option>
                    </select>
                  </div>

                  <div>
                    <label htmlFor="new-task-priority" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                      Prioritas
                    </label>
                    <select
                      id="new-task-priority"
                      value={newTaskPriority}
                      onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
                      className={fieldClass}
                    >
                      <option value="LOW">Low</option>
                      <option value="MEDIUM">Medium</option>
                      <option value="HIGH">High</option>
                      <option value="CRITICAL">Critical</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="new-task-assignee" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Penanggung Jawab ({newTaskDivision})
                  </label>
                  <select
                    id="new-task-assignee"
                    required
                    value={newTaskAssigneeId}
                    onChange={(e) => setNewTaskAssigneeId(e.target.value)}
                    className={fieldClass}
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
                  <label htmlFor="new-task-deadline" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Deadline
                  </label>
                  <input
                    id="new-task-deadline"
                    type="datetime-local"
                    required
                    value={newTaskDeadline}
                    onChange={(e) => setNewTaskDeadline(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                {createError && (
                  <p role="alert" className="text-[12px] text-red-600 dark:text-[#FCA5A5]">
                    {createError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(false)}
                    disabled={isCreatingTask}
                    className="px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingTask || !newTaskStoryId || !newTaskAssigneeId}
                    className="px-4 py-2 rounded-[10px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[12px] font-semibold hover:brightness-105 disabled:opacity-50"
                  >
                    {isCreatingTask ? 'Menyimpan...' : 'Simpan Tugas'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Create User Story Modal (GM / STAFF_AHLI only, POST /api/v1/stories) */}
        {storyModalOpen && isManager && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-story-title"
            className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setStoryModalOpen(false)}
          >
            <div
              className="bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[18px] w-full max-w-md overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-[var(--accent-ink)]" strokeWidth={1.6} />
                  <h2 id="create-story-title" className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Buat User Story Baru
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setStoryModalOpen(false)}
                  aria-label="Tutup form buat user story"
                  className="h-8 w-8 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <form onSubmit={handleCreateStory} className="p-5 space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label htmlFor="story-sprint" className="text-[12px] font-medium text-[var(--text-secondary)]">
                      Sprint Induk
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        setStoryModalOpen(false);
                        openSprintModal('create');
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-[var(--accent-ink)] hover:underline"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      Buat / Perpanjang Sprint
                    </button>
                  </div>
                  <select
                    id="story-sprint"
                    value={newStorySprintId}
                    onChange={(e) => setNewStorySprintId(e.target.value)}
                    className={fieldClass}
                  >
                    {sprints.length === 0 ? (
                      <option value="">Belum ada sprint</option>
                    ) : (
                      sprints.map((sp) => (
                        <option key={sp.id} value={sp.id}>
                          {sp.name} {sp.isActive ? '(Aktif)' : ''}
                        </option>
                      ))
                    )}
                  </select>
                  {selectedSprintForStory && (
                    <p
                      className={`text-[11px] mt-1 ${
                        isSelectedSprintForStoryExpired
                          ? 'text-red-600 dark:text-[#FCA5A5] font-medium'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      Batas akhir Sprint:{' '}
                      {new Date(selectedSprintForStory.endDate).toLocaleString('id-ID')}
                      {isSelectedSprintForStoryExpired
                        ? ' (Sudah berakhir — buat Sprint baru atau perpanjang dulu)'
                        : ''}
                    </p>
                  )}
                </div>

                <div>
                  <label htmlFor="story-title" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Judul User Story
                  </label>
                  <input
                    id="story-title"
                    type="text"
                    required
                    value={newStoryTitle}
                    onChange={(e) => setNewStoryTitle(e.target.value)}
                    placeholder="Contoh: Integrasi Sensor Api & Navigasi Maze"
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label htmlFor="story-desc" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Deskripsi (Opsional)
                  </label>
                  <textarea
                    id="story-desc"
                    rows={2}
                    value={newStoryDesc}
                    onChange={(e) => setNewStoryDesc(e.target.value)}
                    placeholder="Target fungsional yang ingin dicapai pada User Story ini..."
                    className="w-full p-2.5 rounded-[10px] bg-[var(--surface-1)] border border-[var(--border-strong)] text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent-primary)] focus:ring-[3px] focus:ring-[var(--accent-ring)]"
                  />
                </div>

                <div>
                  <label htmlFor="story-deadline" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                    Deadline User Story
                  </label>
                  <input
                    id="story-deadline"
                    type="datetime-local"
                    required
                    value={newStoryDeadline}
                    onChange={(e) => setNewStoryDeadline(e.target.value)}
                    className={fieldClass}
                  />
                </div>

                {storyError && (
                  <p role="alert" className="text-[12px] text-red-600 dark:text-[#FCA5A5]">
                    {storyError}
                  </p>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setStoryModalOpen(false)}
                    disabled={isCreatingStory}
                    className="px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isCreatingStory || !newStoryTitle.trim() || !newStoryDeadline}
                    className="px-4 py-2 rounded-[10px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[12px] font-semibold hover:brightness-105 disabled:opacity-50"
                  >
                    {isCreatingStory ? 'Menyimpan...' : 'Simpan User Story'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* Manage / Create Sprint Modal (GM / STAFF_AHLI only) */}
        {sprintModalOpen && isManager && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="sprint-modal-title"
            className="fixed inset-0 z-[70] bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
            onClick={() => setSprintModalOpen(false)}
          >
            <div
              className="bg-[var(--surface-2)] border border-[var(--border-strong)] rounded-[18px] w-full max-w-lg max-h-[90vh] flex flex-col overflow-hidden shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--border-subtle)]">
                <div className="flex items-center gap-2">
                  <CalendarRange className="w-4 h-4 text-[var(--accent-ink)]" strokeWidth={1.6} />
                  <h2 id="sprint-modal-title" className="text-[15px] font-semibold text-[var(--text-primary)]">
                    Kelola Sprint
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSprintModalOpen(false)}
                  aria-label="Tutup dialog sprint"
                  className="h-8 w-8 rounded-[10px] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-3)] flex items-center justify-center"
                >
                  <X className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>

              <div className="px-5 pt-4 flex gap-2 border-b border-[var(--border-subtle)] pb-3">
                <button
                  type="button"
                  onClick={() => {
                    setSprintModalTab('create');
                    setSprintError('');
                  }}
                  className={`px-3 py-1.5 rounded-[9px] text-[12px] font-medium transition-colors ${
                    sprintModalTab === 'create'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                      : 'bg-[var(--surface-1)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--surface-3)]'
                  }`}
                >
                  Buat Sprint Baru
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSprintModalTab('manage');
                    setSprintError('');
                  }}
                  className={`px-3 py-1.5 rounded-[9px] text-[12px] font-medium transition-colors ${
                    sprintModalTab === 'manage'
                      ? 'bg-[var(--accent-primary)] text-[var(--accent-primary-text)]'
                      : 'bg-[var(--surface-1)] text-[var(--text-secondary)] border border-[var(--border-subtle)] hover:bg-[var(--surface-3)]'
                  }`}
                >
                  Daftar Sprint ({sprints.length})
                </button>
              </div>

              <div className="p-5 overflow-y-auto space-y-4">
                {sprintFeedback && (
                  <p
                    role="status"
                    className="rounded-[10px] border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-[12px] text-emerald-700 dark:text-[#4ADE80] flex items-center gap-1.5"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    {sprintFeedback}
                  </p>
                )}

                {sprintError && (
                  <p role="alert" className="text-[12px] text-red-600 dark:text-[#FCA5A5]">
                    {sprintError}
                  </p>
                )}

                {sprintModalTab === 'create' ? (
                  <form onSubmit={handleCreateSprint} className="space-y-4">
                    <div>
                      <label htmlFor="sprint-name" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                        Nama Sprint
                      </label>
                      <input
                        id="sprint-name"
                        type="text"
                        required
                        value={newSprintName}
                        onChange={(e) => setNewSprintName(e.target.value)}
                        placeholder="Contoh: Sprint 2 Abinara"
                        className={fieldClass}
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="sprint-start" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                          Tanggal Mulai
                        </label>
                        <input
                          id="sprint-start"
                          type="datetime-local"
                          required
                          value={newSprintStart}
                          onChange={(e) => setNewSprintStart(e.target.value)}
                          className={fieldClass}
                        />
                      </div>
                      <div>
                        <label htmlFor="sprint-end" className="block text-[12px] font-medium text-[var(--text-secondary)] mb-1">
                          Tanggal Selesai
                        </label>
                        <input
                          id="sprint-end"
                          type="datetime-local"
                          required
                          value={newSprintEnd}
                          onChange={(e) => setNewSprintEnd(e.target.value)}
                          className={fieldClass}
                        />
                      </div>
                    </div>

                    <label className="flex items-center gap-2 text-[12px] text-[var(--text-secondary)]">
                      <input
                        type="checkbox"
                        checked={newSprintActive}
                        onChange={(e) => setNewSprintActive(e.target.checked)}
                        className="rounded border-[var(--border-strong)]"
                      />
                      Jadikan sebagai Sprint aktif saat ini
                    </label>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setSprintModalOpen(false)}
                        disabled={isSavingSprint}
                        className="px-3.5 py-2 rounded-[10px] border border-[var(--border-strong)] text-[12px] text-[var(--text-secondary)] hover:bg-[var(--surface-3)]"
                      >
                        Tutup
                      </button>
                      <button
                        type="submit"
                        disabled={isSavingSprint}
                        className="px-4 py-2 rounded-[10px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[12px] font-semibold hover:brightness-105 disabled:opacity-50"
                      >
                        {isSavingSprint ? 'Menyimpan...' : 'Simpan Sprint'}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-2.5">
                    {sprints.length === 0 ? (
                      <p className="text-[12px] text-[var(--text-muted)]">
                        Belum ada sprint terdaftar.
                      </p>
                    ) : (
                      sprints.map((sp) => {
                        const expired = new Date(sp.endDate).getTime() < Date.now();
                        return (
                          <div
                            key={sp.id}
                            className="rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-1)] p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className="text-[13px] font-semibold text-[var(--text-primary)]">
                                  {sp.name}
                                </p>
                                {sp.isActive && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-[6px] bg-emerald-500/15 text-emerald-700 dark:text-[#4ADE80] border border-emerald-500/30">
                                    Aktif
                                  </span>
                                )}
                                {expired && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-[6px] bg-amber-500/15 text-amber-800 dark:text-[#F2C94C] border border-amber-500/30">
                                    Berakhir
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[var(--text-muted)] mt-1">
                                {formatShortDate(sp.startDate)} – {formatShortDate(sp.endDate)}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                disabled={isSavingSprint}
                                onClick={() => handleExtendSprint(sp, 7)}
                                className="px-2.5 py-1.5 rounded-[8px] border border-[var(--border-strong)] bg-[var(--surface-2)] text-[11px] font-medium text-[var(--text-primary)] hover:bg-[var(--surface-3)] disabled:opacity-50"
                              >
                                +7 Hari
                              </button>
                              {!sp.isActive && (
                                <button
                                  type="button"
                                  disabled={isSavingSprint}
                                  onClick={() => handleActivateSprint(sp)}
                                  className="px-2.5 py-1.5 rounded-[8px] bg-[var(--accent-primary)] text-[var(--accent-primary-text)] text-[11px] font-semibold hover:brightness-105 disabled:opacity-50"
                                >
                                  Aktifkan
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </ProtectedRoute>
  );
}
