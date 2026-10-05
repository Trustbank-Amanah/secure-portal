// lib/dashboard/format.ts

/**
 * Maps audit-style action codes to human-readable labels.
 * Keeps the vocabulary consistent across the dashboard, notifications,
 * and future admin views.
 */
const ACTION_LABELS: Record<string, string> = {
  'task.assigned': 'assigned a task',
  'task.created': 'created a task',
  'task.received': 'received a task',
  'task.opened': 'opened a task',
  'task.status_changed': 'changed task status',
  'task.completed': 'completed a task',
  'document.uploaded': 'uploaded a file',
  'document.viewed': 'viewed a file',
  'document.archived': 'archived a file',
  'comment.created': 'commented on a task',
  'auth.login': 'signed in',
};

export function actionLabel(action: string): string {
  return ACTION_LABELS[action] ?? action.replace(/[._]/g, ' ');
}

/**
 * Relative time without external dependencies.
 * Server-side only — deterministic given a fixed `now`, so no hydration issues.
 */
export function relativeTime(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const diffMs = now.getTime() - then.getTime();
  const diffSec = Math.floor(diffMs / 1000);

  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWk = Math.floor(diffDay / 7);
  if (diffWk < 4) return `${diffWk}w ago`;

  return then.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formats a deadline for the tasks-attention list.
 * Returns a label plus a tone so the caller can color it appropriately.
 */
export function formatDeadline(
  iso: string | null,
  now: Date = new Date(),
): { label: string; tone: 'overdue' | 'soon' | 'normal' | 'none' } {
  if (!iso) return { label: 'No deadline', tone: 'none' };

  const due = new Date(iso);
  const diffMs = due.getTime() - now.getTime();
  const diffHr = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDay = Math.floor(diffHr / 24);

  if (diffMs < 0) {
    const overdueHr = Math.abs(diffHr);
    if (overdueHr < 24) return { label: `Overdue by ${overdueHr}h`, tone: 'overdue' };
    return { label: `Overdue by ${Math.abs(diffDay)}d`, tone: 'overdue' };
  }

  if (diffDay < 2) return { label: 'Due within 48h', tone: 'soon' };
  if (diffDay < 7) return { label: `Due in ${diffDay}d`, tone: 'soon' };

  return {
    label: due.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' }),
    tone: 'normal',
  };
}