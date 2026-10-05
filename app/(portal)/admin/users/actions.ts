// app/(portal)/admin/users/actions.ts
'use server';

import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireAdmin } from '@/lib/auth/session';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { writeAuditEvent } from '@/lib/audit/log';

// ---------------------------------------------------------------------------
// Add existing user (created in Supabase dashboard) to the org
// ---------------------------------------------------------------------------

const addMemberSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email.'),
  roleId: z.string().uuid(),
});

export async function addMemberAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const admin = await requireAdmin();

    const parsed = addMemberSchema.safeParse({
      email: formData.get('email'),
      roleId: formData.get('roleId'),
    });
    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }
    const { email, roleId } = parsed.data;

    // Look up the profile by email (must exist — flow B requires manual creation first)
    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('id, email')
      .eq('email', email)
      .maybeSingle();

    if (!profile) {
      return {
        ok: false,
        error:
          'No user with that email exists. Create the user in the Supabase dashboard first, then try again.',
      };
    }

    // Verify the role exists
    const { data: role } = await supabaseAdmin
      .from('roles')
      .select('id, key')
      .eq('id', roleId)
      .maybeSingle();
    if (!role) return { ok: false, error: 'Invalid role.' };

    // Check not already a member
    const { data: existing } = await supabaseAdmin
      .from('organization_members')
      .select('id')
      .eq('organization_id', admin.membership.organization_id)
      .eq('user_id', profile.id)
      .maybeSingle();
    if (existing) return { ok: false, error: 'This user is already a member.' };

    // Insert membership
    const { error: insertError } = await supabaseAdmin.from('organization_members').insert({
      organization_id: admin.membership.organization_id,
      user_id: profile.id,
      role_id: roleId,
    });
    if (insertError) {
      console.error('[admin.addMember] insert failed', insertError);
      return { ok: false, error: 'Could not add the member.' };
    }

    // Set default_organization_id on the profile if it's empty
    await supabaseAdmin
      .from('profiles')
      .update({ default_organization_id: admin.membership.organization_id })
      .eq('id', profile.id)
      .is('default_organization_id', null);

    // Audit
    const h = await headers();
    await writeAuditEvent({
      actorId: admin.id,
      organizationId: admin.membership.organization_id,
      action: 'user.invited',
      entityType: 'user',
      entityId: profile.id,
      metadata: { email, roleKey: role.key },
      ip: h.get('x-forwarded-for') ?? null,
      userAgent: h.get('user-agent') ?? null,
    });

    revalidatePath('/admin/users');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// Change role
// ---------------------------------------------------------------------------

const changeRoleSchema = z.object({
  membershipId: z.string().uuid(),
  roleId: z.string().uuid(),
});

export async function changeRoleAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const admin = await requireAdmin();

    const parsed = changeRoleSchema.safeParse({
      membershipId: formData.get('membershipId'),
      roleId: formData.get('roleId'),
    });
    if (!parsed.success) return { ok: false, error: 'Invalid input.' };
    const { membershipId, roleId } = parsed.data;

    // Load the membership (must belong to this org)
    const { data: membership } = await supabaseAdmin
      .from('organization_members')
      .select('id, user_id, organization_id, role_id')
      .eq('id', membershipId)
      .maybeSingle();

    if (!membership || membership.organization_id !== admin.membership.organization_id) {
      return { ok: false, error: 'Member not found.' };
    }

    // Verify role
    const { data: role } = await supabaseAdmin
      .from('roles')
      .select('id, key')
      .eq('id', roleId)
      .maybeSingle();
    if (!role) return { ok: false, error: 'Invalid role.' };

    // Update
    const { error } = await supabaseAdmin
      .from('organization_members')
      .update({ role_id: roleId })
      .eq('id', membershipId);

    if (error) {
      // The last-admin trigger would surface here
      console.error('[admin.changeRole] update failed', error);
      return {
        ok: false,
        error:
          error.code === 'check_violation'
            ? 'Cannot change the last admin. Assign another admin first.'
            : 'Could not change the role.',
      };
    }

    const h = await headers();
    await writeAuditEvent({
      actorId: admin.id,
      organizationId: admin.membership.organization_id,
      action: 'user.role_changed',
      entityType: 'user',
      entityId: membership.user_id,
      metadata: { fromRoleId: membership.role_id, toRoleId: roleId, toRoleKey: role.key },
      ip: h.get('x-forwarded-for') ?? null,
      userAgent: h.get('user-agent') ?? null,
    });

    revalidatePath('/admin/users');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// Remove member
// ---------------------------------------------------------------------------

const removeMemberSchema = z.object({
  membershipId: z.string().uuid(),
});

export async function removeMemberAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const admin = await requireAdmin();

    const parsed = removeMemberSchema.safeParse({
      membershipId: formData.get('membershipId'),
    });
    if (!parsed.success) return { ok: false, error: 'Invalid input.' };

    const { data: membership } = await supabaseAdmin
      .from('organization_members')
      .select('id, user_id, organization_id, role_id')
      .eq('id', parsed.data.membershipId)
      .maybeSingle();

    if (!membership || membership.organization_id !== admin.membership.organization_id) {
      return { ok: false, error: 'Member not found.' };
    }

    // Prevent self-removal outright
    if (membership.user_id === admin.id) {
      return {
        ok: false,
        error: 'You cannot remove yourself. Ask another admin to do it.',
      };
    }

    const { error } = await supabaseAdmin
      .from('organization_members')
      .delete()
      .eq('id', parsed.data.membershipId);

    if (error) {
      console.error('[admin.removeMember] delete failed', error);
      return {
        ok: false,
        error:
          error.code === 'check_violation'
            ? 'Cannot remove the last admin.'
            : 'Could not remove the member.',
      };
    }

    const h = await headers();
    await writeAuditEvent({
      actorId: admin.id,
      organizationId: admin.membership.organization_id,
      action: 'user.removed',
      entityType: 'user',
      entityId: membership.user_id,
      metadata: {},
      ip: h.get('x-forwarded-for') ?? null,
      userAgent: h.get('user-agent') ?? null,
    });

    revalidatePath('/admin/users');
    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}