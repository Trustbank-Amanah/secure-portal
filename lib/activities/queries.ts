// lib/activities/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/auth/session';
import type { ActivityItem } from './types';

const PAGE_SIZE = 30;

export async function listActivities(
  before: string | null,
  pageSize: number = PAGE_SIZE,
): Promise<ActivityItem[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();
  const limit = pageSize;

  let eventsQuery = supabase
    .from('task_events')
    .select(
      `
      id,
      event_type,
      actor_id,
      metadata,
      created_at,
      task:tasks!task_events_task_id_fkey ( id, title )
    `,
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) eventsQuery = eventsQuery.lt('created_at', before);

  let viewsQuery = supabase
    .from('document_views')
    .select(
      `
      id,
      user_id,
      viewed_at,
      document:documents!document_views_document_id_fkey ( id, title )
    `,
    )
    .order('viewed_at', { ascending: false })
    .limit(limit);
  if (before) viewsQuery = viewsQuery.lt('viewed_at', before);

  let commentsQuery = supabase
    .from('comments')
    .select(
      `
      id,
      author_id,
      body,
      created_at,
      task:tasks!comments_task_id_fkey ( id, title )
    `,
    )
    .order('created_at', { ascending: false })
    .limit(limit);
  if (before) commentsQuery = commentsQuery.lt('created_at', before);

  const [eventsRes, viewsRes, commentsRes] = await Promise.all([
    eventsQuery,
    viewsQuery,
    commentsQuery,
  ]);

  const actorIds = new Set<string>();
  for (const e of eventsRes.data ?? []) {
    if (e.actor_id) actorIds.add(e.actor_id);
  }
  for (const v of viewsRes.data ?? []) {
    if (v.user_id) actorIds.add(v.user_id);
  }
  for (const c of commentsRes.data ?? []) {
    if (c.author_id) actorIds.add(c.author_id);
  }

  const profileMap = new Map<string, { name: string }>();
  if (actorIds.size > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', [...actorIds]);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, { name: p.full_name ?? p.email });
    }
  }

  const items: ActivityItem[] = [];

  for (const e of eventsRes.data ?? []) {
    const task = e.task as unknown as { id: string; title: string } | null;
    const actorId = e.actor_id;
    items.push({
      key: `task:${e.id}`,
      sourceId: e.id,
      kind: 'task',
      eventType: e.event_type,
      actorId,
      actorName: actorId ? (profileMap.get(actorId)?.name ?? 'Unknown') : 'System',
      entityType: task ? 'task' : null,
      entityId: task?.id ?? null,
      targetLabel: task?.title ?? null,
      metadata: (e.metadata as Record<string, unknown>) ?? {},
      createdAt: e.created_at,
    });
  }

  for (const v of viewsRes.data ?? []) {
    const doc = v.document as unknown as { id: string; title: string } | null;
    const actorId = v.user_id;
    items.push({
      key: `document:${v.id}`,
      sourceId: v.id,
      kind: 'document',
      eventType: 'document.viewed',
      actorId,
      actorName: actorId ? (profileMap.get(actorId)?.name ?? 'Unknown') : 'Unknown',
      entityType: doc ? 'document' : null,
      entityId: doc?.id ?? null,
      targetLabel: doc?.title ?? null,
      metadata: {},
      createdAt: v.viewed_at,
    });
  }

  for (const c of commentsRes.data ?? []) {
    const task = c.task as unknown as { id: string; title: string } | null;
    const actorId = c.author_id;
    const snippet =
      typeof c.body === 'string' && c.body.length > 80
        ? `${c.body.slice(0, 80)}…`
        : (c.body as string);
    items.push({
      key: `comment:${c.id}`,
      sourceId: c.id,
      kind: 'comment',
      eventType: 'comment.created',
      actorId,
      actorName: actorId ? (profileMap.get(actorId)?.name ?? 'Unknown') : 'Unknown',
      entityType: task ? 'task' : null,
      entityId: task?.id ?? null,
      targetLabel: task?.title ?? null,
      metadata: { snippet },
      createdAt: c.created_at,
    });
  }

  items.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return items.slice(0, pageSize);
}

export async function listActivityActors(): Promise<
  { id: string; name: string }[]
> {
  const supabase = await createClient();

  const { data: members, error } = await supabase
    .from('organization_members')
    .select('user_id, profile:profiles(id, full_name, email)');

  if (error || !members) return [];

  return members
    .map((m) => {
      const profile = m.profile as unknown as {
        id: string;
        full_name: string | null;
        email: string;
      } | null;
      if (!profile) return null;
      return {
        id: profile.id,
        name: profile.full_name ?? profile.email,
      };
    })
    .filter((x): x is { id: string; name: string } => x !== null)
    .sort((a, b) => a.name.localeCompare(b.name));
}