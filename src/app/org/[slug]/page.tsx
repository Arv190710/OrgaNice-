import type { Metadata } from 'next';
import Link from 'next/link';
import {
  Calendar,
  ChevronRight,
  FileEdit,
  Lock,
  Megaphone,
  Shield,
  Users,
} from 'lucide-react';
import { notFound } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { organizationRoleLabel, type OrganizationMember } from '@/lib/organizations';
import { getVisibleOrganization, listOrganizationEvents } from '@/lib/server/organizations';
import { decodeEventCursor } from '@/lib/server/events';
import { listCommunityPosts } from '@/lib/server/community';
import { communityFiltersSchema } from '@/lib/community';
import { isProfileHttpUrl } from '@/lib/profiles';
import { OrganizationMembership } from '@/components/organizations/OrganizationMembership';
import { OrganizationTabsShell } from '@/components/organizations/OrganizationTabsShell';
import { MediaImage } from '@/components/ui/MediaImage';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';
import { LiveFollowButton } from '@/components/profile/LiveFollowButton';
import { OrganizationVerifiedBadge, PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';
import { buildOrganizationJsonLd, serializeJsonLd } from '@/lib/structured-data';

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ events?: string | string[] }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  if (!getPublicSupabaseConfig()) return { title: 'Organization profile' };
  const organization = await getVisibleOrganization((await params).slug);
  if (!organization) return { title: 'Organization unavailable', robots: { index: false, follow: false } };
  const image = organization.coverUrl || organization.logoUrl;
  return {
    title: organization.name,
    description: (organization.mission || organization.description).slice(0, 160),
    robots: { index: organization.isPublic, follow: organization.isPublic },
    openGraph: {
      title: organization.name,
      description: (organization.mission || organization.description).slice(0, 160),
      type: 'website',
      ...(isProfileHttpUrl(image) ? { images: [image] } : {}),
    },
  };
}

export default async function OrganizationPage({ params, searchParams }: Props) {
  if (!getPublicSupabaseConfig()) return <p className="p-8 text-sm text-slate-600">Organizations are not configured.</p>;
  const organization = await getVisibleOrganization((await params).slug);
  if (!organization) notFound();
  const cursor = (await searchParams).events;
  try {
    if (Array.isArray(cursor)) throw new Error('Invalid');
    decodeEventCursor(cursor);
  } catch {
    return (
      <div className="space-y-4 p-8">
        <h1 className="text-xl font-bold">Invalid organization event page</h1>
        <Link href={`/org/${organization.id}`} className="inline-flex min-h-11 items-center text-emerald-800 underline">
          Return to organization
        </Link>
      </div>
    );
  }

  const [viewer, eventPage, postPageResult] = await Promise.all([
    getVerifiedIdentity(),
    listOrganizationEvents(organization.id, cursor),
    listCommunityPosts(communityFiltersSchema.parse({ view: 'FOR_YOU' })).catch(() => ({ posts: [], nextCursor: null })),
  ]);

  const organizationPosts = postPageResult.posts
    .filter((post) => post.organizationId === organization.id)
    .slice(0, 4);

  const canManageRoster = Boolean(
    viewer && organization.viewerPermissions?.manageMembersAndRoles && organization.viewerStatus === 'ACTIVE'
  );

  const [follow, permittedRosterResult] = await Promise.all([
    viewer
      ? viewer.client.rpc('network_organization_follow', { target_organization: organization.id })
      : Promise.resolve(null),
    canManageRoster && viewer
      ? viewer.client.rpc('organization_members', {
          target_organization: organization.id,
          status_filter: 'ACTIVE',
          page_size: 12,
        })
      : Promise.resolve(null),
  ]);
  if (follow?.error) throw new Error('Your organization follow could not be loaded. Please try again.');

  const permittedMembers = (permittedRosterResult?.data || []) as OrganizationMember[];
  const canPublish = Boolean(
    organization.viewerPermissions?.publishEventsAndPosts && organization.viewerStatus === 'ACTIVE'
  );
  const canViewFinance = Boolean(
    organization.viewerPermissions?.viewFinance && organization.viewerStatus === 'ACTIVE'
  );
  const initials = organization.name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  const coverSrc = organization.coverUrl || '/images/ui/org-cover-botanical.jpg';

  const aboutSection = (
    <section
      id="about-org"
      className="editorial-surface relative overflow-hidden rounded-2xl p-5 sm:p-6 space-y-5"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 120 120"
        className="pointer-events-none absolute -bottom-3 -right-3 size-28 text-[#CFE0D4]"
      >
        <path
          d="M96 22C66 26 42 50 38 82c32-4 56-28 58-60Z"
          fill="currentColor"
          opacity="0.55"
        />
        <path
          d="M42 78C56 64 72 48 92 26"
          stroke="#064E3B"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.25"
        />
      </svg>
      {(['mission', 'vision', 'description'] as const).map((field) =>
        organization[field] ? (
          <div key={field} className="relative space-y-1.5">
            <h2 className="text-lg font-bold text-[#0F1F18]">
              {field === 'mission' ? 'Our Mission' : field === 'vision' ? 'Our Vision' : 'About'}
            </h2>
            <p className="max-w-prose whitespace-pre-wrap [overflow-wrap:anywhere] text-sm leading-relaxed text-[#475B50] sm:text-base">
              {organization[field]}
            </p>
          </div>
        ) : null
      )}
      {!organization.mission && !organization.vision && !organization.description && (
        <p className="relative text-sm text-[#475B50]">
          Organization leaders have not added mission details yet.
        </p>
      )}

      <div className="relative flex flex-wrap items-center gap-4 pt-1">
        {isProfileHttpUrl(organization.websiteUrl) && (
          <a
            href={organization.websiteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-sm font-semibold text-[#064E3B] underline"
          >
            Visit organization website
          </a>
        )}
        {viewer?.profile.is_promoter &&
          organization.isPublic &&
          viewer.profile.promotion_org_id !== organization.id && (
            <Link
              href="/partners"
              className="btn-tactile inline-flex min-h-11 items-center rounded-full border border-[#CFE0D4] bg-[#EEF5F0] px-4 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#DCEBE0]"
            >
              Send promoter collaboration request
            </Link>
          )}
      </div>
    </section>
  );

  const eventsSection = (
    <section aria-labelledby="organization-events-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 id="organization-events-heading" className="text-xl font-bold text-[#0F1F18]">
          Upcoming Events &amp; History
        </h2>
        <Link href="/events" className="text-sm font-semibold text-[#064E3B] hover:underline">
          Browse directory
        </Link>
      </div>
      {eventPage.events.length ? (
        <div className="space-y-4">
          {eventPage.events.map((event) => (
            <InformationFirstEventCard
              key={event.id}
              event={event}
              isAuthenticated={Boolean(viewer)}
              showManageLink
            />
          ))}
        </div>
      ) : (
        <p className="editorial-surface rounded-2xl p-5 text-sm text-[#475B50]">
          No events to show yet.{' '}
          <Link href="/events" className="font-semibold text-[#064E3B] underline">
            Explore events.
          </Link>
        </p>
      )}
      {eventPage.nextCursor && (
        <Link
          href={`/org/${organization.id}?events=${encodeURIComponent(eventPage.nextCursor)}`}
          className="inline-flex min-h-11 items-center rounded-full border border-[#DFE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#064E3B]"
        >
          Next organization events
        </Link>
      )}
    </section>
  );

  const membersSection = (
    <section aria-labelledby="organization-members-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="organization-members-heading" className="text-xl font-bold text-[#0F1F18]">
          Members ({organization.memberCount})
        </h2>
        {canManageRoster && (
          <Link
            href={`/org/${organization.id}/manage#organization-roster-heading`}
            className="text-sm font-semibold text-[#064E3B] hover:underline"
          >
            Open full roster manager
          </Link>
        )}
      </div>

      {canManageRoster ? (
        permittedMembers.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2">
            {permittedMembers.map((member) => (
              <li
                key={member.id}
                className="editorial-surface flex items-center justify-between gap-3 rounded-2xl p-4"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="truncate text-sm font-bold text-[#0F1F18]">{member.name}</span>
                    <PersonalVerifiedBadge verified={member.isPersonalVerified} />
                  </div>
                  <p className="text-xs text-[#475B50]">{organizationRoleLabel(member.role)}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[#EEF5F0] px-2.5 py-0.5 text-[11px] font-semibold text-[#064E3B]">
                  {member.status}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="editorial-surface rounded-2xl p-5 text-sm text-[#475B50]">
            No active members returned on this roster page.
          </p>
        )
      ) : (
        <div className="editorial-surface flex items-start gap-3 rounded-2xl p-5 text-sm text-[#475B50]">
          <Lock className="mt-0.5 size-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
          <div className="space-y-1">
            <p className="font-semibold text-[#0F1F18]">
              {organization.memberCount} {organization.memberCount === 1 ? 'active member' : 'active members'}
            </p>
            <p>
              Individual member names, roles, and private roster details are visible only to authorized leaders with Manage members &amp; roles permission.
            </p>
          </div>
        </div>
      )}
    </section>
  );

  const postsSection = (
    <section aria-labelledby="organization-posts-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="organization-posts-heading" className="text-xl font-bold text-[#0F1F18]">
          Posts &amp; Updates
        </h2>
        {canPublish && (
          <Link href="/feed#compose" className="text-sm font-semibold text-[#064E3B] hover:underline">
            Publish organization post
          </Link>
        )}
      </div>

      {organizationPosts.length > 0 ? (
        <div className="space-y-4">
          {organizationPosts.map((post) => (
            <CommunityPostCard key={post.id} post={post} signedIn={Boolean(viewer)} />
          ))}
        </div>
      ) : (
        <div className="editorial-surface rounded-2xl p-5 text-sm text-[#475B50] space-y-2">
          <p>No visible updates published under this organization yet.</p>
          <Link href="/feed" className="inline-flex min-h-10 items-center font-semibold text-[#064E3B] underline">
            Browse community feed
          </Link>
        </div>
      )}
    </section>
  );

  const sidebar = (
    <div className="space-y-5">
      {organization.canManage && (
        <section
          aria-labelledby="leader-workspace-panel"
          className="rounded-2xl border border-[#CFE0D4] bg-[#EEF5F0] p-5 shadow-[var(--shadow-card)] space-y-3"
        >
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#064E3B]">
              Leader Workspace (Private)
            </p>
            <h2 id="leader-workspace-panel" className="text-base font-bold [overflow-wrap:anywhere] text-[#0F1F18]">
              Manage {organization.name}
            </h2>
            <p className="text-xs text-[#475B50]">
              Scoped organization controls based on your active role permissions.
            </p>
          </div>
          <ul className="space-y-2 text-sm">
            <li>
              <Link
                href={`/org/${organization.id}/manage#organization-roster-heading`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
              >
                <span className="flex items-center gap-2.5">
                  <Users className="size-4 text-[#064E3B]" aria-hidden="true" />
                  <span>Manage Members &amp; Roles</span>
                </span>
                <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href={`/org/${organization.id}/manage#org-role-permissions-heading`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
              >
                <span className="flex items-center gap-2.5">
                  <Shield className="size-4 text-[#064E3B]" aria-hidden="true" />
                  <span>Role Permission Toggles</span>
                </span>
                <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href={`/org/${organization.id}/manage`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
              >
                <span className="flex items-center gap-2.5">
                  <FileEdit className="size-4 text-[#064E3B]" aria-hidden="true" />
                  <span>Edit Organization</span>
                </span>
                <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
              </Link>
            </li>
            <li>
              <Link
                href={`/org/${organization.id}/manage#org-collaboration-requests-heading`}
                className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
              >
                <span className="flex items-center gap-2.5">
                  <Megaphone className="size-4 text-[#064E3B]" aria-hidden="true" />
                  <span>Collaboration Requests</span>
                </span>
                <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
              </Link>
            </li>
            {canPublish && (
              <li>
                <Link
                  href="/events/new"
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
                >
                  <span className="flex items-center gap-2.5">
                    <Calendar className="size-4 text-[#064E3B]" aria-hidden="true" />
                    <span>Publish Events / Posts</span>
                  </span>
                  <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
                </Link>
              </li>
            )}
            {canViewFinance && (
              <li>
                <Link
                  href={`/org/${organization.id}/manage#org-finance-heading`}
                  className="flex min-h-11 items-center justify-between gap-2 rounded-xl border border-[#CFE0D4] bg-white px-3.5 py-2 font-semibold text-[#0F1F18] hover:border-[#064E3B]"
                >
                  <span className="flex items-center gap-2.5">
                    <Lock className="size-4 text-[#064E3B]" aria-hidden="true" />
                    <span>View Finance</span>
                  </span>
                  <ChevronRight className="size-4 text-[#475B50]" aria-hidden="true" />
                </Link>
              </li>
            )}
          </ul>
        </section>
      )}

      <OrganizationMembership
        key={`${organization.id}:${viewer?.userId || 'anonymous'}`}
        organization={organization}
        signedIn={Boolean(viewer)}
      />

      {viewer && (
        <section aria-label="Organization updates" className="editorial-surface space-y-3 rounded-2xl p-5">
          <h2 className="text-base font-bold text-[#0F1F18]">Follow this organization</h2>
          <p className="text-xs text-[#475B50]">
            Keep this organization in your private followed list. Following is separate from membership.
          </p>
          <LiveFollowButton targetId={organization.id} kind="ORGANIZATION" following={Boolean(follow?.data)} />
        </section>
      )}
    </div>
  );

  return (
    <div className="mx-auto w-full max-w-6xl min-w-0 overflow-x-clip space-y-6 px-4 py-6 sm:px-6">
      {organization.isPublic && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildOrganizationJsonLd(organization)) }}
        />
      )}

      <Link href="/organizations" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#064E3B] hover:underline">
        Back to organizations
      </Link>

      {/* Organization Masthead + Separated Body Grid matching Reference 1 & 2 */}
      <OrganizationTabsShell
        mastheadHeader={
          <div className="min-w-0">
            <div className="relative h-44 w-full overflow-hidden border-b border-[#DFE7E0] bg-[#EBF0EC] sm:h-56">
              <MediaImage src={coverSrc} alt="" className="h-full w-full object-cover" />
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#0C1712]/25 to-transparent"
              />
            </div>

            <div className="px-5 sm:px-7">
              <div className="-mt-10 flex flex-wrap items-end justify-between gap-4 sm:-mt-12">
                <div className="flex min-w-0 w-full flex-1 items-end gap-4">
                  <div
                    aria-hidden="true"
                    className="relative z-10 flex size-20 shrink-0 items-center justify-center rounded-full border-4 border-white bg-[#064E3B] text-lg font-bold text-white shadow-[var(--shadow-card)] sm:size-24 sm:text-xl"
                  >
                    {initials || 'OR'}
                  </div>
                  <div className="min-w-0 flex-1 pt-10 sm:pt-12 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h1 className="min-w-0 max-w-full [overflow-wrap:anywhere] text-2xl font-bold text-[#0F1F18] sm:text-3xl">
                        {organization.name}
                      </h1>
                      <OrganizationVerifiedBadge verified={organization.verifiedStatus === 'VERIFIED'} />
                    </div>
                    <p className="text-sm [overflow-wrap:anywhere] text-[#475B50]">
                      {organization.memberCount} {organization.memberCount === 1 ? 'active member' : 'active members'} ·{' '}
                      {organization.orgType === 'PROMOTION' ? 'Promotion Organization' : organization.category}
                      {organization.institutionAffiliation ? ` · ${organization.institutionAffiliation}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  {canPublish && (
                    <Link
                      href="/events/new"
                      className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
                    >
                      Publish event
                    </Link>
                  )}
                  {organization.canManage && (
                    <Link
                      href={`/org/${organization.id}/manage`}
                      className="btn-tactile inline-flex min-h-11 items-center rounded-full border border-[#CFE0D4] bg-[#EEF5F0] px-5 py-2 text-sm font-semibold text-[#064E3B] hover:bg-[#DCEBE0]"
                    >
                      Leader workspace
                    </Link>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-[#475B50]">
                <span className="rounded-full bg-[#EEF5F0] px-3 py-1 font-semibold text-[#064E3B]">
                  {organization.openRecruitment && organization.isPublic
                    ? 'Recruitment open'
                    : organization.openRecruitment
                    ? 'Recruitment awaits public visibility'
                    : 'Recruitment closed'}
                </span>
                {!organization.isPublic && (
                  <span className="rounded-full border border-amber-200 bg-amber-50 px-3 py-1 font-semibold text-amber-950">
                    Private workspace
                  </span>
                )}
                <span>
                  {organization.verifiedStatus === 'VERIFIED'
                    ? 'Institutional representation verified (does not audit finances or event quality).'
                    : 'Institutional representation unverified.'}
                </span>
              </div>
            </div>
          </div>
        }
        eventsCount={eventPage.events.length}
        membersCount={organization.memberCount}
        postsCount={organizationPosts.length}
        aboutSection={aboutSection}
        eventsSection={eventsSection}
        membersSection={membersSection}
        postsSection={postsSection}
        sidebar={sidebar}
      />
    </div>
  );
}
