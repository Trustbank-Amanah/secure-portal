// app/(portal)/activities/loading.tsx
export default function ActivitiesLoading() {
  return (
    <div className="space-y-6">
      <div className="h-10 w-40 animate-pulse rounded bg-slate-100" />
      <div className="flex gap-3">
        <div className="h-9 w-28 animate-pulse rounded bg-slate-100" />
        <div className="h-9 w-36 animate-pulse rounded bg-slate-100" />
        <div className="h-9 w-32 animate-pulse rounded bg-slate-100" />
      </div>
      <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
    </div>
  );
}