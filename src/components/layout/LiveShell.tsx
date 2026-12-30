'use client';

import { useCallback, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { normalizeTag } from '@/lib/tags';
import {
  Activity,
  Bookmark,
  Building2,
  Calendar,
  Compass,
  FileArchive,
  FileText,
  Handshake,
  Home,
  LayoutDashboard,
  Menu,
  Search,
  Shield,
  ShieldCheck,
  Tag,
  UserCheck,
  Users,
  User,
  Settings,
  PanelRightOpen,
  PanelRightClose,
} from 'lucide-react';
import type { LiveViewer } from '@/lib/auth/viewer';
import { MobileNavigation } from './MobileNavigation';
import { MobileBottomNav } from './MobileBottomNav';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';
import { ContextInspector } from './ContextInspector';
import { LanguageToggle } from '@/components/LanguageToggle';
import { useI18n } from '@/lib/i18n';

const navigation: Array<{ label: string; href: string | null; icon: typeof Home }> = [
  { label: 'Home', href: '/feed', icon: Home },
  { label: 'Explore', href: '/topics', icon: Compass },
  { label: 'Events', href: '/events', icon: Calendar },
  { label: 'Organizations', href: '/organizations', icon: Building2 },
  { label: 'Archives', href: '/archives', icon: FileArchive },
  { label: 'Saved', href: '/feed?view=SAVED', icon: Bookmark },
  { label: 'My Activity', href: null, icon: Activity },
  { label: 'Profile', href: '/profile', icon: User },
  { label: 'Connections', href: '/connections', icon: Users },
const navigation: Array<{ labelKey: string; href: string | null; icon: typeof Home; headerStyle?: boolean }> = [
  { labelKey: 'nav.home', href: '/feed', icon: Home },
  { labelKey: 'nav.explore', href: '/topics', icon: Compass },
  { labelKey: 'nav.events', href: '/events', icon: Calendar, headerStyle: true },
  { labelKey: 'nav.organizations', href: '/organizations', icon: Building2 },
  { labelKey: 'nav.saved', href: '/saved', icon: Bookmark },
  { labelKey: 'nav.myActivity', href: null, icon: Activity, headerStyle: true },
  { labelKey: 'nav.profile', href: '/profile', icon: User },
  { labelKey: 'nav.connections', href: '/connections', icon: Users },
];

function LiveSidebar({ viewer, onNavigate }: { viewer?: LiveViewer | null; onNavigate?: () => void }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const active = (href: string) =>
    pathname === href ||
    (href === '/feed' && pathname.startsWith('/posts/')) ||
    (href === '/events' && (pathname.startsWith('/events/') || pathname.startsWith('/journals/'))) ||
    (href === '/partners' && pathname.startsWith('/partners')) ||
    (href === '/organizations' && pathname.startsWith('/org/')) ||
    (href === '/profile' && pathname.startsWith('/profile/'));

  return (
    <aside className="flex h-dvh w-64 sticky top-0 flex-col border-r border-[#DFE7E0] bg-white">
      <Link
        href="/"
        onClick={onNavigate}
        className="flex h-16 shrink-0 items-center border-b border-[#DFE7E0] px-4"
      >
        <Image
          src="/images/landing/organice-wordmark.png"
          alt="OrgaNice"
          width={692}
          height={154}
          priority
          className="h-7 w-auto max-w-full object-contain object-left"
        />
      </Link>

      {viewer && (
        <div className="mx-3 mt-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-2.5">
          <div className="flex items-center gap-2.5">
            <AvatarBadge src={viewer.avatar} name={viewer.name} className="size-8 shrink-0 text-xs" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1">
                <p className="truncate text-xs font-bold text-[#0F1F18]">{viewer.name}</p>
                <PersonalVerifiedBadge verified={viewer.isPersonalVerified} compact />
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                <span className="text-[11px] font-medium text-[#475B50]">{t('nav.generalUser')}</span>
                {viewer.isPromoter && (
                  <span className="inline-flex items-center rounded border border-[#E5D3A3] bg-[#FFFBEB] px-1.5 py-0.5 text-[10px] font-semibold text-[#78350F]">
                    Promoter
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <nav aria-label="Primary navigation" className="scrollbar-none flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {navigation.map(({ label, href, icon: Icon }) =>
          href ? (
            <Link
              key={label}
              href={href}
              onClick={onNavigate}
              aria-current={active(href) ? 'page' : undefined}
              className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center justify-between rounded-xl px-3 text-sm ${
                active(href)
                  ? 'pill-nav-active font-semibold'
                  : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="size-4 shrink-0" aria-hidden="true" />
                {label}
              </span>
            </Link>
          ) : (
            <div
              key={label}
              className={`mt-1 flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} cursor-default select-none items-center justify-between rounded-xl border border-[#CFE0D4] bg-[#EEF5F0] px-3 text-sm font-bold text-[#064E3B]`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
                {label}
              </span>
            </div>
          )
        )}
      <nav aria-label={t('shell.primaryNavAria')} className="scrollbar-none flex-1 space-y-0.5 overflow-y-auto px-3 py-2">
        {navigation.map(({ labelKey, href, icon: Icon, headerStyle }) => {
          const isActive = Boolean(href && active(href));
          const spacingClass = `flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center justify-between rounded-xl px-3 text-sm`;
          const stateClass = isActive
            ? `pill-nav-active ${headerStyle ? 'font-bold' : 'font-semibold'}`
            : headerStyle
              ? `mt-1 border border-[#CFE0D4] bg-[#EEF5F0] font-bold text-[#064E3B] ${
                  href ? 'hover:border-[#047857] hover:bg-[#E2EFE6]' : 'cursor-default select-none'
                }`
              : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]';
          const content = (
            <span className="flex items-center gap-2.5">
              <Icon className={`size-4 shrink-0 ${!isActive && headerStyle ? 'text-[#047857]' : ''}`} aria-hidden="true" />
              {t(labelKey)}
            </span>
          );

          return href ? (
            <Link
              key={labelKey}
              href={href}
              onClick={onNavigate}
              aria-current={isActive ? 'page' : undefined}
              className={`btn-tactile ${spacingClass} ${stateClass}`}
            >
              {content}
            </Link>
          ) : (
            <div key={labelKey} className={`${spacingClass} ${stateClass}`}>
              {content}
            </div>
          );
        })}

        <div className="mt-1.5 space-y-0.5 border-t border-[#DFE7E0] pt-1.5">
          <Link
            href="/partners"
            onClick={onNavigate}
            aria-current={pathname.startsWith('/partners') ? 'page' : undefined}
            className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
              pathname.startsWith('/partners')
                ? 'pill-nav-active font-semibold'
                : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <Handshake className="size-4 shrink-0" aria-hidden="true" />
            {t('nav.promotersAndPartners')}
          </Link>
          <Link
            href="/dashboard/org"
            onClick={onNavigate}
            aria-current={pathname === '/dashboard/org' ? 'page' : undefined}
            className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
              pathname === '/dashboard/org'
                ? 'pill-nav-active font-semibold'
                : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <LayoutDashboard className="size-4 shrink-0" aria-hidden="true" />
            {t('nav.orgWorkspace')}
          </Link>
          <Link
            href="/notula"
            onClick={onNavigate}
            aria-current={pathname === '/notula' ? 'page' : undefined}
            className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
              pathname === '/notula'
                ? 'pill-nav-active font-semibold'
                : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <FileText className="size-4 shrink-0" aria-hidden="true" />
            Notula AI
          </Link>
          <Link
            href="/identity/verification"
            onClick={onNavigate}
            aria-current={pathname === '/identity/verification' ? 'page' : undefined}
            className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
              pathname === '/identity/verification'
                ? 'pill-nav-active font-semibold'
                : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <UserCheck className="size-4 shrink-0" aria-hidden="true" />
            {t('nav.identityVerification')}
          </Link>
          {viewer?.role === 'PLATFORM_ADMIN' && (
            <>
              <Link
                href="/dashboard/admin"
                onClick={onNavigate}
                aria-current={pathname === '/dashboard/admin' ? 'page' : undefined}
                className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
                  pathname === '/dashboard/admin'
                    ? 'pill-nav-active font-semibold'
                    : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
                }`}
              >
                <Shield className="size-4 shrink-0" aria-hidden="true" />
                Admin Console
              </Link>
              <Link
                href="/identity/review"
                onClick={onNavigate}
                aria-current={pathname === '/identity/review' ? 'page' : undefined}
                className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
                  pathname === '/identity/review'
                    ? 'pill-nav-active font-semibold'
                    : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
                }`}
              >
                <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
                Verification Review
              </Link>
            </>
            <Link
              href="/identity/review"
              onClick={onNavigate}
              aria-current={pathname === '/identity/review' ? 'page' : undefined}
              className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
                pathname === '/identity/review'
                  ? 'pill-nav-active font-semibold'
                  : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
              }`}
            >
              <ShieldCheck className="size-4 shrink-0" aria-hidden="true" />
              {t('shell.verificationReview')}
            </Link>
          )}
          <Link
            href="/settings"
            onClick={onNavigate}
            aria-current={pathname === '/settings' ? 'page' : undefined}
            className={`btn-tactile flex ${onNavigate ? 'min-h-11 py-1.5' : 'min-h-9 py-1'} items-center gap-2.5 rounded-xl px-3 text-sm ${
              pathname === '/settings'
                ? 'pill-nav-active font-semibold'
                : 'font-medium text-[#3B4F44] hover:bg-[#EEF5F0] hover:text-[#0F1F18]'
            }`}
          >
            <Settings className="size-4 shrink-0" aria-hidden="true" />
            {t('nav.settings')}
          </Link>
        </div>

        {/* Compact Interests Summary linked directly to profile customization */}
        {viewer && (
          <div className="mt-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0F1F18]">
                <Tag className="size-3.5 text-[#047857]" aria-hidden="true" />
                {t('settings.yourInterests')}
              </span>
              <Link
                href="/settings?section=interests#profile-topics-heading"
                onClick={onNavigate}
                className="text-[11px] font-semibold text-[#064E3B] hover:underline"
              >
                {t('settings.editInterests')}
              </Link>
            </div>
            {viewer.interests && viewer.interests.length > 0 ? (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {viewer.interests.slice(0, 5).map((interest) => {
                  const slug = normalizeTag(interest);
                  return (
                    <Link
                      key={interest}
                      href={slug ? `/topics/${slug}` : '/topics'}
                      onClick={onNavigate}
                      className="inline-flex items-center rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5 text-[11px] font-medium text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                    >
                      #{interest.replace(/^#+/, '')}
                    </Link>
                  );
                })}
              </div>
            ) : (
              <p className="mt-1 text-[11px] leading-snug text-[#475B50]">
                {t('settings.pickTopicsHint')}
              </p>
            )}
          </div>
        )}
      </nav>

      {/* Sidebar Bottom Card matching Reference 1 & 2 */}
      <div className="m-2.5 min-w-0 shrink-0 overflow-hidden rounded-2xl border border-[#CFE0D4] bg-white p-3 text-xs text-[#0F1F18] shadow-[var(--shadow-card)] space-y-2">
        {viewer && !viewer.isPersonalVerified ? (
          <>
            <div className="flex items-center gap-2">
              <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-[#EEF5F0] text-[#059669]">
                <ShieldCheck className="size-3.5" aria-hidden="true" />
              </span>
              <p className="font-bold text-[#064E3B]">{t('nav.verifyYourAccount')}</p>
            </div>
            <p className="text-[11px] leading-snug text-[#475B50]">
              {t('nav.verifyDesc')}
            </p>
            <Link
              href="/identity/verification"
              onClick={onNavigate}
              className="btn-tactile inline-flex min-h-9 w-full items-center justify-center rounded-full bg-[#064E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              {t('nav.verifyNow')}
            </Link>
          </>
        ) : viewer ? (
          <>
            <p className="font-bold text-[#064E3B] [overflow-wrap:anywhere]">{viewer.name}</p>
            <div className="flex flex-wrap gap-1.5">
              <span className="rounded-md bg-white px-2 py-0.5 font-medium text-[#064E3B] border border-[#CFE0D4]">
                {t('nav.generalUser')}
              </span>
              {viewer.isPromoter && (
                <span className="rounded-md bg-white px-2 py-0.5 font-medium text-[#064E3B] border border-[#CFE0D4]">
                  {t('badges.promoterOnly')}
                </span>
              )}
              {viewer.isPersonalVerified && (
                <span className="rounded-md bg-emerald-50 px-2 py-0.5 font-medium text-emerald-900 border border-emerald-200">
                  {t('shell.verifiedIdBadge')}
                </span>
              )}
            </div>
            <Link
              href="/account"
              onClick={onNavigate}
              className="btn-tactile inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#064E3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              {t('shell.manageWorkspace')}
            </Link>
          </>
        ) : (
          <>
            <p className="font-bold text-[#064E3B]">{t('shell.joinOrganice')}</p>
            <p className="text-xs leading-relaxed text-[#475B50]">
              {t('shell.joinOrganiceDesc')}
            </p>
            <Link
              href="/login"
              onClick={onNavigate}
              className="btn-tactile inline-flex min-h-10 w-full items-center justify-center rounded-xl bg-[#064E3B] px-3 py-2 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              {t('shell.signInOrRegister')}
            </Link>
          </>
        )}
      </div>
    </aside>
  );
}

export function LiveShell({ viewer, children }: { viewer: LiveViewer | null; children: React.ReactNode }) {
  const { t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const feed = pathname === '/feed';
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const close = useCallback(() => setMenuPath(null), []);
  const open = menuPath === pathname;

  return (
    <div
      data-feed-shell={feed ? 'true' : undefined}
      className={feed ? 'relative flex min-h-screen flex-1 flex-col overflow-x-clip bg-[#F9FAF8] lg:h-dvh lg:min-h-0 lg:flex-none lg:overflow-hidden' : 'contents'}
    >
      <a href="#main-content" className="skip-link">
        {t('shell.skipToContent')}
      </a>
      <div className="flex min-h-0 flex-1 min-w-0 bg-[#F9FAF8]">
        <div className="hidden md:flex shrink-0 min-h-0">
          <LiveSidebar viewer={viewer} />
        </div>
        <MobileNavigation open={open} onClose={close}>
          <LiveSidebar viewer={viewer} onNavigate={close} />
        </MobileNavigation>
        <div className="flex min-w-0 min-h-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-[#DFE7E0] bg-[#FAFBF8] px-4 sm:px-6">
            <button
              type="button"
              aria-label={t('shell.openNavigation')}
              aria-expanded={open}
              aria-controls="mobile-navigation"
              onClick={() => setMenuPath(pathname)}
              className="flex min-h-11 min-w-11 items-center justify-center rounded-lg text-[#0F1F18] hover:bg-[#EEF5F0] md:hidden"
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
              className="flex min-w-0 flex-1 max-w-xl items-center rounded-full border border-[#DFE7E0] bg-white px-3.5 focus-within:border-[#064E3B] focus-within:ring-2 focus-within:ring-[#064E3B]/20"
            >
              <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
              <input
                type="search"
                name="q"
                aria-label={t('shell.searchAria')}
                placeholder={t('nav.searchPlaceholder')}
                maxLength={100}
                className="min-h-10 min-w-0 w-full flex-1 bg-transparent px-2 text-sm text-[#0F1F18] placeholder-[#475B50] focus-visible:outline-none"
              />
              <button type="submit" className="min-h-10 shrink-0 px-2.5 text-xs font-semibold text-[#064E3B] sm:px-3">
                {t('common.search')}
              </button>
            </form>
            {!feed && (
              <button
                type="button"
                onClick={() => setInspectorOpen((prev) => !prev)}
                aria-pressed={inspectorOpen}
                className={`btn-tactile hidden min-h-11 lg:inline-flex items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold ${
                  inspectorOpen
                    ? 'bg-[#064E3B] text-white border-[#064E3B]'
                    : 'bg-white text-[#0F1F18] border-[#CFE0D4] hover:bg-[#EEF5F0]'
                }`}
              >
                {inspectorOpen ? (
                  <PanelRightClose className="size-4" aria-hidden="true" />
                ) : (
                  <PanelRightOpen className="size-4 text-[#059669]" aria-hidden="true" />
                )}
                <span>{t('nav.inspector')}</span>
              </button>
            )}
            <LanguageToggle className="shrink-0 text-[#0F1F18]" />
            <Link
              href="/events/new"
              className="btn-tactile hidden min-h-11 items-center rounded-full bg-[#064E3B] hover:bg-[#043927] px-4 text-xs font-semibold text-white sm:inline-flex"
            >
              {t('nav.publishEvent')}
            </Link>
            {viewer ? (
              <div className="flex shrink-0 items-center gap-2">
                {viewer.isPromoter && (
                  <Link
                    href="/partners"
                    className="hidden rounded-full border border-[#E5D3A3] bg-[#FFFBEB] px-2.5 py-1 text-xs font-semibold text-[#78350F] hover:bg-[#FEF3C7] lg:inline-flex"
                  >
                    {t('badges.promoterOnly')}
                  </Link>
                )}
                <Link
                  href="/account"
                  className="btn-tactile flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-full border border-[#DFE7E0] bg-white p-1 hover:border-[#064E3B] hover:bg-[#EEF5F0]"
                >
                  <span className="sr-only">{t('shell.accountSrOnly', { name: viewer.name })}</span>
                  <AvatarBadge src={viewer.avatar} name={viewer.name} className="size-8 text-xs" />
                </Link>
              </div>
            ) : (
              <Link href="/login" className="inline-flex min-h-11 shrink-0 items-center px-3 text-sm font-semibold text-[#064E3B]">
                {t('shell.signIn')}
              </Link>
            )}
          </header>
          <div className="flex min-h-0 flex-1 min-w-0">
            <main
              id="main-content"
              tabIndex={-1}
              className={`min-h-0 min-w-0 flex-1 bg-[#F9FAF8] ${
                feed ? 'pb-20 lg:pb-0 lg:overflow-hidden' : 'pb-20 md:pb-0'
              }`}
            >
              {children}
            </main>
            {!feed && inspectorOpen && (
              <aside className="hidden lg:block w-80 shrink-0 border-l border-[#DFE7E0] bg-[#FAFBF8] sticky top-16 h-[calc(100dvh-4rem)] min-h-0">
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
