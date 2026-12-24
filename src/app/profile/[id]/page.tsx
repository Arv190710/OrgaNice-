import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVisibleProfile, getProfileParticipation, decodeProfileActivityCursor } from '@/lib/server/profiles';
import { profileLink } from '@/lib/profile-links';
import { socialProviders } from '@/lib/profiles';
import { MediaImage } from '@/components/ui/MediaImage';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { LiveConnectionActions } from '@/components/profile/LiveConnectionActions';
import { profileActivityFiltersSchema } from '@/lib/profile-activity';
import { ProfileParticipation } from '@/components/profile/ProfileParticipation';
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
        Profiles are not configured.{' '}
        <Link href="/events" className="font-semibold text-emerald-800 underline">
          Browse events.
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
      <article className="editorial-surface overflow-hidden rounded-2xl">
        {profile.coverPhotoUrl ? (
          <MediaImage src={profile.coverPhotoUrl} alt="" className="h-40 w-full object-cover sm:h-52" />
        ) : (
          <div className="h-28 border-b border-[#DFE7E0] bg-gradient-to-r from-[#EBF0EC] via-[#EEF5F0] to-[#F5F6F1]" />
        )}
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
                  href="/settings"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  Edit profile
                </Link>
                <Link
                  href="/identity/verification"
                  className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50"
                >
                  Identity verification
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
              Manage your network
            </Link>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(`/profile/${profile.id}`)}`}
              className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline"
            >
              Sign in to connect
            </Link>
          )}

          {!profile.isPublic && (
            <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
              This profile is unlisted. Only its owner and approved connections can open it.
            </p>
          )}

          {profile.isPersonalVerified && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
              Personal identity verified: a platform administrator reviewed and confirmed submitted identity and affiliation evidence. This is separate from organization verification.
            </p>
          )}

          {profile.isInstitutionVerified && (
            <p className="text-sm text-emerald-900">
              Institutional representation verified. This does not audit finances or guarantee event quality.
            </p>
          )}

          {profile.bio && (
            <p className="max-w-prose whitespace-pre-wrap break-words text-base leading-relaxed text-slate-700">
              {profile.bio}
            </p>
          )}

          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            {profile.institutionAffiliation && (
              <div>
                <dt className="text-slate-600">Institution</dt>
                <dd className="mt-1 break-words font-medium text-slate-900">{profile.institutionAffiliation}</dd>
              </div>
            )}
            {profile.academicYear && (
              <div>
                <dt className="text-slate-600">Academic year</dt>
                <dd className="mt-1 break-words font-medium text-slate-900">{profile.academicYear}</dd>
              </div>
            )}
            {profile.email && (
              <div>
                <dt className="text-slate-600">Contact email</dt>
                <dd className="mt-1 break-all">
                  <a href={`mailto:${profile.email}`} className="font-semibold text-emerald-800 underline">
                    {profile.email}
                  </a>
                </dd>
              </div>
            )}
          </dl>

          {profile.skills.length > 0 && (
            <section aria-labelledby="public-profile-skills">
              <h2 id="public-profile-skills" className="text-base font-bold">
                Skills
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
                Topics
              </h2>
              <div className="mt-2 flex flex-wrap gap-2">
                {profile.eventPreferences.map((topic) => (
                  <Link
                    key={topic}
                    href={`/events?q=${encodeURIComponent(topic)}&period=ALL`}
                    className="inline-flex min-h-11 max-w-full items-center break-all rounded-lg border border-emerald-200 px-3 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                  >
                    {topic}
                  </Link>
                ))}
              </div>
              <p className="mt-2 text-xs text-slate-600">Open a topic to explore matching events.</p>
            </section>
          )}

          {links.length > 0 && (
            <section aria-labelledby="public-profile-links">
              <h2 id="public-profile-links" className="text-base font-bold">
                Connected profiles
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

          <div className="flex flex-wrap gap-4 border-t border-slate-100 pt-4">
            <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">
              Explore campus events
            </Link>
            {profile.canEdit && (
              <Link href="/account" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">
                Your organization memberships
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
