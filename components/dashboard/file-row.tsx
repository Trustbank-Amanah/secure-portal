// components/dashboard/file-row.tsx
import Link from 'next/link';
import { relativeTime } from '@/lib/dashboard/format';
import type { RecentFile } from '@/lib/dashboard/queries';

function fileKind(mime: string): string {
  if (mime === 'application/pdf') return 'PDF';
  if (mime.includes('word')) return 'DOC';
  if (mime.includes('sheet') || mime.includes('excel')) return 'XLS';
  if (mime.includes('presentation') || mime.includes('powerpoint')) return 'PPT';
  if (mime.startsWith('image/')) return 'IMG';
  return 'FILE';
}

export function FileRow({ file }: { file: RecentFile }) {
  return (
    <Link
      href={`/files/${file.id}`}
      className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-3 hover:border-slate-300 transition-colors"
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-semibold tracking-wide text-slate-600">
        {fileKind(file.mimeType)}
      </span>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <p className="truncate text-sm font-medium text-slate-900">{file.title}</p>
          {!file.viewed && (
            <span className="shrink-0 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-white">
              New
            </span>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-slate-500">
          {file.uploaderName} · {relativeTime(file.createdAt)}
        </p>
      </div>
    </Link>
  );
}