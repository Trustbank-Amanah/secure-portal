import { Suspense } from 'react';
import { requireUser } from '@/lib/auth/session';

export const metadata = { title: 'Profile' };

async function ProfileContent() {
  const user = await requireUser();
  return (
    <div>
      <h1 className="text-2xl font-semibold text-slate-900">Profile</h1>
      <dl className="mt-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <Field label="Name" value={user.profile.full_name ?? '—'} />
        <Field label="Email" value={user.email} />
        <Field label="Role" value={user.role.name} />
      </dl>
    </div>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-200 bg-white p-4">
      <dt className="text-xs uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-1 text-slate-900">{value}</dd>
    </div>
  );
}

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-slate-500">Loading…</p>}>
      <ProfileContent />
    </Suspense>
  );
}