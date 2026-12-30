import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Compass,
  Megaphone,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
} from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { profileDocumentFromRow } from '@/lib/profiles';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { getVisibleProfile } from '@/lib/server/profiles';
import { AccountControls } from '@/components/auth/AccountControls';
import { AccountQuickProfileForm } from '@/components/auth/AccountQuickProfileForm';
import { OrganizationSetup } from '@/components/auth/OrganizationSetup';
import { PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  if (!getPublicSupabaseConfig()) redirect('/login?error=unavailable');
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login');

  const [organizations, visibleProfile] = await Promise.all([
    listAccountOrganizations(identity.client, identity.userId),
    getVisibleProfile(identity.userId).catch(() => null),
  ]);

  const activePromotionOrg = identity.profile.promotion_org_id
    ? organizations.find(
        (org) => org.id === identity.profile.promotion_org_id && org.membershipStatus === 'ACTIVE'
      ) || null
    : null;

  const initialProfileDoc = profileDocumentFromRow(identity.profile);

  const quickDestinations = [
    {
      href: '/settings',
      label: 'Customize your profile',
      hint: 'Topics, priorities & privacy',
      icon: SlidersHorizontal,
    },
    {
      href: `/profile/${identity.userId}`,
      label: 'View your profile',
      hint: 'Public profile & showcase',
      icon: UserRound,
    },
    {
      href: '/partners',
      label: 'Open Promoter workspace',
      hint: 'Campaigns & collaborations',
      icon: Megaphone,
    },
    {
      href: '/events',
      label: 'Browse and publish events',
      hint: 'Upcoming & trending events',
      icon: CalendarDays,
    },
    {
      href: '/feed',
      label: 'Open community feed',
      hint: 'Main discovery dashboard',
      icon: Compass,
    },
  ];

  return (
    <div className="min-h-full bg-[#F9FAF8] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
      <div className="mx-auto w-full max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DFE7E0] pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/feed"
              className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#0F1F18] shadow-[var(--shadow-card)] hover:border-[#047857] hover:bg-[#EEF5F0]"
            >
              <ArrowLeft className="size-4 text-[#064E3B]" aria-hidden="true" />
              <span>Back</span>
            </Link>
            <Link href="/" className="inline-flex min-h-11 items-center px-1">
              <Image
                src="/images/landing/organice-wordmark.png"
                alt="OrgaNice"
                width={692}
                height={154}
                className="h-7 w-auto object-contain object-left"
              />
            </Link>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href={`/profile/${identity.userId}`}
              className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
            >
              Public profile
            </Link>
            <Link
              href="/settings#profile-topics-heading"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              Edit interests &amp; tags
            </Link>
          </div>
        </header>

        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">Your account</h1>
          <p className="text-sm text-[#475B50]">
            Personalize your photo, name, high school or institution, organization affiliations, and verification status.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          <div className="min-w-0 lg:col-span-7">
            <AccountQuickProfileForm
              userId={identity.userId}
              email={identity.profile.email}
              platformRole={identity.profile.role}
              initial={initialProfileDoc}
              initialRevision={identity.profile.profile_revision}
              initialPreferredLocation={visibleProfile?.preferredLocation || ''}
              initialPriorities={visibleProfile?.interestPriorities || {}}
              initialNotifyTags={
                typeof visibleProfile?.notifyFollowedTags === 'boolean'
                  ? visibleProfile.notifyFollowedTags
                  : true
              }
              isPersonalVerified={identity.profile.is_personal_verified}
              isPromoter={identity.profile.is_promoter}
              organizations={organizations}
              activePromotionOrg={activePromotionOrg}
            />
          </div>

          <aside className="min-w-0 space-y-6 lg:col-span-5">
            <section
              aria-labelledby="account-verification-heading"
              className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3.5 text-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5F0] text-[#064E3B]">
                    <ShieldCheck className="size-4.5" aria-hidden="true" />
                  </span>
                  <h2 id="account-verification-heading" className="text-base font-bold text-[#0F1F18]">
                    Personal Identity Verification
                  </h2>
                </div>
                <PersonalVerifiedBadge verified={identity.profile.is_personal_verified} />
              </div>

              <p className="text-sm leading-relaxed text-[#475B50]">
                {identity.profile.is_personal_verified
                  ? 'Your personal identity and affiliation are verified. This is separate from organization verification.'
                  : 'Submit private identity and affiliation evidence to earn a personal verified check.'}
              </p>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <Link
                  href="/identity/verification"
                  className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
                >
                  {identity.profile.is_personal_verified ? 'View verification status' : 'Submit personal verification'}
                </Link>
                {identity.profile.role === 'PLATFORM_ADMIN' && (
                  <>
                    <Link
                      href="/dashboard/admin"
                      className="inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
                    >
                      Open Admin Console
                    </Link>
                    <Link
                      href="/identity/review"
                      className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                    >
                      Review verification queue
                    </Link>
                  </>
                )}
              </div>
            </section>

            <OrganizationSetup organizations={organizations} />
          </aside>
        </div>

        <section
          aria-labelledby="account-workspaces-heading"
          className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="account-workspaces-heading" className="text-base font-bold text-[#0F1F18]">
                Workspaces &amp; Shortcuts
              </h2>
              <p className="text-xs text-[#475B50]">
                Jump directly into full interest controls, your public card, Promoter tools, events, or the main feed.
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickDestinations.map((dest) => {
              const Icon = dest.icon;
              return (
                <div
                  key={dest.href}
                  className="flex flex-col justify-between gap-1 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3.5 transition-colors hover:border-[#047857] hover:bg-[#EEF5F0]/70"
                >
                  <Link
                    href={dest.href}
                    className="inline-flex min-h-11 items-center justify-between gap-2 text-sm font-semibold text-[#064E3B]"
                  >
                    <span className="inline-flex items-center gap-2.5">
                      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-lg border border-[#DFE7E0] bg-white text-[#047857]">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span>{dest.label}</span>
                    </span>
                    <ChevronRight className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
                  </Link>
                  <p className="pl-10 text-xs text-[#475B50]">{dest.hint}</p>
                </div>
              );
            })}
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#DFE7E0] bg-white px-5 py-4 shadow-[var(--shadow-card)]">
          <p className="text-xs text-[#475B50]">
            Signed in as <span className="font-semibold text-[#0F1F18]">{identity.profile.email}</span>
          </p>
          <AccountControls />
        </footer>
      </div>
    </div>
  );
}
