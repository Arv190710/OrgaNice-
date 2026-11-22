'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';
import { Header } from './Header';
import { Sidebar } from './Sidebar';
import { PersonaSwitcher } from './PersonaSwitcher';
import { MobileNavigation } from './MobileNavigation';
import { ContextInspector, type ContextInspectorMode } from './ContextInspector';
import { CopilotDrawer } from '@/components/ai/CopilotDrawer';
import { useOrganiceStore } from '@/lib/store';
import Link from 'next/link';
import { getDataMode } from '@/lib/auth/config';
import { restoreDemo } from '@/lib/demo-persistence';
import { DemoRecovery } from './DemoRecovery';
import { LiveShell } from './LiveShell';
import type { LiveViewer } from '@/lib/auth/viewer';

function ScopedPersonaSwitcher() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isDemoRoute = pathname === '/launch' || pathname === '/preview';
  const isDemoQuery = searchParams.get('demo') === 'true';
  return isDemoRoute || isDemoQuery ? <PersonaSwitcher /> : null;
}

export function AppShell({ children, liveViewer=null }: { children: React.ReactNode; liveViewer?: LiveViewer|null }) {
  const pathname = usePathname();
  const [mobileMenuPath, setMobileMenuPath] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const mobileMenuOpen = mobileMenuPath === pathname;
  const liveMode = getDataMode() === 'live';
  const demoReady = useOrganiceStore((state) => state._hasHydrated);
  const toggleCopilot = useOrganiceStore((state) => state.toggleCopilot);
  const [recoveryMessage, setRecoveryMessage] = useState<string | null>(null);
  const closeMobileMenu = useCallback(() => setMobileMenuPath(null), []);

  useEffect(() => {
    if (liveMode) return;
    let active = true;
    void restoreDemo().then((result) => { if (active && !result.success) setRecoveryMessage(result.message); });
    return () => { active = false; };
  }, [liveMode]);

  const fullWidth = ['/', '/login', '/register', '/onboarding', '/launch', '/preview'].includes(pathname);
  const inspectorMode: ContextInspectorMode =
    pathname.startsWith('/dashboard/finance') || pathname.startsWith('/fundraising')
      ? 'governance'
      : 'ranking';

  if (liveMode) {
    const accountRoute = ['/login', '/register', '/account'].includes(pathname);
    if (!accountRoute) {
      const eventRoute=pathname==='/feed'||pathname.startsWith('/posts/')||pathname==='/events'||pathname.startsWith('/events/')||pathname.startsWith('/journals/')||pathname==='/settings'||pathname==='/onboarding'||pathname==='/profile'||pathname.startsWith('/profile/')||pathname==='/organizations'||pathname.startsWith('/org/')||pathname==='/dashboard/org'||pathname==='/dashboard/finance'||pathname==='/fundraising'||pathname.startsWith('/fundraising/')||pathname==='/connections';
      return <LiveShell viewer={liveViewer}>{eventRoute?children:<div className="mx-auto max-w-xl px-6 py-16 space-y-4"><h1 className="text-2xl font-bold text-[#0C1712]">Your community workspace is being connected</h1><p className="text-sm text-[#4B5E54]">Live events and organization setup are available. This community workspace is still being connected.</p><Link href="/events" className="btn-tactile inline-flex min-h-11 items-center rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white">Browse events</Link></div>}</LiveShell>;
    }
    return <>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <p className="border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] px-4 py-2 text-sm text-[#4B5E54]" role="note">Live account service · Community workspaces are still being connected.</p>
      <main id="main-content" tabIndex={-1} className="flex-1 min-w-0">
        {children}
      </main>
    </>;
  }

  // Recovery owns the page until the saved copy is handled. Other demo actions
  // must not overwrite an unreadable snapshot while its backup is still needed.
  if (recoveryMessage) return <>
    <a href="#main-content" className="skip-link">Skip to content</a>
    <main id="main-content" tabIndex={-1} className="flex-1"><DemoRecovery message={recoveryMessage} /></main>
  </>;

  return (
    <div className={pathname === '/feed' ? 'feed-shell flex min-h-screen flex-1 flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden bg-[#F5F6F1]' : 'contents'}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      {demoReady && <Suspense fallback={null}><ScopedPersonaSwitcher /></Suspense>}
      <p className="px-4 py-2 text-xs text-[#043927] bg-[#EBF0EC] border-b border-[rgba(4,57,39,0.12)]" role="note">Interactive demo · Sample data and changes stay in this browser. Live payments and message delivery are not connected.</p>
      {fullWidth ? (
        <main id="main-content" data-hydrated={demoReady} tabIndex={-1} className="flex-1 flex flex-col bg-[#F5F6F1]">{children}</main>
      ) : (
        <div className="flex-1 flex min-w-0 min-h-0 bg-[#F5F6F1]">
          <div className="desktop-navigation hidden md:flex shrink-0 min-h-0"><Sidebar /></div>
          <MobileNavigation open={mobileMenuOpen} onClose={closeMobileMenu} />
          <div className="flex-1 flex flex-col min-w-0 min-h-0">
            <Header
              mobileMenuOpen={mobileMenuOpen}
              onMobileMenuToggle={() => setMobileMenuPath((value) => value === pathname ? null : pathname)}
              inspectorOpen={inspectorOpen}
              onToggleInspector={() => setInspectorOpen((prev) => !prev)}
            />
            <div className="flex-1 flex min-w-0 min-h-0">
              <main id="main-content" data-hydrated={demoReady} tabIndex={-1} className={`flex-1 bg-[#F5F6F1] min-w-0 min-h-0 ${pathname === '/feed' ? 'lg:overflow-hidden' : ''}`}>{children}</main>
              {inspectorOpen && (
                <aside className="hidden lg:block w-80 shrink-0 border-l border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] min-h-0">
                  <ContextInspector
                    mode={inspectorMode}
                    onOpenCopilot={toggleCopilot}
                    onClose={() => setInspectorOpen(false)}
                  />
                </aside>
              )}
            </div>
          </div>
        </div>
      )}
      {demoReady && <CopilotDrawer />}
    </div>
  );
}
