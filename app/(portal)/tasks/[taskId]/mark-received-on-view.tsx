// app/(portal)/tasks/[taskId]/mark-received-on-view.tsx
'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { markReceivedAction } from '../actions';

interface Props {
  taskId: string;
  isAssignee: boolean;
  currentStatus: string;
}

export function MarkReceivedOnView({ taskId, isAssignee, currentStatus }: Props) {
  const router = useRouter();
  const fired = useRef(false);

  useEffect(() => {
    if (!isAssignee) return;
    if (currentStatus !== 'not_started') return; // only fires when relevant
    if (fired.current) return; // guard against Strict Mode double-invoke
    fired.current = true;

    const fd = new FormData();
    fd.set('taskId', taskId);
    markReceivedAction(undefined, fd)
      .then((result) => {
        if (result.ok) router.refresh();
      })
      .catch((err) => {
        console.warn('[mark-received] failed', err);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, isAssignee, currentStatus]);

  return null;
}