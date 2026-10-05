// lib/auth/rbac.ts
import 'server-only';

import type { CurrentUser } from './session';

export type Capability =
  | 'document.upload'
  | 'document.view'
  | 'document.archive'
  | 'task.create'
  | 'task.assign'
  | 'task.update_status'
  | 'comment.create'
  | 'user.manage'
  | 'audit.view'
  | 'settings.manage';

const ROLE_CAPABILITIES: Record<string, Capability[]> = {
  admin: [
    'document.upload',
    'document.view',
    'document.archive',
    'task.create',
    'task.assign',
    'task.update_status',
    'comment.create',
    'user.manage',
    'audit.view',
    'settings.manage',
  ],
  rvc: ['document.upload', 'document.view', 'task.update_status', 'comment.create'],
  directie: [
    'document.upload',
    'document.view',
    'task.create',
    'task.assign',
    'task.update_status',
    'comment.create',
  ],
  ca: ['document.upload', 'document.view', 'task.update_status', 'comment.create'],
};

export function hasCapability(user: CurrentUser, capability: Capability): boolean {
  const caps = ROLE_CAPABILITIES[user.role.key] ?? [];
  return caps.includes(capability);
}

export function isAdmin(user: CurrentUser): boolean {
  return user.role.key === 'admin';
}

/**
 * Throws a typed error the Server Action can catch and return to the client.
 * Call this before any mutation.
 */
export function assertCapability(user: CurrentUser, capability: Capability): void {
  if (!hasCapability(user, capability)) {
    const err = new Error(`Forbidden: missing capability ${capability}`);
    (err as Error & { code?: string }).code = 'FORBIDDEN';
    throw err;
  }
}