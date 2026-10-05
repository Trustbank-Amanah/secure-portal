// app/(portal)/tasks/page.tsx
import { Suspense } from 'react';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { hasCapability } from '@/lib/auth/rbac';
import { listTasks } from '@/lib/tasks/queries';
import { TasksTable } from './tasks-table';

export const metadata = { title: 'Tasks' };

async function TasksData() {
  const user = await requireUser();
  const tasks = await listTasks();
  const canCreate = hasCapability(user, 'task.create');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Tasks</h1>
          <p className="mt-1 text-sm text-slate-500">
            {tasks.length} {tasks.length === 1 ? 'task' : 'tasks'}
          </p>
        </div>
        {canCreate && (
          <Link
            href="/tasks/new"
            className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
          >
            New task
          </Link>
        )}
      </div>

      <TasksTable tasks={tasks} currentUserId={user.id} canCreate={canCreate} />
    </div>
  );
}

export default function TasksPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-10 w-40 animate-pulse rounded bg-slate-100" />
          <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      }
    >
      <TasksData />
    </Suspense>
  );
}