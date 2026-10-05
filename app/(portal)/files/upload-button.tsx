// app/(portal)/files/upload-button.tsx
'use client';

import { useState } from 'react';
import { UploadModal } from './upload-modal';

export function UploadButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
      >
        Upload file
      </button>
      {open && <UploadModal onClose={() => setOpen(false)} />}
    </>
  );
}