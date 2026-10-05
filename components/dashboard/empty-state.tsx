// components/dashboard/empty-state.tsx
import Link from 'next/link';

interface Props {
  message: string;
  actionLabel?: string;
  actionHref?: string;
}

export function EmptyState({ message, actionLabel, actionHref }: Props) {
  return (
    <div className="rounded-md border border-dashed border-slate-200 px-4 py-8 text-center">
      <p className="text-sm text-slate-500">{message}</p>
      {actionLabel && actionHref && (
        <Link
          href={actionHref}
          className="mt-3 inline-block text-sm font-medium text-slate-900 hover:underline"
        >
          {actionLabel}
        </Link>
      )}
    </div>
  );
}