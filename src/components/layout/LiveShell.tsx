'use client';

import { useCallback, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { normalizeTag } from '@/lib/tags';
import {
  Building2,
  Calendar,
  Handshake,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  Users,
  User,
  Settings,
  PanelRightOpen,
  PanelRightClose,
} from 'lucide-react';
import type { LiveViewer } from '@/lib/auth/viewer';
import { MobileNavigation } from './MobileNavigation';
import { MobileBottomNav } from './MobileBottomNav';
import { MediaImage } from '@/components/ui/MediaImage';
import { ContextInspector } from './ContextInspector';

const navigation = [
  { label: 'Community Feed', href: '/feed', icon: Home },
  { label: 'Events', href: '/events', icon: Calendar },
  { label: 'Partners & Promoters', href: '/partners', icon: Handshake },
  { label: 'Organizations', href: '/organizations', icon: Building2 },
  { label: 'Connections', href: '/connections', icon: Users },
  { label: 'Profile', href: '/profile', icon: User },
];

function LiveSidebar({ viewer, onNavigate }: { viewer?: LiveViewer | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = (href: string) =>
    pathname === href ||
    (href === '/feed' && pathname.startsWith('/posts/')) ||
    (href === '/events' && (pathname.startsWith('/events/') || pathname.startsWith('/journals/'))) ||
    (href === '/partners' && pathname.startsWith('/partners')) ||
    (href === '/organizations' && pathname.startsWith('/org/')) ||
    (href === '/profile' && pathname.startsWith('/profile/'));

  return (
    <aside className="w-64 bg-[#FAFBF8] border-r border-[rgba(4,57,39,0.12)] flex flex-col sticky top-0 h-dvh">
      <Link
        href="/"
        onClick={onNavigate}
        className="flex h-16 flex-col justify-center gap-0.5 border-b border-[rgba(4,57,39,0.12)] px-4"
      >
        <Image
          src="/images/landing/organice-wordmark.png"
          alt="OrgaNice"
          width={692}
          height={154}
          priority
          className="h-7 w-auto max-w-full object-contain object-left"
        />
        <span className="text-[10px] font-medium leading-tight tracking-tight text-[#4B5E54] whitespace-nowrap">
          Collaboration &amp; Organization Platform
        </span>
      </Link>
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navigation.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active(href) ? 'page' : undefined}
            className={`btn-tactile flex min-h-11 items-center justify-between rounded-xl px-3 py-2 text-sm ${
              active(href)
                ? 'bg-[#EBF0EC] font-semibold text-[#043927] border-l-[3px] border-l-[#043927] border border-[rgba(4,57,39,0.14)]'
                : 'font-medium text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </span>
          </Link>
        ))}
        <div className="pt-3 border-t border-[rgba(4,57,39,0.12)] space-y-1">
          <Link
            href="/dashboard/org"
            onClick={onNavigate}
            aria-current={pathname === '/dashboard/org' ? 'page' : undefined}
            className={`btn-tactile flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${
              pathname === '/dashboard/org'
                ? 'bg-[#EBF0EC] font-semibold text-[#043927]'
                : 'font-medium text-[#4B5E54] hover:bg-[#EBF0EC]/60'
            }`}
          >
            <LayoutDashboard className="size-4" aria-hidden="true" />
            Organization Workspace
          </Link>
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={pathname === '/settings' ? 'page' : undefined}
            className={`btn-tactile flex min-h-11 items-center gap-2.5 rounded-xl px-3 py-2 text-sm ${
              pathname === '/settings'
                ? 'bg-[#EBF0EC] font-semibold text-[#043927]'
                : 'font-medium text-[#4B5E54] hover:bg-[#EBF0EC]/60'
            }`}
          >
            <Settings className="size-4" aria-hidden="true" />
            Settings
          </Link>
        </div>
      </nav>
      <div className="m-3 min-w-0 overflow-hidden rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-4 text-xs text-[#0C1712]">
        <p className="font-bold text-[#043927] break-words [overflow-wrap:anywhere]">
          {viewer ? viewer.name : 'Connect your workspace'}
        </p>
        <p className="mt-1 text-xs text-[#4B5E54]">
          {viewer?.role
            ? `Account role: ${viewer.role.replaceAll('_', ' ')}`
            : 'Create an organization, invite promoters, and recruit event committees.'}
        </p>
        <Link
          href={viewer ? '/account' : '/login'}
          onClick={onNavigate}
          className="mt-2 inline-flex min-h-11 items-center font-semibold text-[#043927] underline"
        >
          {viewer ? 'Manage workspace' : 'Sign in or register'}
        </Link>
      </div>
    </aside>
  );
}

export function LiveShell({ viewer, children }: { viewer: LiveViewer | null; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const feed = pathname === '/feed';
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const close = useCallback(() => setMenuPath(null), []);
  const open = menuPath === pathname;

  return (
    <div className={feed ? 'flex min-h-screen flex-1 flex-col lg:flex-none lg:h-dvh lg:min-h-0 lg:overflow-hidden bg-[#F5F6F1]' : 'contents'}>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div className="flex flex-1 min-w-0 min-h-0 bg-[#F5F6F1]">
        <div className="hidden md:flex shrink-0 min-h-0">
          <LiveSidebar viewer={viewer} />
        </div>
        <MobileNavigation open={open} onClose={close}>
          <LiveSidebar viewer={viewer} onNavigate={close} />
        </MobileNavigation>
        <div className="flex min-w-0 min-h-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-[rgba(4,57,39,0.12)] bg-[#FAFBF8]/95 backdrop-blur-md px-4 sm:px-6">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => setMenuPath(pathname)}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#0C1712] hover:bg-[#EBF0EC] md:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <form
              action="/events"
              role="search"
              onSubmit={(event) => {
                const query = String(new FormData(event.currentTarget).get('q') || '').trim();
                if (query.startsWith('#')) {
                  event.preventDefault();
                  router.push(`/feed?tag=${encodeURIComponent(normalizeTag(query))}`);
                }
              }}
              className="flex min-w-0 flex-1 max-w-xl items-center rounded-xl border border-[rgba(4,57,39,0.16)] bg-white px-3 focus-within:border-[#043927] focus-within:ring-2 focus-within:ring-[#043927] focus-within:ring-offset-1"
            >
              <Search className="size-4 shrink-0 text-[#4B5E54]" aria-hidden="true" />
              <input
                type="search"
                name="q"
                aria-label="Search events or hashtag topics"
                placeholder="Search events, organizations, promoters, or #topics..."
                maxLength={100}
                className="min-h-11 min-w-0 flex-1 bg-transparent px-2 text-sm text-[#0C1712] placeholder-[#4B5E54] focus-visible:outline-none"
              />
              <button type="submit" className="min-h-11 px-3 text-xs font-semibold text-[#043927]">
                Search
              </button>
            </form>
            {!feed && (
              <button
                type="button"
                onClick={() => setInspectorOpen((prev) => !prev)}
                aria-pressed={inspectorOpen}
                className={`btn-tactile hidden min-h-11 lg:inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${
                  inspectorOpen
                    ? 'bg-[#043927] text-white border-[#043927]'
                    : 'bg-white text-[#0C1712] border-[rgba(4,57,39,0.16)] hover:bg-[#EBF0EC]'
                }`}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="size-4" aria-hidden="true" />
                ) : (
                  <PanelRightOpen className="size-4 text-[#059669]" aria-hidden="true" />
                )}
                <span>Inspector</span>
              </button>
            )}
            <Link
              href="/events/new"
              className="btn-tactile hidden min-h-11 items-center rounded-full bg-[#043927] hover:bg-[#064E3B] px-4 text-xs font-semibold text-white sm:inline-flex"
            >
              Publish event
            </Link>
            {viewer ? (
              <Link
                href="/account"
                aria-label={`Your account, ${viewer.name}`}
                className="flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full"
              >
                <MediaImage
                  src={viewer.avatar || undefined}
                  alt=""
                  width={36}
                  height={36}
                  className="size-9 rounded-full border border-[rgba(4,57,39,0.14)] object-cover"
                />
              </Link>
            ) : (
              <Link href="/login" className="inline-flex min-h-11 shrink-0 items-center px-2 text-sm font-semibold text-[#043927]">
                Sign in
              </Link>
            )}
          </header>
          <div className="flex-1 flex min-w-0 min-h-0">
            <main
              id="main-content"
              tabIndex={-1}
              className={`min-w-0 min-h-0 flex-1 bg-[#F5F6F1] ${
                feed ? 'pb-20 lg:pb-0 lg:overflow-hidden' : 'pb-20 md:pb-0'
              }`}
            >
              {children}
            </main>
            {!feed && inspectorOpen && (
              <aside className="hidden lg:block w-80 shrink-0 border-l border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] sticky top-16 h-[calc(100dvh-4rem)] min-h-0">
                <ContextInspector mode="ranking" onClose={() => setInspectorOpen(false)} />
              </aside>
            )}
          </div>
        </div>
        <MobileBottomNav profileHref={viewer ? `/profile/${viewer.id}` : '/profile'} />
      </div>
    </div>
  );
}
