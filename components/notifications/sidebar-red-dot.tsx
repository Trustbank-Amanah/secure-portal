// components/notifications/sidebar-red-dot.tsx
'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';

interface Props {
  currentUserId: string;
  initialUnread: number;
}

export function SidebarRedDot({ currentUserId, initialUnread }: Props) {
  const [unread, setUnread] = useState(initialUnread);

  useEffect(() => {
    const supabase = createClient();
    const channel = supabase
      .channel('notifications:badge')
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentUserId}`,
        },
        () => {
          setUnread((n) => n + 1);
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `recipient_id=eq.${currentUserId}`,
        },
        (payload) => {
          const row = payload.new as { read_at: string | null };
          const oldRow = payload.old as { read_at: string | null };
          if (!oldRow.read_at && row.read_at) {
            setUnread((n) => Math.max(0, n - 1));
          } else if (oldRow.read_at && !row.read_at) {
            setUnread((n) => n + 1);
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUserId]);

  if (unread === 0) return null;

  return (
    <span
      aria-label={`${unread} unread notifications`}
      className="ml-auto inline-block h-2 w-2 rounded-full bg-red-500"
    />
  );
}