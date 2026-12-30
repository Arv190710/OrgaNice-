import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, Bookmark, Calendar } from 'lucide-react';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { communityFiltersSchema } from '@/lib/community';
import { decodeCommunityCursor, listCommunityPosts } from '@/lib/server/community';
import { getGeneralUserDiscovery } from '@/lib/server/discovery';
import { InformationFirstEventCard } from '@/components/events/InformationFirstEventCard';
import { CommunityPostCard } from '@/components/feed/CommunityPostCard';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  title: 'Saved',
  robots: { index: false, follow: false },
};

export default async function SavedPage({
  searchParams,
}: {
  searchParams: Promise<{ cursor?: string }>;
}) {
  if (!getPublicSupabaseConfig()) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <h1 className="text-2xl font-bold text-[#0F1F18]">Saved items are unavailable</h1>
        <p className="mt-2 text-sm text-[#475B50]">
          The live service is not configured.{' '}
          <Link href="/events" className="font-semibold text-[#064E3B] underline">
            Browse events.
          </Link>
        </p>
      </div>
    );
  }

  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fsaved');

  const rawParams = await searchParams;
  const parsed = communityFiltersSchema.safeParse({
    view: 'SAVED',
    tag: '',
    cursor: rawParams.cursor,
  });

  try {
    if (!parsed.success) throw new Error('Invalid');
    decodeCommunityCursor(parsed.data.cursor);
  } catch {
    return (
      <div className="mx-auto max-w-5xl space-y-3 p-8">
        <h1 className="text-2xl font-bold text-[#0F1F18]">Invalid saved page link</h1>
        <Link href="/saved" className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline">
          Return to Saved
        </Link>
      </div>
    );
  }

  const [discovery, savedPosts] = await Promise.all([
    getGeneralUserDiscovery(identity.client, identity.userId),
    listCommunityPosts(parsed.data),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <DocumentTitle k="nav.saved" />
      <header className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <h1 className="inline-flex items-center gap-2 text-2xl font-bold tracking-tight text-[#0F1F18] sm:text-3xl">
              <Bookmark className="size-6 text-[#064E3B]" aria-hidden="true" />
              <span>
                <FeedText k="nav.saved" />
              </span>
            </h1>
            <p className="text-sm text-[#475B50]">
              <FeedText k="feed.views.savedSubtitle" />
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/feed"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
            >
              <ArrowLeft className="size-3.5" aria-hidden="true" />
              <span>
                <FeedText k="feed.views.backToHome" />
              </span>
            </Link>
            <Link
              href="/events"
              className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
            >
              <Calendar className="size-3.5" aria-hidden="true" />
              <span>
                <FeedText k="feed.views.browseAllEvents" />
              </span>
            </Link>
          </div>
        </div>
      </header>

      <section aria-labelledby="saved-events-heading" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 id="saved-events-heading" className="text-lg font-bold text-[#0F1F18]">
            <FeedText k="feed.views.savedEventsHeading" />
          </h2>
          <Link href="/events" className="text-xs font-semibold text-[#064E3B] hover:underline">
            <FeedText k="feed.views.browseAllEvents" />
          </Link>
        </div>

        {discovery.savedEvents.length > 0 ? (
          <div className="space-y-3">
            {discovery.savedEvents.map((event) => (
              <InformationFirstEventCard key={event.id} event={event} isAuthenticated />
            ))}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)]">
            <p className="text-sm font-semibold text-[#0F1F18]">
              <FeedText k="feed.views.noSavedEventsTitle" />
            </p>
            <p className="mt-1 text-xs text-[#475B50]">
              <FeedText k="feed.views.noSavedEventsDesc" />
            </p>
          </div>
        )}
      </section>

      <section aria-labelledby="saved-posts-heading" className="space-y-4 border-t border-[#DFE7E0] pt-6">
        <h2 id="saved-posts-heading" className="text-lg font-bold text-[#0F1F18]">
          <FeedText k="feed.views.savedPosts" />
        </h2>

        {savedPosts.posts.length > 0 ? (
          <div className="space-y-4">
            {savedPosts.posts.map((post) => (
              <CommunityPostCard key={post.id} post={post} signedIn />
            ))}
            {savedPosts.nextCursor && (
              <Link
                href={`/saved?${new URLSearchParams({ cursor: savedPosts.nextCursor })}`}
                className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] underline"
              >
                <FeedText k="feedExtra.moreSavedPosts" />
              </Link>
            )}
          </div>
        ) : (
          <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)]">
            <p className="text-sm font-semibold text-[#0F1F18]">
              <FeedText k="feed.views.noSavedPostsTitle" />
            </p>
            <p className="mt-1 text-xs text-[#475B50]">
              <FeedText k="feed.views.noSavedPostsDesc" />
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
