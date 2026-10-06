// app/(portal)/tasks/tasks-table.tsx
'use client';

import { useState, useMemo } from 'react';
import Link from 'next/link';
import { TaskStatusBadge, STATUS_LABELS } from '@/components/tasks/task-status-badge';
import { TaskPriorityBadge } from '@/components/tasks/task-priority-badge';
import { TaskProgressBar } from '@/components/tasks/task-progress-bar';
import { AssigneeAvatars } from '@/components/tasks/assignee-avatars';
import { TasksEmptyState } from '@/components/tasks/tasks-empty-state';
import type { TaskListItem } from '@/lib/tasks/queries';
import { formatDeadline } from '@/lib/dashboard/format';
import type { TaskStatus } from '@/lib/tasks/validation';

type Tab = 'all' | 'assigned' | 'created' | 'overdue';

interface Props {
  tasks: TaskListItem[];
  currentUserId: string;
  canCreate: boolean;
}

export function TasksTable({ tasks, currentUserId, canCreate }: Props) {
  const [tab, setTab] = useState<Tab>('all');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<TaskStatus | 'all'>('all');

  const now = useMemo(() => new Date(), []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tasks.filter((t) => {
      if (tab === 'assigned') {
        if (!t.assignees.some((a) => a.id === currentUserId)) return false;
      }
      if (tab === 'created') {
        if (t.createdById !== currentUserId) return false;
      }
      if (tab === 'overdue') {
        if (!t.deadline || t.status === 'completed') return false;
        if (new Date(t.deadline).getTime() >= now.getTime()) return false;
      }
      if (statusFilter !== 'all' && t.status !== statusFilter) return false;
      if (q && !t.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tasks, tab, statusFilter, query, currentUserId, now]);

  const tabCounts = useMemo(() => {
    const assigned = tasks.filter((t) => t.assignees.some((a) => a.id === currentUserId)).length;
    const created = tasks.filter((t) => t.createdById === currentUserId).length;
    const overdue = tasks.filter(
      (t) => t.deadline && t.status !== 'completed' && new Date(t.deadline).getTime() < now.getTime(),
    ).length;
    return { all: tasks.length, assigned, created, overdue };
  }, [tasks, currentUserId, now]);

  if (tasks.length === 0) {
    return (
      <TasksEmptyState
        title="No tasks yet"
        message={canCreate ? 'Create your first task to get started.' : 'Tasks assigned to you will appear here.'}
        actionLabel={canCreate ? 'Create task' : undefined}
        actionHref={canCreate ? '/tasks/new' : undefined}
      />
    );
  }

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-slate-200">
        <TabButton active={tab === 'all'} onClick={() => setTab('all')} label="All" count={tabCounts.all} />
        <TabButton active={tab === 'assigned'} onClick={() => setTab('assigned')} label="Assigned to me" count={tabCounts.assigned} />
        <TabButton active={tab === 'created'} onClick={() => setTab('created')} label="Created by me" count={tabCounts.created} />
        <TabButton active={tab === 'overdue'} onClick={() => setTab('overdue')} label="Overdue" count={tabCounts.overdue} tone="danger" />
      </div>

      {/* Search + status filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by title…"
          className="w-full sm:max-w-sm rounded-md border border-slate-300 px-3 py-2 text-sm shadow-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        />
        <div className="flex items-center gap-2">
          <label htmlFor="status" className="text-xs text-slate-500">Status</label>
          <select
            id="status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as TaskStatus | 'all')}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          >
            <option value="all">All</option>
            {Object.entries(STATUS_LABELS).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 px-4 py-10 text-center text-sm text-slate-500">
          No tasks match your filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">Task</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 md:table-cell">Status</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">Priority</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 md:table-cell">Assignees</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">Deadline</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 xl:table-cell">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((task) => {
                const deadline = formatDeadline(task.deadline, now);
                const deadlineClass =
                  deadline.tone === 'overdue'
                    ? 'text-red-600'
                    : deadline.tone === 'soon'
                      ? 'text-amber-600'
                      : 'text-slate-500';
                return (
                  <tr key={task.id} className="hover:bg-indigo-50/50 transition-colors group">
                    <td className="px-4 py-3">
                      <Link href={`/tasks/${task.id}`} className="group block min-w-0">
                        <p className="truncate font-medium text-slate-900 group-hover:text-indigo-700 group-hover:underline">
                          {task.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 md:hidden">
                          {STATUS_LABELS[task.status]} · {deadline.label}
                        </p>
                      </Link>
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      <TaskStatusBadge status={task.status} />
                    </td>
                    <td className="hidden px-4 py-3 lg:table-cell">
                      <TaskPriorityBadge priority={task.priority} />
                    </td>
                    <td className="hidden px-4 py-3 md:table-cell">
                      {task.assignees.length > 0 ? (
                        <AssigneeAvatars assignees={task.assignees} />
                      ) : (
                        <span className="text-xs text-slate-400">None</span>
                      )}
                    </td>
                    <td className={`hidden px-4 py-3 text-xs lg:table-cell ${deadlineClass}`}>
                      {deadline.label}
                    </td>
                    <td className="hidden px-4 py-3 xl:table-cell">
                      <div className="flex items-center gap-2">
                        <div className="w-24">
                          <TaskProgressBar value={task.progress} />
                        </div>
                        <span className="text-xs text-slate-500">{task.progress}%</span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function TabButton({
  active,
  onClick,
  label,
  count,
  tone = 'default',
}: {
  active: boolean;
  onClick: () => void;
  label: string;
  count: number;
  tone?: 'default' | 'danger';
}) {
  const base = 'relative px-3 py-2 text-sm font-medium transition-colors';
  const activeClass =
    tone === 'danger'
      ? 'text-red-700 border-b-2 border-red-600 -mb-px'
      : 'text-slate-900 border-b-2 border-slate-900 -mb-px';
  const inactiveClass = 'text-slate-500 hover:text-slate-800 border-b-2 border-transparent -mb-px';

  return (
    <button onClick={onClick} className={`${base} ${active ? activeClass : inactiveClass}`}>
      {label}
      <span className="ml-1.5 rounded-full bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600">
        {count}
      </span>
    </button>
  );
}