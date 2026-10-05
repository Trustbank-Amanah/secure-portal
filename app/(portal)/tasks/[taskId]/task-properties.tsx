// app/(portal)/tasks/[taskId]/task-properties.tsx
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import {
  updateProgressAction,
  updateDeadlineAction,
  updateAssigneesAction,
} from '../actions';
import { AssigneePicker } from '@/components/tasks/assignee-picker';
import { relativeTime } from '@/lib/dashboard/format';

interface Member {
  id: string;
  name: string;
  email: string;
  roleKey: string;
}

interface Props {
  taskId: string;
  progress: number;
  deadline: string | null;
  createdAt: string;
  createdByName: string;
  assignees: { id: string; name: string; email: string }[];
  members: Member[];
  canChangeProgress: boolean;
  canEditMetadata: boolean;
}

export function TaskProperties({
  taskId,
  progress,
  deadline,
  createdAt,
  createdByName,
  assignees,
  members,
  canChangeProgress,
  canEditMetadata,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [optimisticProgress, setOptimisticProgress] = useState(progress);
  const [assigneeIds, setAssigneeIds] = useState<string[]>(assignees.map((a) => a.id));
  const [showAssigneePicker, setShowAssigneePicker] = useState(false);
  const [deadlineInput, setDeadlineInput] = useState(
    deadline ? new Date(deadline).toISOString().slice(0, 16) : '',
  );

  function commitProgress(next: number) {
    setOptimisticProgress(next);
    const fd = new FormData();
    fd.set('taskId', taskId);
    fd.set('progress', String(next));
    startTransition(async () => {
      const result = await updateProgressAction(undefined, fd);
      if (!result.ok) {
        setError(result.error);
        setOptimisticProgress(progress);
      } else {
        router.refresh();
      }
    });
  }

  function commitDeadline() {
    setError(null);
    const fd = new FormData();
    fd.set('taskId', taskId);
    fd.set('deadline', deadlineInput || '');
    startTransition(async () => {
      const result = await updateDeadlineAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  function commitAssignees() {
    setError(null);
    const fd = new FormData();
    fd.set('taskId', taskId);
    assigneeIds.forEach((id) => fd.append('assigneeIds', id));
    startTransition(async () => {
      const result = await updateAssigneesAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else {
        setShowAssigneePicker(false);
        router.refresh();
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Assignees */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Assignees
          </h3>
          {canEditMetadata && !showAssigneePicker && (
            <button
              onClick={() => setShowAssigneePicker(true)}
              className="text-xs text-slate-500 hover:text-slate-900"
            >
              Edit
            </button>
          )}
        </div>

        {showAssigneePicker ? (
          <div className="mt-3 space-y-3">
            <AssigneePicker
              members={members}
              selectedIds={assigneeIds}
              onChange={setAssigneeIds}
              disabled={pending}
            />
            <div className="flex justify-end gap-2">
              <button
                onClick={() => {
                  setAssigneeIds(assignees.map((a) => a.id));
                  setShowAssigneePicker(false);
                }}
                disabled={pending}
                className="rounded-md px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={commitAssignees}
                disabled={pending || assigneeIds.length === 0}
                className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50"
              >
                Save
              </button>
            </div>
          </div>
        ) : (
          <ul className="mt-3 space-y-1.5">
            {assignees.map((a) => (
              <li key={a.id} className="flex items-center gap-2 text-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-200 text-[10px] font-medium text-slate-700">
                  {(a.name.trim().split(/\s+/)[0]?.[0] ?? '?').toUpperCase()}
                  {(a.name.trim().split(/\s+/)[1]?.[0] ?? '').toUpperCase()}
                </span>
                <span className="truncate text-slate-700">{a.name}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Deadline */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Deadline
          </h3>
        </div>
        {canEditMetadata ? (
          <div className="mt-3 space-y-2">
            <input
              type="datetime-local"
              value={deadlineInput}
              onChange={(e) => setDeadlineInput(e.target.value)}
              className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
            />
            <button
              onClick={commitDeadline}
              disabled={pending}
              className="w-full rounded-md border border-slate-300 px-2 py-1.5 text-xs text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {deadlineInput ? 'Save deadline' : 'Clear deadline'}
            </button>
          </div>
        ) : (
          <p className="mt-2 text-sm text-slate-700">
            {deadline ? new Date(deadline).toLocaleString('en-GB') : 'No deadline'}
          </p>
        )}
      </section>

      {/* Progress */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Progress
        </h3>
        <div className="mt-3 space-y-3">
          <div className="flex items-center gap-3">
            <div className="h-2 flex-1 rounded-full bg-slate-100">
              <div
                className="h-2 rounded-full bg-slate-900 transition-all"
                style={{ width: `${optimisticProgress}%` }}
              />
            </div>
            <span className="text-sm font-medium text-slate-900 min-w-[3rem] text-right">
              {optimisticProgress}%
            </span>
          </div>
          {canChangeProgress && (
            <input
              type="range"
              min={0}
              max={100}
              value={optimisticProgress}
              onChange={(e) => setOptimisticProgress(Number(e.target.value))}
              onMouseUp={(e) => commitProgress(Number((e.target as HTMLInputElement).value))}
              onTouchEnd={(e) => commitProgress(Number((e.target as HTMLInputElement).value))}
              disabled={pending}
              className="w-full"
            />
          )}
        </div>
      </section>

      {/* Metadata */}
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Info
        </h3>
        <dl className="mt-3 space-y-2 text-xs">
          <div>
            <dt className="text-slate-500">Created by</dt>
            <dd className="text-slate-900">{createdByName}</dd>
          </div>
          <div>
            <dt className="text-slate-500">Created</dt>
            <dd className="text-slate-900">{relativeTime(createdAt)}</dd>
          </div>
        </dl>
      </section>

      {error && <p className="text-xs text-red-600">{error}</p>}
    </div>
  );
}