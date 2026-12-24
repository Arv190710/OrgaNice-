import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { AccountControls } from '@/components/auth/AccountControls';
import { OrganizationSetup } from '@/components/auth/OrganizationSetup';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  if (!getPublicSupabaseConfig()) redirect('/login?error=unavailable');
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login');
  const organizations = await listAccountOrganizations(identity.client, identity.userId);
  const activePromotionOrg = identity.profile.promotion_org_id
    ? organizations.find(
        (org) => org.id === identity.profile.promotion_org_id && org.membershipStatus === 'ACTIVE'
      ) || null
    : null;

  return (
    <div className="mx-auto w-full max-w-2xl px-6 py-12 space-y-6">
      <div>
        <Link href="/" className="inline-flex min-h-11 items-center">
          <Image
            src="/images/landing/organice-wordmark.png"
            alt="OrgaNice"
            width={692}
            height={154}
            className="h-7 w-auto object-contain object-left"
          />
        </Link>
        <h1 className="mt-3 text-2xl font-bold text-slate-900">Your account</h1>
        <p className="mt-2 text-sm text-slate-600">
          Manage your capabilities, personal verification, organization memberships, and published events.
        </p>
      </div>

      <dl className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm">
        <div>
          <dt className="text-slate-500">Name</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2 font-semibold">
            <span>{identity.profile.full_name}</span>
            <PersonalVerifiedBadge verified={identity.profile.is_personal_verified} showDescription />
          </dd>
        </div>
        <div>
          <dt className="text-slate-500">Email</dt>
          <dd className="mt-1 break-all">{identity.profile.email}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Platform role</dt>
          <dd className="mt-1">{identity.profile.role.replaceAll('_', ' ')}</dd>
        </div>
        <div>
          <dt className="text-slate-500">Stacked capabilities</dt>
          <dd className="mt-1.5 flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-[#EBF0EC] px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
              General User
            </span>
            {organizations.some((org) => org.membershipStatus === 'ACTIVE' && ['ORG_OWNER', 'ORG_ADMIN'].includes(org.membershipRole)) && (
              <span className="rounded-full bg-[#EBF0EC] px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
                Organization Leader
              </span>
            )}
            <PromoterOrgTag
              isPromoter={identity.profile.is_promoter}
              organizationName={activePromotionOrg?.name}
              organizationSlug={activePromotionOrg?.slug}
            />
          </dd>
        </div>
      </dl>

      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-3 text-sm">
        <h2 className="text-base font-semibold text-slate-900">Personal Identity Verification</h2>
        <p className="text-slate-600">
          {identity.profile.is_personal_verified
            ? 'Your personal identity and affiliation are verified. This is separate from organization verification.'
            : 'Submit private identity and affiliation evidence to earn a personal verified check.'}
        </p>
        <div className="flex flex-wrap gap-4">
          <Link href="/identity/verification" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
            {identity.profile.is_personal_verified ? 'View verification status' : 'Submit personal verification'}
          </Link>
          {identity.profile.role === 'PLATFORM_ADMIN' && (
            <Link href="/identity/review" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
              Review verification queue
            </Link>
          )}
        </div>
      </div>

      <OrganizationSetup organizations={organizations} />

      <div className="flex flex-wrap gap-4">
        <Link href="/settings" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Customize your profile
        </Link>
        <Link href={`/profile/${identity.userId}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          View your profile
        </Link>
        <Link href="/partners" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Open Promoter workspace
        </Link>
        <Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Browse and publish events
        </Link>
        <Link href="/feed" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Open community feed
        </Link>
      </div>
      <AccountControls />
    </div>
  );
}
