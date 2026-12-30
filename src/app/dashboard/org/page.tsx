import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  CalendarPlus,
  FileEdit,
  Landmark,
  Lock,
  MapPin,
  MessageSquarePlus,
  Shield,
  UserPlus,
  Users,
} from 'lucide-react';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { translate } from '@/lib/translations';
import { getServerLocale } from '@/lib/server/locale';
import { organizationManagerFilters } from '@/lib/organizations';
import { listCommunityPosts } from '@/lib/server/community';
import {
  getOrganizationManagement,
  getVisibleOrganization,
  listAccountOrganizations,
  listOrganizationEvents,
} from '@/lib/server/organizations';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';
import { FeedText } from '@/components/feed/FeedText';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { OrganizationVerifiedBadge, PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';
import { LocalizedEventCategory, LocalizedOrgRole } from '@/components/ui/LocalizedLabels';
import { OrganizationDashboardDocumentTitle } from './OrganizationDashboardDocumentTitle';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Organization workspaces',
  robots: { index: false, follow: false },
};

const PERMISSION_DEFINITIONS = [
  {
    key: 'manageMembersAndRoles',
    titleKey: 'orgsFlow.permManageMembersTitle',
    descKey: 'orgsFlow.permManageMembersDesc',
    icon: Users,
  },
  {
    key: 'manageRoles',
    titleKey: 'orgsFlow.permManageRolesTitle',
    descKey: 'orgsFlow.permManageRolesDesc',
    icon: Shield,
  },
  {
    key: 'editOrganization',
    titleKey: 'orgsFlow.permEditOrgTitle',
    descKey: 'orgsFlow.permEditOrgDesc',
    icon: FileEdit,
  },
  {
    key: 'publishEventsAndPosts',
    titleKey: 'orgsFlow.permPublishTitle',
    descKey: 'orgsFlow.permPublishDesc',
    icon: CalendarPlus,
  },
  {
    key: 'viewFinance',
    titleKey: 'orgsFlow.permViewFinanceTitle',
    descKey: 'orgsFlow.permViewFinanceDesc',
    icon: Landmark,
  },
] as const;

export default async function OrganizationDashboard({
  searchParams,
}: {
  searchParams: Promise<{ organization?: string | string[] }>;
}) {
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fdashboard%2Forg');
  const locale = await getServerLocale();

  const allAccountOrgs = await listAccountOrganizations(identity.client, identity.userId);
  const organizations = allAccountOrgs.filter(
    (organization) =>
      organization.membershipStatus === 'ACTIVE' &&
      (organization.permissions?.manageMembersAndRoles ||
        organization.permissions?.editOrganization ||
        ['ORG_OWNER', 'ORG_ADMIN'].includes(organization.membershipRole))
  );

  const selected = (await searchParams).organization;
  if (selected) {
    if (
      typeof selected !== 'string' ||
      !organizations.some((organization) => organization.id === selected)
    ) {
      notFound();
    }
    redirect(`/org/${selected}/manage`);
  }

  const primaryMembership =
    organizations[0] ||
    allAccountOrgs.find((org) => org.membershipStatus === 'ACTIVE') ||
    null;

  const [primaryOrg, primaryEvents, managementData, feedResult] = primaryMembership
    ? await Promise.all([
        getVisibleOrganization(primaryMembership.id).catch(() => null),
        listOrganizationEvents(primaryMembership.id).catch(() => ({ events: [], nextCursor: null })),
        (primaryMembership.permissions?.manageMembersAndRoles ||
          ['ORG_OWNER', 'ORG_ADMIN'].includes(primaryMembership.membershipRole))
          ? getOrganizationManagement(
              identity.client,
              primaryMembership.id,
              organizationManagerFilters.parse({})
            ).catch(() => null)
          : Promise.resolve(null),
        listCommunityPosts({ view: 'FOR_YOU', tag: '' }).catch(() => ({ posts: [], nextCursor: null })),
      ])
    : [null, { events: [], nextCursor: null }, null, { posts: [], nextCursor: null }];

  const orgPosts = primaryOrg
    ? feedResult.posts.filter((post) => post.organizationId === primaryOrg.id).slice(0, 4)
    : [];

  const upcomingOrgEvents = primaryEvents.events.filter((e) => !e.cancelled_at);
  const perms = primaryMembership?.permissions || {
    manageMembersAndRoles: false,
    editOrganization: false,
    publishEventsAndPosts: false,
    viewFinance: false,
  };
  const canManageRoles = primaryMembership?.membershipRole === 'ORG_OWNER';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 lg:py-8">
      <OrganizationDashboardDocumentTitle />
      {/* Workspace Selector Header (preserves exact tests & quick switching across managed orgs) */}
      <div className="flex min-w-0 flex-col gap-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#047857]">
            <FeedText k="organizationDashboard.eyebrow" />
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#0F1F18]">
            <FeedText k="organizationDashboard.title" />
          </h1>
          <p className="mt-1 text-sm text-[#475B50]">
            <FeedText k="organizationDashboard.description" />
          </p>
        </div>

        {organizations.length > 0 && (
          <form action="/dashboard/org" className="flex min-w-0 w-full flex-wrap items-end gap-2.5 lg:w-auto">
            <label className="block min-w-0 w-full flex-1 text-xs font-semibold text-[#475B50] sm:w-auto">
              <FeedText k="orgsFlow.dashboardOrgWorkspace" />
              <select
                name="organization"
                defaultValue={organizations[0].id}
                className="mt-1 block min-h-11 w-full max-w-full rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 py-2 text-sm font-medium text-[#0F1F18]"
              >
                {organizations.map((organization) => (
                  <option key={organization.id} value={organization.id}>
                    {organization.name} ({translate(locale, `labels.orgRole.${organization.membershipRole}`)})
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="btn-tactile min-h-11 shrink-0 rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              <FeedText k="orgsFlow.dashboardOpenWorkspace" />
            </button>
          </form>
        )}
      </div>

      {!primaryOrg || !primaryMembership ? (
        <section className="rounded-2xl border border-[#DFE7E0] bg-white p-8 text-center space-y-4">
          <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-[#EEF5F0] text-[#064E3B]">
            <Building2 className="size-6" aria-hidden="true" />
          </div>
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#0F1F18]">
              <FeedText k="organizationDashboard.emptyTitle" />
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#475B50]">
              <FeedText k="organizationDashboard.emptyDescription" />
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3">
            <Link
              href="/organizations"
              className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927]"
            >
              <FeedText k="organizationDashboard.browseOrganizations" />
            </Link>
            <Link
              href="/partners"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-white px-5 text-sm font-semibold text-[#0F1F18] hover:bg-[#F9FAF8]"
            >
              <FeedText k="organizationDashboard.createOrJoinPromotionOrg" />
            </Link>
          </div>
        </section>
      ) : (
        <>
          {/* Organization Header Identity & Actions */}
          <section
            aria-labelledby="org-hub-masthead"
            className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
              <div className="flex min-w-0 items-start gap-4">
                <AvatarBadge
                  src={primaryOrg.logoUrl || null}
                  name={primaryOrg.name}
                  className="size-16 shrink-0 text-base sm:size-20 sm:text-lg"
                />
                <div className="min-w-0 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="org-hub-masthead" className="text-xl font-bold text-[#0F1F18] sm:text-2xl">
                      {primaryOrg.name}
                    </h2>
                    <OrganizationVerifiedBadge verified={primaryOrg.verifiedStatus === 'VERIFIED'} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-[#475B50]">
                    <span className="font-semibold text-[#047857]">
                      <LocalizedEventCategory category={primaryOrg.category} />
                    </span>
                    {primaryOrg.institutionAffiliation && (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="size-3.5 text-[#047857]" aria-hidden="true" />
                        <span>{primaryOrg.institutionAffiliation}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1">
                      <Users className="size-3.5 text-[#047857]" aria-hidden="true" />
                      <span>
                        <FeedText
                          k="feedExtra.memberCount"
                          values={{
                            count: primaryOrg.memberCount,
                            word: translate(
                              locale,
                              primaryOrg.memberCount === 1 ? 'feedExtra.memberOne' : 'feedExtra.memberMany'
                            ),
                          }}
                        />
                      </span>
                    </span>
                    <span className="rounded-md border border-[#DFE7E0] bg-[#EEF5F0] px-2 py-0.5 font-semibold text-[#064E3B]">
                      <FeedText k={primaryOrg.openRecruitment ? 'orgsFlow.recruitmentOpen' : 'orgsFlow.recruitmentClosed'} />
                    </span>
                  </div>
                  {primaryOrg.mission && (
                    <p className="max-w-2xl text-sm leading-relaxed text-[#475B50]">
                      {primaryOrg.mission}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <Link
                  href={`/org/${primaryOrg.slug}`}
                  className="inline-flex min-h-11 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3.5 text-xs font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]"
                >
                  <FeedText k="orgsFlow.dashboardOpenPublic" />
                </Link>
                {(perms.editOrganization || ['ORG_OWNER', 'ORG_ADMIN'].includes(primaryMembership.membershipRole)) && (
                  <Link
                    href={`/org/${primaryOrg.id}/manage`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-3.5 text-xs font-semibold text-[#0F1F18] hover:border-[#047857]"
                  >
                    <FileEdit className="size-3.5 text-[#047857]" aria-hidden="true" />
                    <span><FeedText k="orgsFlow.dashboardEditOrg" /></span>
                  </Link>
                )}
                {(perms.manageMembersAndRoles || ['ORG_OWNER', 'ORG_ADMIN'].includes(primaryMembership.membershipRole)) && (
                  <Link
                    href={`/org/${primaryOrg.id}/manage#organization-roster-heading`}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-3.5 text-xs font-semibold text-[#0F1F18] hover:border-[#047857]"
                  >
                    <UserPlus className="size-3.5 text-[#047857]" aria-hidden="true" />
                    <span><FeedText k="orgsFlow.dashboardInviteMembers" /></span>
                  </Link>
                )}
                {perms.publishEventsAndPosts && (
                  <>
                    <Link
                      href="/events/new"
                      className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
                    >
                      <CalendarPlus className="size-3.5" aria-hidden="true" />
                      <span><FeedText k="events.createEvent" /></span>
                    </Link>
                    <Link
                      href="/feed#compose"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#047857] bg-[#EEF5F0] px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4]"
                    >
                      <MessageSquarePlus className="size-3.5" aria-hidden="true" />
                      <span><FeedText k="orgsFlow.dashboardCreatePost" /></span>
                    </Link>
                    <Link
                      href="/notula"
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-3.5 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                    >
                      <span>Notula AI</span>
                    </Link>
                    <Link
                      href={`/archives?organizationId=${primaryOrg.id}`}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-3.5 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                    >
                      <span>Org Archive</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          </section>

          {/* Main 2-column Organization Hub */}
          <div className="grid min-w-0 grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left Main Stream (Overview, Events, Community Activity) */}
            <div className="min-w-0 space-y-6 lg:col-span-8">
              {/* A. Organization Overview */}
              <section aria-labelledby="org-overview-heading" className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
                <h2 id="org-overview-heading" className="text-base font-bold text-[#0F1F18]">
                  <FeedText k="orgsFlow.dashboardOverview" />
                </h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3">
                    <p className="text-xs font-medium text-[#475B50]"><FeedText k="orgsFlow.dashboardStatActiveEvents" /></p>
                    <p className="mt-1 text-xl font-bold text-[#0F1F18]">{upcomingOrgEvents.length}</p>
                  </div>
                  <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3">
                    <p className="text-xs font-medium text-[#475B50]"><FeedText k="orgsFlow.dashboardStatRecentPosts" /></p>
                    <p className="mt-1 text-xl font-bold text-[#0F1F18]">{orgPosts.length}</p>
                  </div>
                  <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3">
                    <p className="text-xs font-medium text-[#475B50]"><FeedText k="orgsFlow.dashboardStatActiveMembers" /></p>
                    <p className="mt-1 text-xl font-bold text-[#0F1F18]">{primaryOrg.memberCount}</p>
                  </div>
                  <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3">
                    <p className="text-xs font-medium text-[#475B50]"><FeedText k="orgsFlow.dashboardStatRecruitment" /></p>
                    <p className="mt-1 text-sm font-bold text-[#064E3B]">
                      <FeedText k={primaryOrg.openRecruitment ? 'orgsFlow.statusOpen' : 'orgsFlow.statusClosed'} />
                    </p>
                  </div>
                </div>
              </section>

              {/* B. Organization Events */}
              <section aria-labelledby="org-events-hub-heading" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="org-events-hub-heading" className="text-lg font-bold text-[#0F1F18]">
                      <FeedText k="orgsFlow.dashboardEventsHeading" />
                    </h2>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="orgsFlow.dashboardEventsDesc" values={{ name: primaryOrg.name }} />
                    </p>
                  </div>
                  {perms.publishEventsAndPosts && (
                    <Link
                      href="/events/new"
                      className="btn-tactile inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#043927]"
                    >
                      <CalendarPlus className="size-3.5" aria-hidden="true" />
                      <span><FeedText k="events.createEvent" /></span>
                    </Link>
                  )}
                </div>

                {primaryEvents.events.length > 0 ? (
                  <div className="space-y-3">
                    {primaryEvents.events.slice(0, 6).map((event) => (
                      <InformationFirstEventCard
                        key={event.id}
                        event={event}
                        isAuthenticated
                        showManageLink
                      />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#DFE7E0] bg-white p-6 space-y-2">
                    <p className="text-sm font-semibold text-[#0F1F18]"><FeedText k="orgsFlow.dashboardNoEventsTitle" /></p>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="orgsFlow.dashboardNoEventsDesc" values={{ name: primaryOrg.name }} />
                    </p>
                  </div>
                )}
              </section>

              {/* C. Community Activity */}
              <section aria-labelledby="org-activity-hub-heading" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="org-activity-hub-heading" className="text-lg font-bold text-[#0F1F18]">
                      <FeedText k="orgsFlow.dashboardCommunityActivity" />
                    </h2>
                    <p className="text-xs text-[#475B50]">
                      <FeedText k="orgsFlow.dashboardCommunityActivityDesc" values={{ name: primaryOrg.name }} />
                    </p>
                  </div>
                  {perms.publishEventsAndPosts && (
                    <Link href="/feed#compose" className="text-xs font-semibold text-[#064E3B] hover:underline">
                      <FeedText k="orgsFlow.dashboardCreatePost" />
                    </Link>
                  )}
                </div>

                {orgPosts.length > 0 ? (
                  <div className="space-y-3">
                    {orgPosts.map((post) => (
                      <CommunityPostCard key={post.id} post={post} signedIn />
                    ))}
                  </div>
                ) : (
                  <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5">
                    <p className="text-sm text-[#475B50]">
                      <FeedText k="orgsFlow.dashboardNoPostsDesc" values={{ name: primaryOrg.name }} />
                    </p>
                  </div>
                )}
              </section>
            </div>

            {/* Right Sidebar: Member Overview + Permission-Gated Management */}
            <aside className="min-w-0 space-y-5 lg:col-span-4">
              {/* D. Member Overview */}
              <section aria-labelledby="org-member-overview-heading" className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 id="org-member-overview-heading" className="text-sm font-bold text-[#0F1F18]">
                    <FeedText k="orgsFlow.dashboardMemberOverview" values={{ count: primaryOrg.memberCount }} />
                  </h2>
                  {(perms.manageMembersAndRoles || ['ORG_OWNER', 'ORG_ADMIN'].includes(primaryMembership.membershipRole)) && (
                    <Link
                      href={`/org/${primaryOrg.id}/manage#organization-roster-heading`}
                      className="text-xs font-semibold text-[#064E3B] hover:underline"
                    >
                      <FeedText k="orgsFlow.dashboardManageMembers" />
                    </Link>
                  )}
                </div>

                {managementData && managementData.members.length > 0 ? (
                  <ul className="space-y-2.5">
                    {managementData.members.slice(0, 6).map((member) => (
                      <li
                        key={member.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DFE7E0]/80 bg-[#F9FAF8] p-2.5"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <AvatarBadge name={member.name} className="size-8 shrink-0 text-xs" />
                          <div className="min-w-0">
                            <div className="flex items-center gap-1">
                              <p className="truncate text-xs font-bold text-[#0F1F18]">{member.name}</p>
                              <PersonalVerifiedBadge verified={member.isPersonalVerified} compact />
                            </div>
                            <p className="truncate text-[11px] text-[#475B50]">
                              <LocalizedOrgRole role={member.role} />
                            </p>
                          </div>
                        </div>
                        <span className="shrink-0 rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#064E3B]">
                          {member.status}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="orgsFlow.dashboardRosterRestricted" />{' '}
                    <span className="font-semibold text-[#0F1F18]">
                      <LocalizedOrgRole role={primaryMembership.membershipRole} />
                    </span>
                    .
                  </p>
                )}
              </section>

              {/* E. Organization Management (Explicit Permission Labels) */}
              <section
                aria-labelledby="org-management-permissions-heading"
                className="rounded-2xl border border-[#DFE7E0] bg-[#EEF5F0] p-5 shadow-[var(--shadow-card)] space-y-3"
              >
                <div className="space-y-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#064E3B]">
                    <FeedText k="orgsFlow.dashboardOrgMgmtEyebrow" />
                  </p>
                  <h2 id="org-management-permissions-heading" className="text-base font-bold text-[#0F1F18]">
                    <FeedText k="orgsFlow.dashboardRoleCapabilities" />
                  </h2>
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="orgsFlow.dashboardActiveRole" />{' '}
                    <span className="font-semibold text-[#0F1F18]">
                      <LocalizedOrgRole role={primaryMembership.membershipRole} />
                    </span>
                  </p>
                </div>

                <ul className="space-y-2">
                  {PERMISSION_DEFINITIONS.map((item) => {
                    const Icon = item.icon;
                    const allowed =
                      item.key === 'manageRoles'
                        ? canManageRoles
                        : Boolean(perms[item.key]);
                    return (
                      <li
                        key={item.key}
                        className="rounded-xl border border-[#DFE7E0] bg-white p-3 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0F1F18]">
                            {allowed ? (
                              <Icon className="size-3.5 text-[#047857]" aria-hidden="true" />
                            ) : (
                              <Lock className="size-3.5 text-[#475B50]" aria-hidden="true" />
                            )}
                            <span><FeedText k={item.titleKey} /></span>
                          </span>
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                              allowed
                                ? 'bg-[#EEF5F0] text-[#064E3B]'
                                : 'bg-[#F9FAF8] text-[#475B50]'
                            }`}
                          >
                            <FeedText k={allowed ? 'orgsFlow.statusEnabled' : 'orgsFlow.statusRestricted'} />
                          </span>
                        </div>
                        <p className="text-[11px] leading-relaxed text-[#475B50]">
                          <FeedText k={item.descKey} />
                        </p>
                      </li>
                    );
                  })}
                </ul>

                {(perms.manageMembersAndRoles || perms.editOrganization) && (
                  <Link
                    href={`/org/${primaryOrg.id}/manage`}
                    className="btn-tactile inline-flex min-h-11 w-full items-center justify-between rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
                  >
                    <span><FeedText k="orgsFlow.dashboardOpenSettings" /></span>
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </Link>
                )}
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  );
}
