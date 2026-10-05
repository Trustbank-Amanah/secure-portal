// components/tasks/task-status-badge.tsx
import type { TaskStatus } from '@/lib/tasks/validation';

const STATUS_LABELS: Record<TaskStatus, string> = {
  not_started: 'Not started',
  received: 'Received',
  in_progress: 'In progress',
  review: 'Review',
  completed: 'Completed',
};

const STATUS_CLASSES: Record<TaskStatus, string> = {
  not_started: 'bg-slate-100 text-slate-700',
  received: 'bg-blue-50 text-blue-700',
  in_progress: 'bg-amber-50 text-amber-700',
  review: 'bg-purple-50 text-purple-700',
  completed: 'bg-green-50 text-green-700',
};

export function TaskStatusBadge({ status }: { status: TaskStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-medium ${STATUS_CLASSES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

export { STATUS_LABELS };