// app/api/files/[documentId]/signed-url/route.ts
import { NextResponse, type NextRequest } from 'next/server';
import { headers } from 'next/headers';
import { createClient } from '@/lib/supabase/server';
import { supabaseAdmin } from '@/lib/supabase/admin';
import { createDownloadUrl, createViewUrl } from '@/lib/files/storage';
import { writeAuditEvent } from '@/lib/audit/log';
import { isAdmin } from '@/lib/auth/rbac';
import { getCurrentUser } from '@/lib/auth/session';

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ documentId: string }> },
) {
  const { documentId } = await params;
  const mode = request.nextUrl.searchParams.get('mode') ?? 'view';

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  // Load the doc via RLS-scoped client — non-viewable docs return null here.
  const supabase = await createClient();
  const { data: doc } = await supabase
    .from('documents')
    .select('id, organization_id, storage_path, filename, archived_at')
    .eq('id', documentId)
    .maybeSingle();

  if (!doc || doc.archived_at) {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  // Download mode requires admin.
  const wantsDownload = mode === 'download';
  if (wantsDownload && !isAdmin(user)) {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }

  // Issue the URL
  let url: string;
  try {
    url = wantsDownload
      ? await createDownloadUrl(doc.storage_path, doc.filename)
      : await createViewUrl(doc.storage_path);
  } catch (err) {
    console.error('[signed-url] failed', err);
    return NextResponse.json({ error: 'Could not generate URL' }, { status: 500 });
  }

  // Record the view (deduped per hour via unique index on view_bucket).
  const viewedAt = new Date();
  const viewBucket = new Date(viewedAt);
  viewBucket.setMinutes(0, 0, 0);

  await supabaseAdmin.from('document_views').upsert(
    {
      document_id: doc.id,
      user_id: user.id,
      viewed_at: viewedAt.toISOString(),
      view_bucket: viewBucket.toISOString(),
    },
    { onConflict: 'document_id,user_id,view_bucket' },
  );

  // Audit
  const h = await headers();
  await writeAuditEvent({
    actorId: user.id,
    organizationId: doc.organization_id,
    action: wantsDownload ? 'document.downloaded' : 'document.viewed',
    entityType: 'document',
    entityId: doc.id,
    ip: h.get('x-forwarded-for') ?? null,
    userAgent: h.get('user-agent') ?? null,
  });

  // Watermark payload — only for view mode.
  const watermark = wantsDownload
    ? null
    : {
        email: user.email,
        viewedAt: viewedAt.toISOString(),
      };

  return NextResponse.json({
    url,
    expiresIn: 60,
    mode,
    watermark,
  });
}