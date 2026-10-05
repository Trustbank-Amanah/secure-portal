// lib/files/storage.ts
import 'server-only';

import { supabaseAdmin } from '@/lib/supabase/admin';
import { sanitizeFilename, SIGNED_URL_EXPIRY_SECONDS } from './constants';

export const DOCUMENTS_BUCKET = 'documents';

/**
 * Constructs the storage path for a document.
 * Format: {organization_id}/{document_id}/{sanitized_filename}
 * Never accept a client-supplied path.
 */
export function buildStoragePath(
  organizationId: string,
  documentId: string,
  filename: string,
): string {
  return `${organizationId}/${documentId}/${sanitizeFilename(filename)}`;
}

/**
 * Creates a signed upload URL scoped to a specific path.
 * Expires in 60 seconds — the client must PUT immediately.
 */
export async function createUploadUrl(path: string): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUploadUrl(path, { upsert: false });

  if (error || !data) {
    throw new Error(`Failed to create upload URL: ${error?.message ?? 'unknown'}`);
  }
  return data.signedUrl;
}

/**
 * Signed URL for inline viewing. The browser will render PDFs directly.
 */
export async function createViewUrl(path: string): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS);

  if (error || !data) {
    throw new Error(`Failed to create view URL: ${error?.message ?? 'unknown'}`);
  }
  return data.signedUrl;
}

/**
 * Signed URL that triggers a file download. Used only for admins.
 * Passing `download` sets Content-Disposition: attachment server-side.
 */
export async function createDownloadUrl(path: string, filename: string): Promise<string> {
  const { data, error } = await supabaseAdmin.storage
    .from(DOCUMENTS_BUCKET)
    .createSignedUrl(path, SIGNED_URL_EXPIRY_SECONDS, {
      download: sanitizeFilename(filename),
    });

  if (error || !data) {
    throw new Error(`Failed to create download URL: ${error?.message ?? 'unknown'}`);
  }
  return data.signedUrl;
}

/**
 * Removes an object from storage. Used when a document row is created but
 * the upload is never confirmed (rollback path).
 */
export async function removeObject(path: string): Promise<void> {
  await supabaseAdmin.storage.from(DOCUMENTS_BUCKET).remove([path]);
}