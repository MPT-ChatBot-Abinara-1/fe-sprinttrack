'use client';

import type { Task } from '@/types/sprinttrack';
import { formatDeadline, getTaskRiskInfo, hasTaskBlocker } from '@/lib/utils';
import { AlertCircle, AlertOctagon, Bell, Clock } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  onReportBlocker?: (task: Task) => void;
}

const PRIORITY_BADGE: Record<string, { label: string; className: string }> = {
  CRITICAL: {
    label: 'Critical',
    className:
      'bg-red-500/15 text-red-700 dark:text-[#F0615E] border border-red-500/30',
  },
  HIGH: {
    label: 'High',
    className:
      'bg-red-500/12 text-red-700 dark:text-[#F0615E] border border-red-500/25',
  },
  MEDIUM: {
    label: 'Medium',
    className:
      'bg-amber-500/12 text-amber-800 dark:text-[#F2C94C] border border-amber-500/25',
  },
  LOW: {
    label: 'Low',
    className:
      'bg-emerald-500/12 text-emerald-800 dark:text-[#4ADE80] border border-emerald-500/25',
  },
};

function getInitials(name?: string | null): string {
  if (!name) return '?';
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function TaskCard({ task, onClick, onReportBlocker }: TaskCardProps) {
  const riskInfo = getTaskRiskInfo(task.deadline, task.status);
  const isBlocked = hasTaskBlocker(task);
  const needsRevision = task.reviewDecision === 'REJECTED';
  const priority = PRIORITY_BADGE[task.priority] ?? PRIORITY_BADGE.MEDIUM;

  const borderStyle =
    riskInfo.level === 'CRITICAL'
      ? 'border border-red-500/70'
      : riskInfo.level === 'WARNING'
        ? 'border border-amber-500/60'
        : 'border border-[var(--border-subtle)]';

  return (
    <article className={`task-card ${borderStyle} flex flex-col`}>
      <button
        type="button"
        onClick={() => onClick(task)}
        className="p-4 pb-3 text-left w-full flex flex-col gap-2 rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
      >
        {/* 1. Date + Code & Division */}
        <div className="flex items-center justify-between gap-2">
          <div
            className={`flex items-center gap-1.5 text-[11px] leading-[1.2] ${
              riskInfo.level === 'CRITICAL'
                ? 'text-red-600 dark:text-[#F0615E] font-medium'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {riskInfo.level === 'CRITICAL' ? (
              <Bell
                className="w-3.5 h-3.5 text-red-600 dark:text-[#F0615E] animate-pulse motion-reduce:animate-none shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : (
              <Clock
                className="w-3 h-3 text-[var(--text-muted)] shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
            <span>
              {riskInfo.level === 'CRITICAL' && riskInfo.label
                ? riskInfo.label
                : formatDeadline(task.deadline)}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {typeof task.code === 'number' && (
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-[6px] bg-[var(--accent-soft)] text-[var(--accent-ink)]">
                #T-{task.code}
              </span>
            )}
            <span className="text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded-[6px] bg-[var(--surface-3)] border border-[var(--border-subtle)] text-[var(--text-secondary)]">
              {task.division}
            </span>
          </div>
        </div>

        {/* 2. Title */}
        <h4 className="text-[13.5px] font-medium leading-[1.35] text-[var(--text-primary)] line-clamp-1">
          {task.title}
        </h4>

        {/* 3. Description */}
        {task.description && (
          <p className="text-[11px] font-normal leading-[1.45] text-[var(--text-muted)] line-clamp-2">
            {task.description}
          </p>
        )}

        {/* Alert / Status badges (Blocker, Warning, Revision) */}
        {(isBlocked || riskInfo.level === 'WARNING' || needsRevision) && (
          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
            {isBlocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-semibold bg-[#991b1b] text-white">
                <AlertOctagon className="w-3 h-3" strokeWidth={1.75} aria-hidden="true" />
                BLOCKER
              </span>
            )}

            {riskInfo.level === 'WARNING' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-medium bg-amber-500/15 text-amber-800 dark:text-[#F2C94C] border border-amber-500/30">
                {riskInfo.label}
              </span>
            )}

            {needsRevision && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-medium bg-red-500/15 text-red-700 dark:text-[#FCA5A5] border border-red-500/30">
                <AlertCircle className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                Revisi Diperlukan
              </span>
            )}
          </div>
        )}

        {needsRevision && task.revisionNote && (
          <p className="text-[11px] text-red-800 dark:text-[#FCA5A5] bg-red-500/10 border border-red-500/25 rounded-[8px] px-2.5 py-1.5 line-clamp-2">
            Catatan: {task.revisionNote}
          </p>
        )}

        {/* 4. Subtle gradient fade divider */}
        <div className="card-divider my-1" />

        {/* 5. Footer: Avatar + Assignee (left), Priority Badge (right) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-full bg-[var(--surface-3)] border border-[var(--border-strong)] text-[10px] font-medium text-[var(--text-primary)] flex items-center justify-center shrink-0">
              {getInitials(task.assignee?.name)}
            </span>
            <span className="text-[12px] font-medium text-[var(--text-secondary)] truncate">
              {task.assignee?.name || 'Belum ada'}
            </span>
          </div>

          <span
            className={`inline-flex items-center h-6 px-2.5 rounded-[6px] text-[11px] font-medium leading-none shrink-0 ${priority.className}`}
          >
            {priority.label}
          </span>
        </div>
      </button>

      {/* Quick Blocker trigger */}
      {onReportBlocker && (
        <div className="px-4 pb-3 pt-0.5 flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReportBlocker(task);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[11px] font-medium border border-red-500/25 bg-red-500/10 text-red-700 dark:text-[#FCA5A5] hover:bg-red-500/20 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-primary)]"
          >
            <AlertOctagon className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
            Lapor Blocker
          </button>
        </div>
      )}
    </article>
  );
}
