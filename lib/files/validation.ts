// lib/files/validation.ts
import { z } from 'zod';
import {
  ALLOWED_MIME_TYPES,
  MAX_DESCRIPTION_LENGTH,
  MAX_FILE_BYTES,
  MAX_FILENAME_LENGTH,
  MAX_TITLE_LENGTH,
} from './constants';

export const createUploadSlotSchema = z.object({
  filename: z.string().trim().min(1).max(MAX_FILENAME_LENGTH),
  title: z.string().trim().min(1).max(MAX_TITLE_LENGTH),
  description: z.string().trim().max(MAX_DESCRIPTION_LENGTH).optional().or(z.literal('')),
  mimeType: z.enum(ALLOWED_MIME_TYPES),
  sizeBytes: z.number().int().positive().max(MAX_FILE_BYTES),
  visibility: z.enum(['org', 'restricted']),
});

export type CreateUploadSlotInput = z.infer<typeof createUploadSlotSchema>;

export const grantsSchema = z.object({
  userIds: z.array(z.string().uuid()).default([]),
  roleIds: z.array(z.string().uuid()).default([]),
});

export const updateVisibilitySchema = z.object({
  documentId: z.string().uuid(),
  visibility: z.enum(['org', 'restricted']),
  grants: grantsSchema.optional(),
});

export const archiveDocumentSchema = z.object({
  documentId: z.string().uuid(),
  archive: z.boolean(),
});