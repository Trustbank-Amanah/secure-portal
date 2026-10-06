// app/(portal)/tasks/[taskId]/page.tsx
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { hasCapability } from '@/lib/auth/rbac';
import {
  getTaskDetail,
  getTaskEvents,
  getTaskComments,
  listOrgMembers,
} from '@/lib/tasks/queries';
import {
  loadTaskWithUserRole,
  canChangeStatus,
  canEditMetadata,
} from '@/lib/tasks/lifecycle';
import { TaskHeader } from './task-header';
import { TaskProperties } from './task-properties';
import { TaskTimeline } from './task-timeline';
import { TaskDiscussion } from './task-discussion';
import { MarkReceivedOnView } from './mark-received-on-view';

export const metadata = { title: 'Task' };

async function TaskDetailView({ taskId }: { taskId: string }) {
  const user = await requireUser();
  const task = await getTaskDetail(taskId);
  if (!task) notFound();

  const loaded = await loadTaskWithUserRole(taskId, user.id);
  if (!loaded) notFound();
  const { task: taskAuthz, isAssignee } = loaded;

  const [events, comments, members] = await Promise.all([
    getTaskEvents(taskId),
    getTaskComments(taskId),
    listOrgMembers(),
  ]);

  const canChange = canChangeStatus(user, taskAuthz, isAssignee);
  const canEdit = canEditMetadata(user, taskAuthz);
  const canComment = hasCapability(user, 'comment.create');

  return (
    <div>
      <TaskHeader
        taskId={task.id}
        title={task.title}
        status={task.status}
        priority={task.priority}
        canChangeStatus={canChange}
      />

      <div className="px-6 py-6 space-y-6">
        <div>
          <Link
            href="/tasks"
            className="text-sm text-slate-500 hover:text-indigo-600 transition-colors"
          >
            ← Back to tasks
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-6 lg:col-span-2">
            {task.description && (
              <section className="rounded-lg border border-slate-200 bg-white p-5">
                <h2 className="text-sm font-semibold text-slate-900">Description</h2>
                <p className="mt-2 whitespace-pre-wrap text-sm text-slate-700">
                  {task.description}
                </p>
              </section>
            )}

            <div className="rounded-lg border border-slate-200 bg-white p-5">
              <TaskDiscussion
                taskId={task.id}
                initialComments={comments}
                currentUserId={user.id}
                canComment={canComment}
                members={members}
              />
            </div>
          </div>

          <aside className="space-y-4 lg:col-span-1">
            <TaskProperties
              taskId={task.id}
              progress={task.progress}
              deadline={task.deadline}
              createdAt={task.createdAt}
              createdByName={task.createdByName}
              assignees={task.assignees}
              members={members}
              canChangeProgress={canChange}
              canEditMetadata={canEdit}
            />
            <TaskTimeline events={events} />
          </aside>
        </div>

        <MarkReceivedOnView
          taskId={taskId}
          isAssignee={isAssignee}
          currentStatus={task.status}
        />
      </div>
    </div>
  );
}

export default async function TaskPage({
  params,
}: {
  params: Promise<{ taskId: string }>;
}) {
  const { taskId } = await params;
  return (
    <Suspense
      fallback={
        <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
      }
    >
      <TaskDetailView taskId={taskId} />
    </Suspense>
  );
}