// app/(portal)/admin/users/users-table.tsx
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { relativeTime } from '@/lib/dashboard/format';
import { changeRoleAction, removeMemberAction } from './actions';
import type { AdminMember, AdminRoleOption } from '@/lib/admin/types';

interface Props {
  members: AdminMember[];
  roles: AdminRoleOption[];
  currentUserId: string;
}

export function UsersTable({ members, roles, currentUserId }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);

  function handleRoleChange(membershipId: string, roleId: string) {
    setError(null);
    setEditingRoleId(null);
    const fd = new FormData();
    fd.set('membershipId', membershipId);
    fd.set('roleId', roleId);
    startTransition(async () => {
      const result = await changeRoleAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  function handleRemove(membershipId: string, email: string) {
    if (!confirm(`Remove ${email} from the organization?`)) return;
    setError(null);
    const fd = new FormData();
    fd.set('membershipId', membershipId);
    startTransition(async () => {
      const result = await removeMemberAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="space-y-3">
      {error && (
        <p className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        <table className="min-w-full divide-y divide-slate-200 text-sm">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-4 py-2.5 text-left font-medium text-slate-500">Name</th>
              <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 md:table-cell">
                Role
              </th>
              <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">
                Joined
              </th>
              <th className="hidden px-4 py-2.5 text-left font-medium text-slate-500 lg:table-cell">
                Last login
              </th>
              <th className="px-4 py-2.5 text-right font-medium text-slate-500">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {members.map((m) => {
              const isSelf = m.userId === currentUserId;
              return (
                <tr key={m.membershipId} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {m.fullName ?? m.email}
                      {isSelf && (
                        <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-600">
                          You
                        </span>
                      )}
                    </p>
                    <p className="text-xs text-slate-500">{m.email}</p>
                  </td>
                  <td className="hidden px-4 py-3 md:table-cell">
                    {editingRoleId === m.membershipId ? (
                      <select
                        autoFocus
                        defaultValue={m.roleId}
                        onChange={(e) => handleRoleChange(m.membershipId, e.target.value)}
                        onBlur={() => setEditingRoleId(null)}
                        disabled={pending}
                        className="rounded-md border border-slate-300 px-2 py-1 text-sm focus:border-slate-500 focus:outline-none focus:ring-1 focus:ring-slate-500"
                      >
                        {roles.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <button
                        onClick={() => setEditingRoleId(m.membershipId)}
                        disabled={pending}
                        className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 hover:bg-slate-200 disabled:opacity-50"
                      >
                        {m.roleName}
                      </button>
                    )}
                  </td>
                  <td className="hidden px-4 py-3 text-xs text-slate-500 lg:table-cell">
                    {relativeTime(m.joinedAt)}
                  </td>
                  <td className="hidden px-4 py-3 text-xs text-slate-500 lg:table-cell">
                    {m.lastLoginAt ? relativeTime(m.lastLoginAt) : 'Never'}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {!isSelf && (
                      <button
                        onClick={() => handleRemove(m.membershipId, m.email)}
                        disabled={pending}
                        className="text-xs font-medium text-red-600 hover:text-red-800 disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}