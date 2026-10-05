// app/(portal)/admin/page.tsx
import Link from 'next/link';
import { Suspense } from 'react';

export const metadata = { title: 'Admin' };

function AdminHome() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Admin</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage users, roles, and audit history.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Link
          href="/admin/users"
          className="block rounded-lg border border-slate-200 bg-white p-6 hover:border-slate-300 transition-colors"
        >
          <p className="text-sm font-semibold text-slate-900">Users</p>
          <p className="mt-1 text-sm text-slate-500">
            Invite members, change roles, and review last logins.
          </p>
        </Link>

        <Link
          href="/admin/audit"
          className="block rounded-lg border border-slate-200 bg-white p-6 hover:border-slate-300 transition-colors"
        >
          <p className="text-sm font-semibold text-slate-900">Audit log</p>
          <p className="mt-1 text-sm text-slate-500">
            A read-only record of every security-relevant action.
          </p>
        </Link>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-lg bg-slate-100" />}>
      <AdminHome />
    </Suspense>
  );
}