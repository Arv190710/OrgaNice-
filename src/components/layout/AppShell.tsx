'use client';

import React from 'react';
import { usePathname } from 'next/navigation';
import { LiveShell } from './LiveShell';
import type { LiveViewer } from '@/lib/auth/viewer';

export function AppShell({
  children,
  liveViewer = null,
}: {
  children: React.ReactNode;
  liveViewer?: LiveViewer | null;
}) {
  const pathname = usePathname();

  if (pathname === '/' || pathname === '/login' || pathname === '/register' || pathname === '/account') {
    return (
      <>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <main id="main-content" tabIndex={-1} className="flex-1 flex flex-col min-w-0 bg-[#F5F6F1]">
          {children}
        </main>
      </>
    );
  }

  return <LiveShell viewer={liveViewer}>{children}</LiveShell>;
}
