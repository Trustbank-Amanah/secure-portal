// components/activities/activity-filters.tsx
'use client';

import type { ActivityFilters, ActivityKind } from '@/lib/activities/types';

interface Props {
  filters: ActivityFilters;
  onChange: (filters: ActivityFilters) => void;
  actors: { id: string; name: string }[];
}

export function ActivityFiltersBar({ filters, onChange, actors }: Props) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
      <div className="flex items-center gap-2">
        <label htmlFor="filter-kind" className="text-xs text-slate-500">
          Type
        </label>
        <select
          id="filter-kind"
          value={filters.kind}
          onChange={(e) =>
            onChange({ ...filters, kind: e.target.value as ActivityKind | 'all' })
          }
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        >
          <option value="all">All</option>
          <option value="task">Tasks</option>
          <option value="document">Files</option>
          <option value="comment">Comments</option>
        </select>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="filter-actor" className="text-xs text-slate-500">
          Actor
        </label>
        <select
          id="filter-actor"
          value={filters.actorId}
          onChange={(e) => onChange({ ...filters, actorId: e.target.value })}
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        >
          <option value="all">Everyone</option>
          {actors.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </select>
      </div>

      <div className="flex items-center gap-2">
        <label htmlFor="filter-range" className="text-xs text-slate-500">
          When
        </label>
        <select
          id="filter-range"
          value={filters.range}
          onChange={(e) =>
            onChange({ ...filters, range: e.target.value as ActivityFilters['range'] })
          }
          className="rounded-md border border-slate-300 px-2 py-1.5 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
        >
          <option value="all">All time</option>
          <option value="today">Today</option>
          <option value="7d">Last 7 days</option>
          <option value="30d">Last 30 days</option>
        </select>
      </div>
    </div>
  );
}