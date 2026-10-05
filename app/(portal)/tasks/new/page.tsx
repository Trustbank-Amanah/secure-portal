// app/(portal)/tasks/new/page.tsx
import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { requireUser } from '@/lib/auth/session';
import { hasCapability } from '@/lib/auth/rbac';
import { listOrgMembers } from '@/lib/tasks/queries';
import { CreateTaskForm } from './create-task-form';

export const metadata = { title: 'New task' };

async function NewTaskData() {
  const user = await requireUser();
  if (!hasCapability(user, 'task.create')) redirect('/tasks');

  const members = await listOrgMembers();

  return (
    <div className="space-y-6">
      <div>
        <Link href="/tasks" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to tasks
        </Link>
        <h1 className="mt-3 text-2xl font-semibold text-slate-900">New task</h1>
        <p className="mt-1 text-sm text-slate-500">
          Create a task and assign it to one or more people.
        </p>
      </div>

      <CreateTaskForm members={members} currentUserId={user.id} />
    </div>
  );
}

export default function NewTaskPage() {
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
      }
    >
      <NewTaskData />
    </Suspense>
  );
}