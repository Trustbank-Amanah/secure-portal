// app/(portal)/activities/page.tsx
import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';
import { listActivities, listActivityActors } from '@/lib/activities/queries';
import { ActivitiesList } from './activities-list';

export const metadata = { title: 'Activities' };

async function ActivitiesData() {
  const user = await requireUser();

  const [items, actors] = await Promise.all([
    listActivities(null, 30),
    listActivityActors(),
  ]);

  const cursor = items.length > 0 ? items[items.length - 1].createdAt : null;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Activities</h1>
        <p className="mt-1 text-sm text-slate-500">
          Everything that&apos;s happened across your tasks and files.
        </p>
      </div>

      <ActivitiesList
        initialItems={items}
        initialCursor={cursor}
        actors={actors}
        currentUserId={user.id}
      />
    </div>
  );
}

export default function ActivitiesPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-4">
          <div className="h-10 w-40 animate-pulse rounded bg-slate-100" />
          <div className="h-96 animate-pulse rounded-lg border border-slate-200 bg-white" />
        </div>
      }
    >
      <ActivitiesData />
    </Suspense>
  );
}