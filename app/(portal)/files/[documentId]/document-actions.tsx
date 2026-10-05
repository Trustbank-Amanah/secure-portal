// app/(portal)/files/[documentId]/document-actions.tsx
'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { archiveDocumentAction, updateVisibilityAction } from '../actions';

interface Props {
  documentId: string;
  filename: string;
  canArchive: boolean;
  visibility: 'org' | 'restricted';
  grants: { userIds: string[]; roleIds: string[] };
}

export function DocumentActions({
  documentId,
  filename,
  canArchive,
  visibility,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [showGrants, setShowGrants] = useState(false);

  async function handleDownload() {
    setError(null);
    try {
      const res = await fetch(
        `/api/files/${documentId}/signed-url?mode=download`,
        { cache: 'no-store' },
      );
      if (!res.ok) throw new Error('Could not generate download link');
      const { url } = await res.json();

      const blobRes = await fetch(url);
      const blob = await blobRes.blob();
      const objectUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(objectUrl);
    } catch (err) {
      console.error(err);
      setError('Download failed. Please try again.');
    }
  }

  function handleArchive() {
    if (!confirm('Archive this document? It will no longer appear in the file list.')) return;
    setError(null);
    const fd = new FormData();
    fd.set('documentId', documentId);
    fd.set('archive', 'true');
    startTransition(async () => {
      const result = await archiveDocumentAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else router.push('/files');
    });
  }

  function handleToggleVisibility() {
    const next = visibility === 'org' ? 'restricted' : 'org';
    if (next === 'restricted') {
      setShowGrants(true);
      return;
    }
    const fd = new FormData();
    fd.set('documentId', documentId);
    fd.set('visibility', 'org');
    startTransition(async () => {
      const result = await updateVisibilityAction(undefined, fd);
      if (!result.ok) setError(result.error);
      else router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex flex-wrap items-center gap-2">
        {/* Download is admin-only */}
        {canArchive && (
          <button
            onClick={handleDownload}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Download
          </button>
        )}
        {canArchive && (
          <>
            <button
              onClick={handleToggleVisibility}
              disabled={pending}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              {visibility === 'org' ? 'Restrict' : 'Make org-wide'}
            </button>
            <button
              onClick={handleArchive}
              disabled={pending}
              className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
            >
              Archive
            </button>
          </>
        )}
        {!canArchive && (
          <span className="rounded-md bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-500">
            View only
          </span>
        )}
      </div>
      {error && <p className="text-xs text-red-600">{error}</p>}
      {showGrants && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
          Grant picker is not yet implemented. Leave the document as org-wide for now.
          <button onClick={() => setShowGrants(false)} className="ml-2 underline">
            Dismiss
          </button>
        </div>
      )}
    </div>
  );
}