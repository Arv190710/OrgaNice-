import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft, Calendar, Tag } from 'lucide-react';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { translate } from '@/lib/translations';
import { getServerLocale } from '@/lib/server/locale';
import { discoverTagHub } from '@/lib/server/tags';
import type { VisibleOrganization } from '@/lib/organizations';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { OrganizationDiscoveryCard } from '@/components/organizations/OrganizationDiscoveryCard';
import { FeedText } from '@/components/feed/FeedText';
import { TagChip } from '@/components/ui/TagChip';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  return {
    title: `#${slug} · Topic Discovery · OrgaNice`,
    description: `Events, organizations, and community posts tagged with #${slug} on OrgaNice.`,
  };
}

export default async function TagHubPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const [locale, identity, hub] = await Promise.all([
    getServerLocale(),
    getVerifiedIdentity(),
    discoverTagHub(slug),
  ]);

  if (!hub) notFound();

  const mappedOrgs: VisibleOrganization[] = hub.organizations.map((org) => ({
    id: org.id,
    name: org.name,
    slug: org.slug,
    category: org.category,
    mission: org.description,
    vision: '',
    description: org.description,
    institutionAffiliation: '',
    logoUrl: org.logoUrl || '',
    coverUrl: '',
    websiteUrl: '',
    openRecruitment: org.isRecruiting,
    verifiedStatus: org.verifiedStatus === 'VERIFIED' ? 'VERIFIED' : 'NOT_VERIFIED',
    isPublic: true,
    memberCount: org.memberCount,
    viewerRole: null,
    viewerStatus: null,
    viewerMembershipId: null,
    viewerMembershipRevision: null,
    canManage: false,
    canManageRoles: false,
    revision: null,
    activeOwnerCount: null,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <div className="space-y-4">
        <Link
          href="/topics"
          className="inline-flex min-h-10 items-center gap-1.5 text-sm font-semibold text-[#064E3B] hover:underline"
        >
          <ArrowLeft className="size-4" aria-hidden="true" />
          <span><FeedText k="topicsFlow.allTopics" /></span>
        </Link>

        <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-[#EEF5F0] text-[#064E3B]">
                  <Tag className="size-4" aria-hidden="true" />
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
                  #{hub.name}
                </h1>
                {hub.categoryDomain && (
                  <span className="rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2.5 py-0.5 text-xs font-semibold text-[#475B50]">
                    {hub.categoryDomain}
                  </span>
                )}
              </div>
              <p className="text-sm text-[#475B50]">
                <FeedText
                  k="topicsFlow.summaryLine"
                  values={{
                    events: hub.events.length,
                    eventWord: translate(locale, hub.events.length === 1 ? 'topicsFlow.eventOne' : 'topicsFlow.eventMany'),
                    orgs: mappedOrgs.length,
                    orgWord: translate(locale, mappedOrgs.length === 1 ? 'topicsFlow.orgOne' : 'topicsFlow.orgMany'),
                    posts: hub.posts.length,
                    postWord: translate(locale, hub.posts.length === 1 ? 'topicsFlow.postOne' : 'topicsFlow.postMany'),
                  }}
                />
              </p>
            </div>

            {identity && (
              <Link
                href="/settings#profile-topics-heading"
                className="inline-flex min-h-11 items-center rounded-xl border border-[#047857] bg-[#EEF5F0] px-4 text-xs font-semibold text-[#064E3B] hover:bg-[#E1EDE4]"
              >
                <FeedText k="topicsFlow.followInInterests" />
              </Link>
            )}
          </div>

          {hub.relatedTags.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-[#DFE7E0]/70 pt-3">
              <span className="text-xs font-semibold text-[#475B50]"><FeedText k="topicsFlow.relatedTagsLabel" /></span>
              {hub.relatedTags.map((rel) => (
                <TagChip
                  key={rel.slug}
                  tag={rel.name}
                  slug={rel.slug}
                  size="sm"
                  variant="subtle"
                />
              ))}
            </div>
          )}
        </header>
      </div>

      {/* Prioritized Events Section */}
      <section aria-labelledby="tag-events-heading" className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="tag-events-heading" className="inline-flex items-center gap-2 text-xl font-bold text-[#0F1F18]">
            <Calendar className="size-5 text-[#047857]" aria-hidden="true" />
            <span><FeedText k="topicsFlow.eventsInTag" values={{ tag: hub.name }} /></span>
          </h2>
          <Link href="/events" className="text-xs font-semibold text-[#064E3B] hover:underline">
            <FeedText k="topicsFlow.exploreFullDirectory" />
          </Link>
        </div>

        {hub.events.length > 0 ? (
          <div className="space-y-4">
            {hub.events.map((event) => (
              <InformationFirstEventCard
                key={event.id}
                event={event}
                isAuthenticated={Boolean(identity)}
              />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DFE7E0] bg-white p-6 space-y-2">
            <p className="text-sm font-semibold text-[#0F1F18]">
              <FeedText k="topicsFlow.noEventsForTag" values={{ tag: hub.name }} />
            </p>
            <p className="text-xs text-[#475B50]">
              <FeedText k="topicsFlow.noEventsForTagDesc" />
            </p>
          </div>
        )}
      </section>

      {/* Associated Organizations */}
      <section aria-labelledby="tag-orgs-heading" className="space-y-4">
        <h2 id="tag-orgs-heading" className="text-xl font-bold text-[#0F1F18]">
          <FeedText k="topicsFlow.orgsInTag" values={{ tag: hub.name }} />
        </h2>
        {mappedOrgs.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {mappedOrgs.map((org) => (
              <OrganizationDiscoveryCard key={org.id} organization={org} />
            ))}
          </div>
        ) : (
          <p className="rounded-2xl border border-[#DFE7E0] bg-white p-5 text-sm text-[#475B50]">
            <FeedText k="topicsFlow.noOrgsForTag" values={{ tag: hub.name }} />
          </p>
        )}
      </section>

      {/* Community Posts */}
      {hub.posts.length > 0 && (
        <section aria-labelledby="tag-posts-heading" className="space-y-4">
          <h2 id="tag-posts-heading" className="text-xl font-bold text-[#0F1F18]">
            <FeedText k="topicsFlow.postsInTag" values={{ tag: hub.name }} />
          </h2>
          <div className="space-y-3">
            {hub.posts.map((post) => (
              <article
                key={post.id}
                className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] space-y-2"
              >
                <div className="flex items-center justify-between gap-2 text-xs text-[#475B50]">
                  <span className="font-semibold text-[#0F1F18]">{post.authorName}</span>
                  <span>{post.createdAt ? post.createdAt.slice(0, 10) : ''}</span>
                </div>
                <p className="line-clamp-3 text-sm text-[#0F1F18]">{post.content}</p>
                <Link href={`/posts/${post.id}`} className="inline-flex text-xs font-semibold text-[#064E3B] hover:underline">
                  <FeedText k="topicsFlow.viewPost" />
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
