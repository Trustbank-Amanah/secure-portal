// lib/tasks/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { getCurrentUser } from '@/lib/auth/session';
import type { TaskPriority, TaskStatus } from './validation';

export type TaskRow = Database['public']['Tables']['tasks']['Row'];

export interface TaskListItem {
  id: string;
  title: string;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string | null;
  progress: number;
  createdAt: string;
  createdById: string;
  createdByName: string;
  assignees: { id: string; name: string }[];
}

export interface TaskDetail {
  id: string;
  title: string;
  description: string | null;
  status: TaskStatus;
  priority: TaskPriority;
  deadline: string | null;
  progress: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  createdById: string;
  createdByName: string;
  organizationId: string;
  assignees: { id: string; name: string; email: string }[];
}

export interface TaskEventEntry {
  id: string;
  eventType: string;
  actorId: string | null;
  actorName: string;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface TaskComment {
  id: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export async function listTasks(): Promise<TaskListItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data: tasks, error } = await supabase
    .from('tasks')
    .select('id, title, status, priority, deadline, progress, created_at, created_by')
    .order('deadline', { ascending: true, nullsFirst: false })
    .order('created_at', { ascending: false });

  if (error || !tasks) return [];

  const taskIds = tasks.map((t) => t.id);
  const creatorIds = [...new Set(tasks.map((t) => t.created_by))];

  const assigneesRes = await supabase
    .from('task_assignees')
    .select('task_id, user_id')
    .in('task_id', taskIds);

  const assigneeIds = [
    ...new Set((assigneesRes.data ?? []).map((r) => r.user_id)),
  ];

  const allProfileIds = [...new Set([...creatorIds, ...assigneeIds])];

  const profilesRes = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', allProfileIds);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

  const assigneeMap = new Map<string, string[]>();
  for (const row of assigneesRes.data ?? []) {
    const list = assigneeMap.get(row.task_id) ?? [];
    list.push(row.user_id);
    assigneeMap.set(row.task_id, list);
  }

  return tasks.map((t) => {
    const creator = profileMap.get(t.created_by);
    const assigneeIdsForTask = assigneeMap.get(t.id) ?? [];
    return {
      id: t.id,
      title: t.title,
      status: t.status,
      priority: t.priority,
      deadline: t.deadline,
      progress: t.progress,
      createdAt: t.created_at,
      createdById: t.created_by,
      createdByName: creator?.full_name ?? creator?.email ?? 'Unknown',
      assignees: assigneeIdsForTask.map((id) => {
        const p = profileMap.get(id);
        return { id, name: p?.full_name ?? p?.email ?? 'Unknown' };
      }),
    };
  });
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export async function getTaskDetail(taskId: string): Promise<TaskDetail | null> {
  const supabase = await createClient();

  const { data: task, error } = await supabase
    .from('tasks')
    .select(
      'id, title, description, status, priority, deadline, progress, created_at, updated_at, completed_at, created_by, organization_id',
    )
    .eq('id', taskId)
    .maybeSingle();

  if (error || !task) return null;

  const { data: assigneeRows } = await supabase
    .from('task_assignees')
    .select('user_id')
    .eq('task_id', taskId);

  const assigneeIds = (assigneeRows ?? []).map((r) => r.user_id);
  const allProfileIds = [...new Set([task.created_by, ...assigneeIds])];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', allProfileIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));
  const creator = profileMap.get(task.created_by);

  return {
    id: task.id,
    title: task.title,
    description: task.description,
    status: task.status,
    priority: task.priority,
    deadline: task.deadline,
    progress: task.progress,
    createdAt: task.created_at,
    updatedAt: task.updated_at,
    completedAt: task.completed_at,
    createdById: task.created_by,
    createdByName: creator?.full_name ?? creator?.email ?? 'Unknown',
    organizationId: task.organization_id,
    assignees: assigneeIds.map((id) => {
      const p = profileMap.get(id);
      return {
        id,
        name: p?.full_name ?? p?.email ?? 'Unknown',
        email: p?.email ?? '',
      };
    }),
  };
}

// ---------------------------------------------------------------------------
// Timeline
// ---------------------------------------------------------------------------

export async function getTaskEvents(taskId: string): Promise<TaskEventEntry[]> {
  const supabase = await createClient();

  const { data: events, error } = await supabase
    .from('task_events')
    .select('id, event_type, actor_id, metadata, created_at')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });

  if (error || !events) return [];

  const actorIds = [
    ...new Set(events.map((e) => e.actor_id).filter((id): id is string => !!id)),
  ];

  const { data: profiles } = actorIds.length
    ? await supabase.from('profiles').select('id, full_name, email').in('id', actorIds)
    : { data: [] as { id: string; full_name: string | null; email: string }[] };

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return events.map((e) => {
    const actor = e.actor_id ? profileMap.get(e.actor_id) : null;
    return {
      id: e.id,
      eventType: e.event_type,
      actorId: e.actor_id,
      actorName: actor?.full_name ?? actor?.email ?? 'System',
      metadata: (e.metadata as Record<string, unknown>) ?? {},
      createdAt: e.created_at,
    };
  });
}

// ---------------------------------------------------------------------------
// Comments
// ---------------------------------------------------------------------------

export async function getTaskComments(taskId: string): Promise<TaskComment[]> {
  const supabase = await createClient();

  const { data: comments, error } = await supabase
    .from('comments')
    .select('id, author_id, body, created_at')
    .eq('task_id', taskId)
    .order('created_at', { ascending: true });

  if (error || !comments) return [];

  const authorIds = [...new Set(comments.map((c) => c.author_id))];
  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', authorIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return comments.map((c) => {
    const author = profileMap.get(c.author_id);
    return {
      id: c.id,
      authorId: c.author_id,
      authorName: author?.full_name ?? author?.email ?? 'Unknown',
      body: c.body,
      createdAt: c.created_at,
    };
  });
}

// ---------------------------------------------------------------------------
// Organization members (for assignee picker)
// ---------------------------------------------------------------------------

export async function listOrgMembers(): Promise<
  { id: string; name: string; email: string; roleKey: string }[]
> {
  const supabase = await createClient();

  const { data: members, error } = await supabase
    .from('organization_members')
    .select('user_id, role:roles(key), profile:profiles(id, full_name, email)');

  if (error || !members) return [];

  return members
    .map((m) => {
      const profile = m.profile as unknown as {
        id: string;
        full_name: string | null;
        email: string;
      } | null;
      const role = m.role as unknown as { key: string } | null;
      if (!profile) return null;
      return {
        id: profile.id,
        name: profile.full_name ?? profile.email,
        email: profile.email,
        roleKey: role?.key ?? 'unknown',
      };
    })
    .filter(
      (x): x is { id: string; name: string; email: string; roleKey: string } => x !== null,
    );
}