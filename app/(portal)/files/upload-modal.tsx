// app/(portal)/files/upload-modal.tsx
'use client';

import { useActionState, useEffect, useRef, useState, startTransition } from 'react';
import { createClient } from '@/lib/supabase/browser';
import { MAX_FILE_BYTES, ALLOWED_MIME_TYPES, humanFileSize } from '@/lib/files/constants';
import {
  createUploadSlotAction,
  confirmUploadAction,
  rollbackUploadAction,
} from './actions';
import type { ActionResult } from '@/lib/errors';
import { useRouter } from 'next/navigation';


type Slot = { documentId: string; uploadUrl: string; path: string };

const initialSlotState: ActionResult<Slot> = { ok: true, data: { documentId: '', uploadUrl: '', path: '' } };
const initialConfirmState: ActionResult<{ documentId: string }> = { ok: true, data: { documentId: '' } };


export function UploadModal({ onClose }: { onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [status, setStatus] = useState<'idle' | 'uploading' | 'confirming' | 'done'>('idle');

  const [slotState, slotAction, isSlotPending] = useActionState(createUploadSlotAction, initialSlotState);
  const [confirmState, confirmAction, isConfirmPending] = useActionState(confirmUploadAction, initialConfirmState);

  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();


  // Client-side pre-validation before submitting to the Server Action.
  function validateFile(f: File): string | null {
    if (f.size > MAX_FILE_BYTES) {
      return `File is too large (${humanFileSize(f.size)}). Maximum is ${humanFileSize(MAX_FILE_BYTES)}.`;
    }
    if (!ALLOWED_MIME_TYPES.includes(f.type as never)) {
      return 'This file type is not allowed. Supported: PDF, Word, Excel, PowerPoint, and images.';
    }
    return null;
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0] ?? null;
    setFile(f);
    setClientError(f ? validateFile(f) : null);
  }

  // Stage 1: after the slot is issued, PUT the file bytes to storage.
  useEffect(() => {
    if (!slotState.ok) return;
    if (!slotState.data.documentId || !file) return;
    if (status !== 'idle') return;

    setStatus('uploading');

    (async () => {
      try {
        const res = await fetch(slotState.data.uploadUrl, {
          method: 'PUT',
          body: file,
          headers: { 'Content-Type': file.type, 'x-upsert': 'false' },
        });
        if (!res.ok) throw new Error(`Upload failed with ${res.status}`);

        setStatus('confirming');

        const fd = new FormData();
        fd.set('documentId', slotState.data.documentId);
        startTransition(() => confirmAction(fd));
      } catch (err) {
        console.error('[upload] PUT failed', err);
        await rollbackUploadAction(slotState.data.documentId);
        setClientError('Upload failed. Please try again.');
        setStatus('idle');
      }
    })();
  }, [slotState, file, status, confirmAction]);

  // Stage 3: after confirmation, close the modal.
  useEffect(() => {
    if (confirmState.ok && confirmState.data.documentId) {
      setStatus('done');
      router.refresh();
      setTimeout(onClose, 500);
    }
  }, [confirmState, onClose]);

  const busy = isSlotPending || status === 'uploading' || status === 'confirming' || isConfirmPending;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <div className="w-full max-w-md rounded-lg bg-white p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Upload file</h2>
          <button onClick={onClose} disabled={busy} className="text-slate-400 hover:text-slate-700">×</button>
        </div>

        <form ref={formRef} action={slotAction} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-slate-700">File</label>
            <input
              type="file"
              onChange={handleFileChange}
              required
              className="mt-1 block w-full text-sm text-slate-600"
            />
            {file && (
              <input type="hidden" name="filename" value={file.name} />
            )}
            {file && (
              <input type="hidden" name="mimeType" value={file.type} />
            )}
            {file && (
              <input type="hidden" name="sizeBytes" value={file.size} />
            )}
          </div>

          <div>
            <label htmlFor="title" className="block text-sm font-medium text-slate-700">Title</label>
            <input
              id="title"
              name="title"
              required
              maxLength={200}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="description" className="block text-sm font-medium text-slate-700">Description (optional)</label>
            <textarea
              id="description"
              name="description"
              rows={3}
              maxLength={2000}
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700">Visibility</label>
            <select
              name="visibility"
              defaultValue="org"
              className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
            >
              <option value="org">Everyone in organization</option>
              <option value="restricted">Restricted (choose users/roles)</option>
            </select>
            <p className="mt-1 text-xs text-slate-500">
              Restricted documents require at least one user or role grant. You can edit grants after upload.
            </p>
          </div>

          {(clientError || !slotState.ok) && (
            <p className="text-sm text-red-600">
              {clientError ?? (slotState.ok ? '' : slotState.error)}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button type="button" onClick={onClose} disabled={busy} className="rounded-md px-3 py-2 text-sm text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy || !file || !!clientError}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {status === 'uploading' && 'Uploading…'}
              {status === 'confirming' && 'Finalizing…'}
              {status === 'done' && 'Done'}
              {status === 'idle' && (isSlotPending ? 'Preparing…' : 'Upload')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}