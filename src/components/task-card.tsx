'use client';

import type { Task } from '@/types/sprinttrack';
import { formatDeadline, getTaskRiskInfo, hasTaskBlocker } from '@/lib/utils';
import { Clock, User, AlertCircle, Bell, AlertOctagon } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  onReportBlocker?: (task: Task) => void;
}

export function TaskCard({ task, onClick, onReportBlocker }: TaskCardProps) {
  const divisionColors: Record<string, string> = {
    MEKANIK: 'bg-amber-100 text-amber-900 border-amber-300',
    ELEKTRIK: 'bg-emerald-100 text-emerald-900 border-emerald-300',
    PEMROGRAMAN: 'bg-purple-100 text-purple-900 border-purple-300',
  };

  const priorityColors: Record<string, string> = {
    LOW: 'text-gray-600',
    MEDIUM: 'text-blue-700',
    HIGH: 'text-orange-700',
    CRITICAL: 'text-red-700 font-bold',
  };

  const riskInfo = getTaskRiskInfo(task.deadline, task.status);
  const isBlocked = hasTaskBlocker(task);
  const needsRevision = task.reviewDecision === 'REJECTED';

  const borderClass =
    riskInfo.level === 'CRITICAL'
      ? 'border-2 border-red-500'
      : riskInfo.level === 'WARNING'
        ? 'border-2 border-amber-400'
        : 'border border-gray-200';

  return (
    <article
      className={`bg-white rounded-lg ${borderClass} shadow-sm hover:shadow-md transition-shadow flex flex-col`}
    >
      <button
        type="button"
        onClick={() => onClick(task)}
        className="p-4 pb-3 text-left w-full cursor-pointer space-y-3 rounded-t-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
      >
        <div className="flex items-center justify-between gap-2">
          <span
            className={`text-xs px-2 py-0.5 rounded-full border font-medium ${
              divisionColors[task.division] || 'bg-gray-100 text-gray-800 border-gray-200'
            }`}
          >
            {task.division}
          </span>

          <span
            className={`text-xs uppercase font-semibold ${
              priorityColors[task.priority] || 'text-gray-700'
            }`}
          >
            {task.priority}
          </span>
        </div>

        {(isBlocked || riskInfo.level === 'WARNING') && (
          <div className="flex flex-wrap items-center gap-1.5">
            {isBlocked && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-bold bg-red-800 text-white">
                <AlertOctagon className="w-3 h-3" aria-hidden="true" />
                BLOCKER
              </span>
            )}

            {riskInfo.level === 'WARNING' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-semibold bg-amber-100 text-amber-900 border border-amber-300">
                {riskInfo.label}
              </span>
            )}
          </div>
        )}

        <h4 className="text-sm font-semibold text-gray-900 line-clamp-2">
          {task.title}
        </h4>

        {needsRevision && (
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[#fee2e2] text-[#991b1b]">
              <AlertCircle className="w-3.5 h-3.5" aria-hidden="true" />
              Revisi Diperlukan
            </div>

            {task.revisionNote && (
              <p className="text-xs text-[#991b1b] bg-[#fee2e2] rounded-md p-2 line-clamp-2">
                Catatan: {task.revisionNote}
              </p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between gap-2 text-xs text-gray-600 pt-2 border-t border-gray-100">
          <div className="flex items-center space-x-1.5 min-w-0">
            <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">{task.assignee?.name || 'Belum ada'}</span>
          </div>

          <div
            className={`flex items-center space-x-1 shrink-0 ${
              riskInfo.level === 'CRITICAL'
                ? 'text-red-700 font-semibold'
                : 'text-gray-700'
            }`}
          >
            {riskInfo.level === 'CRITICAL' ? (
              <Bell
                className="w-3.5 h-3.5 text-red-600 animate-pulse motion-reduce:animate-none shrink-0"
                aria-hidden="true"
              />
            ) : (
              <Clock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            )}
            <span>
              {riskInfo.level === 'CRITICAL' && riskInfo.label
                ? riskInfo.label
                : formatDeadline(task.deadline)}
            </span>
          </div>
        </div>
      </button>

      {onReportBlocker && (
        <div className="px-4 pb-3 pt-1 flex justify-end">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReportBlocker(task);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold border border-red-300 bg-[#fee2e2] text-[#991b1b] hover:bg-red-200 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700"
          >
            <AlertOctagon className="w-3 h-3" aria-hidden="true" />
            Lapor Blocker
          </button>
        </div>
      )}
    </article>
  );
}
