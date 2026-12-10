'use client';

import type { Task } from '@/types/sprinttrack';
import { formatDeadline, getTaskRiskInfo, hasTaskBlocker } from '@/lib/utils';
import { AlertCircle, AlertOctagon, Bell, Clock } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  onReportBlocker?: (task: Task) => void;
}

const PRIORITY_STYLE: Record<
  string,
  { label: string; color: string; bg: string; border: string }
> = {
  CRITICAL: {
    label: 'Critical',
    color: '#F0615E',
    bg: 'rgba(240, 97, 94, 0.14)',
    border: 'rgba(240, 97, 94, 0.30)',
  },
  HIGH: {
    label: 'High',
    color: '#F0615E',
    bg: 'rgba(240, 97, 94, 0.12)',
    border: 'rgba(240, 97, 94, 0.25)',
  },
  MEDIUM: {
    label: 'Medium',
    color: '#F2C94C',
    bg: 'rgba(242, 201, 76, 0.12)',
    border: 'rgba(242, 201, 76, 0.25)',
  },
  LOW: {
    label: 'Low',
    color: '#4ADE80',
    bg: 'rgba(74, 222, 128, 0.12)',
    border: 'rgba(74, 222, 128, 0.25)',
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
  const priority = PRIORITY_STYLE[task.priority] ?? PRIORITY_STYLE.MEDIUM;

  const borderStyle =
    riskInfo.level === 'CRITICAL'
      ? 'border border-[#F0615E]/70'
      : riskInfo.level === 'WARNING'
        ? 'border border-[#F5C518]/60'
        : 'border border-white/[0.06]';

  return (
    <article className={`task-card ${borderStyle} flex flex-col`}>
      <button
        type="button"
        onClick={() => onClick(task)}
        className="p-4 pb-3 text-left w-full cursor-pointer flex flex-col gap-2 rounded-[14px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
      >
        {/* 1. Date + Division */}
        <div className="flex items-center justify-between gap-2">
          <div
            className={`flex items-center gap-1.5 text-[11px] leading-[1.2] ${
              riskInfo.level === 'CRITICAL'
                ? 'text-[#F0615E] font-medium'
                : 'text-white/55'
            }`}
          >
            {riskInfo.level === 'CRITICAL' ? (
              <Bell
                className="w-3.5 h-3.5 text-[#F0615E] animate-pulse motion-reduce:animate-none shrink-0"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            ) : (
              <Clock
                className="w-3 h-3 text-white/45 shrink-0"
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

          <span className="text-[10px] font-medium uppercase tracking-wide px-1.5 py-0.5 rounded-[6px] bg-white/[0.04] border border-white/[0.06] text-white/60">
            {task.division}
          </span>
        </div>

        {/* 2. Title */}
        <h4 className="text-[13.5px] font-medium leading-[1.3] text-white line-clamp-1">
          {task.title}
        </h4>

        {/* 3. Description */}
        {task.description && (
          <p className="text-[11px] font-normal leading-[1.45] text-white/55 line-clamp-2">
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
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-medium bg-[#F5C518]/15 text-[#F2C94C] border border-[#F5C518]/30">
                {riskInfo.label}
              </span>
            )}

            {needsRevision && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-[6px] text-[10px] font-medium bg-[#F0615E]/15 text-[#FCA5A5] border border-[#F0615E]/30">
                <AlertCircle className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
                Revisi Diperlukan
              </span>
            )}
          </div>
        )}

        {needsRevision && task.revisionNote && (
          <p className="text-[11px] text-[#FCA5A5] bg-[#F0615E]/10 border border-[#F0615E]/25 rounded-[8px] px-2.5 py-1.5 line-clamp-2">
            Catatan: {task.revisionNote}
          </p>
        )}

        {/* 4. Subtle gradient fade divider */}
        <div className="card-divider my-1" />

        {/* 5. Footer: Avatar + Assignee (left), Priority Badge (right) */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-6 w-6 rounded-full bg-[#171722] border border-white/10 text-[10px] font-medium text-white/80 flex items-center justify-center shrink-0">
              {getInitials(task.assignee?.name)}
            </span>
            <span className="text-[12px] font-medium text-white/75 truncate">
              {task.assignee?.name || 'Belum ada'}
            </span>
          </div>

          <span
            className="inline-flex items-center h-6 px-2.5 rounded-[6px] text-[11px] font-medium leading-none shrink-0"
            style={{
              color: priority.color,
              backgroundColor: priority.bg,
              border: `1px solid ${priority.border}`,
            }}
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
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] text-[11px] font-medium border border-[#F0615E]/25 bg-[#F0615E]/10 text-[#FCA5A5] hover:bg-[#F0615E]/20 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#B9A6F7]"
          >
            <AlertOctagon className="w-3 h-3" strokeWidth={1.5} aria-hidden="true" />
            Lapor Blocker
          </button>
        </div>
      )}
    </article>
  );
}
