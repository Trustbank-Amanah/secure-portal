// lib/files/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';
import { getCurrentUser } from '@/lib/auth/session';

export type DocumentRow = Database['public']['Tables']['documents']['Row'];
export type DocumentVisibility = Database['public']['Enums']['document_visibility'];

export interface DocumentListRow {
  id: string;
  title: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  visibility: DocumentVisibility;
  createdAt: string;
  uploaderName: string;
  uploaderId: string;
  viewed: boolean;
}

export interface DocumentDetail extends DocumentListRow {
  description: string | null;
  storagePath: string;
  archivedAt: string | null;
  grants: { userIds: string[]; roleIds: string[] };
}

export interface ReadReceipt {
  userId: string;
  userName: string;
  viewedAt: string;
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export async function listDocuments(): Promise<DocumentListRow[]> {
  const user = await getCurrentUser();
  if (!user) return [];

  const supabase = await createClient();

  const { data: docs, error } = await supabase
    .from('documents')
    .select('id, title, filename, mime_type, size_bytes, visibility, created_at, uploaded_by')
    .is('archived_at', null)
    .order('created_at', { ascending: false });

  if (error || !docs) return [];

  const uploaderIds = [...new Set(docs.map((d) => d.uploaded_by))];
  const docIds = docs.map((d) => d.id);

  const [profilesRes, viewsRes] = await Promise.all([
    supabase.from('profiles').select('id, full_name, email').in('id', uploaderIds),
    supabase
      .from('document_views')
      .select('document_id')
      .eq('user_id', user.id)
      .in('document_id', docIds),
  ]);

  const profileMap = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
  const viewedSet = new Set((viewsRes.data ?? []).map((v) => v.document_id));

  return docs.map((d) => {
    const uploader = profileMap.get(d.uploaded_by);
    return {
      id: d.id,
      title: d.title,
      filename: d.filename,
      mimeType: d.mime_type,
      sizeBytes: Number(d.size_bytes),
      visibility: d.visibility,
      createdAt: d.created_at,
      uploaderId: d.uploaded_by,
      uploaderName: uploader?.full_name ?? uploader?.email ?? 'Unknown',
      viewed: viewedSet.has(d.id),
    };
  });
}

// ---------------------------------------------------------------------------
// Detail
// ---------------------------------------------------------------------------

export async function getDocumentDetail(documentId: string): Promise<DocumentDetail | null> {
  const user = await getCurrentUser();
  if (!user) return null;

  const supabase = await createClient();

  const { data: doc, error } = await supabase
    .from('documents')
    .select(
      'id, title, filename, mime_type, size_bytes, visibility, description, storage_path, created_at, archived_at, uploaded_by',
    )
    .eq('id', documentId)
    .maybeSingle();

  if (error || !doc) return null;

  const [uploaderRes, viewsRes, grantsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email')
      .eq('id', doc.uploaded_by)
      .maybeSingle(),
    supabase
      .from('document_views')
      .select('document_id')
      .eq('user_id', user.id)
      .eq('document_id', documentId)
      .maybeSingle(),
    supabase
      .from('document_access')
      .select('user_id, role_id')
      .eq('document_id', documentId),
  ]);

  return {
    id: doc.id,
    title: doc.title,
    filename: doc.filename,
    mimeType: doc.mime_type,
    sizeBytes: Number(doc.size_bytes),
    visibility: doc.visibility,
    description: doc.description,
    storagePath: doc.storage_path,
    createdAt: doc.created_at,
    archivedAt: doc.archived_at,
    uploaderId: doc.uploaded_by,
    uploaderName:
      uploaderRes.data?.full_name ?? uploaderRes.data?.email ?? 'Unknown',
    viewed: !!viewsRes.data,
    grants: {
      userIds: (grantsRes.data ?? []).filter((g) => g.user_id).map((g) => g.user_id as string),
      roleIds: (grantsRes.data ?? []).filter((g) => g.role_id).map((g) => g.role_id as string),
    },
  };
}

// ---------------------------------------------------------------------------
// Read receipts
// ---------------------------------------------------------------------------

export async function getReadReceipts(documentId: string): Promise<ReadReceipt[]> {
  const supabase = await createClient();

  const { data: views, error } = await supabase
    .from('document_views')
    .select('user_id, viewed_at')
    .eq('document_id', documentId)
    .order('viewed_at', { ascending: false });

  if (error || !views) return [];

  const byUser = new Map<string, string>();
  for (const v of views) {
    if (!byUser.has(v.user_id)) byUser.set(v.user_id, v.viewed_at);
  }

  const userIds = [...byUser.keys()];
  if (userIds.length === 0) return [];

  const { data: profiles } = await supabase
    .from('profiles')
    .select('id, full_name, email')
    .in('id', userIds);

  const profileMap = new Map((profiles ?? []).map((p) => [p.id, p]));

  return userIds.map((id) => {
    const p = profileMap.get(id);
    return {
      userId: id,
      userName: p?.full_name ?? p?.email ?? 'Unknown',
      viewedAt: byUser.get(id)!,
    };
  });
}