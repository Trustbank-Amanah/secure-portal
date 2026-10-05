// lib/admin/queries.ts
import 'server-only';

import { createClient } from '@/lib/supabase/server';
import type {
  AdminMember,
  AdminRoleOption,
  AdminAuditEntry,
} from './types';

const AUDIT_PAGE_SIZE = 50;

// ---------------------------------------------------------------------------
// Members
// ---------------------------------------------------------------------------

export async function listMembers(): Promise<AdminMember[]> {
  const supabase = await createClient();

  const { data: members, error } = await supabase
    .from('organization_members')
    .select(
      `
      id,
      user_id,
      role_id,
      created_at,
      role:roles ( id, key, name ),
      profile:profiles ( id, email, full_name )
    `,
    )
    .order('created_at', { ascending: true });

  if (error || !members) return [];

  // Last-login lookup: earliest useful signal. Pull auth.login from audit_logs.
  const userIds = members.map((m) => m.user_id);
  const lastLoginMap = new Map<string, string>();

  if (userIds.length > 0) {
    const { data: logins } = await supabase
      .from('audit_logs')
      .select('actor_id, created_at')
      .eq('action', 'auth.login')
      .in('actor_id', userIds)
      .order('created_at', { ascending: false });

    for (const row of logins ?? []) {
      if (row.actor_id && !lastLoginMap.has(row.actor_id)) {
        lastLoginMap.set(row.actor_id, row.created_at);
      }
    }
  }

  return members
    .map((m): AdminMember | null => {
      const role = m.role as unknown as { id: string; key: string; name: string } | null;
      const profile = m.profile as unknown as {
        id: string;
        email: string;
        full_name: string | null;
      } | null;
      if (!role || !profile) return null;
      return {
        membershipId: m.id,
        userId: m.user_id,
        email: profile.email,
        fullName: profile.full_name,
        roleId: role.id,
        roleKey: role.key as AdminMember['roleKey'],
        roleName: role.name,
        joinedAt: m.created_at,
        lastLoginAt: lastLoginMap.get(m.user_id) ?? null,
      };
    })
    .filter((x): x is AdminMember => x !== null);
}

export async function listRoles(): Promise<AdminRoleOption[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from('roles')
    .select('id, key, name')
    .order('name');

  if (error || !data) return [];
  return data.map((r) => ({
    id: r.id,
    key: r.key as AdminRoleOption['key'],
    name: r.name,
  }));
}

// ---------------------------------------------------------------------------
// Audit logs
// ---------------------------------------------------------------------------

export interface AuditFilters {
  actorId: string | 'all';
  actionPrefix: string | 'all';
}

export async function listAuditLogs(
  before: string | null,
  filters: AuditFilters,
  pageSize: number = AUDIT_PAGE_SIZE,
): Promise<AdminAuditEntry[]> {
  const supabase = await createClient();

  let query = supabase
    .from('audit_logs')
    .select(
      `
      id,
      actor_id,
      action,
      entity_type,
      entity_id,
      metadata,
      ip,
      user_agent,
      created_at
    `,
    )
    .order('created_at', { ascending: false })
    .limit(pageSize);

  if (before) query = query.lt('created_at', before);
  if (filters.actorId !== 'all') query = query.eq('actor_id', filters.actorId);
  if (filters.actionPrefix !== 'all') query = query.like('action', `${filters.actionPrefix}.%`);

  const { data: rows, error } = await query;
  if (error || !rows) return [];

  // Resolve actor names in one pass.
  const actorIds = [
    ...new Set(rows.map((r) => r.actor_id).filter((id): id is string => !!id)),
  ];
  const profileMap = new Map<string, string>();
  if (actorIds.length > 0) {
    const { data: profiles } = await supabase
      .from('profiles')
      .select('id, full_name, email')
      .in('id', actorIds);
    for (const p of profiles ?? []) {
      profileMap.set(p.id, p.full_name ?? p.email);
    }
  }

  return rows.map((r) => ({
    id: r.id,
    actorId: r.actor_id,
    actorName: r.actor_id ? (profileMap.get(r.actor_id) ?? 'Unknown') : 'System',
    action: r.action,
    entityType: r.entity_type,
    entityId: r.entity_id,
    metadata: (r.metadata as Record<string, unknown>) ?? {},
    ip: r.ip,
    userAgent: r.user_agent,
    createdAt: r.created_at,
  }));
}

/**
 * The distinct action prefixes present in the org's audit log.
 * Used to populate the action filter dropdown. Bounded — a dozen or so.
 */
export async function listActionPrefixes(): Promise<string[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('audit_logs')
    .select('action')
    .order('action')
    .limit(5000);

  if (error || !data) return [];
  const set = new Set<string>();
  for (const r of data) {
    const idx = r.action.indexOf('.');
    set.add(idx === -1 ? r.action : r.action.slice(0, idx));
  }
  return [...set].sort();
}