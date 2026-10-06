// app/(portal)/dashboard/summary-cards.tsx
import { SummaryCard } from '@/components/dashboard/summary-card';
import { getSummaryCounts } from '@/lib/dashboard/queries';

export async function SummaryCards() {
  const counts = await getSummaryCounts();

  return (
<div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
  <SummaryCard label="Open tasks" value={counts.openTasks} href="/tasks?filter=open" tone="indigo" />
  <SummaryCard label="Pending tasks" value={counts.pendingTasks} href="/tasks?filter=pending" tone="amber" />
  <SummaryCard label="Recent files" value={counts.recentFiles} href="/files" tone="emerald" />
  <SummaryCard label="Unread notifications" value={counts.unreadNotifications} href="/notifications" tone="rose" />
</div>
  );
}

export function SummaryCardsSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {[0, 1, 2, 3].map((i) => (
        <div
          key={i}
          className="animate-pulse rounded-lg border border-slate-200 bg-white p-5"
          aria-hidden
        >
          <div className="h-3 w-20 rounded bg-slate-100" />
          <div className="mt-3 h-7 w-10 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}