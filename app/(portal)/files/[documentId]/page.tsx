// app/(portal)/files/[documentId]/page.tsx
import { Suspense } from 'react';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { isAdmin } from '@/lib/auth/rbac';
import { getDocumentDetail, getReadReceipts } from '@/lib/files/queries';
import { humanFileSize } from '@/lib/files/constants';
import { relativeTime } from '@/lib/dashboard/format';
import { FileIcon } from '@/components/files/file-icon';
import { VisibilityBadge } from '@/components/files/visibility-badge';
import { DocumentPreview } from './document-preview';
import { DocumentActions } from './document-actions';
import { ReadReceipts } from './read-receipts';


export const metadata = { title: 'Document' };

async function DocumentDetail({ documentId }: { documentId: string }) {
  const user = await requireUser();
  const doc = await getDocumentDetail(documentId);
  if (!doc) notFound();

  const admin = isAdmin(user);

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-4">
        <FileIcon mime={doc.mimeType} size="lg" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-slate-900">{doc.title}</h1>
            <VisibilityBadge visibility={doc.visibility} />
          </div>
          <p className="mt-1 text-sm text-slate-500">{doc.filename}</p>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-500">
            <div><dt className="inline">Uploaded by </dt><dd className="inline font-medium text-slate-700">{doc.uploaderName}</dd></div>
            <div><dt className="inline">Uploaded </dt><dd className="inline font-medium text-slate-700">{relativeTime(doc.createdAt)}</dd></div>
            <div><dt className="inline">Size </dt><dd className="inline font-medium text-slate-700">{humanFileSize(doc.sizeBytes)}</dd></div>
          </dl>
          {doc.description && (
            <p className="mt-3 max-w-2xl text-sm text-slate-600">{doc.description}</p>
          )}
        </div>
        <DocumentActions
          documentId={doc.id}
          filename={doc.filename}
          canArchive={admin}
          visibility={doc.visibility}
          grants={doc.grants}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <DocumentPreview
            documentId={doc.id}
            mimeType={doc.mimeType}
            title={doc.title}
            isAdmin={admin}
          />       
        </div>
        <div className="lg:col-span-1">
          <ReadReceipts documentId={doc.id} visibility={doc.visibility} isAdmin={admin} />
        </div>
      </div>

      <div>
        <Link href="/files" className="text-sm text-slate-500 hover:text-slate-900">
          ← Back to files
        </Link>
      </div>
    </div>
  );
}

export default async function DocumentPage({
  params,
}: {
  params: Promise<{ documentId: string }>;
}) {
  const { documentId } = await params;
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />}>
      <DocumentDetail documentId={documentId} />
    </Suspense>
  );
}