// components/files/empty-state.tsx
export function FilesEmptyState() {
  return (
    <div className="rounded-md border border-dashed border-slate-200 px-6 py-16 text-center">
      <p className="text-sm font-medium text-slate-900">No files yet</p>
      <p className="mt-1 text-sm text-slate-500">
        Uploaded documents will appear here.
      </p>
    </div>
  );
}