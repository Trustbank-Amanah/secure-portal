// app/(portal)/tasks/new/create-task-form.tsx
'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { AssigneePicker } from '@/components/tasks/assignee-picker';
import { createTaskAction } from '../actions';
import type { ActionResult } from '@/lib/errors';

interface Member {
  id: string;
  name: string;
  email: string;
  roleKey: string;
}

interface Props {
  members: Member[];
  currentUserId: string;
}

const initialState: ActionResult<{ taskId: string }> = {
  ok: true,
  data: { taskId: '' },
};

export function CreateTaskForm({ members, currentUserId }: Props) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(createTaskAction, initialState);
  const [assigneeIds, setAssigneeIds] = useState<string[]>([currentUserId]);

  useEffect(() => {
    if (state.ok && state.data.taskId) {
      router.push(`/tasks/${state.data.taskId}`);
      router.refresh();
    }
  }, [state, router]);

  // Sort: current user first, then alphabetical
  const sortedMembers = [...members].sort((a, b) => {
    if (a.id === currentUserId) return -1;
    if (b.id === currentUserId) return 1;
    return a.name.localeCompare(b.name);
  });

  return (
    <form action={formAction} className="space-y-6">
      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-5">
        {/* Title */}
        <div>
          <label htmlFor="title" className="block text-sm font-medium text-slate-700">
            Title
          </label>
          <input
            id="title"
            name="title"
            required
            maxLength={200}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            placeholder="e.g. Review Q3 financial report"
          />
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-sm font-medium text-slate-700">
            Description <span className="text-slate-400">(optional)</span>
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            maxLength={5000}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            placeholder="Provide context, links, or requirements."
          />
        </div>

        {/* Priority + Deadline */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="priority" className="block text-sm font-medium text-slate-700">
              Priority
            </label>
            <select
              id="priority"
              name="priority"
              defaultValue="normal"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            >
              <option value="low">Low</option>
              <option value="normal">Normal</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <div>
            <label htmlFor="deadline" className="block text-sm font-medium text-slate-700">
              Deadline <span className="text-slate-400">(optional)</span>
            </label>
            <input
              id="deadline"
              name="deadline"
              type="datetime-local"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            />
          </div>
        </div>
      </div>

      {/* Assignees */}
      <div className="rounded-lg border border-slate-200 bg-white p-6 space-y-3">
        <div>
          <label className="block text-sm font-medium text-slate-700">Assignees</label>
          <p className="mt-1 text-xs text-slate-500">
            Select one or more people. The task will appear in their dashboard.
          </p>
        </div>
        <AssigneePicker
          members={sortedMembers}
          selectedIds={assigneeIds}
          onChange={setAssigneeIds}
          disabled={isPending}
        />
        {assigneeIds.map((id) => (
          <input key={id} type="hidden" name="assigneeIds" value={id} />
        ))}
      </div>

      {!state.ok && (
        <p className="text-sm text-red-600" role="alert">
          {state.error}
        </p>
      )}

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => router.push('/tasks')}
          disabled={isPending}
          className="rounded-md px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending || assigneeIds.length === 0}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isPending ? 'Creating…' : 'Create task'}
        </button>
      </div>
    </form>
  );
}