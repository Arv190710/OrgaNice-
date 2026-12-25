import 'server-only';
import { cache } from 'react';
import { getServerReadClient } from '../auth/server';
import type { TagSummary } from '../discovery';
import type { PublicEventRole, VisibleEvent } from '../events';
import { normalizeTag } from '../tags';

export interface TagHubData {
  slug: string;
  name: string;
  categoryDomain: string | null;
  description: string | null;
  exists: boolean;
  events: VisibleEvent[];
  organizations: {
    id: string;
    name: string;
    slug: string;
    logoUrl: string | null;
    category: string;
    description: string;
    verifiedStatus: string;
    isRecruiting: boolean;
    memberCount: number;
  }[];
  posts: {
    id: string;
    content: string;
    authorName: string;
    authorHref: string | null;
    authorAvatar: string | null;
    authorVerified: boolean;
    createdAt: string;
    tags: string[];
  }[];
  relatedTags: {
    slug: string;
    name: string;
    usageCount: number;
  }[];
}

function mapHubEvent(row: Record<string, unknown>): VisibleEvent {
  return {
    id: String(row.id || ''),
    organization_id: String(row.organizationId ?? row.organization_id ?? ''),
    organization_name: String(row.organizationName ?? row.organization_name ?? ''),
    organization_slug: String(row.organizationSlug ?? row.organization_slug ?? ''),
    organizer_verified: Boolean(row.organizerVerified ?? row.organizer_verified),
    is_public: row.isPublic === undefined ? Boolean(row.is_public) : Boolean(row.isPublic),
    title: String(row.title || ''),
    slug: String(row.slug || ''),
    poster_url: (row.posterUrl ?? row.poster_url ?? null) as string | null,
    category: String(row.category || 'COMMUNITY'),
    description: String(row.description || ''),
    event_date: String(row.eventDate ?? row.event_date ?? ''),
    event_time: String(row.eventTime ?? row.event_time ?? ''),
    location: String(row.location || ''),
    is_online: Boolean(row.isOnline ?? row.is_online),
    registration_deadline: String(row.registrationDeadline ?? row.registration_deadline ?? ''),
    fee: Number(row.fee || 0),
    max_participants: Number(row.maxParticipants ?? row.max_participants ?? 0),
    registered_count: Number(row.registeredCount ?? row.registered_count ?? 0),
    registration_roles: (Array.isArray(row.registrationRoles)
      ? row.registrationRoles
      : Array.isArray(row.registration_roles)
        ? row.registration_roles
        : ['PARTICIPANT']) as PublicEventRole[],
    viewer_role: (row.viewerRole ?? row.viewer_role ?? null) as string | null,
    viewer_status: (row.viewerStatus ?? row.viewer_status ?? null) as string | null,
    can_manage: Boolean(row.canManage ?? row.can_manage),
    journal_id: (row.journalId ?? row.journal_id ?? null) as string | null,
    revision: Number(row.revision || 1),
    cancelled_at: (row.cancelledAt ?? row.cancelled_at ?? null) as string | null,
    cancellation_reason: (row.cancellationReason ?? row.cancellation_reason ?? null) as string | null,
    tags: Array.isArray(row.tags) ? row.tags.map(String) : [],
    bookmarked: Boolean(row.bookmarked),
  };
}

export async function searchTags(query = '', limit = 24): Promise<TagSummary[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  try {
    const { data, error } = await client.rpc('search_tags', { query_text: query.trim(), page_size: limit });
    if (error || !Array.isArray(data)) return [];
    return data as TagSummary[];
  } catch {
    return [];
  }
}

export async function getTrendingTags(limit = 12): Promise<TagSummary[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  try {
    const { data, error } = await client.rpc('trending_tags', { page_size: limit });
    if (error || !Array.isArray(data)) return [];
    return data as TagSummary[];
  } catch {
    return [];
  }
}

export const discoverTagHub = cache(async (rawSlug: string): Promise<TagHubData | null> => {
  const norm = normalizeTag(rawSlug);
  if (!norm) return null;
  const client = await getServerReadClient();
  if (!client) return null;
  try {
    const { data, error } = await client.rpc('discover_tag_hub', { tag_slug: norm });
    if (error || !data) return null;
    const rawEvents = Array.isArray(data.events) ? data.events : [];
    const rawOrgs = Array.isArray(data.organizations) ? data.organizations : [];
    const rawPosts = Array.isArray(data.posts) ? data.posts : [];
    const rawRelated = Array.isArray(data.relatedTags) ? data.relatedTags : [];
    return {
      slug: String(data.slug || norm),
      name: String(data.name || rawSlug),
      categoryDomain: data.categoryDomain || null,
      description: data.description || null,
      exists: Boolean(data.exists),
      events: rawEvents.map((row) => mapHubEvent(row as Record<string, unknown>)),
      organizations: rawOrgs.map((org) => ({
        id: String(org.id || ''),
        name: String(org.name || ''),
        slug: String(org.slug || ''),
        logoUrl: (org.logoUrl ?? null) as string | null,
        category: String(org.category || 'COMMUNITY'),
        description: String(org.description || ''),
        verifiedStatus: String(org.verifiedStatus || 'NOT_VERIFIED'),
        isRecruiting: Boolean(org.isRecruiting),
        memberCount: Number(org.memberCount || 0),
      })),
      posts: rawPosts.map((post) => ({
        id: String(post.id || ''),
        content: String(post.content || ''),
        authorName: String(post.authorName || ''),
        authorHref: (post.authorHref ?? null) as string | null,
        authorAvatar: (post.authorAvatar ?? null) as string | null,
        authorVerified: Boolean(post.authorVerified),
        createdAt: String(post.createdAt || ''),
        tags: Array.isArray(post.tags) ? post.tags.map(String) : [],
      })),
      relatedTags: rawRelated.map((tag) => ({
        slug: String(tag.slug || ''),
        name: String(tag.name || ''),
        usageCount: Number(tag.usageCount || 0),
      })),
    };
  } catch {
    return null;
  }
});
