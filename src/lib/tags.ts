import { CategoryDomain, EventItem, EventJournal, Organization, PostItem } from './types';

/**
 * Standardized 7 Primary Domains and their canonical subcategories.
 * Aligns directly with Organice taxonomy specifications and E2E test harness.
 */
export const STANDARDIZED_CATEGORIES: Record<CategoryDomain, string[]> = {
  Technology: [
    'Artificial Intelligence',
    'Web Development',
    'Robotics',
    'Cybersecurity',
    'Mobile Apps',
    'Data Science',
  ],
  Sports: [
    'Football',
    'Basketball',
    'Badminton',
    'Esports',
    'Athletics',
    'Martial Arts',
  ],
  'Arts & Creativity': [
    'Photography',
    'Music & Band',
    'Digital Art',
    'Theater & Dance',
    'Film & Media',
    'Design',
  ],
  Academic: [
    'Research Symposium',
    'Physics & Math',
    'Language & Debate',
    'Business Case',
    'Economics',
  ],
  Business: [
    'Startup Pitch',
    'Investment & Finance',
    'Marketing',
    'Leadership & Management',
  ],
  'Social Impact': [
    'Community Service',
    'Environmental Sustainability',
    'Education Outreach',
    'Charity Fundraiser',
  ],
  General: [
    'Campus Orientation',
    'Networking',
    'Cultural Festival',
    'Student Union',
  ],
};

export const CATEGORY_DOMAINS: CategoryDomain[] = [
  'Technology',
  'Sports',
  'Arts & Creativity',
  'Academic',
  'Business',
  'Social Impact',
  'General',
];

/**
 * Normalizes tags according to R5 specifications:
 * Lowercased, alphanumeric and single hyphens, stripped whitespace, deduplicated.
 */
export function normalizeTag(tag: string | null | undefined): string {
  if (!tag || typeof tag !== 'string') return '';
  return tag
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Validates whether a tag proposal has valid alphanumeric content after normalization.
 */
export function isValidTag(rawTag: string): boolean {
  return normalizeTag(rawTag).length > 0;
}

/**
 * Detects duplicate tag proposals case-insensitively and at slug level.
 */
export function checkDuplicateTag(
  rawTag: string,
  existingTags: string[]
): { isDuplicate: boolean; normalized: string } {
  const norm = normalizeTag(rawTag);
  if (!norm) {
    throw new Error('InvalidTag: Tag cannot be empty or solely special characters');
  }
  const isDuplicate = existingTags.some((t) => normalizeTag(t) === norm);
  return { isDuplicate, normalized: norm };
}

/**
 * Finds the parent domain for a given subcategory.
 */
export function findDomainForSubcategory(subcategory: string): CategoryDomain | null {
  for (const [domain, subcategories] of Object.entries(STANDARDIZED_CATEGORIES)) {
    if (subcategories.some((sub) => sub.toLowerCase() === subcategory.toLowerCase())) {
      return domain as CategoryDomain;
    }
  }
  return null;
}

/**
 * Formats a tag string for display, optionally prepending '#'
 */
export function formatTagDisplay(tag: string, showHash: boolean = true): string {
  if (!tag || typeof tag !== 'string') return '';
  const clean = tag.trim().replace(/^#+/, '');
  return showHash ? `#${clean}` : clean;
}

/**
 * Formats a slugified tag for human-readable title display.
 * E.g. 'machine-learning-ai' -> 'Machine Learning AI'
 */
export function formatTagTitle(slug: string): string {
  if (!slug) return '';
  const acronyms = new Set(['ai', 'ml', 'ui', 'ux', 'api', 'iot', 'slam', 'ros', 'web3', 'defi', 'cs']);
  return slug
    .split('-')
    .map((word) => {
      const lower = word.toLowerCase();
      if (acronyms.has(lower)) return lower.toUpperCase();
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

/**
 * Extracts hashtags from freeform text content (e.g. social feed posts)
 */
export function extractHashtags(text: string | null | undefined): string[] {
  if (!text || typeof text !== 'string') return [];
  const matches = text.match(/#([a-zA-Z0-9_\-]+)/g);
  if (!matches) return [];
  const unique = new Set<string>();
  matches.forEach((m) => {
    const clean = m.replace(/^#+/, '').trim();
    if (clean) unique.add(clean);
  });
  return Array.from(unique);
}

export interface TagHubAggregation {
  slug: string;
  displayName: string;
  domain?: CategoryDomain | null;
  count: number;
  events: EventItem[];
  journals: EventJournal[];
  organizations: Organization[];
  posts: PostItem[];
}

/**
 * Aggregates platform content across Events, Journals, Organizations, and Posts for a normalized tag.
 */
export function getTagHubContent(
  slug: string,
  state: {
    events: EventItem[];
    journals: EventJournal[];
    organizations: Organization[];
    posts: PostItem[];
  }
): TagHubAggregation {
  const norm = normalizeTag(slug);
  if (!norm) {
    throw new Error('InvalidSlug: Tag slug must be non-empty and contain alphanumeric characters');
  }

  // 1. Matched Events (by tag list, subCategory, or category)
  const matchedEvents = (state.events || []).filter((e) => {
    if (e.tags && e.tags.some((t) => normalizeTag(t) === norm)) return true;
    if ((e as any).subCategory && normalizeTag((e as any).subCategory) === norm) return true;
    if (e.category && normalizeTag(e.category) === norm) return true;
    return false;
  });

  // 2. Matched Journals (by title, summary, content)
  const matchedJournals = (state.journals || []).filter((j) => {
    if (j.status !== 'PUBLISHED') return false;
    const titleMatch = j.title ? normalizeTag(j.title).includes(norm) : false;
    const summaryMatch = j.summary ? normalizeTag(j.summary).includes(norm) : false;
    const contentMatch = j.content ? normalizeTag(j.content).includes(norm) : false;
    return titleMatch || summaryMatch || contentMatch || j.tags?.some(tag => normalizeTag(tag) === norm) || matchedEvents.some(event => event.id === j.eventId);
  });

  // 3. Matched Organizations (by category or name)
  const matchedOrgs = (state.organizations || []).filter((o) => {
    const catMatch = o.category ? normalizeTag(o.category).includes(norm) : false;
    const nameMatch = o.name ? normalizeTag(o.name).includes(norm) : false;
    const publicPostMatch = state.posts.some(post => (!post.audience || post.audience === 'CAMPUS') && post.organizationId === o.id && [...(post.tags || []), ...extractHashtags(post.content)].some(tag => normalizeTag(tag) === norm));
    return catMatch || nameMatch || publicPostMatch || matchedEvents.some(event => event.organizerId === o.id);
  });

  // 4. Matched Posts (by content or tags)
  const matchedPosts = (state.posts || []).filter((p) => {
    if (p.audience && p.audience !== 'CAMPUS') return false;
    if (p.content && normalizeTag(p.content).includes(norm)) return true;
    const postTags = [...(p.tags || []), ...extractHashtags(p.content)];
    return postTags.some((t: string) => normalizeTag(t) === norm);
  });

  const totalCount =
    matchedEvents.length + matchedJournals.length + matchedOrgs.length + matchedPosts.length;

  return {
    slug: norm,
    displayName: formatTagTitle(norm),
    domain: findDomainForSubcategory(norm) || (STANDARDIZED_CATEGORIES[norm as CategoryDomain] ? (norm as CategoryDomain) : null),
    count: totalCount,
    events: matchedEvents,
    journals: matchedJournals,
    organizations: matchedOrgs,
    posts: matchedPosts,
  };
}
