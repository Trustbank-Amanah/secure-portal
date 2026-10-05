// app/(portal)/tasks/[taskId]/comment-composer.tsx
'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { createCommentAction } from '../actions';
import type { ActionResult } from '@/lib/errors';

interface Props {
  taskId: string;
  canComment: boolean;
}

const initialState: ActionResult<{ id: string }> = { ok: true, data: { id: '' } };

export function CommentComposer({ taskId, canComment }: Props) {
  const [state, formAction, isPending] = useActionState(createCommentAction, initialState);
  const [body, setBody] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (state.ok && state.data.id) {
      setBody('');
      textareaRef.current?.focus();
    }
  }, [state]);

  if (!canComment) {
    return (
      <p className="text-xs text-slate-500">
        You don&apos;t have permission to comment on this task.
      </p>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="taskId" value={taskId} />
      <textarea
        ref={textareaRef}
        name="body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={3}
        maxLength={5000}
        placeholder="Write a comment…"
        className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        disabled={isPending}
      />
      {!state.ok && (
        <p className="text-xs text-red-600">{state.error}</p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={isPending || body.trim().length === 0}
          className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {isPending ? 'Posting…' : 'Post comment'}
        </button>
      </div>
    </form>
  );
}