// app/(portal)/tasks/[taskId]/task-timeline.tsx
import { relativeTime } from '@/lib/dashboard/format';
import type { TaskEventEntry } from '@/lib/tasks/queries';

const EVENT_LABELS: Record<string, string> = {
  assigned: 'assigned',
  received: 'received the task',
  opened: 'opened',
  status_changed: 'changed status',
  completed: 'completed the task',
};

function describe(entry: TaskEventEntry): string {
  const meta = entry.metadata as Record<string, unknown>;
  if (entry.eventType === 'status_changed' && meta.from && meta.to) {
    return `changed status from ${String(meta.from).replace('_', ' ')} to ${String(meta.to).replace('_', ' ')}`;
  }
  if (entry.eventType === 'assigned') {
    const added = Array.isArray(meta.added) ? meta.added.length : 0;
    const removed = Array.isArray(meta.removed) ? meta.removed.length : 0;
    if (added || removed) {
      return `updated assignees (+${added}, −${removed})`;
    }
    return 'assigned the task';
  }
  return EVENT_LABELS[entry.eventType] ?? entry.eventType.replace(/_/g, ' ');
}

export function TaskTimeline({ events }: { events: TaskEventEntry[] }) {
  if (events.length === 0) {
    return (
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Timeline
        </h3>
        <p className="mt-3 text-xs text-slate-500">No activity yet.</p>
      </section>
    );
  }

  return (
    <section className="rounded-lg border border-slate-200 bg-white p-4">
      <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Timeline
      </h3>
      <ol className="mt-3 space-y-3">
        {events.map((e) => (
          <li key={e.id} className="flex items-start gap-3">
            <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-700">
                <span className="font-medium text-slate-900">{e.actorName}</span>{' '}
                {describe(e)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-400">{relativeTime(e.createdAt)}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}