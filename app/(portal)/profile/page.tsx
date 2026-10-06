// app/(portal)/profile/page.tsx
import { requireUser } from '@/lib/auth/session';

export const metadata = { title: 'Profile' };

const ROLE_BANNER: Record<string, string> = {
  admin: 'bg-indigo-950',
  rvc: 'bg-emerald-900',
  directie: 'bg-amber-900',
  ca: 'bg-rose-900',
};

export default async function ProfilePage() {
  const user = await requireUser();
  const bannerClass = ROLE_BANNER[user.role.key] ?? 'bg-indigo-950';

  return (
    <div className="space-y-0">
      <div className={`-mx-6 -mt-8 mb-6 ${bannerClass} px-6 py-10`}>
        <p className="text-xs font-medium uppercase tracking-wider text-white/60">
          Profile
        </p>
        <h1 className="mt-1 text-2xl font-semibold text-white">
          {user.profile.full_name ?? user.email}
        </h1>
        <p className="mt-1 text-sm text-white/70 capitalize">{user.role.name}</p>
      </div>

      <div className="space-y-4">
        <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Name" value={user.profile.full_name ?? '—'} />
          <Field label="Email" value={user.email} />
          <Field label="Role" value={user.role.name} />
          <Field
            label="Default organization"
            value={user.membership.organization_id.slice(0, 8) + '…'}
          />
        </dl>
      </div>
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