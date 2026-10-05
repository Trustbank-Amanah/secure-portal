// app/(portal)/activities/activities-list.tsx
'use client';

import { useMemo, useState, useTransition } from 'react';
import { ActivityItemRow } from '@/components/activities/activity-item';
import { ActivityFiltersBar } from '@/components/activities/activity-filters';
import { loadMoreActivitiesAction } from './actions';
import {
  isWithinRange,
  type ActivityFilters,
  type ActivityItem,
} from '@/lib/activities/types';

interface Props {
  initialItems: ActivityItem[];
  initialCursor: string | null;
  actors: { id: string; name: string }[];
  currentUserId: string;
}

export function ActivitiesList({
  initialItems,
  initialCursor,
  actors,
  currentUserId,
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialCursor !== null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [filters, setFilters] = useState<ActivityFilters>({
    kind: 'all',
    actorId: 'all',
    range: 'all',
  });

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (filters.kind !== 'all' && item.kind !== filters.kind) return false;
      if (filters.actorId !== 'all' && item.actorId !== filters.actorId) return false;
      if (!isWithinRange(item.createdAt, filters.range)) return false;
      return true;
    });
  }, [items, filters]);

  function handleLoadMore() {
    if (!cursor || pending) return;
    setError(null);
    const fd = new FormData();
    fd.set('before', cursor);
    startTransition(async () => {
      const result = await loadMoreActivitiesAction(undefined, fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      // Dedupe by key
      const seen = new Set(items.map((i) => i.key));
      const next = result.data.items.filter((i) => !seen.has(i.key));
      setItems((prev) => [...prev, ...next]);
      setCursor(result.data.cursor);
      setHasMore(result.data.items.length === 30 && result.data.cursor !== null);
    });
  }

  return (
    <div className="space-y-4">
      <ActivityFiltersBar filters={filters} onChange={setFilters} actors={actors} />

      {filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 px-6 py-16 text-center">
          <p className="text-sm text-slate-500">
            {items.length === 0
              ? 'No activity yet.'
              : 'No activity matches your filters.'}
          </p>
        </div>
      ) : (
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
          {filtered.map((item) => (
            <ActivityItemRow key={item.key} item={item} />
          ))}
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      {hasMore && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={handleLoadMore}
            disabled={pending}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            {pending ? 'Loading…' : 'Load more'}
          </button>
        </div>
      )}
    </div>
  );
}