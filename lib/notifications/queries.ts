// lib/notifications/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import { getCurrentUser } from '@/lib/auth/session';
import type { Database } from '@/types/database';

export type NotificationRow = Database['public']['Tables']['notifications']['Row'];
export type NotificationType = Database['public']['Enums']['notification_type'];

export interface NotificationEntry {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType: string | null;
  entityId: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface GroupedNotifications {
  label: string;
  entries: NotificationEntry[];
}

// ---------------------------------------------------------------------------
// List all notifications for the current user
// ---------------------------------------------------------------------------

export async function listNotifications(limit = 100): Promise<NotificationEntry[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data, error } = await supabase
    .from('notifications')
    .select('id, type, title, message, entity_type, entity_id, read_at, created_at')
    .eq('recipient_id', user.id)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error || !data) return [];

  return data.map((n) => ({
    id: n.id,
    type: n.type,
    title: n.title,
    message: n.message,
    entityType: n.entity_type,
    entityId: n.entity_id,
    readAt: n.read_at,
    createdAt: n.created_at,
  }));
}

// ---------------------------------------------------------------------------
// Count unread
// ---------------------------------------------------------------------------

export async function countUnread(): Promise<number> {
  const user = await getCurrentUser();
  if (!user) return 0;

  const supabase = await createClient();

  const { count } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('recipient_id', user.id)
    .is('read_at', null);

  return count ?? 0;
}

// ---------------------------------------------------------------------------
// Group notifications by day
// ---------------------------------------------------------------------------

export function groupByDay(entries: NotificationEntry[]): GroupedNotifications[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  const groups: GroupedNotifications[] = [
    { label: 'Today', entries: [] },
    { label: 'Yesterday', entries: [] },
    { label: 'Earlier', entries: [] },
  ];

  for (const entry of entries) {
    const when = new Date(entry.createdAt);
    when.setHours(0, 0, 0, 0);
    if (when.getTime() >= today.getTime()) {
      groups[0].entries.push(entry);
    } else if (when.getTime() >= yesterday.getTime()) {
      groups[1].entries.push(entry);
    } else {
      groups[2].entries.push(entry);
    }
  }

  return groups.filter((g) => g.entries.length > 0);
}