// app/(portal)/dashboard/recent-activity.tsx
import { ActivityRow } from '@/components/dashboard/activity-row';
import { EmptyState } from '@/components/dashboard/empty-state';
import { getRecentActivity } from '@/lib/dashboard/queries';

export async function RecentActivity() {
  const entries = await getRecentActivity(8);

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Recent activity</h2>
        <a href="/activities" className="text-xs text-slate-500 hover:text-slate-900">
          View all
        </a>
      </div>

      {entries.length === 0 ? (
        <EmptyState message="No activity yet." />
      ) : (
        <ul className="divide-y divide-slate-100">
          {entries.map((entry) => (
            <ActivityRow key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </section>
  );
}

export function RecentActivitySkeleton() {
  return (
    <section className="rounded-lg border border-slate-200 bg-white p-5" aria-hidden>
      <div className="mb-3 h-4 w-32 animate-pulse rounded bg-slate-100" />
      <ul className="space-y-3">
        {[0, 1, 2, 3].map((i) => (
          <li key={i} className="flex items-start gap-3">
            <span className="mt-1.5 h-1.5 w-1.5 rounded-full bg-slate-200" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" />
              <div className="h-2.5 w-16 animate-pulse rounded bg-slate-100" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}