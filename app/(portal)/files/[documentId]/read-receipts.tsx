// app/(portal)/files/[documentId]/read-receipts.tsx
import { getReadReceipts } from '@/lib/files/queries';
import { relativeTime } from '@/lib/dashboard/format';

interface Props {
  documentId: string;
  visibility: 'org' | 'restricted';
  isAdmin: boolean;
}

export async function ReadReceipts({ documentId, visibility, isAdmin }: Props) {
  // Policy: on restricted documents, only admins see the full list.
  // Non-admins see nothing here (their own view state is implicit).
  if (visibility === 'restricted' && !isAdmin) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-5">
        <h2 className="text-sm font-semibold text-slate-900">Read receipts</h2>
        <p className="mt-2 text-xs text-slate-500">
          Read receipts are visible to administrators only for restricted documents.
        </p>
      </div>
    );
  }

  const receipts = await getReadReceipts(documentId);

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5">
      <h2 className="text-sm font-semibold text-slate-900">Read receipts</h2>
      <p className="mt-1 text-xs text-slate-500">
        {receipts.length} {receipts.length === 1 ? 'view' : 'views'} recorded
      </p>

      {receipts.length === 0 ? (
        <p className="mt-3 text-sm text-slate-500">No views recorded yet.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {receipts.map((r) => (
            <li key={r.userId} className="flex items-center justify-between py-2 text-sm">
              <span className="truncate text-slate-700">{r.userName}</span>
              <span className="shrink-0 pl-3 text-xs text-slate-400">{relativeTime(r.viewedAt)}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}