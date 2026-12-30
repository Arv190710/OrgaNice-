import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { profileDocumentFromRow } from '@/lib/profiles';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { getOwnPersonalVerification } from '@/lib/server/personal-verification';
import { getVisibleProfile } from '@/lib/server/profiles';
import { searchTags } from '@/lib/server/tags';
import { LiveProfileSettings, type SettingsSectionId } from '@/components/profile/LiveProfileSettings';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Profile settings', robots: { index: false, follow: false } };

function parseSectionParam(raw?: string): SettingsSectionId {
  switch (raw) {
    case 'affiliations':
    case 'verification':
    case 'privacy':
    case 'account':
    case 'interests':
      return raw;
    default:
      return 'interests';
  }
}

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ section?: string }>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <p className="p-8 text-sm text-[#475B50]">
        <FeedText k="systemPages.settingsUnconfigured" />{' '}
        <Link href="/login" className="font-semibold text-[#064E3B] underline">
          <FeedText k="systemPages.returnToSignIn" />
        </Link>
      </p>
    );
  }

  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fsettings');

  const query = await searchParams;
  const initialSection = parseSectionParam(query?.section);

  const [visibleProfile, accountOrganizations, ownVerification, availableTags] = await Promise.all([
    getVisibleProfile(identity.userId).catch(() => null),
    listAccountOrganizations(identity.client, identity.userId).catch(() => []),
    getOwnPersonalVerification(identity.client).catch(() => null),
    searchTags('', 40),
  ]);

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <DocumentTitle k="settings.title" />
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#DFE7E0] pb-4">
        <div>
          <Link href="/account" className="inline-flex min-h-10 items-center text-sm font-semibold text-[#064E3B] hover:underline">
            <FeedText k="settings.backToAccount" />
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
            <FeedText k="settings.title" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-[#475B50]">
            <FeedText k="settings.subtitle" />
          </p>
        </div>
      </div>

      <LiveProfileSettings
        key={identity.userId}
        initial={profileDocumentFromRow(identity.profile)}
        revision={identity.profile.profile_revision}
        userId={identity.userId}
        initialSection={initialSection}
        initialDiscoveryPrefs={{
          preferredLocation: visibleProfile?.preferredLocation || '',
          interestPriorities: visibleProfile?.interestPriorities || {},
          notifyFollowedTags:
            typeof visibleProfile?.notifyFollowedTags === 'boolean'
              ? visibleProfile.notifyFollowedTags
              : true,
        }}
        accountOrganizations={accountOrganizations}
        isPersonalVerified={Boolean(identity.profile.is_personal_verified)}
        isPromoter={Boolean(identity.profile.is_promoter)}
        promotionOrganization={visibleProfile?.promotionOrganization || null}
        ownVerification={ownVerification}
        availableTags={availableTags}
      />
    </div>
  );
}
