'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { normalizeTag } from '@/lib/tags';
import {
  Building2,
  Calendar,
  Home,
  Menu,
  Search,
  Users,
  User,
  Heart,
  Settings,
  Wallet,
  BadgeCheck,
  PanelRightOpen,
  PanelRightClose,
} from 'lucide-react';
import type { LiveViewer } from '@/lib/auth/viewer';
import { MobileNavigation } from './MobileNavigation';
import { MediaImage } from '@/components/ui/MediaImage';
import { ContextInspector, type ContextInspectorMode } from './ContextInspector';

const navigation = [
  { label: 'Campus Stream', href: '/feed', icon: Home },
  { label: 'Events & Quests', href: '/events', icon: Calendar },
  { label: 'Verified Orgs', href: '/organizations', icon: Building2 },
  { label: 'Treasury Ledger', href: '/dashboard/finance', icon: Wallet },
  { label: 'Fundraising', href: '/fundraising', icon: Heart },
  { label: 'Connections', href: '/connections', icon: Users },
  { label: 'Profile', href: '/profile', icon: User },
];

function LiveSidebar({ viewer, onNavigate }: { viewer?: LiveViewer | null; onNavigate?: () => void }) {
  const pathname = usePathname();
  const active = (href: string) =>
    pathname === href ||
    (href === '/events' && pathname.startsWith('/events/')) ||
    (href === '/organizations' && (pathname.startsWith('/org/') || pathname === '/dashboard/org')) ||
    (href === '/fundraising' && pathname.startsWith('/fundraising')) ||
    (href === '/profile' && pathname.startsWith('/profile/'));

  return (
    <aside className="w-64 bg-[#FAFBF8] border-r border-[rgba(4,57,39,0.12)] flex flex-col sticky top-0 h-screen lg:h-full">
      <Link
        href="/events"
        onClick={onNavigate}
        className="flex h-16 items-center gap-2.5 border-b border-[rgba(4,57,39,0.12)] px-5 text-base font-bold tracking-tight text-[#0C1712]"
      >
        <span className="flex size-8 items-center justify-center rounded-xl bg-[#043927] text-white text-sm font-bold">
          O
        </span>
        <span>
          OrgaNice
          <span className="block font-mono text-[10px] font-normal uppercase tracking-wider text-[#4B5E54]">
            Live Workspace
          </span>
        </span>
      </Link>
      <nav aria-label="Primary navigation" className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {navigation.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            onClick={onNavigate}
            aria-current={active(href) ? 'page' : undefined}
            className={`btn-tactile flex min-h-10 items-center justify-between rounded-xl px-3 py-2 text-xs font-semibold ${
              active(href)
                ? 'bg-[#EBF0EC] text-[#043927] border border-[rgba(4,57,39,0.12)]'
                : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60 hover:text-[#0C1712] border border-transparent'
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              {label}
            </span>
            {active(href) && <span className="h-1.5 w-1.5 rounded-full bg-[#059669]" />}
          </Link>
        ))}
        <div className="pt-3 border-t border-[rgba(4,57,39,0.12)] space-y-1">
          <Link
            href="/verification"
            onClick={onNavigate}
            aria-current={pathname === '/verification' ? 'page' : undefined}
            className={`btn-tactile flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              pathname === '/verification'
                ? 'bg-[#EBF0EC] text-[#043927]'
                : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60'
            }`}
          >
            <BadgeCheck className="size-4" aria-hidden="true" />
            Verification Center
          </Link>
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={pathname === '/settings' ? 'page' : undefined}
            className={`btn-tactile flex min-h-10 items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold ${
              pathname === '/settings'
                ? 'bg-[#EBF0EC] text-[#043927]'
                : 'text-[#4B5E54] hover:bg-[#EBF0EC]/60'
            }`}
          >
            <Settings className="size-4" aria-hidden="true" />
            Settings
          </Link>
        </div>
      </nav>
      <div className="m-3 rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-4 text-xs text-[#0C1712]">
        <p className="font-bold text-[#043927]">
          {viewer ? viewer.name : 'Build your community'}
        </p>
        <p className="mt-1 text-[11px] text-[#4B5E54]">
          {viewer?.role
            ? `Active role: ${viewer.role}`
            : 'Create an organization and publish opportunities for your members.'}
        </p>
        <Link
          href="/account"
          onClick={onNavigate}
          className="mt-2.5 inline-flex items-center font-semibold text-[#043927] underline"
        >
          Your workspace →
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
  const inspectorMode: ContextInspectorMode =
    pathname.startsWith('/dashboard/finance') || pathname.startsWith('/fundraising')
      ? 'governance'
      : 'ranking';

  return (
    <div className={feed ? 'flex min-h-screen flex-1 flex-col lg:h-dvh lg:min-h-0 lg:overflow-hidden bg-[#F5F6F1]' : 'contents'}>
      <a href="#main-content" className="skip-link">Skip to content</a>
      <p role="note" className="border-b border-[rgba(4,57,39,0.12)] bg-[#EBF0EC] px-4 py-2 text-xs text-[#043927]">
        Live workspace · Feed, connections, organizations, profiles, customization, events and journals are connected.
      </p>
      <div className="flex flex-1 min-w-0 min-h-0 bg-[#F5F6F1]">
        <div className="hidden md:flex shrink-0 min-h-0"><LiveSidebar viewer={viewer} /></div>
        <MobileNavigation open={open} onClose={close}><LiveSidebar viewer={viewer} onNavigate={close} /></MobileNavigation>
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
              <Menu className="size-5" />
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
              className="flex min-w-0 flex-1 max-w-xl items-center rounded-xl border border-[rgba(4,57,39,0.12)] bg-white px-3"
            >
              <Search className="size-4 shrink-0 text-[#4B5E54]" aria-hidden="true" />
              <input
                type="search"
                name="q"
                aria-label="Search events or hashtag topics"
                placeholder="Search events, verified orgs, or #topics... ⌘K"
                maxLength={100}
                className="min-h-10 min-w-0 flex-1 bg-transparent px-2 text-xs text-[#0C1712] placeholder-[#4B5E54] outline-none"
              />
              <button type="submit" className="min-h-10 px-2 text-xs font-semibold text-[#043927]">Search</button>
            </form>
            <button
              type="button"
              onClick={() => setInspectorOpen((prev) => !prev)}
              aria-pressed={inspectorOpen}
              className={`btn-tactile hidden lg:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                inspectorOpen
                  ? 'bg-[#043927] text-white border-[#043927]'
                  : 'bg-white text-[#0C1712] border-[rgba(4,57,39,0.12)] hover:bg-[#EBF0EC]'
              }`}
            >
              {inspectorOpen ? <PanelRightClose className="size-3.5" /> : <PanelRightOpen className="size-3.5 text-[#059669]" />}
              <span>Inspector</span>
            </button>
            <Link
              href="/events/new"
              className="btn-tactile hidden min-h-10 items-center rounded-full bg-[#043927] hover:bg-[#064E3B] px-4 text-xs font-semibold text-white sm:inline-flex"
            >
              Create +
            </Link>
            {viewer ? (
              <Link href="/account" aria-label={`Your account, ${viewer.name}`} className="flex min-h-10 min-w-10 shrink-0 items-center justify-center">
                <MediaImage src={viewer.avatar || undefined} alt="" className="size-9 rounded-full border border-[rgba(4,57,39,0.12)] object-cover" />
              </Link>
            ) : (
              <Link href="/login" className="inline-flex min-h-10 shrink-0 items-center text-xs font-semibold text-[#043927]">Sign in</Link>
            )}
          </header>
          <div className="flex-1 flex min-w-0 min-h-0">
            <main id="main-content" tabIndex={-1} className={`min-w-0 min-h-0 flex-1 bg-[#F5F6F1] ${feed ? 'lg:overflow-hidden' : ''}`}>{children}</main>
            {inspectorOpen && (
              <aside className="hidden lg:block w-80 shrink-0 border-l border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] min-h-0">
                <ContextInspector mode={inspectorMode} onClose={() => setInspectorOpen(false)} />
              </aside>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
