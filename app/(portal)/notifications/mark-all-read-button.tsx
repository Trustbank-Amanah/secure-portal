// app/(portal)/notifications/mark-all-read-button.tsx
'use client';

import { useTransition, useState } from 'react';
import { markAllReadAction } from './actions';

interface Props {
  disabled?: boolean;
}

export function MarkAllReadButton({ disabled }: Props) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handleClick() {
    setError(null);
    startTransition(async () => {
      const result = await markAllReadAction();
      if (!result.ok) setError(result.error);
    });
  }

  return (
    <div className="flex flex-col items-end">
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled || pending}
        className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
      >
        {pending ? 'Marking…' : 'Mark all as read'}
      </button>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}