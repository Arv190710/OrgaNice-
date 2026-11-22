import type { CampaignItem, EventItem, OrganizationFollow, OrganizationMembership, Persona, PostItem, UserConnection, UserFollow } from '../types';
import { areConnected } from '../relationships';

export interface FeedContext {
  viewer: Persona;
  connections: UserConnection[];
  memberships: OrganizationMembership[];
  follows: OrganizationFollow[];
  userFollows: UserFollow[];
  events: EventItem[];
  campaigns: CampaignItem[];
  now: number;
  impressions?: Record<string, number>;
  saves?: Record<string, number>;
  authorAffinity?: Record<string, number>;
  seenPostIds?: string[];
  mutedAuthorIds?: string[];
}

export function postTimestamp(post: PostItem) {
  const timestamp = Date.parse(post.createdAt);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

export function canViewPost(post: PostItem, context: Pick<FeedContext, 'viewer' | 'connections' | 'memberships'>) {
  if (post.authorId === context.viewer.id) return true;
  if (post.audience === 'CONNECTIONS') return areConnected(context.connections, context.viewer.id, post.authorId);
  if (post.audience === 'MEMBERS') return Boolean(post.organizationId && context.memberships.some((m) =>
    m.organizationId === post.organizationId && m.userId === context.viewer.id && m.status === 'ACTIVE'));
  return true;
}

export function isFollowedPost(post: PostItem, context: FeedContext) {
  // Organization representatives retain their personal author ID for edit ownership.
  // An organization post must match an organization follow, rather than leaking in via its author.
  const organizationId = post.organizationId ||
    (context.follows.some((follow) => follow.organizationId === post.authorId) ? post.authorId : undefined);
  return organizationId
    ? context.follows.some((f) => f.userId === context.viewer.id && f.organizationId === organizationId)
    : context.userFollows.some((f) => f.userId === context.viewer.id && f.targetUserId === post.authorId);
}

function wilsonQuality(successes: number, impressions: number) {
  if (impressions <= 0) return 0;
  const z = 1.96;
  const ratio = Math.min(impressions, Math.max(0, successes)) / impressions;
  return (ratio + z * z / (2 * impressions) - z * Math.sqrt((ratio * (1 - ratio) + z * z / (4 * impressions)) / impressions)) /
    (1 + z * z / impressions);
}

const tokens = (text: string) => text.toLowerCase().match(new RegExp('[\\p{L}\\p{N}]+', 'gu')) || [];

/** Deterministic local v1. Live pagination and interaction logging are separate repository work. */
export function rankFeed(posts: PostItem[], context: FeedContext) {
  const interests = new Set(tokens([...(context.viewer.eventPreferences || []), ...(context.viewer.skills || [])].join(' ')));
  const candidates = posts.filter((post) => canViewPost(post, context) && !context.mutedAuthorIds?.includes(post.authorId)).flatMap((post) => {
    const event = context.events.find((item) => item.id === post.eventId);
    const campaign = context.campaigns.find((item) => item.id === post.campaignId);
    if (campaign && (campaign.status !== 'ACTIVE' || Date.parse(campaign.deadline) < context.now)) return [];
    const followed = isFollowedPost(post, context);
    const affinity = Math.max(followed ? 0.7 : 0, Math.min(1, Math.max(0, context.authorAffinity?.[post.authorId] || 0)));
    const itemTokens = new Set(tokens([post.content, ...(post.tags || []), ...(event?.tags || [])].join(' ')));
    const matches = Array.from(interests).filter((interest) => itemTokens.has(interest));
    const interest = interests.size ? matches.length / interests.size : 0;
    const timestamp = postTimestamp(post);
    const ageHours = Math.max(0, context.now - timestamp) / 3_600_000;
    let freshness = timestamp ? Math.pow(0.5, ageHours / (post.type === 'JOURNAL' || post.type === 'RECAP' ? 96 : 24)) : 0;
    if (event) {
      const daysUntil = (Date.parse(event.date) - context.now) / 86_400_000;
      freshness = daysUntil >= 0 ? 1 / (1 + daysUntil / 7) : 0;
    } else if (campaign) {
      freshness = 1 / (1 + Math.max(0, Date.parse(campaign.deadline) - context.now) / 86_400_000 / 7);
    }
    const quality = wilsonQuality(post.likes + post.commentsCount * 4 + post.sharesCount * 5 + (context.saves?.[post.id] || 0) * 3, context.impressions?.[post.id] || 0);
    const trust = post.isVerifiedOrg ? 1 : 0;
    const seenPenalty = context.seenPostIds?.includes(post.id) ? 0.7 : 0;
    const score = (0.30 * affinity + 0.25 * interest + 0.20 * freshness + 0.15 * quality + 0.10 * trust) * (1 - seenPenalty);
    const reason = followed ? `Because you follow ${post.authorName}` : matches.length ? `Matches your interest in ${matches[0]}` :
      event && Date.parse(event.date) >= context.now ? 'An upcoming campus event' : 'From your campus community';
    return [{ item: post, score, reason, terms: { affinity, interest, freshness, quality, trust, seenPenalty } }];
  }).sort((a, b) => b.score - a.score || postTimestamp(b.item) - postTimestamp(a.item) || a.item.id.localeCompare(b.item.id));

  const result: typeof candidates = [];
  while (candidates.length) {
    // Apply a short-term repeat-author penalty and diversity constraints without hiding all remaining posts.
    const lastAuthor = result[result.length - 1]?.item.authorId;
    candidates.sort((a, b) => b.score * (b.item.authorId === lastAuthor ? .8 : 1) - a.score * (a.item.authorId === lastAuthor ? .8 : 1));
    const index = candidates.findIndex((candidate) => {
      const repeats = result.length >= 2 && result.slice(-2).every((item) => item.item.authorId === candidate.item.authorId);
      const repeatsCampaign = candidate.item.type === 'CAMPAIGN' && result.slice(-7).some((item) => item.item.type === 'CAMPAIGN');
      return !repeats && !repeatsCampaign;
    });
    const next = candidates.splice(index < 0 ? 0 : index, 1)[0];
    result.push(next);
  }
  const eventIndex = result.findIndex((entry) => entry.item.eventId && context.events.some((event) =>
    event.id === entry.item.eventId && Date.parse(event.date) >= context.now));
  if (eventIndex >= 6) result.splice(5, 0, result.splice(eventIndex, 1)[0]);
  return result;
}
