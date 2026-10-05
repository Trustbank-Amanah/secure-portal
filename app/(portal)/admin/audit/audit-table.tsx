// app/(portal)/admin/audit/audit-table.tsx
'use client';

import { useEffect, useMemo, useState, useTransition } from 'react';
import { relativeTime } from '@/lib/dashboard/format';
import { loadMoreAuditAction } from './actions';
import { splitAction, type AdminAuditEntry } from '@/lib/admin/types';

interface Props {
  initialItems: AdminAuditEntry[];
  initialCursor: string | null;
  actors: { id: string; name: string }[];
  actionPrefixes: string[];
}

export function AuditTable({
  initialItems,
  initialCursor,
  actors,
  actionPrefixes,
}: Props) {
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [hasMore, setHasMore] = useState(initialCursor !== null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);

  const [actorFilter, setActorFilter] = useState<string>('all');
  const [prefixFilter, setPrefixFilter] = useState<string>('all');

  // Client-side filter for already-loaded items. Server-side filter applies to
  // new pages fetched via load more.
  const filtered = useMemo(() => {
    return items.filter((i) => {
      if (actorFilter !== 'all' && i.actorId !== actorFilter) return false;
      if (prefixFilter !== 'all' && splitAction(i.action).prefix !== prefixFilter) return false;
      return true;
    });
  }, [items, actorFilter, prefixFilter]);

  function loadMore() {
    if (!cursor || pending) return;
    setError(null);
    const fd = new FormData();
    fd.set('before', cursor);
    fd.set('actorId', actorFilter);
    fd.set('actionPrefix', prefixFilter);
    startTransition(async () => {
      const result = await loadMoreAuditAction(undefined, fd);
      if (!result.ok) {
        setError(result.error);
        return;
      }
      const seen = new Set(items.map((i) => i.id));
      const next = result.data.items.filter((i) => !seen.has(i.id));
      setItems((prev) => [...prev, ...next]);
      setCursor(result.data.cursor);
      setHasMore(result.data.items.length === 50 && result.data.cursor !== null);
    });
  }

  function reloadWithFilters() {
    // For simplicity, refetch the first page with new filters by pushing
    // to the same URL. In MVP this is a full navigation.
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams();
      if (actorFilter !== 'all') params.set('actor', actorFilter);
      if (prefixFilter !== 'all') params.set('prefix', prefixFilter);
      window.location.search = params.toString();
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex items-center gap-2">
          <label htmlFor="actor" className="text-xs text-slate-500">Actor</label>
          <select
            id="actor"
            value={actorFilter}
            onChange={(e) => { setActorFilter(e.target.value); }}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          >
            <option value="all">Everyone</option>
            {actors.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <label htmlFor="prefix" className="text-xs text-slate-500">Action</label>
          <select
            id="prefix"
            value={prefixFilter}
            onChange={(e) => { setPrefixFilter(e.target.value); }}
            className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
          >
            <option value="all">All</option>
            {actionPrefixes.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={reloadWithFilters}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
        >
          Apply
        </button>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-md border border-dashed border-slate-200 px-6 py-16 text-center text-sm text-slate-500">
          No audit entries match your filters.
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-sm">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">When</th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">Actor</th>
                <th className="px-4 py-2.5 text-left font-medium text-slate-500">Action</th>
                <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">
                  Entity
                </th>
                <th className="px-4 py-2.5 text-right font-medium text-slate-500">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-xs text-slate-500" suppressHydrationWarning>
                    <AuditTime iso={row.createdAt} />
                  </td>
                  <td className="px-4 py-3 text-slate-700">{row.actorName}</td>
                  <td className="px-4 py-3">
                    <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs text-slate-700">
                      {row.action}
                    </code>
                  </td>
                  <td className="hidden px-4 py-3 text-xs text-slate-500 lg:table-cell">
                    {row.entityType ?? '—'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={() => setExpanded(expanded === row.id ? null : row.id)}
                      className="text-xs text-slate-500 hover:text-slate-900"
                    >
                      {expanded === row.id ? 'Hide' : 'Show'}
                    </button>
                  </td>
                </tr>
              ))}
              {expanded && (
                <tr className="bg-slate-50">
                  <td colSpan={5} className="px-4 py-3">
                    <pre className="overflow-auto rounded bg-white p-3 text-xs text-slate-700">
                      {JSON.stringify(
                        filtered.find((r) => r.id === expanded)?.metadata ?? {},
                        null,
                        2,
                      )}
                    </pre>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {error && <p className="text-xs text-red-600">{error}</p>}

      {hasMore && (
        <div className="flex justify-center">
          <button
            type="button"
            onClick={loadMore}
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

function AuditTime({ iso }: { iso: string }) {
  const [label, setLabel] = useState(() => relativeTime(iso));
  useEffect(() => {
    setLabel(relativeTime(iso));
  }, [iso]);
  return <>{label}</>;
}