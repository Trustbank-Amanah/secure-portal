// app/(portal)/files/[documentId]/document-preview.tsx
'use client';

import { useEffect, useState } from 'react';
import { PdfViewer } from '@/components/files/pdf-viewer';

interface Props {
  documentId: string;
  mimeType: string;
  title: string;
  isAdmin: boolean;
}

interface SignedUrlResponse {
  url: string;
  expiresIn: number;
  mode: 'view' | 'download';
  watermark: { email: string; viewedAt: string } | null;
}

export function DocumentPreview({ documentId, mimeType, title, isAdmin }: Props) {
  const [data, setData] = useState<SignedUrlResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const isPdf = mimeType === 'application/pdf';

  async function loadUrl() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/files/${documentId}/signed-url?mode=view`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error('Could not load file');
      const json = (await res.json()) as SignedUrlResponse;
      setData(json);
    } catch (err) {
      console.error(err);
      setError('Could not load preview.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (isPdf) loadUrl();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [documentId, isPdf]);

  if (!isPdf) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white p-12 text-center">
        <p className="text-sm text-slate-500">
          Only PDF documents can be viewed in the portal.
        </p>
        <p className="mt-1 text-xs text-slate-400">
          {isAdmin
            ? 'Use the Download action to view this file.'
            : 'Contact an administrator if you need access to this file.'}
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex h-[70vh] items-center justify-center rounded-lg border border-slate-200 bg-white">
        <p className="text-sm text-slate-500">Preparing document…</p>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex h-[70vh] items-center justify-center rounded-lg border border-slate-200 bg-white">
        <div className="text-center">
          <p className="text-sm text-slate-500">{error ?? 'No preview available.'}</p>
          <button
            onClick={loadUrl}
            className="mt-3 text-sm font-medium text-slate-900 hover:underline"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return <PdfViewer url={data.url} watermark={data.watermark} />;
}