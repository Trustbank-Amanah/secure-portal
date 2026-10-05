// app/(portal)/dashboard/tasks-attention.tsx
import { TaskRow } from '@/components/dashboard/task-row';
import { EmptyState } from '@/components/dashboard/empty-state';
import { getAttentionTasks } from '@/lib/dashboard/queries';

export async function TasksAttention() {
  const tasks = await getAttentionTasks(5);

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Tasks requiring attention</h2>
        <a href="/tasks" className="text-xs text-slate-500 hover:text-slate-900">
          View all
        </a>
      </div>

      {tasks.length === 0 ? (
        <EmptyState message="No open tasks — you're all caught up." actionLabel="Browse tasks" actionHref="/tasks" />
      ) : (
        <div className="space-y-2">
          {tasks.map((task) => (
            <TaskRow key={task.id} task={task} />
          ))}
        </div>
      )}
    </section>
  );
}

export function TasksAttentionSkeleton() {
  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-5" aria-hidden>
      <div className="mb-3 h-4 w-40 animate-pulse rounded bg-slate-100" />
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="h-20 animate-pulse rounded-md border border-slate-200 bg-white"
          />
        ))}
      </div>
    </section>
  );
}