// components/activities/activity-item.tsx
'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { relativeTime } from '@/lib/dashboard/format';
import type { ActivityItem } from '@/lib/activities/types';

const ACTION_LABELS: Record<string, string> = {
  assigned: 'assigned',
  received: 'received',
  opened: 'opened',
  status_changed: 'changed status',
  completed: 'completed',
  'document.viewed': 'viewed',
  'comment.created': 'commented on',
};

function describe(item: ActivityItem): string {
  if (item.eventType === 'status_changed') {
    const from = String(item.metadata.from ?? '').replace(/_/g, ' ');
    const to = String(item.metadata.to ?? '').replace(/_/g, ' ');
    if (from && to) return `moved from ${from} to ${to}`;
  }
  if (item.eventType === 'assigned') {
    const added = Array.isArray(item.metadata.added) ? item.metadata.added.length : 0;
    const removed = Array.isArray(item.metadata.removed) ? item.metadata.removed.length : 0;
    if (added || removed) return `updated assignees (+${added}, −${removed})`;
  }
  return ACTION_LABELS[item.eventType] ?? item.eventType.replace(/[._]/g, ' ');
}

function hrefFor(item: ActivityItem): string | null {
  if (!item.entityType || !item.entityId) return null;
  if (item.entityType === 'task') return `/tasks/${item.entityId}`;
  if (item.entityType === 'document') return `/files/${item.entityId}`;
  return null;
}

export function ActivityItemRow({ item }: { item: ActivityItem }) {
  const [timeLabel, setTimeLabel] = useState(() => relativeTime(item.createdAt));

  useEffect(() => {
    setTimeLabel(relativeTime(item.createdAt));
  }, [item.createdAt]);

  const snippet =
    item.eventType === 'comment.created' && typeof item.metadata.snippet === 'string'
      ? item.metadata.snippet
      : null;

  const href = hrefFor(item);

  const inner = (
    <div className="flex items-start gap-3 py-3">
      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-300" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm text-slate-700">
          <span className="font-medium text-slate-900">{item.actorName}</span>{' '}
          {describe(item)}
          {item.targetLabel && (
            <>
              {' '}
              <span className="text-slate-900">{item.targetLabel}</span>
            </>
          )}
        </p>
        {snippet && (
          <p className="mt-0.5 line-clamp-2 text-xs italic text-slate-500">“{snippet}”</p>
        )}
        <p className="mt-0.5 text-xs text-slate-400" suppressHydrationWarning>
          {timeLabel}
        </p>
      </div>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block px-4 hover:bg-slate-50">
        {inner}
      </Link>
    );
  }
  return <div className="px-4">{inner}</div>;
}