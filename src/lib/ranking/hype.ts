import { EventItem, PostItem } from '../types';
import { extractHashtags, normalizeTag } from '../tags';
import { eventCategoryLabels } from '../event-categories';

function engagementCount(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export interface HypeSlideItem {
  id: string;
  entityId: string;
  kind: 'POST' | 'EVENT';
  rank: number;
  title: string;
  subtitle: string;
  organizerOrAuthor: string;
  avatarUrl: string;
  imageUrl: string;
  isVerified: boolean;
  views: number;
  likes: number;
  commentsCount: number;
  sharesCount: number;
  hypeScore: number;
  tags: string[];
  href: string;
  badgeLabel: string;
  dateOrTime?: string;
}

export function computePostHype(post: PostItem): { views: number; likes: number; hypeScore: number } {
  const likes = engagementCount(post.likes);
  const comments = engagementCount(post.commentsCount);
  const shares = engagementCount(post.sharesCount);
  const views = engagementCount(post.views);
  const hypeScore = Math.round(views + likes * 5 + comments * 8 + shares * 10);
  return { views, likes, hypeScore };
}

export function computeEventHype(event: EventItem): { views: number; likes: number; hypeScore: number } {
  const likes = engagementCount(event.registeredCount);
  const views = engagementCount(event.views);
  const hypeScore = Math.round(views + likes * 5);
  return { views, likes, hypeScore };
}

export function computeTopHypeItems(
  posts: PostItem[],
  events: EventItem[],
  limit = 5
): HypeSlideItem[] {
  const candidates: Omit<HypeSlideItem, 'rank'>[] = [];

  for (const evt of events || []) {
    const { views, likes, hypeScore } = computeEventHype(evt);
    candidates.push({
      id: `hype-event-${evt.id}`,
      entityId: evt.id,
      kind: 'EVENT',
      title: evt.title,
      subtitle: evt.description,
      organizerOrAuthor: evt.organizerName,
      avatarUrl: evt.organizerLogo,
      imageUrl: evt.posterUrl,
      isVerified: evt.isOrganizerVerified,
      views,
      likes,
      commentsCount: 0,
      sharesCount: 0,
      hypeScore,
      tags: (evt.tags || []).map((t) => normalizeTag(t)).filter(Boolean).slice(0, 3),
      href: `/events/${evt.id}`,
      badgeLabel: `Event · ${eventCategoryLabels[evt.category] || evt.category}`,
      dateOrTime: `${evt.date} • ${evt.isOnline ? 'Online' : evt.location}`,
    });
  }

  for (const post of posts || []) {
    if (post.audience && post.audience !== 'CAMPUS') continue;
    const { views, likes, hypeScore } = computePostHype(post);
    const rawTags = [
      ...(post.tags || []),
      ...extractHashtags(post.content || ''),
    ]
      .map((t) => normalizeTag(t))
      .filter(Boolean);
    const uniqueTags = Array.from(new Set(rawTags)).slice(0, 3);
    const firstSentence = (post.content || '')
      .replace(/#[a-zA-Z0-9_-]+/g, '')
      .trim();
    const headline =
      firstSentence.length > 78
        ? `${firstSentence.slice(0, 78).trim()}…`
        : firstSentence || `Community Update by ${post.authorName}`;

    candidates.push({
      id: `hype-post-${post.id}`,
      entityId: post.id,
      kind: 'POST',
      title: headline,
      subtitle: post.content,
      organizerOrAuthor: post.authorName,
      avatarUrl: post.authorAvatar,
      imageUrl:
        post.mediaUrls?.[0] ||
        'https://images.unsplash.com/photo-1523240795612-9a054b0db644?w=800&h=500&fit=crop',
      isVerified: post.isVerifiedOrg,
      views,
      likes,
      commentsCount: post.commentsCount || 0,
      sharesCount: post.sharesCount || 0,
      hypeScore,
      tags: uniqueTags,
      href: `/feed#${post.id}`,
      badgeLabel: `Post • ${post.type}`,
      dateOrTime: post.authorRole,
    });
  }

  candidates.sort((a, b) => {
    if (b.hypeScore !== a.hypeScore) return b.hypeScore - a.hypeScore;
    if (b.views !== a.views) return b.views - a.views;
    if (b.likes !== a.likes) return b.likes - a.likes;
    return a.id.localeCompare(b.id);
  });

  return candidates.slice(0, Math.min(5, engagementCount(limit))).map((item, idx) => ({
    ...item,
    rank: idx + 1,
  }));
}
