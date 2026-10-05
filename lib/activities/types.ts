// lib/activities/types.ts

export type ActivityKind = 'task' | 'document' | 'comment';

export interface ActivityItem {
  /** Globally unique key: `${kind}:${sourceId}` */
  key: string;
  /** The underlying row id in task_events / document_views / comments */
  sourceId: string;
  kind: ActivityKind;
  /** Normalized event code: 'task.assigned', 'document.viewed', etc. */
  eventType: string;
  actorId: string | null;
  actorName: string;
  /** The primary entity the activity is about */
  entityType: 'task' | 'document' | null;
  entityId: string | null;
  /** Short human-readable target label, e.g. task title or file title */
  targetLabel: string | null;
  /** Extra data (e.g. status transitions, assignees changed) */
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityFilters {
  kind: ActivityKind | 'all';
  actorId: string | 'all';
  range: 'all' | 'today' | '7d' | '30d';
}

export function isWithinRange(iso: string, range: ActivityFilters['range']): boolean {
  if (range === 'all') return true;
  const when = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - when.getTime();
  const day = 24 * 60 * 60 * 1000;

  if (range === 'today') {
    const start = new Date(now);
    start.setHours(0, 0, 0, 0);
    return when.getTime() >= start.getTime();
  }
  if (range === '7d') return diffMs <= 7 * day;
  if (range === '30d') return diffMs <= 30 * day;
  return true;
}