// app/(portal)/notifications/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireUser } from '@/lib/auth/session';
import { toActionResult, type ActionResult } from '@/lib/errors';

export async function markReadAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    const id = String(formData.get('notificationId') ?? '');
    if (!id) return { ok: false, error: 'Missing notification id.' };

    // RLS ensures a user can only update their own rows.
    const supabase = await createClient();
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('id', id)
      .eq('recipient_id', user.id);

    if (error) return { ok: false, error: 'Could not mark as read.' };

    revalidatePath('/notifications');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function markAllReadAction(): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();

    const supabase = await createClient();
    const { error } = await supabase
      .from('notifications')
      .update({ read_at: new Date().toISOString() })
      .eq('recipient_id', user.id)
      .is('read_at', null);

    if (error) return { ok: false, error: 'Could not mark all as read.' };

    revalidatePath('/notifications');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}