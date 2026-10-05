// components/dashboard/activity-row.tsx
import { actionLabel, relativeTime } from '@/lib/dashboard/format';
import type { ActivityEntry } from '@/lib/dashboard/queries';

export function ActivityRow({ entry }: { entry: ActivityEntry }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-700">
          <span className="font-medium text-slate-900">{entry.actorName}</span>{' '}
          {actionLabel(entry.action)}
        </p>
        <p className="mt-0.5 text-xs text-slate-400">{relativeTime(entry.createdAt)}</p>
      </div>
    </li>
  );
}