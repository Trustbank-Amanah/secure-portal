// app/(portal)/activities/actions.ts
'use server';

import { requireUser } from '@/lib/auth/session';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { listActivities } from '@/lib/activities/queries';
import type { ActivityItem } from '@/lib/activities/types';

export async function loadMoreActivitiesAction(
  _prev: ActionResult<{ items: ActivityItem[]; cursor: string | null }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ items: ActivityItem[]; cursor: string | null }>> {
  try {
    await requireUser();
    const before = String(formData.get('before') ?? '') || null;

    const items = await listActivities(before, 30);
    const cursor =
      items.length > 0 ? items[items.length - 1].createdAt : null;

    return { ok: true, data: { items, cursor } };
  } catch (error) {
    return toActionResult(error);
  }
}