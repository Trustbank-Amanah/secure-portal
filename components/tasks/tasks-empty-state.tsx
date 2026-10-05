// components/tasks/tasks-empty-state.tsx
import Link from 'next/link';

interface Props {
  title: string;
  message: string;
  actionLabel?: string;
  actionHref?: string;
}

export function TasksEmptyState({ title, message, actionLabel, actionHref }: Props) {
  return (
    <div className="rounded-md border border-dashed border-slate-200 px-6 py-16 text-center">
      <p className="text-sm font-medium text-slate-900">{title}</p>
      <p className="mt-1 text-sm text-slate-500">{message}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-4 inline-block rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}