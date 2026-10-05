// app/(portal)/dashboard/loading.tsx
export default function DashboardLoading() {
  return (
    <div className="space-y-6">
      <div className="h-14 animate-pulse rounded bg-slate-100" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div
            key={i}
            className="h-24 animate-pulse rounded-lg border border-slate-200 bg-white"
          />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-slate-50/50 lg:col-span-3" />
        <div className="h-80 animate-pulse rounded-lg border border-slate-200 bg-white lg:col-span-2" />
      </div>
      <div className="h-56 animate-pulse rounded-lg border border-slate-200 bg-slate-50/50" />
    </div>
  );
}