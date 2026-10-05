// app/(portal)/dashboard/recent-files.tsx
import { FileRow } from '@/components/dashboard/file-row';
import { EmptyState } from '@/components/dashboard/empty-state';
import { getRecentFiles } from '@/lib/dashboard/queries';

export async function RecentFiles() {
  const files = await getRecentFiles(5);

  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-5">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-semibold text-slate-900">Recent files</h2>
        <a href="/files" className="text-xs text-slate-500 hover:text-slate-900">
          View all
        </a>
      </div>

      {files.length === 0 ? (
        <EmptyState
          message="No files yet."
          actionLabel="Upload a file"
          actionHref="/files"
        />
      ) : (
        <div className="space-y-2">
          {files.map((file) => (
            <FileRow key={file.id} file={file} />
          ))}
        </div>
      )}
    </section>
  );
}

export function RecentFilesSkeleton() {
  return (
    <section className="rounded-lg border border-slate-200 bg-slate-50/50 p-5" aria-hidden>
      <div className="mb-3 h-4 w-28 animate-pulse rounded bg-slate-100" />
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className="flex items-center gap-3 rounded-md border border-slate-200 bg-white p-3"
          >
            <div className="h-9 w-9 animate-pulse rounded-md bg-slate-100" />
            <div className="flex-1 space-y-1.5">
              <div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" />
              <div className="h-2.5 w-32 animate-pulse rounded bg-slate-100" />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}