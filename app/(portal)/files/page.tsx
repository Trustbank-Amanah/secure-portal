// app/(portal)/files/page.tsx
import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';
import { hasCapability } from '@/lib/auth/rbac';
import { listDocuments } from '@/lib/files/queries';
import { FilesTable } from './files-table';
import { UploadButton } from './upload-button';

export const metadata = { title: 'Files' };

async function FilesData() {
  const user = await requireUser();
  const documents = await listDocuments();
  const canUpload = hasCapability(user, 'document.upload');

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Files</h1>
          <p className="mt-1 text-sm text-slate-500">
            {documents.length} {documents.length === 1 ? 'document' : 'documents'}
          </p>
        </div>
        {canUpload && <UploadButton />}
      </div>
      <FilesTable documents={documents} />
    </div>
  );
}

export default function FilesPage() {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />}>
      <FilesData />
    </Suspense>
  );
}