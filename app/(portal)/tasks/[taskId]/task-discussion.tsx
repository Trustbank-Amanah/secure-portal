// app/(portal)/tasks/[taskId]/task-discussion.tsx
'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { relativeTime } from '@/lib/dashboard/format';
import { CommentComposer } from './comment-composer';
import type { TaskComment } from '@/lib/tasks/queries';

interface Member {
  id: string;
  name: string;
  email: string;
  roleKey: string;
}

interface Props {
  taskId: string;
  initialComments: TaskComment[];
  currentUserId: string;
  canComment: boolean;
  members: Member[];
}

export function TaskDiscussion({
  taskId,
  initialComments,
  currentUserId,
  canComment,
  members,
}: Props) {
  const [comments, setComments] = useState<TaskComment[]>(initialComments);

  // Build a lookup once so realtime comments resolve names instantly.
  const memberMap = useMemo(() => {
    const map = new Map<string, Member>();
    for (const m of members) map.set(m.id, m);
    return map;
  }, [members]);

  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`comments:task:${taskId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'comments',
          filter: `task_id=eq.${taskId}`,
        },
        (payload) => {
          const row = payload.new as {
            id: string;
            author_id: string;
            body: string;
            created_at: string;
          };

          setComments((prev) => {
            if (prev.some((c) => c.id === row.id)) return prev;
            const author = memberMap.get(row.author_id);
            return [
              ...prev,
              {
                id: row.id,
                authorId: row.author_id,
                authorName: author?.name ?? 'Unknown',
                body: row.body,
                createdAt: row.created_at,
              },
            ];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [taskId, memberMap]);

  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold text-slate-900">Discussion</h2>

      {comments.length === 0 ? (
        <p className="text-xs text-slate-500">No comments yet. Start the conversation.</p>
      ) : (
        <ul className="space-y-4">
          {comments.map((c) => (
            <li key={c.id} className="flex items-start gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-200 text-[10px] font-medium text-slate-700">
                {(c.authorName.trim().split(/\s+/)[0]?.[0] ?? '?').toUpperCase()}
                {(c.authorName.trim().split(/\s+/)[1]?.[0] ?? '').toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <p className="text-sm font-medium text-slate-900">
                    {c.authorId === currentUserId ? 'You' : c.authorName}
                  </p>
                  <span className="text-xs text-slate-400">{relativeTime(c.createdAt)}</span>
                </div>
                <p className="mt-1 whitespace-pre-wrap text-sm text-slate-700">{c.body}</p>
              </div>
            </li>
          ))}
        </ul>
      )}

      <CommentComposer taskId={taskId} canComment={canComment} />
    </section>
  );
}