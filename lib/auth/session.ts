// lib/auth/session.ts
import 'server-only';

import { cache } from 'react';
import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import type { Database } from '@/types/database';

export type Profile = Database['public']['Tables']['profiles']['Row'];
export type Role = Database['public']['Tables']['roles']['Row'];
export type OrgMember = Database['public']['Tables']['organization_members']['Row'];

export interface CurrentUser {
  id: string;
  email: string;
  profile: Profile;
  membership: OrgMember;
  role: Role;
}

/**
 * Returns the current user with profile, membership, and role resolved.
 * Returns null if not authenticated or if the user has no organization membership.
 *
 * Wrapped in `cache` so it runs once per request even if called multiple times.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  if (profileError || !profile) return null;

  const { data: membership, error: membershipError } = await supabase
    .from('organization_members')
    .select('*, role:roles(*)')
    .eq('user_id', user.id)
    .limit(1)
    .maybeSingle();

  if (membershipError || !membership) return null;

  const role = (membership as unknown as { role: Role }).role;
  if (!role) return null;

  return {
    id: user.id,
    email: user.email ?? profile.email,
    profile,
    membership,
    role,
  };
});

/**
 * Use in Server Components and Server Actions that require authentication.
 * Redirects to /login if the user isn't signed in.
 */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect('/login');
  return user;
}

/**
 * Use for admin-only Server Components / Actions.
 * Redirects to /dashboard (not /login) if the user is signed in but not admin.
 */
export async function requireAdmin(): Promise<CurrentUser> {
  const user = await requireUser();
  if (user.role.key !== 'admin') redirect('/dashboard');
  return user;
}