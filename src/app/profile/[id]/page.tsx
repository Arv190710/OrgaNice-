import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, CalendarDays, Users } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVisibleProfile, getProfileParticipation, decodeProfileActivityCursor } from '@/lib/server/profiles';
import { profileLink } from '@/lib/profile-links';
import { socialProviders } from '@/lib/profiles';
import { MediaImage } from '@/components/ui/MediaImage';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { LiveConnectionActions } from '@/components/profile/LiveConnectionActions';
import { profileActivityFiltersSchema } from '@/lib/profile-activity';
import { ProfileParticipation } from '@/components/profile/ProfileParticipation';
import { FeedText } from '@/components/feed/FeedText';
import { normalizeTag } from '@/lib/tags';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { AvatarBadge } from '@/components/ui/AvatarBadge';

type Props = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!getPublicSupabaseConfig()) return { title: 'Community profile', robots: { index: false, follow: false } };
  const profile = await getVisibleProfile((await params).id);
  if (!profile) return { title: 'Profile unavailable', robots: { index: false, follow: false } };
  // Metadata uses identity fields only, never private contact/preferences/documents.
  return {
    title: profile.fullName,
    description: profile.headline || 'An OrgaNice community profile.',
    robots: { index: profile.isPublic, follow: profile.isPublic },
    openGraph: { title: profile.fullName, description: profile.headline || 'An OrgaNice community profile.', type: 'profile' },
  };
}

export default async function ProfilePage({ params, searchParams }: Props) {
  if (!getPublicSupabaseConfig()) {
    return (
      <p className="p-8 text-sm text-slate-600">
        <FeedText k="profileFlow.profilesUnconfigured" />{' '}
        <Link href="/events" className="font-semibold text-emerald-800 underline">
          <FeedText k="profileFlow.browseEvents" />
        </Link>
      </p>
    );
  }
  const profile = await getVisibleProfile((await params).id);
  if (!profile) notFound();
  const parsed = profileActivityFiltersSchema.safeParse(await searchParams);
  let activityInvalid =
    !parsed.success ||
    (!profile.canEdit && parsed.success && ['WITHDRAWN', 'CANCELLED'].includes(parsed.data.activityStatus));
  if (parsed.success) {
    try {
      decodeProfileActivityCursor(parsed.data.activityCursor);
    } catch {
      activityInvalid = true;
    }
  }
  const activityFilters = parsed.success && !activityInvalid ? parsed.data : profileActivityFiltersSchema.parse({});
  const identity = await getVerifiedIdentity();
  const [relation, activity] = await Promise.all([
    identity && !profile.canEdit
      ? identity.client.rpc('network_relationship', { target_person: profile.id })
      : Promise.resolve(null),
    getProfileParticipation(profile.id, activityFilters),
  ]);
  if (relation?.error) throw new Error('This connection could not be loaded. Please try again.');
  const links = socialProviders.flatMap((provider) => {
    const url = profileLink(provider, profile.socialLinks[provider]);
    return url ? [{ provider, url }] : [];
  });

  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/feed"
          className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#0F1F18] shadow-[var(--shadow-card)] hover:border-[#047857] hover:bg-[#EEF5F0]"
        >
          <ArrowLeft className="size-4 text-[#064E3B]" aria-hidden="true" />
          <span><FeedText k="profileFlow.back" /></span>
        </Link>
        {profile.canEdit && (
          <Link
            href="/account"
            className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
          >
            <FeedText k="profileFlow.accountStudio" />
          </Link>
        )}
      </div>

      <article className="editorial-surface overflow-hidden rounded-2xl">
        <div className="relative h-36 border-b border-[#DFE7E0] bg-[#EEF5F0] sm:h-48">
          <MediaImage
            src={profile.coverPhotoUrl || '/images/ui/org-cover-botanical.jpg'}
            alt=""
            className="h-full w-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#064E3B]/35 via-transparent to-transparent" />
        </div>
        <div className="space-y-5 p-5 sm:p-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex min-w-0 items-start gap-4">
              <AvatarBadge src={profile.avatarUrl} name={profile.fullName} className="size-16 text-lg sm:size-20 sm:text-xl" />
              <div className="min-w-0 space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="break-words text-2xl font-bold text-slate-900">{profile.fullName}</h1>
                  <PersonalVerifiedBadge verified={profile.isPersonalVerified} showDescription />
                </div>
                <p className="break-all text-sm text-slate-600">@{profile.handle}</p>
                {profile.isPromoter && (
                  <div className="pt-0.5">
                    <PromoterOrgTag
                      isPromoter={profile.isPromoter}
                      organizationName={profile.promotionOrganization?.name}
                      organizationSlug={profile.promotionOrganization?.slug}
                    />
                  </div>
                )}
                {profile.headline && <p className="break-words text-base text-slate-700">{profile.headline}</p>}
              </div>
            </div>
            {profile.canEdit && (
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/account"
                  className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
                >
                  <FeedText k="profile.editProfile" />
                </Link>
                <Link
                  href="/settings?section=interests"
                  className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                >
                  <FeedText k="profile.interestsAndSettings" />
                </Link>
                <Link
                  href="/identity/verification"
                  className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                >
                  <FeedText k="profile.identityVerification" />
                </Link>
              </div>
            )}
          </div>

          {relation?.data ? (
            <LiveConnectionActions
              key={`${identity!.userId}:${profile.id}`}
              relationship={relation.data}
              name={profile.fullName}
              profilePage
            />
          ) : profile.canEdit ? (
            <Link href="/connections" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">
              <FeedText k="profile.manageNetwork" />
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(`/profile/${profile.id}`)}`}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline"
            >
              <FeedText k="profileFlow.signInToConnect" />
            </Link>
          )}

          {!profile.isPublic && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              <FeedText k="profileFlow.unlistedNotice" />
            </p>
          )}

          {profile.isPersonalVerified && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
              <FeedText k="profileFlow.personalVerifiedNotice" />
            </p>
          )}

          {profile.isInstitutionVerified && (
            <p className="text-sm text-emerald-900">
              <FeedText k="profileFlow.institutionVerifiedNotice" />
            </p>
          )}

          {profile.bio && (
            <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-slate-700">
              {profile.bio}
            </p>
          )}

          <dl className="grid gap-4 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 text-sm sm:grid-cols-2">
            {profile.institutionAffiliation && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#475B50]"><FeedText k="profile.schoolOrInstitution" /></dt>
                <dd className="mt-1 break-words font-semibold text-[#0F1F18]">{profile.institutionAffiliation}</dd>
              </div>
            )}
            {profile.preferredLocation && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#475B50]"><FeedText k="profileFlow.discoveryArea" /></dt>
                <dd className="mt-1 break-words font-semibold text-[#0F1F18]">{profile.preferredLocation}</dd>
              </div>
            )}
            {profile.academicYear && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#475B50]"><FeedText k="profileFlow.academicYear" /></dt>
                <dd className="mt-1 break-words font-semibold text-[#0F1F18]">{profile.academicYear}</dd>
              </div>
            )}
            {profile.email && (
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-[#475B50]"><FeedText k="profile.contactEmail" /></dt>
                <dd className="mt-1 break-all">
                  <a href={`mailto:${profile.email}`} className="font-semibold text-[#064E3B] underline">
                    {profile.email}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          {profile.skills.length > 0 && (
            <section aria-labelledby="public-profile-skills">
              <h2 id="public-profile-skills" className="text-base font-bold">
                <FeedText k="profileFlow.skillsHeading" />
              </h2>
              <ul className="mt-2 flex flex-wrap gap-2">
                {profile.skills.map((skill) => (
                  <li key={skill} className="max-w-full break-words rounded-lg bg-slate-100 px-3 py-2 text-sm text-slate-700">
                    {skill}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {profile.eventPreferences.length > 0 && (
            <section aria-labelledby="public-profile-topics">
              <h2 id="public-profile-topics" className="text-base font-bold">
                <FeedText k="profileFlow.topicsHeading" />
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.eventPreferences.map((topic) => {
                  const priority = profile.interestPriorities?.[normalizeTag(topic)];
                  return (
                    <span
                      key={topic}
                      className="inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                    >
                      <Link
                        href={`/events?q=${encodeURIComponent(topic)}&period=ALL`}
                        className="break-all hover:underline"
                      >
                        {topic}
                      </Link>
                      {priority === 'PRIMARY' && (
                        <span className="rounded bg-[#EEF5F0] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#064E3B]">
                          <FeedText k="profileFlow.primaryBadge" />
                        </span>
                      )}
                    </span>
                  );
                })}
              </div>
              <p className="mt-2 text-xs text-slate-600"><FeedText k="profileFlow.openTopicHint" /></p>
            </section>
          )}

          {links.length > 0 && (
            <section aria-labelledby="public-profile-links">
              <h2 id="public-profile-links" className="text-base font-bold">
                <FeedText k="profileFlow.connectedProfiles" />
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {links.map(({ provider, url }) => (
                  <a
                    key={provider}
                    href={url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-slate-50"
                  >
                    {provider === 'x'
                      ? 'X'
                      : provider === 'github'
                      ? 'GitHub'
                      : provider === 'linkedin'
                      ? 'LinkedIn'
                      : provider === 'instagram'
                      ? 'Instagram'
                      : 'Website'}
                  </a>
                ))}
              </div>
            </section>
          )}

          <div className="flex flex-wrap gap-3 border-t border-[#DFE7E0] pt-4">
            <Link
              href="/events"
              className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
            >
              <CalendarDays className="size-4 text-[#047857]" aria-hidden="true" />
              <span><FeedText k="profile.exploreCampusEvents" /></span>
            </Link>
            {profile.canEdit && (
              <Link
                href="/account"
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-sm font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
              >
                <Users className="size-4 text-[#047857]" aria-hidden="true" />
                <span><FeedText k="profile.orgMemberships" /></span>
              </Link>
            )}
          </div>
        </div>
      </article>
      {activity && (
        <ProfileParticipation
          profileId={profile.id}
          own={profile.canEdit}
          activity={activity}
          filters={activityFilters}
          invalid={activityInvalid}
        />
      )}
    </div>
  );
}
