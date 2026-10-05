// app/(portal)/files/actions.ts
'use server';

import { z } from 'zod';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { requireUser } from '@/lib/auth/session';
import { assertCapability, isAdmin } from '@/lib/auth/rbac';
import { toActionResult, type ActionResult } from '@/lib/errors';
import { writeAuditEvent } from '@/lib/audit/log';
import {
  createUploadSlotSchema,
  updateVisibilitySchema,
  archiveDocumentSchema,
} from '@/lib/files/validation';
import { buildStoragePath, createUploadUrl, removeObject } from '@/lib/files/storage';

// ---------------------------------------------------------------------------
// 1. Create document row + return signed upload URL
// ---------------------------------------------------------------------------

export async function createUploadSlotAction(
  _prev: ActionResult<{ documentId: string; uploadUrl: string; path: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ documentId: string; uploadUrl: string; path: string }>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'document.upload');
    
    const parsed = createUploadSlotSchema.safeParse({
      filename: formData.get('filename'),
      title: formData.get('title'),
      description: formData.get('description') ?? '',
      mimeType: formData.get('mimeType'),
      sizeBytes: Number(formData.get('sizeBytes')),
      visibility: formData.get('visibility'),
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }

    const input = parsed.data;

    // Restricted without grants will be handled client-side by disabling submit;
    // server-side, we require at least one grant if restricted.
    if (input.visibility === 'restricted') {
      const userIds = formData.getAll('grantUserIds').map(String).filter(Boolean);
      const roleIds = formData.getAll('grantRoleIds').map(String).filter(Boolean);
      if (userIds.length === 0 && roleIds.length === 0) {
        return {
          ok: false,
          error: 'Restricted documents must have at least one user or role grant.',
        };
      }
    }

    // 1. Create the document row first. We use the service-role client
    //    because authorization has already been verified above via
    //    requireUser() + assertCapability(). RLS would also allow this insert,
    //    but the service-role client avoids any session-forwarding edge cases.
    const organizationId = user.membership.organization_id;

    const { data: doc, error: docError } = await supabaseAdmin
      .from('documents')
      .insert({
        organization_id: organizationId,
        uploaded_by: user.id,
        storage_path: 'pending',
        filename: input.filename,
        title: input.title,
        description: input.description || null,
        mime_type: input.mimeType,
        size_bytes: input.sizeBytes,
        visibility: input.visibility,
      })
      .select('id')
      .single();

    if (docError || !doc) {
      console.error('[upload] failed to create document row', docError);
      return { ok: false, error: 'Could not start upload. Please try again.' };
    }

    // 2. Build the canonical storage path and update the row.
    const path = buildStoragePath(organizationId, doc.id, input.filename);
    const { error: updateError } = await supabaseAdmin
      .from('documents')
      .update({ storage_path: path })
      .eq('id', doc.id);

    if (updateError) {
      await supabaseAdmin.from('documents').delete().eq('id', doc.id);
      return { ok: false, error: 'Could not prepare upload. Please try again.' };
    }

    // 3. Insert grants if restricted
    if (input.visibility === 'restricted') {
      const userIds = formData.getAll('grantUserIds').map(String).filter(Boolean);
      const roleIds = formData.getAll('grantRoleIds').map(String).filter(Boolean);
      const rows = [
        ...userIds.map((uid) => ({ document_id: doc.id, user_id: uid, role_id: null })),
        ...roleIds.map((rid) => ({ document_id: doc.id, user_id: null, role_id: rid })),
      ];
      const { error: grantError } = await supabaseAdmin.from('document_access').insert(rows);
      if (grantError) {
        await supabaseAdmin.from('documents').delete().eq('id', doc.id);
        return { ok: false, error: 'Could not set document access. Please try again.' };
      }
    }

    // 4. Issue a signed upload URL, valid for 60s.
    let uploadUrl: string;
    try {
      uploadUrl = await createUploadUrl(path);
    } catch (err) {
      console.error('[upload] failed to create upload URL', err);
      await supabaseAdmin.from('documents').delete().eq('id', doc.id);
      return { ok: false, error: 'Could not prepare upload. Please try again.' };
    }

    return { ok: true, data: { documentId: doc.id, uploadUrl, path } };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 2. Confirm upload completed (called by client after successful PUT)
// ---------------------------------------------------------------------------

export async function confirmUploadAction(
  _prev: ActionResult<{ documentId: string }> | undefined,
  formData: FormData,
): Promise<ActionResult<{ documentId: string }>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'document.upload');

    const documentId = String(formData.get('documentId') ?? '');
    if (!z.string().uuid().safeParse(documentId).success) {
      return { ok: false, error: 'Invalid document.' };
    }

    // Load the doc (admin client so we don't depend on RLS timing)
    const { data: doc } = await supabaseAdmin
      .from('documents')
      .select('id, title, organization_id, storage_path, uploaded_by')
      .eq('id', documentId)
      .maybeSingle();

    if (!doc || doc.uploaded_by !== user.id) {
      return { ok: false, error: 'Document not found.' };
    }

    // Verify the object actually exists in storage.
    const { data: list } = await supabaseAdmin.storage
      .from('documents')
      .list(`${doc.organization_id}/${documentId}`);

    if (!list || list.length === 0) {
      // Rollback: remove the row so the user can retry cleanly.
      await supabaseAdmin.from('documents').delete().eq('id', documentId);
      return { ok: false, error: 'Upload did not complete. Please try again.' };
    }

    // Fan out notifications to org members who can view the document.
    // Simple approach: all members except the uploader.
    const { data: members } = await supabaseAdmin
      .from('organization_members')
      .select('user_id')
      .eq('organization_id', doc.organization_id)
      .neq('user_id', user.id);

    if (members && members.length > 0) {
      const rows = members.map((m) => ({
        organization_id: doc.organization_id,
        recipient_id: m.user_id,
        type: 'file_uploaded' as const,
        title: 'New file uploaded',
        message: `${user.profile.full_name ?? user.email} uploaded "${doc.title}".`,
        entity_type: 'document',
        entity_id: doc.id,
      }));
      await supabaseAdmin.from('notifications').insert(rows);
    }

    // Audit
    const h = await headers();
    await writeAuditEvent({
      actorId: user.id,
      organizationId: doc.organization_id,
      action: 'document.uploaded',
      entityType: 'document',
      entityId: doc.id,
      metadata: { title: doc.title, path: doc.storage_path },
      ip: h.get('x-forwarded-for') ?? null,
      userAgent: h.get('user-agent') ?? null,
    });

    return { ok: true, data: { documentId: doc.id } };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 3. Change visibility + grants (admin only)
// ---------------------------------------------------------------------------

export async function updateVisibilityAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'document.archive'); // admin-level

    const parsed = updateVisibilitySchema.safeParse({
      documentId: formData.get('documentId'),
      visibility: formData.get('visibility'),
      grants: {
        userIds: formData.getAll('grantUserIds').map(String).filter(Boolean),
        roleIds: formData.getAll('grantRoleIds').map(String).filter(Boolean),
      },
    });

    if (!parsed.success) {
      return { ok: false, error: parsed.error.issues[0]?.message ?? 'Invalid input.' };
    }

    const { documentId, visibility, grants } = parsed.data;

    if (visibility === 'restricted' && (!grants || (grants.userIds.length === 0 && grants.roleIds.length === 0))) {
      return { ok: false, error: 'Restricted documents must have at least one grant.' };
    }

    const { data: doc } = await supabaseAdmin
      .from('documents')
      .select('id, organization_id')
      .eq('id', documentId)
      .maybeSingle();
    if (!doc || doc.organization_id !== user.membership.organization_id) {
      return { ok: false, error: 'Document not found.' };
    }

    // Update visibility
    await supabaseAdmin.from('documents').update({ visibility }).eq('id', documentId);

    // Reset grants, then insert new ones if restricted
    await supabaseAdmin.from('document_access').delete().eq('document_id', documentId);

    if (visibility === 'restricted' && grants) {
      const rows = [
        ...grants.userIds.map((uid) => ({ document_id: documentId, user_id: uid, role_id: null })),
        ...grants.roleIds.map((rid) => ({ document_id: documentId, user_id: null, role_id: rid })),
      ];
      if (rows.length > 0) {
        await supabaseAdmin.from('document_access').insert(rows);
      }
    }

    await writeAuditEvent({
      actorId: user.id,
      organizationId: doc.organization_id,
      action: visibility === 'restricted' ? 'document.restricted' : 'document.unrestricted',
      entityType: 'document',
      entityId: documentId,
      metadata: { grants },
    });

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 4. Archive (admin only, soft delete)
// ---------------------------------------------------------------------------

export async function archiveDocumentAction(
  _prev: ActionResult<void> | undefined,
  formData: FormData,
): Promise<ActionResult<void>> {
  try {
    const user = await requireUser();
    assertCapability(user, 'document.archive');

    const parsed = archiveDocumentSchema.safeParse({
      documentId: formData.get('documentId'),
      archive: formData.get('archive') === 'true',
    });
    if (!parsed.success) {
      return { ok: false, error: 'Invalid input.' };
    }
    const { documentId, archive } = parsed.data;

    const { data: doc } = await supabaseAdmin
      .from('documents')
      .select('id, organization_id, storage_path')
      .eq('id', documentId)
      .maybeSingle();
    if (!doc || doc.organization_id !== user.membership.organization_id) {
      return { ok: false, error: 'Document not found.' };
    }

    const { error } = await supabaseAdmin
      .from('documents')
      .update({ archived_at: archive ? new Date().toISOString() : null })
      .eq('id', documentId);

    if (error) return { ok: false, error: 'Could not update document.' };

    await writeAuditEvent({
      actorId: user.id,
      organizationId: doc.organization_id,
      action: archive ? 'document.archived' : 'document.unarchived',
      entityType: 'document',
      entityId: documentId,
    });

    return { ok: true, data: undefined };
  } catch (error) {
    return toActionResult(error);
  }
}

// ---------------------------------------------------------------------------
// 5. Hard-rollback helper (client calls if the PUT to storage fails)
// ---------------------------------------------------------------------------

export async function rollbackUploadAction(documentId: string): Promise<void> {
  const user = await requireUser();
  const { data: doc } = await supabaseAdmin
    .from('documents')
    .select('id, uploaded_by, storage_path')
    .eq('id', documentId)
    .maybeSingle();
  if (!doc || doc.uploaded_by !== user.id) return;

  await removeObject(doc.storage_path).catch(() => {});
  await supabaseAdmin.from('documents').delete().eq('id', documentId);
}