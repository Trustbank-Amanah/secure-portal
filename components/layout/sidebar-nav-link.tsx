// components/layout/sidebar-nav-link.tsx
'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

interface Props {
  href: string;
  children: ReactNode;
  badge?: ReactNode;
}

export function SidebarNavLink({ href, children, badge }: Props) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      className={`flex items-center justify-between rounded-md px-3 py-2 transition-colors ${
        active
          ? 'bg-indigo-600 text-white font-medium'
          : 'text-indigo-100 hover:bg-indigo-900/50 hover:text-white'
      }`}
    >
      <span>{children}</span>
      {badge}
    </Link>
  );
}