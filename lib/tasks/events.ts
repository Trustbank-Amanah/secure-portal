// lib/tasks/events.ts
import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export type TaskEventType =
  | 'assigned'
  | 'received'
  | 'opened'
  | 'status_changed'
  | 'completed';

export interface WriteTaskEventInput {
  taskId: string;
  actorId: string | null;
  eventType: TaskEventType;
  metadata?: Record<string, unknown>;
}

/**
 * Append a task_events row via the service-role client.
 * Users cannot write task_events directly (no INSERT policy in RLS).
 * Failures are logged but do not throw — the primary mutation should
 * not fail just because the event log did.
 */
export async function writeTaskEvent(input: WriteTaskEventInput): Promise<void> {
  const { error } = await supabaseAdmin.from('task_events').insert({
    task_id: input.taskId,
    actor_id: input.actorId,
    event_type: input.eventType,
    metadata: (input.metadata ?? {}) as never,
  });

  if (error) {
    console.error('[task-event] failed to write', input.eventType, error);
  }
}