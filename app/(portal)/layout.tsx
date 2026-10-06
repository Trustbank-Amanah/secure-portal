// app/(portal)/layout.tsx
import { Suspense } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { requireUser } from '@/lib/auth/session';
import { logoutAction } from '@/app/(auth)/login/actions';
import { countUnread } from '@/lib/notifications/queries';
import { SidebarRedDot } from '@/components/notifications/sidebar-red-dot';
import { SidebarNavLink } from '@/components/layout/sidebar-nav-link';

async function UserInfo() {
  const user = await requireUser();

  const initials = (user.profile.full_name ?? user.email)
    .split(/[\s@.]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? '')
    .join('');

  const roleColor: Record<string, string> = {
    admin: 'bg-indigo-700',
    rvc: 'bg-emerald-700',
    directie: 'bg-amber-700',
    ca: 'bg-rose-700',
  };
  const avatarBg = roleColor[user.role.key] ?? 'bg-indigo-700';

  return (
    <div className="flex items-center gap-3">
      <span
        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold text-white ${avatarBg}`}
      >
        {initials}
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-white truncate">
          {user.profile.full_name ?? user.email}
        </p>
        <p className="text-xs text-indigo-200">{user.role.name}</p>
      </div>
    </div>
  );
}

async function AdminLink() {
  const user = await requireUser();
  if (user.role.key !== 'admin') return null;
  return <SidebarNavLink href="/admin">Admin</SidebarNavLink>;
}

async function NotificationsNavLink({ currentUserId }: { currentUserId: string }) {
  const unread = await countUnread();
  return (
    <SidebarNavLink href="/notifications" badge={<SidebarRedDot currentUserId={currentUserId} initialUnread={unread} />}>
      Notifications
    </SidebarNavLink>
  );
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();

  return (
    <div className="min-h-screen flex bg-slate-50">
      <aside className="hidden md:flex w-64 flex-col bg-indigo-950">
        {/* Brand + user block */}
        <div className="px-5 py-5 border-b border-indigo-900/60">
          <Link href="/dashboard" className="flex items-center gap-2 mb-5">
            <Image
              src="/wa_logo.png"
              alt="Boardview"
              width={28}
              height={28}
              priority
              className="h-7 w-7 object-contain"
            />
            <span className="text-sm font-semibold text-white tracking-tight">Boardview</span>
          </Link>
          <Suspense fallback={<div className="h-9" />}>
            <UserInfo />
          </Suspense>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 text-sm">
          <SidebarNavLink href="/dashboard">Dashboard</SidebarNavLink>
          <SidebarNavLink href="/tasks">Tasks</SidebarNavLink>
          <SidebarNavLink href="/files">Files</SidebarNavLink>
          <Suspense fallback={<SidebarNavLink href="/notifications">Notifications</SidebarNavLink>}>
            <NotificationsNavLink currentUserId={user.id} />
          </Suspense>
          <SidebarNavLink href="/activities">Activities</SidebarNavLink>
        </nav>

        <div className="px-3 py-4 border-t border-indigo-900/60 space-y-1 text-sm">
          <SidebarNavLink href="/profile">Profile</SidebarNavLink>
          <Suspense fallback={null}>
            <AdminLink />
          </Suspense>
          <form action={logoutAction}>
            <button
              type="submit"
              className="w-full text-left rounded-md px-3 py-2 text-indigo-200 hover:bg-indigo-900/40 hover:text-white transition-colors"
            >
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <main className="flex-1 min-w-0">
        <header className="md:hidden flex items-center justify-between bg-indigo-950 px-4 py-3">
          <div className="flex items-center gap-2">
            <Image
              src="/wa_logo.png"
              alt="Boardview"
              width={24}
              height={24}
              className="h-6 w-6 object-contain"
            />
            <span className="text-sm font-semibold text-white">Boardview</span>
          </div>
          <form action={logoutAction}>
            <button type="submit" className="text-sm text-indigo-200 hover:text-white">
              Sign out
            </button>
          </form>
        </header>

        <div className="mx-auto max-w-6xl px-6 py-8">{children}</div>
      </main>
    </div>
  );
}