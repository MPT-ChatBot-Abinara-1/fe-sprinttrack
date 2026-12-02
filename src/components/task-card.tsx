
'use client';

import { Task } from '@/types/sprinttrack';
import { formatDeadline } from '@/lib/utils';
import { Clock, User } from 'lucide-react';

interface TaskCardProps {
  task: Task;
  onClick: (task: Task) => void;
  isRecentlyUpdated?: boolean;
}

export function TaskCard({
  task,
  onClick,
  isRecentlyUpdated = false,
}: TaskCardProps) {
  const divisionColors: Record<string, string> = {
    MEKANIK: 'bg-orange-100 text-orange-800 border-orange-200',
    ELEKTRIK: 'bg-amber-100 text-amber-800 border-amber-200',
    PEMROGRAMAN: 'bg-blue-100 text-blue-800 border-blue-200',
  };

  const priorityColors: Record<string, string> = {
    LOW: 'bg-gray-100 text-gray-700',
    MEDIUM: 'bg-blue-100 text-blue-700',
    HIGH: 'bg-orange-100 text-orange-700',
    CRITICAL: 'bg-red-100 text-red-700',
  };

  const assigneeName = task.assignee?.name || 'Belum ada';
  const initials = assigneeName
    .split(' ')
    .map((word) => word[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div
      onClick={() => onClick(task)}
      className={`p-4 bg-white rounded-lg border shadow-sm hover:shadow-md cursor-pointer transition-all space-y-3 ${
        isRecentlyUpdated
          ? 'border-blue-500 ring-2 ring-blue-200'
          : 'border-gray-200'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`text-xs px-2 py-0.5 rounded-full border font-medium ${
            divisionColors[task.division] || 'bg-gray-100 text-gray-800'
          }`}
        >
          {task.division}
        </span>

        <span
          className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
            priorityColors[task.priority] || 'bg-gray-100 text-gray-700'
          }`}
        >
          {task.priority}
        </span>
      </div>

      <h4 className="text-sm font-bold text-gray-900 line-clamp-2">
        {task.title}
      </h4>

      <p className="text-xs text-gray-500 line-clamp-2">
        {task.description || 'Tidak ada deskripsi'}
      </p>

      <div className="flex items-center justify-between gap-2 text-xs text-gray-500 pt-2 border-t border-gray-100">
        <div className="flex items-center gap-1.5 min-w-0">
          <div className="w-6 h-6 rounded-full bg-gray-200 text-gray-700 flex items-center justify-center text-[10px] font-bold shrink-0">
            {task.assignee ? initials : <User className="w-3.5 h-3.5" />}
          </div>
          <span className="truncate">{assigneeName}</span>
        </div>

        <div className="flex items-center gap-1.5 text-gray-600 shrink-0">
          <Clock className="w-3.5 h-3.5" />
          <span>{formatDeadline(task.deadline)}</span>
        </div>
      </div>
    </div>
  );
}
