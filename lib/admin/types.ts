// lib/admin/types.ts
import type { Database } from '@/types/database';

export type RoleKey = 'admin' | 'rvc' | 'directie' | 'ca';

export interface AdminMember {
  membershipId: string;
  userId: string;
  email: string;
  fullName: string | null;
  roleId: string;
  roleKey: RoleKey;
  roleName: string;
  joinedAt: string;
  lastLoginAt: string | null;
}

export interface AdminRoleOption {
  id: string;
  key: RoleKey;
  name: string;
}

export type AuditLogRow = Database['public']['Tables']['audit_logs']['Row'];

export interface AdminAuditEntry {
  id: string;
  actorId: string | null;
  actorName: string;
  action: string;
  entityType: string | null;
  entityId: string | null;
  metadata: Record<string, unknown>;
  ip: string | null;
  userAgent: string | null;
  createdAt: string;
}

/**
 * Groups an action string like "task.created" into its prefix ("task")
 * and its suffix ("created"), for filtering.
 */
export function splitAction(action: string): { prefix: string; suffix: string } {
  const idx = action.indexOf('.');
  if (idx === -1) return { prefix: action, suffix: '' };
  return { prefix: action.slice(0, idx), suffix: action.slice(idx + 1) };
}