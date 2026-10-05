// lib/audit/log.ts
import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';

export interface AuditEvent {
  actorId: string | null;
  organizationId: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
  ip?: string | null;
  userAgent?: string | null;
}

/**
 * Writes an audit_logs row using the service-role client.
 * Failures are logged server-side but never block the caller's flow.
 */
export async function writeAuditEvent(event: AuditEvent): Promise<void> {
  const { error } = await supabaseAdmin.from('audit_logs').insert({
    actor_id: event.actorId,
    organization_id: event.organizationId,
    action: event.action,
    entity_type: event.entityType ?? null,
    entity_id: event.entityId ?? null,
    metadata: (event.metadata ?? {}) as never,
    ip: event.ip ?? null,
    user_agent: event.userAgent ?? null,
  });

  if (error) {
    console.error('[audit] failed to write event', event.action, error);
  }
}