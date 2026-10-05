// app/(portal)/notifications/notification-list.tsx
'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { NotificationRow } from '@/components/notifications/notification-row';
import { markReadAction } from './actions';
import { groupByDay, type NotificationEntry } from '@/lib/notifications/types';

interface Props {
  initialNotifications: NotificationEntry[];
  currentUserId: string;
}

export function NotificationList({ initialNotifications, currentUserId }: Props) {
  const router = useRouter();
  const [notifications, setNotifications] = useState(initialNotifications);
  const [, startTransition] = useTransition();

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('notifications:mine')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentUserId}`,
        },
        () => {
          router.refresh();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [router, currentUserId]);

  function handleMarkRead(id: string) {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, readAt: new Date().toISOString() } : n)),
    );
    const fd = new FormData();
    fd.set('notificationId', id);
    startTransition(async () => {
      await markReadAction(undefined, fd);
    });
  }

  const groups = groupByDay(notifications);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.label}>
          <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            {group.label}
          </h2>
          <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
            {group.entries.map((n) => (
              <li key={n.id}>
                <NotificationRow notification={n} onMarkRead={handleMarkRead} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}