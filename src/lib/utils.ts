import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Task, TaskStatus } from '@/types/sprinttrack';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDeadline(dateString: string): string {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return dateString;
  }
}

export type TaskRiskLevel = 'CRITICAL' | 'WARNING' | 'NONE';

export interface TaskRiskInfo {
  level: TaskRiskLevel;
  remainingHours: number | null;
  label: string | null;
}

/** Evaluates deadline proximity risk for non-completed tasks. */
export function getTaskRiskInfo(
  deadline: string | null | undefined,
  status: TaskStatus,
  nowMs = Date.now()
): TaskRiskInfo {
  if (status === 'DONE' || !deadline) {
    return { level: 'NONE', remainingHours: null, label: null };
  }

  const deadlineMs = new Date(deadline).getTime();
  if (Number.isNaN(deadlineMs)) {
    return { level: 'NONE', remainingHours: null, label: null };
  }

  const diffMs = deadlineMs - nowMs;
  const remainingHours = Math.max(0, Math.ceil(diffMs / 3_600_000));

  if (diffMs <= 24 * 3_600_000) {
    return {
      level: 'CRITICAL',
      remainingHours,
      label:
        diffMs <= 0
          ? 'Segera: Sisa 0 jam lagi'
          : `Segera: Sisa ${remainingHours} jam lagi`,
    };
  }

  if (diffMs <= 48 * 3_600_000 && status === 'TODO') {
    return {
      level: 'WARNING',
      remainingHours,
      label: 'Mendekati Deadline',
    };
  }

  return { level: 'NONE', remainingHours, label: null };
}

export function isTaskAtRisk(
  deadline: string | null | undefined,
  status: TaskStatus,
  nowMs = Date.now()
): boolean {
  return getTaskRiskInfo(deadline, status, nowMs).level !== 'NONE';
}

export function hasTaskBlocker(task: Pick<Task, 'logs'>): boolean {
  return Boolean(task.logs?.some((l) => /\[BLOCKER\]/i.test(l.message)));
}
