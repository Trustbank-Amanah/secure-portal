// app/(portal)/admin/audit/actions.ts
'use server';

import { requireAdmin } from '@/lib/auth/session';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { listAuditLogs, type AuditFilters } from '@/lib/admin/queries';
import type { AdminAuditEntry } from '@/lib/admin/types';

interface LoadMoreInput {
  before: string | null;
  actorId: string;
  actionPrefix: string;
}

export async function loadMoreAuditAction(
  _prev: ActionResult<{ items: AdminAuditEntry[]; cursor: string | null }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ items: AdminAuditEntry[]; cursor: string | null }>> {
  try {
    await requireAdmin();

    const before = String(formData.get('before') ?? '') || null;
    const actorId = String(formData.get('actorId') ?? 'all');
    const actionPrefix = String(formData.get('actionPrefix') ?? 'all');

    const filters: AuditFilters = {
      actorId: actorId as AuditFilters['actorId'],
      actionPrefix,
    };

    const items = await listAuditLogs(before, filters, 50);
    const cursor = items.length > 0 ? items[items.length - 1].createdAt : null;

    return { ok: true, data: { items, cursor } };
  } catch (error) {
    return toActionResult(error);
  }
}