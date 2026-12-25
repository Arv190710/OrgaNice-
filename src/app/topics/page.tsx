import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Compass, Search, TrendingUp } from 'lucide-react';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { INTEREST_CATALOG } from '@/lib/discovery';
import { getTrendingTags, searchTags } from '@/lib/server/tags';
import { normalizeTag } from '@/lib/tags';
import { AdminTagMergeForm } from '@/components/tags/AdminTagMergeForm';
import { TagChip } from '@/components/ui/TagChip';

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

  const [identity, matchingTags, trendingTags] = await Promise.all([
    getVerifiedIdentity(),
    searchTags(query, 40),
    getTrendingTags(12),
  ]);

  const isPlatformAdmin = identity?.profile.role === 'PLATFORM_ADMIN';

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-8 sm:px-6">
      <header className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#047857]">
              <Compass className="size-3.5" aria-hidden="true" />
              <span>Unified Discovery Ecosystem</span>
            </p>
            <h1 className="text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              Explore Topics &amp; Tags
            </h1>
            <p className="max-w-2xl text-sm text-[#475B50]">
              Every tag links directly across events, active organizations, community posts, and your personal interests.
            </p>
          </div>

          {identity && (
            <Link
              href="/settings#profile-topics-heading"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              <span>Manage your interests</span>
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          )}
        </div>

        <form action="/topics" method="GET" className="flex flex-wrap items-center gap-2.5">
          <div className="flex min-h-11 flex-1 min-w-[220px] items-center gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 focus-within:border-[#047857] focus-within:bg-white">
            <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
            <label htmlFor="tags-search-input" className="sr-only">
              Search topics and tags
            </label>
            <input
              id="tags-search-input"
              type="search"
              name="q"
              defaultValue={query}
              placeholder="Search topics like Sustainability, Robotics, Volunteering..."
              maxLength={60}
              className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] placeholder:text-[#475B50] focus:outline-none"
            />
          </div>
          <button
            type="submit"
            className="btn-tactile min-h-11 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]"
          >
            Filter tags
          </button>
          {query && (
            <Link href="/topics" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#064E3B] underline">
              Clear
            </Link>
          )}
        </form>
      </header>

      {/* Trending Tags based strictly on real published activity */}
      {trendingTags.length > 0 && !query && (
        <section aria-labelledby="trending-tags-heading" className="space-y-3">
          <h2 id="trending-tags-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
            <TrendingUp className="size-4 text-[#047857]" aria-hidden="true" />
            <span>Active Trending Tags</span>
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
                  {tag.eventCount} events · {tag.orgCount} orgs · {tag.postCount} posts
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
            Matching Tags ({matchingTags.length})
          </h2>
          {matchingTags.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {matchingTags.map((tag) => (
                <TagChip
                  key={tag.slug}
                  tag={`${tag.name}${tag.eventCount > 0 ? ` (${tag.eventCount} events)` : ''}`}
                  slug={tag.slug}
                  size="md"
                  variant="emerald"
                />
              ))}
            </div>
          ) : (
            <p className="rounded-2xl border border-[#DFE7E0] bg-white p-5 text-sm text-[#475B50]">
              No existing tags match &ldquo;{query}&rdquo;. Event organizers can create new canonical tags while publishing an event.
            </p>
          )}
        </section>
      ) : (
        <section aria-labelledby="tag-categories-heading" className="space-y-4">
          <h2 id="tag-categories-heading" className="text-lg font-bold text-[#0F1F18]">
            Interest Categories &amp; Related Tags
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
                    Explore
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
                    Open category for upcoming {category.label.toLowerCase()} gatherings and clubs.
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
