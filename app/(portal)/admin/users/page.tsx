// app/(portal)/admin/users/page.tsx
import { Suspense } from 'react';
import { requireAdmin } from '@/lib/auth/session';
import { listMembers, listRoles } from '@/lib/admin/queries';
import { UsersView } from './users-view';

export const metadata = { title: 'Users · Admin' };

async function UsersData() {
  const admin = await requireAdmin();
  const [members, roles] = await Promise.all([listMembers(), listRoles()]);

  return (
    <UsersView
      members={members}
      roles={roles}
      currentUserId={admin.id}
    />
  );
}

export default function UsersPage() {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />}
    >
      <UsersData />
    </Suspense>
  );
}