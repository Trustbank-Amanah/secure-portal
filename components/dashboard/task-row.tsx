// components/dashboard/task-row.tsx
import Link from 'next/link';
import { ProgressBar } from './progress-bar';
import { formatDeadline } from '@/lib/dashboard/format';
import type { AttentionTask } from '@/lib/dashboard/queries';

const STATUS_LABELS: Record<AttentionTask['status'], string> = {
  not_started: 'Not started',
  received: 'Received',
  in_progress: 'In progress',
  review: 'Review',
  completed: 'Completed',
};

const TONE_CLASSES: Record<ReturnType<typeof formatDeadline>['tone'], string> = {
  overdue: 'text-red-600',
  soon: 'text-amber-600',
  normal: 'text-slate-500',
  none: 'text-slate-400',
};

export function TaskRow({ task }: { task: AttentionTask }) {
  const deadline = formatDeadline(task.deadline);

  return (
    <Link
      href={`/tasks/${task.id}`}
      className="block rounded-md border border-slate-200 bg-white p-4 hover:border-slate-300 transition-colors"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium text-slate-900">{task.title}</p>
          <p className="mt-1 text-xs text-slate-500">
            {STATUS_LABELS[task.status]} · {task.progress}%
          </p>
        </div>
        <span className={`shrink-0 text-xs ${TONE_CLASSES[deadline.tone]}`}>{deadline.label}</span>
      </div>
      <div className="mt-3">
        <ProgressBar value={task.progress} />
      </div>
    </Link>
  );
}