// app/(portal)/layout.tsx
import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { logoutAction } from '@/app/(auth)/login/actions';
import { countUnread } from '@/lib/notifications/queries';
import { SidebarRedDot } from '@/components/notifications/sidebar-red-dot';

async function UserInfo() {
  const user = await requireUser();
  return (
    <>
      <p className="text-xs text-slate-500 truncate">
        {user.profile.full_name ?? user.email}
      </p>
      <p className="text-xs text-slate-400 capitalize">{user.role.name}</p>
    </>
  );
}

async function AdminLink() {
  const user = await requireUser();
  if (user.role.key !== 'admin') return null;
  return <NavLink href="/admin">Admin</NavLink>;
}

async function NotificationsNavLink({ currentUserId }: { currentUserId: string }) {
  const unread = await countUnread();
  return (
    <Link
      href="/notifications"
      className="flex items-center justify-between rounded-md px-3 py-2 text-slate-700 hover:bg-slate-100"
    >
      <span>Notifications</span>
      <SidebarRedDot currentUserId={currentUserId} initialUnread={unread} />
    </Link>
  );
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden md:flex w-60 flex-col border-r border-slate-200 bg-white">
        <div className="px-5 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2 mb-3">
            <Image
              src="/wa_logo.png"
              alt="Boardview"
              width={32}
              height={32}
              priority
              className="h-8 w-8 object-contain"
            />
            <p className="text-sm font-semibold text-slate-900">Boardview</p>
          </div>
          <Suspense fallback={<p className="text-xs text-slate-400">Loading…</p>}>
            <UserInfo />
          </Suspense>
        </div>

        <nav className="flex-1 px-2 py-3 space-y-1 text-sm">
          <NavLink href="/dashboard">Dashboard</NavLink>
          <NavLink href="/tasks">Tasks</NavLink>
          <NavLink href="/files">Files</NavLink>
          <Suspense fallback={<NavLink href="/notifications">Notifications</NavLink>}>
            <NotificationsNavLink currentUserId={user.id} />
          </Suspense>
          <NavLink href="/activities">Activities</NavLink>
        </nav>

        <div className="px-2 py-3 border-t border-slate-200 space-y-1 text-sm">
          <NavLink href="/profile">Profile</NavLink>
          <Suspense fallback={null}>
            <AdminLink />
          </Suspense>
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full text-left rounded-md px-3 py-2 text-slate-600 hover:bg-slate-100"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3">
          <div className="flex items-center gap-2">
            <Image
              src="/wa_logo.png"
              alt="Boardview"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
            <span className="text-sm font-semibold">Boardview</span>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-sm text-slate-600">
              Sign out
            </button>
          </form>
        </header>

        <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
      </main>
    </div>
  );
}

function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className="block rounded-md px-3 py-2 text-slate-700 hover:bg-slate-100">
      {children}
    </Link>
  );
}