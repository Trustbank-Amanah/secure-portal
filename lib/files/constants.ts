// lib/files/constants.ts

export const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 MB — matches bucket config
export const MAX_TITLE_LENGTH = 200;
export const MAX_DESCRIPTION_LENGTH = 2000;
export const MAX_FILENAME_LENGTH = 200;

export const ALLOWED_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
] as const;

export type AllowedMime = (typeof ALLOWED_MIME_TYPES)[number];

export const SIGNED_URL_EXPIRY_SECONDS = 60;
export const VIEW_DEDUPE_WINDOW = 'hour'; // matches the view_bucket strategy

export function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

/**
 * Sanitize a filename for use inside a storage path.
 * The displayed filename in the documents row keeps the original.
 */
export function sanitizeFilename(name: string): string {
  return name
    .replace(/[/\\]/g, '_')          // strip path separators
    .replace(/[\x00-\x1f\x7f]/g, '') // strip control chars
    .replace(/[^\w.\-() ]+/g, '_')   // replace exotic chars
    .slice(0, MAX_FILENAME_LENGTH);
}

export function isPreviewableInline(mime: string): boolean {
  return mime === 'application/pdf' || mime.startsWith('image/');
}