// app/(portal)/admin/audit/page.tsx
import { Suspense } from 'react';
import Link from 'next/link';
import { requireAdmin } from '@/lib/auth/session';
import { listAuditLogs, listMembers, listActionPrefixes } from '@/lib/admin/queries';
import { AuditTable } from './audit-table';

export const metadata = { title: 'Audit log · Admin' };

async function AuditData() {
  await requireAdmin();

  const [items, members, prefixes] = await Promise.all([
    listAuditLogs(null, { actorId: 'all', actionPrefix: 'all' }, 50),
    listMembers(),
    listActionPrefixes(),
  ]);

  const cursor = items.length > 0 ? items[items.length - 1].createdAt : null;

  const actors = members.map((m) => ({
    id: m.userId,
    name: m.fullName ?? m.email,
  }));

  return (
    <div className="space-y-6">
      <div>
        <Link href="/admin" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to admin
        </Link>
      </div>

      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Audit log</h1>
        <p className="mt-1 text-sm text-slate-500">
          Read-only record of security-relevant activity. Entries cannot be edited or deleted.
        </p>
      </div>

      <AuditTable
        initialItems={items}
        initialCursor={cursor}
        actors={actors}
        actionPrefixes={prefixes}
      />
    </div>
  );
}

export default function AuditPage() {
  return (
    <Suspense
      fallback={<div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />}
    >
      <AuditData />
    </Suspense>
  );
}