// app/(portal)/dashboard/page.tsx
import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';
import { SummaryCards, SummaryCardsSkeleton } from './summary-cards';
import { TasksAttention, TasksAttentionSkeleton } from './tasks-attention';
import { RecentActivity, RecentActivitySkeleton } from './recent-activity';
import { RecentFiles, RecentFilesSkeleton } from './recent-files';

export const metadata = { title: 'Dashboard' };

async function Greeting() {
  const user = await requireUser();
  const firstName = (user.profile.full_name ?? user.email).split(/[ @]/)[0];
  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900">Welcome back, {firstName}</h1>
      <p className="mt-1 text-sm text-slate-500">
        Here's an overview of your tasks, files and notifications.
      </p>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <Suspense fallback={<div className="h-14" />}>
        <Greeting />
      </Suspense>

      <Suspense fallback={<SummaryCardsSkeleton />}>
        <SummaryCards />
      </Suspense>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <Suspense fallback={<TasksAttentionSkeleton />}>
            <TasksAttention />
          </Suspense>
        </div>
        <div className="lg:col-span-2">
          <Suspense fallback={<RecentActivitySkeleton />}>
            <RecentActivity />
          </Suspense>
        </div>
      </div>

      <Suspense fallback={<RecentFilesSkeleton />}>
        <RecentFiles />
      </Suspense>
    </div>
  );
}