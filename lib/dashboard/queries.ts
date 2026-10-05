// lib/dashboard/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { getCurrentUser } from '@/lib/auth/session';


export type TaskStatus = Database['public']['Enums']['task_status'];

export interface SummaryCounts {
  openTasks: number;
  pendingTasks: number;
  recentFiles: number;
  unreadNotifications: number;
}

export interface AttentionTask {
  id: string;
  title: string;
  status: TaskStatus;
  deadline: string | null;
  progress: number;
  priority: Database['public']['Enums']['task_priority'];
}

export interface ActivityEntry {
  id: string;
  actorName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  createdAt: string;
}

export interface RecentFile {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  uploaderName: string;
  createdAt: string;
  viewed: boolean;
}

/**
 * Resolve the current user id from the session.
 * RLS handles all filtering; we only need the id for counts.
 */
async function currentUserId(): Promise<string | null> {
  const user = await getCurrentUser();
  return user?.id ?? null;
}

// ---------------------------------------------------------------------------
// Summary cards
// ---------------------------------------------------------------------------

export async function getSummaryCounts(): Promise<SummaryCounts> {
  const supabase = await createClient();
  const userId = await currentUserId();
  if (!userId) {
    return { openTasks: 0, pendingTasks: 0, recentFiles: 0, unreadNotifications: 0 };
  }

  const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();

  // Open tasks: assigned to me, not completed
  const openTasksPromise = supabase
    .from('task_assignees')
    .select('task:tasks!inner(status)', { count: 'exact', head: true })
    .eq('user_id', userId)
    .neq('task.status', 'completed');

  // Pending tasks: assigned to me, not_started or received
  const pendingTasksPromise = supabase
    .from('task_assignees')
    .select('task:tasks!inner(status)', { count: 'exact', head: true })
    .eq('user_id', userId)
    .in('task.status', ['not_started', 'received']);

  // Recent files: documents I can see, created in the last 7 days
  const recentFilesPromise = supabase
    .from('documents')
    .select('id', { count: 'exact', head: true })
    .gte('created_at', sevenDaysAgo)
    .is('archived_at', null);

  // Unread notifications
  const unreadNotificationsPromise = supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', userId)
    .is('read_at', null);

  const [openTasks, pendingTasks, recentFiles, unreadNotifications] = await Promise.all([
    openTasksPromise,
    pendingTasksPromise,
    recentFilesPromise,
    unreadNotificationsPromise,
  ]);

  return {
    openTasks: openTasks.count ?? 0,
    pendingTasks: pendingTasks.count ?? 0,
    recentFiles: recentFiles.count ?? 0,
    unreadNotifications: unreadNotifications.count ?? 0,
  };
}

// ---------------------------------------------------------------------------
// Tasks requiring attention
// ---------------------------------------------------------------------------

export async function getAttentionTasks(limit = 5): Promise<AttentionTask[]> {
  const supabase = await createClient();
  const userId = await currentUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('task_assignees')
    .select(
      `
      task:tasks!inner (
        id,
        title,
        status,
        deadline,
        progress,
        priority,
        completed_at
      )
    `,
    )
    .eq('user_id', userId)
    .neq('task.status', 'completed')
    .order('deadline', { ascending: true, nullsFirst: false, referencedTable: 'task' })
    .limit(limit);

  if (error || !data) return [];

      const tasks: AttentionTask[] = [];
      for (const row of data) {
        const t = row.task as unknown as AttentionTask | AttentionTask[] | null;
        if (!t) continue;
        if (Array.isArray(t)) {
          for (const item of t) tasks.push(item);
        } else {
          tasks.push(t);
        }
      }
      return tasks;
}

// ---------------------------------------------------------------------------
// Recent activity (task events + document views, scoped by RLS)
// ---------------------------------------------------------------------------

export async function getRecentActivity(limit = 8): Promise<ActivityEntry[]> {
  const supabase = await createClient();

  // task_events is readable if the user can view the task
  const taskEventsPromise = supabase
    .from('task_events')
    .select(
      `
      id,
      event_type,
      created_at,
      actor:profiles!task_events_actor_id_fkey ( full_name, email )
    `,
    )
    .order('created_at', { ascending: false })
    .limit(limit);

  // document_views is readable if the user can view the document
  const documentViewsPromise = supabase
    .from('document_views')
    .select(
      `
      id,
      viewed_at,
      user:profiles!document_views_user_id_fkey ( full_name, email ),
      document:documents!document_views_document_id_fkey ( id, title )
    `,
    )
    .order('viewed_at', { ascending: false })
    .limit(limit);

  const [eventsRes, viewsRes] = await Promise.all([taskEventsPromise, documentViewsPromise]);

  const events: ActivityEntry[] = (eventsRes.data ?? []).map((row) => {
    const actor = row.actor as unknown as { full_name: string | null; email: string } | null;
    return {
      id: `event-${row.id}`,
      actorName: actor?.full_name ?? actor?.email ?? 'Someone',
      action: row.event_type,
      entityType: 'task',
      entityId: null,
      createdAt: row.created_at,
    };
  });

  const views: ActivityEntry[] = (viewsRes.data ?? []).map((row) => {
    const user = row.user as unknown as { full_name: string | null; email: string } | null;
    const doc = row.document as unknown as { id: string; title: string } | null;
    return {
      id: `view-${row.id}`,
      actorName: user?.full_name ?? user?.email ?? 'Someone',
      action: 'document.viewed',
      entityType: 'document',
      entityId: doc?.id ?? null,
      createdAt: row.viewed_at,
    };
  });

  return [...events, ...views]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit);
}

// ---------------------------------------------------------------------------
// Recent files
// ---------------------------------------------------------------------------

export async function getRecentFiles(limit = 5): Promise<RecentFile[]> {
  const supabase = await createClient();
  const userId = await currentUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from('documents')
    .select(
      `
      id,
      title,
      filename,
      mime_type,
      created_at,
      uploader:profiles!documents_uploaded_by_fkey ( full_name, email )
    `,
    )
    .is('archived_at', null)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  const docIds = data.map((d) => d.id);

  // Has the current user viewed each document?
  const { data: views } = await supabase
    .from('document_views')
    .select('document_id')
    .eq('user_id', userId)
    .in('document_id', docIds);

  const viewedSet = new Set((views ?? []).map((v) => v.document_id));

  return data.map((d) => {
    const uploader = d.uploader as unknown as { full_name: string | null; email: string } | null;
    return {
      id: d.id,
      title: d.title,
      filename: d.filename,
      mimeType: d.mime_type,
      uploaderName: uploader?.full_name ?? uploader?.email ?? 'Unknown',
      createdAt: d.created_at,
      viewed: viewedSet.has(d.id),
    };
  });
}