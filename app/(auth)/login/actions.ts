// app/(auth)/login/actions.ts
'use server';

import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { loginSchema } from '@/lib/validation/auth';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { writeAuditEvent } from '@/lib/audit/log';
import { supabaseAdmin } from '@/lib/supabase/admin';

export async function loginAction(
  _prev: ActionResult<{ next?: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ next?: string }>> {
  const parsed = loginSchema.safeParse({
    email: formData.get('email'),
    password: formData.get('password'),
  });

  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
  }

  const { email, password } = parsed.data;
  const next = (formData.get('next') as string | null) || '/dashboard';

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });

    if (error || !data.user) {
      // Generic message — do not reveal whether the email exists.
      return { ok: false, error: 'Invalid email or password.' };
    }

    // Resolve profile + membership for audit metadata.
    const { data: membership } = await supabaseAdmin
      .from('organization_members')
      .select('id')
      .eq('user_id', data.user.id)
      .maybeSingle();

    if (!membership) {
      await supabase.auth.signOut();
      return {
        ok: false,
        error: 'Invalid email or password.',
      };
    }

    const h = await headers();
    await writeAuditEvent({
      actorId: data.user.id,
      organizationId: profile?.default_organization_id ?? null,
      action: 'auth.login',
      entityType: 'user',
      entityId: data.user.id,
      ip: h.get('x-forwarded-for') ?? null,
      userAgent: h.get('user-agent') ?? null,
    });

    // Return success; client will navigate so cookies are picked up cleanly.
    return { ok: true, data: { next } };
  } catch (error) {
    return toActionResult(error);
  }
}

export async function logoutAction(): Promise<void> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('default_organization_id')
      .eq('id', user.id)
      .maybeSingle();

    await writeAuditEvent({
      actorId: user.id,
      organizationId: profile?.default_organization_id ?? null,
      action: 'auth.logout',
      entityType: 'user',
      entityId: user.id,
    });
  }

  await supabase.auth.signOut();
  redirect('/login');
}