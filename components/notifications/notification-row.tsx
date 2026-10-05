// components/notifications/notification-row.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { relativeTime } from '@/lib/dashboard/format';
import type { NotificationEntry } from '@/lib/notifications/types';

interface Props {
  notification: NotificationEntry;
  onMarkRead: (id: string) => void;
}

function hrefFor(n: NotificationEntry): string {
  if (!n.entityType || !n.entityId) return '/notifications';
  if (n.entityType === 'task') return `/tasks/${n.entityId}`;
  if (n.entityType === 'document') return `/files/${n.entityId}`;
  return '/notifications';
}

export function NotificationRow({ notification, onMarkRead }: Props) {
  const unread = !notification.readAt;
  const [timeLabel, setTimeLabel] = useState(() => relativeTime(notification.createdAt));

  useEffect(() => {
    // Recompute on mount so server/client relative time can't drift.
    setTimeLabel(relativeTime(notification.createdAt));
  }, [notification.createdAt]);

  return (
    <Link
      href={hrefFor(notification)}
      onClick={() => {
        if (unread) onMarkRead(notification.id);
      }}
      className={`flex items-start gap-3 rounded-md px-3 py-3 transition-colors ${
        unread ? 'bg-slate-50 hover:bg-slate-100' : 'hover:bg-slate-50'
      }`}
    >
      <span
        className={`mt-2 h-2 w-2 shrink-0 rounded-full ${
          unread ? 'bg-red-500' : 'bg-transparent'
        }`}
        aria-hidden
      />
      <div className="min-w-0 flex-1">
        <p
          className={`text-sm ${
            unread ? 'font-medium text-slate-900' : 'text-slate-700'
          }`}
        >
          {notification.title}
        </p>
        <p className="mt-0.5 text-sm text-slate-600">{notification.message}</p>
        <p className="mt-1 text-xs text-slate-400" suppressHydrationWarning>
          {timeLabel}
        </p>
      </div>
    </Link>
  );
}