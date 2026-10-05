// lib/notifications/types.ts
import type { Database } from '@/types/database';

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