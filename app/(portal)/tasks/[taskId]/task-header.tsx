// app/(portal)/tasks/[taskId]/task-header.tsx
'use client';

import { useTransition, useState } from 'react';
import { useRouter } from 'next/navigation';
import { TaskStatusBadge, STATUS_LABELS } from '@/components/tasks/task-status-badge';
import { TaskPriorityBadge } from '@/components/tasks/task-priority-badge';
import { updateStatusAction } from '../actions';
import type { TaskStatus, TaskPriority } from '@/lib/tasks/validation';

interface Props {
  taskId: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  canChangeStatus: boolean;
}

export function TaskHeader({ taskId, title, status, priority, canChangeStatus }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [optimisticStatus, setOptimisticStatus] = useState<TaskStatus>(status);

  function handleStatusChange(next: TaskStatus) {
    if (next === optimisticStatus) return;
    setError(null);
    const previous = optimisticStatus;
    setOptimisticStatus(next);
    const fd = new FormData();
    fd.set('taskId', taskId);
    fd.set('status', next);
    startTransition(async () => {
      const result = await updateStatusAction(undefined, fd);
      if (!result.ok) {
        setError(result.error);
        setOptimisticStatus(previous);
      } else {
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="text-2xl font-semibold text-slate-900">{title}</h1>
        <div className="flex flex-wrap items-center gap-2">
          <TaskPriorityBadge priority={priority} />
          {!canChangeStatus && <TaskStatusBadge status={optimisticStatus} />}
        </div>
      </div>

      {canChangeStatus && (
        <div className="flex items-center gap-2">
          <label htmlFor="status-select" className="text-xs text-slate-500">
            Status
          </label>
          <select
            id="status-select"
            value={optimisticStatus}
            onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
            disabled={pending}
            className="rounded-md border border-slate-300 px-3 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500 disabled:opacity-50"
          >
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}