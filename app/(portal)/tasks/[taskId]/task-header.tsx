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
    <div className="bg-indigo-950 px-6 py-8">
      <div className="mx-auto max-w-6xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-medium uppercase tracking-wider text-indigo-300">
              Task
            </p>
            <h1 className="mt-1 text-2xl font-semibold text-white">{title}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <TaskPriorityBadge priority={priority} />
            {!canChangeStatus && <TaskStatusBadge status={optimisticStatus} />}
          </div>
        </div>

        {canChangeStatus && (
          <div className="mt-4 flex items-center gap-2">
            <label htmlFor="status-select" className="text-xs text-indigo-200">
              Status
            </label>
            <select
              id="status-select"
              value={optimisticStatus}
              onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
              disabled={pending}
              className="rounded-md border border-indigo-700 bg-indigo-900 px-3 py-1.5 text-sm text-white focus:border-indigo-400 focus:outline-none focus:ring-1 focus:ring-indigo-400 disabled:opacity-50"
            >
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        )}

        {error && <p className="mt-2 text-xs text-rose-300">{error}</p>}
      </div>
    </div>
  );
}