import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Search, TrendingUp } from 'lucide-react';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { translate } from '@/lib/translations';
import { getServerLocale } from '@/lib/server/locale';
import { INTEREST_CATALOG } from '@/lib/discovery';
import { getTrendingTags, searchTags } from '@/lib/server/tags';
import { normalizeTag } from '@/lib/tags';
import { AdminTagMergeForm } from '@/components/tags/AdminTagMergeForm';
import { TagChip } from '@/components/ui/TagChip';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { TopicsSearchInput } from './TopicsSearchInput';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Explore Topics & Tags · OrgaNice',
  description: 'Browse trending community topics, interest categories, and tagged events on OrgaNice.',
};

export default async function TagsIndexPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const rawQ = (await searchParams).q;
  const query = typeof rawQ === 'string' ? rawQ.slice(0, 60) : '';

  const [locale, identity, matchingTags, trendingTags] = await Promise.all([
    getServerLocale(),
    getVerifiedIdentity(),
    searchTags(query, 40),
    getTrendingTags(12),
  ]);

  const isPlatformAdmin = identity?.profile.role === 'PLATFORM_ADMIN';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <DocumentTitle k="topics.title" />
      <header className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#047857]">
              <Compass className="size-3.5" aria-hidden="true" />
              <span><FeedText k="topics.eyebrow" /></span>
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              <FeedText k="topics.title" />
            </h1>
            <p className="max-w-2xl text-sm text-[#475B50]">
              <FeedText k="topics.subtitle" />
            </p>
          </div>

          {identity && (
            <Link
              href="/settings#profile-topics-heading"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              <span><FeedText k="topics.manageInterests" /></span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        <form action="/topics" method="GET" className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-h-11 flex-1 min-w-[220px] items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 focus-within:border-[#047857] focus-within:bg-white">
            <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
            <label htmlFor="tags-search-input" className="sr-only">
              <FeedText k="topics.filterTags" />
            </label>
            <TopicsSearchInput defaultValue={query} />
          </div>
          <button
            type="submit"
            className="btn-tactile min-h-11 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]"
          >
            <FeedText k="topics.filterTags" />
          </button>
          {query && (
            <Link href="/topics" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#064E3B] underline">
              <FeedText k="topicsFlow.clear" />
            </Link>
          )}
        </form>
      </header>

      {/* Trending Tags based strictly on real published activity */}
      {trendingTags.length > 0 && !query && (
        <section aria-labelledby="trending-tags-heading" className="space-y-3">
          <h2 id="trending-tags-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
            <TrendingUp className="size-4 text-[#047857]" aria-hidden="true" />
            <span><FeedText k="topicsFlow.activeTrendingTags" /></span>
          </h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {trendingTags.map((tag) => (
              <Link
                key={tag.slug}
                href={`/topics/${tag.slug}`}
                className="flex flex-col justify-between rounded-2xl border border-[#DFE7E0] bg-white p-4 transition-colors hover:border-[#047857] hover:bg-[#EEF5F0]"
              >
                <div className="space-y-1">
                  <p className="text-sm font-bold text-[#064E3B]">#{tag.name}</p>
                  {tag.categoryDomain && (
                    <p className="text-xs text-[#475B50]">{tag.categoryDomain}</p>
                  )}
                </div>
                <p className="mt-3 text-xs font-medium text-[#475B50]">
                  <FeedText
                    k="topicsFlow.summaryLine"
                    values={{
                      events: tag.eventCount,
                      eventWord: translate(locale, tag.eventCount === 1 ? 'topicsFlow.eventOne' : 'topicsFlow.eventMany'),
                      orgs: tag.orgCount,
                      orgWord: translate(locale, tag.orgCount === 1 ? 'topicsFlow.orgOne' : 'topicsFlow.orgMany'),
                      posts: tag.postCount,
                      postWord: translate(locale, tag.postCount === 1 ? 'topicsFlow.postOne' : 'topicsFlow.postMany'),
                    }}
                  />
                </p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Search Results or Canonical Categories Grid */}
      {query ? (
        <section aria-labelledby="tag-search-results-heading" className="space-y-3">
          <h2 id="tag-search-results-heading" className="text-lg font-bold text-[#0F1F18]">
            <FeedText k="topicsFlow.matchingTagsHeading" values={{ count: matchingTags.length }} />
          </h2>
          {matchingTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {matchingTags.map((tag) => (
                <TagChip
                  key={tag.slug}
                  tag={`${tag.name}${tag.eventCount > 0 ? ` (${tag.eventCount} ${translate(locale, tag.eventCount === 1 ? 'topicsFlow.eventOne' : 'topicsFlow.eventMany')})` : ''}`}
                  slug={tag.slug}
                  size="md"
                  variant="emerald"
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-[#DFE7E0] bg-white p-5 text-sm text-[#475B50]">
              <FeedText k="topicsFlow.noMatchingTags" values={{ query }} />
            </p>
          )}
        </section>
      ) : (
        <section aria-labelledby="tag-categories-heading" className="space-y-4">
          <h2 id="tag-categories-heading" className="text-lg font-bold text-[#0F1F18]">
            <FeedText k="topics.categoriesHeading" />
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {INTEREST_CATALOG.map((category) => (
              <div
                key={category.slug}
                className="rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <Link
                    href={`/topics/${category.slug}`}
                    className="text-base font-bold text-[#0F1F18] hover:text-[#064E3B] hover:underline"
                  >
                    #{category.label}
                  </Link>
                  <Link
                    href={`/topics/${category.slug}`}
                    className="text-xs font-semibold text-[#064E3B] hover:underline"
                  >
                    <FeedText k="topics.explore" />
                  </Link>
                </div>
                {category.subTags.length > 0 ? (
                  <div className="flex flex-wrap gap-1.5">
                    {category.subTags.map((sub) => (
                      <TagChip
                        key={sub}
                        tag={sub}
                        slug={normalizeTag(sub)}
                        size="sm"
                        variant="subtle"
                      />
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-[#475B50]">
                    <FeedText k="topicsFlow.openCategoryDesc" values={{ label: category.label.toLowerCase() }} />
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {isPlatformAdmin && <AdminTagMergeForm tags={matchingTags} />}
    </div>
  );
}
