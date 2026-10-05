// app/(portal)/notifications/page.tsx
import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';
import { listNotifications } from '@/lib/notifications/queries';
import { NotificationList } from './notification-list';
import { MarkAllReadButton } from './mark-all-read-button';

export const metadata = { title: 'Notifications' };

async function NotificationsData() {
  const user = await requireUser();
  const notifications = await listNotifications();
  const unread = notifications.filter((n) => !n.readAt).length;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Notifications</h1>
          <p className="mt-1 text-sm text-slate-500">
            {notifications.length === 0
              ? 'No notifications yet.'
              : unread === 0
                ? `${notifications.length} total · all read`
                : `${unread} unread of ${notifications.length}`}
          </p>
        </div>
        {unread > 0 && <MarkAllReadButton />}
      </div>

      {notifications.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 px-6 py-16 text-center">
          <p className="text-sm text-slate-500">
            You&apos;re all caught up. New activity will appear here.
          </p>
        </div>
      ) : (
        <NotificationList
          initialNotifications={notifications}
          currentUserId={user.id}
        />
      )}
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-10 w-48 animate-pulse rounded bg-slate-100" />
          <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      }
    >
      <NotificationsData />
    </Suspense>
  );
}