'use client';

import type { Task, TaskStatus } from '@/types/sprinttrack';
import { MoreVertical, Plus } from 'lucide-react';
import { TaskCard } from './task-card';

interface KanbanColumnProps {
  status: TaskStatus;
  title: string;
  tasks: Task[];
  onTaskClick: (task: Task) => void;
  onReportBlocker?: (task: Task) => void;
  canReportBlockerForTask?: (task: Task) => boolean;
  onAddTask?: (status: TaskStatus) => void;
}

const STATUS_DOT: Record<TaskStatus, { color: string; shadow: string }> = {
  TODO: { color: '#6D5BFF', shadow: '0 0 8px rgba(109, 91, 255, 0.50)' },
  IN_PROGRESS: { color: '#F5C518', shadow: '0 0 8px rgba(245, 197, 24, 0.45)' },
  REVIEW: { color: '#F59E42', shadow: '0 0 8px rgba(245, 158, 66, 0.45)' },
  DONE: { color: '#34D058', shadow: '0 0 8px rgba(52, 208, 88, 0.45)' },
};

export function KanbanColumn({
  status,
  title,
  tasks,
  onTaskClick,
  onReportBlocker,
  canReportBlockerForTask,
  onAddTask,
}: KanbanColumnProps) {
  const dot = STATUS_DOT[status];

  return (
    <section
      aria-label={`Kolom ${title}`}
      className="flex flex-col rounded-[18px] bg-[var(--surface-1)] border border-[var(--border-subtle)] p-3 min-h-[520px]"
    >
      {/* Column Header */}
      <div className="flex items-center justify-between px-1.5 py-1.5 mb-2.5">
        <div className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 rounded-full shrink-0"
            style={{ backgroundColor: dot.color, boxShadow: dot.shadow }}
          />
          <h3 className="text-[13px] font-medium leading-[1.2] text-[var(--text-primary)]">
            {title}
          </h3>
          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--surface-3)] text-[var(--text-secondary)]">
            {tasks.length}
          </span>
        </div>

        <span
          aria-hidden="true"
          className="h-6 w-6 rounded-[8px] flex items-center justify-center text-[var(--text-disabled)]"
        >
          <MoreVertical className="w-3.5 h-3.5" strokeWidth={1.5} />
        </span>
      </div>

      {/* Full-width Add Button (only shown for GM / STAFF_AHLI via onAddTask) */}
      {onAddTask && (
        <button
          type="button"
          onClick={() => onAddTask(status)}
          aria-label={`Tambah tugas di kolom ${title}`}
          className="w-full h-9 mb-3 rounded-[12px] border border-[var(--border-subtle)] bg-[var(--surface-2)] hover:bg-[var(--surface-3)] hover:border-[var(--border-strong)] text-[var(--text-muted)] hover:text-[var(--text-primary)] flex items-center justify-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
        >
          <Plus className="w-4 h-4" strokeWidth={1.5} aria-hidden="true" />
        </button>
      )}

      {/* Cards */}
      <div className="space-y-3 flex-1 overflow-y-auto pr-0.5">
        {tasks.map((task) => {
          const allowBlocker =
            onReportBlocker && (!canReportBlockerForTask || canReportBlockerForTask(task))
              ? onReportBlocker
              : undefined;

          return (
            <TaskCard
              key={task.id}
              task={task}
              onClick={onTaskClick}
              onReportBlocker={allowBlocker}
            />
          );
        })}
        {tasks.length === 0 && (
          <div className="h-28 border border-dashed border-[var(--border-strong)] rounded-[14px] flex items-center justify-center text-[12px] text-[var(--text-muted)]">
            Tidak ada tugas
          </div>
        )}
      </div>
    </section>
  );
}
