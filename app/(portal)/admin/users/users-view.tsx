// app/(portal)/admin/users/users-view.tsx
'use client';

import Link from 'next/link';
import { UsersTable } from './users-table';
// import { AddMemberForm } from './add-member-form';  // re-enable once SMTP is configured
import type { AdminMember, AdminRoleOption } from '@/lib/admin/types';

interface Props {
  members: AdminMember[];
  roles: AdminRoleOption[];
  currentUserId: string;
}

export function UsersView({ members, roles, currentUserId }: Props) {
  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to admin
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Users</h1>
        <p className="mt-1 text-sm text-slate-500">
          {members.length} {members.length === 1 ? 'member' : 'members'}
        </p>
      </div>

      {/*
        Add member form is hidden until SMTP is configured.
        To re-enable:
          1. Uncomment the AddMemberForm import above.
          2. Uncomment the <AddMemberForm> element below.
          3. Switch addMemberAction to Flow A (auth.admin.createUser) — see notes.
      */}
      {/* <AddMemberForm roles={roles} /> */}

      <UsersTable members={members} roles={roles} currentUserId={currentUserId} />
    </div>
  );
}