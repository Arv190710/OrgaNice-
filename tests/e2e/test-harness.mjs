/**
 * Opaque-Box E2E Test Harness for Organice Platform Upgrade
 * Covers requirements R1 through R8 specifications.
 */

export const STANDARDIZED_CATEGORIES = {
  Technology: ['Artificial Intelligence', 'Web Development', 'Robotics', 'Cybersecurity', 'Mobile Apps', 'Data Science'],
  Sports: ['Football', 'Basketball', 'Badminton', 'Esports', 'Athletics', 'Martial Arts'],
  'Arts & Creativity': ['Photography', 'Music & Band', 'Digital Art', 'Theater & Dance', 'Film & Media', 'Design'],
  Academic: ['Research Symposium', 'Physics & Math', 'Language & Debate', 'Business Case', 'Economics'],
  Business: ['Startup Pitch', 'Investment & Finance', 'Marketing', 'Leadership & Management'],
  'Social Impact': ['Community Service', 'Environmental Sustainability', 'Education Outreach', 'Charity Fundraiser'],
  General: ['Campus Orientation', 'Networking', 'Cultural Festival', 'Student Union']
};

export const PROMOTER_TYPES = [
  'EVENT_PROMOTER',
  'MEDIA_PARTNER',
  'COMMUNITY_PARTNER',
  'SPONSOR',
  'VENUE_PARTNER',
  'ACADEMIC_PARTNER'
];

export const POST_TYPES = [
  'GENERAL',
  'ANNOUNCEMENT',
  'EVENT',
  'CAMPAIGN',
  'JOURNAL',
  'COMPETITION',
  'FUNDRAISING'
];

export const PRIVACY_LEVELS = {
  PUBLIC: 'PUBLIC',
  CONNECTIONS_ONLY: 'CONNECTIONS_ONLY',
  PRIVATE: 'PRIVATE'
};

export class StorageSimulator {
  constructor(quotaBytes = 5 * 1024 * 1024) {
    this.store = new Map();
    this.quotaBytes = quotaBytes;
  }

  getItem(key) {
    return this.store.has(key) ? this.store.get(key) : null;
  }

  setItem(key, value) {
    const stringVal = String(value);
    const estimatedSize = Buffer.byteLength(stringVal, 'utf8');
    let currentUsage = 0;
    for (const [k, v] of this.store.entries()) {
      if (k !== key) {
        currentUsage += Buffer.byteLength(v, 'utf8');
      }
    }
    if (currentUsage + estimatedSize > this.quotaBytes) {
      const err = new Error('QuotaExceededError: DOMException - storage quota exceeded');
      err.name = 'QuotaExceededError';
      throw err;
    }
    this.store.set(key, stringVal);
  }

  removeItem(key) {
    this.store.delete(key);
  }

  clear() {
    this.store.clear();
  }

  get length() {
    return this.store.size;
  }

  getUsageBytes() {
    let size = 0;
    for (const v of this.store.values()) {
      size += Buffer.byteLength(v, 'utf8');
    }
    return size;
  }
}

/**
 * Simulates client-side FileReader & HTML5 Canvas downscaling
 * Downscales images exceeding max dimension 1200px to maintain localStorage quota safety.
 */
export function simulateClientImageUpload(fileName, originalSizeBytes, originalDimensions = { width: 3840, height: 2160 }, maxDimension = 1200, quality = 0.82) {
  const allowedExtensions = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
  const ext = fileName.split('.').pop()?.toLowerCase();

  if (!ext || !allowedExtensions.includes(ext)) {
    throw new Error(`UnsupportedFileType: ${ext} is not allowed. Supported formats: ${allowedExtensions.join(', ')}`);
  }

  // Calculate downscaling factor
  const { width, height } = originalDimensions;
  let targetWidth = width;
  let targetHeight = height;

  if (width > maxDimension || height > maxDimension) {
    if (width > height) {
      targetWidth = maxDimension;
      targetHeight = Math.round((height * maxDimension) / width);
    } else {
      targetHeight = maxDimension;
      targetWidth = Math.round((width * maxDimension) / height);
    }
  }

  // Compression factor simulation
  const compressionRatio = (targetWidth * targetHeight) / (width * height) * quality;
  const compressedSizeBytes = Math.min(originalSizeBytes, Math.max(1024, Math.round(originalSizeBytes * compressionRatio)));

  // Mock DataURL representation
  const dataUrlHeader = `data:image/${ext === 'jpg' ? 'jpeg' : ext};base64,`;
  const base64Sample = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
  const dataUrl = `${dataUrlHeader}${base64Sample}`;

  return {
    fileName,
    originalSizeBytes,
    compressedSizeBytes,
    originalDimensions,
    targetDimensions: { width: targetWidth, height: targetHeight },
    dataUrl,
    mimeType: `image/${ext === 'jpg' ? 'jpeg' : ext}`
  };
}

/**
 * Normalizes tags according to R5 specifications:
 * Lowercased, alphanumeric and single hyphens, stripped whitespace, deduplicated.
 */
export function normalizeTag(tag) {
  if (!tag || typeof tag !== 'string') return '';
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Creates an isolated Organice Platform state instance for E2E testing
 */
export function createPlatformClient(initialOverrides = {}) {
  const storage = new StorageSimulator();

  const personas = [
    {
      id: 'persona-sarah',
      name: 'Sarah Chen',
      handle: '@sarahchen',
      role: 'GENERAL_USER',
      roleTitle: 'Undergraduate Computer Science',
      avatar: 'https://images.unsplash.com/photo-sarah.jpg',
      email: 'sarah.chen@student.ac.id',
      bio: 'Junior CS student passionate about distributed systems and robotics.',
      institutionAffiliation: 'Nusantara Institute of Technology',
      isInstitutionVerified: true,
      academicYear: '2024',
      skills: ['TypeScript', 'Rust', 'Next.js', 'ROS'],
      socialLinks: { github: 'https://github.com/sarahchen', linkedin: 'https://linkedin.com/in/sarahchen' },
      eventPreferences: ['Technology', 'Academic', 'Competitions'],
      fieldPrivacy: {
        email: PRIVACY_LEVELS.PRIVATE,
        institutionAffiliation: PRIVACY_LEVELS.PUBLIC,
        skills: PRIVACY_LEVELS.PUBLIC,
        socialLinks: PRIVACY_LEVELS.CONNECTIONS_ONLY,
        eventPreferences: PRIVACY_LEVELS.PUBLIC
      },
      connections: ['persona-alex', 'persona-marcus'],
      bookmarks: []
    },
    {
      id: 'persona-alex',
      name: 'Alex Rivera',
      handle: '@alexrivera',
      role: 'ORG_OWNER',
      roleTitle: 'President & Tech Lead',
      avatar: 'https://images.unsplash.com/photo-alex.jpg',
      email: 'alex.rivera@techclub.org',
      bio: 'Leading Developer Student Club. Building high-impact open source tools.',
      organizationId: 'org-tech-innovators',
      organizationName: 'Tech Innovators Collective',
      institutionAffiliation: 'Nusantara Institute of Technology',
      isInstitutionVerified: true,
      academicYear: '2023',
      skills: ['Leadership', 'System Architecture', 'Event Management'],
      socialLinks: { github: 'https://github.com/alexrivera' },
      fieldPrivacy: {
        email: PRIVACY_LEVELS.CONNECTIONS_ONLY,
        institutionAffiliation: PRIVACY_LEVELS.PUBLIC,
        skills: PRIVACY_LEVELS.PUBLIC,
        socialLinks: PRIVACY_LEVELS.PUBLIC,
        eventPreferences: PRIVACY_LEVELS.PUBLIC
      },
      connections: ['persona-sarah'],
      bookmarks: []
    },
    {
      id: 'persona-marcus',
      name: 'Marcus Vance',
      handle: '@marcusvance',
      role: 'PLATFORM_ADMIN',
      roleTitle: 'Platform Trust & Compliance Administrator',
      avatar: 'https://images.unsplash.com/photo-marcus.jpg',
      email: 'marcus@organice.internal',
      bio: 'Overseeing institutional verification, system safety, and compliance.',
      institutionAffiliation: 'Organice Central Operations',
      isInstitutionVerified: true,
      fieldPrivacy: {
        email: PRIVACY_LEVELS.PRIVATE,
        institutionAffiliation: PRIVACY_LEVELS.PUBLIC
      },
      connections: ['persona-sarah'],
      bookmarks: []
    }
  ];

  const organizations = [
    {
      id: 'org-tech-innovators',
      name: 'Tech Innovators Collective',
      slug: 'tech-innovators',
      logo: 'https://images.unsplash.com/photo-tech-logo.jpg',
      category: 'Technology',
      verifiedStatus: 'VERIFIED',
      verifiedAt: '2026-01-15',
      verificationBadgeLabel: 'Verified Institutional Club',
      institutionAffiliation: 'Nusantara Institute of Technology',
      memberCount: 240,
      rating: 4.9,
      reviewCount: 38,
      ownerPersonaId: 'persona-alex'
    },
    {
      id: 'org-media-pulse',
      name: 'Campus Media Pulse',
      slug: 'media-pulse',
      logo: 'https://images.unsplash.com/photo-media.jpg',
      category: 'Arts & Creativity',
      verifiedStatus: 'VERIFIED',
      verifiedAt: '2026-02-10',
      verificationBadgeLabel: 'Verified Student Media',
      institutionAffiliation: 'Nusantara Institute of Technology',
      memberCount: 85,
      rating: 4.7,
      reviewCount: 22,
      ownerPersonaId: 'persona-marcus'
    }
  ];

  const events = [
    {
      id: 'event-hackathon-2026',
      title: 'National AI & Cloud Hackathon 2026',
      slug: 'national-ai-cloud-hackathon-2026',
      posterUrl: 'https://images.unsplash.com/poster-hackathon.jpg',
      organizerId: 'org-tech-innovators',
      organizerName: 'Tech Innovators Collective',
      organizerLogo: 'https://images.unsplash.com/photo-tech-logo.jpg',
      isOrganizerVerified: true,
      category: 'Technology',
      subCategory: 'Artificial Intelligence',
      description: '48-hour competitive sprint building generative AI workflows for social good.',
      date: '2026-11-20',
      time: '09:00 WIB',
      location: 'Nusantara Auditorium & Hybrid',
      isOnline: false,
      registrationDeadline: '2026-11-15',
      fee: 0,
      maxParticipants: 150,
      registeredCount: 80,
      registeredUserIds: ['persona-sarah'],
      tags: ['ai', 'hackathon', 'cloud', 'nextjs'],
      journalId: null,
      promoterInvitations: [
        {
          id: 'inv-01',
          eventId: 'event-hackathon-2026',
          partnerOrgId: 'org-media-pulse',
          partnerOrgName: 'Campus Media Pulse',
          promoterType: 'MEDIA_PARTNER',
          status: 'CONFIRMED',
          contactEmail: 'media@campus.ac.id',
          invitedAt: '2026-10-01',
          confirmedAt: '2026-10-02'
        }
      ]
    },
    {
      id: 'event-sports-carnival',
      title: 'Inter-Collegiate Sports Championship',
      slug: 'inter-collegiate-sports-championship',
      posterUrl: 'https://images.unsplash.com/poster-sports.jpg',
      organizerId: 'org-tech-innovators',
      organizerName: 'Tech Innovators Collective',
      organizerLogo: 'https://images.unsplash.com/photo-tech-logo.jpg',
      isOrganizerVerified: true,
      category: 'Sports',
      subCategory: 'Basketball',
      description: 'Annual competitive sports fest spanning basketball, badminton, and futsal.',
      date: '2026-12-05',
      time: '08:00 WIB',
      location: 'Sports Arena Court A',
      isOnline: false,
      registrationDeadline: '2026-11-28',
      fee: 50000,
      maxParticipants: 64,
      registeredCount: 20,
      registeredUserIds: [],
      tags: ['sports', 'basketball', 'tournament'],
      journalId: null,
      promoterInvitations: []
    }
  ];

  const posts = [
    {
      id: 'post-101',
      authorId: 'persona-alex',
      authorName: 'Tech Innovators Collective',
      authorHandle: '@alexrivera',
      authorAvatar: 'https://images.unsplash.com/photo-alex.jpg',
      authorRole: 'President & Tech Lead',
      isVerifiedOrg: true,
      isOrgLetterhead: true,
      organizationId: 'org-tech-innovators',
      content: 'Registration for National AI & Cloud Hackathon 2026 is officially OPEN! Limited to 150 hackers.',
      mediaUrls: ['https://images.unsplash.com/poster-hackathon.jpg'],
      type: 'ANNOUNCEMENT',
      eventId: 'event-hackathon-2026',
      likes: 24,
      isLiked: false,
      reactions: { '👍': 18, '🚀': 6 },
      commentsCount: 2,
      sharesCount: 5,
      bookmarkedBy: ['persona-sarah'],
      createdAt: '2026-10-20T10:00:00Z',
      comments: [
        {
          id: 'comm-1',
          authorId: 'persona-sarah',
          authorName: 'Sarah Chen',
          authorAvatar: 'https://images.unsplash.com/photo-sarah.jpg',
          content: 'Excited! Will there be hardware access for robotics prototypes?',
          createdAt: '2026-10-20T10:15:00Z',
          replies: [
            {
              id: 'comm-1-1',
              authorId: 'persona-alex',
              authorName: 'Alex Rivera',
              authorAvatar: 'https://images.unsplash.com/photo-alex.jpg',
              content: 'Yes! Jetson Orin Nano dev boards will be available on-site.',
              createdAt: '2026-10-20T10:20:00Z'
            }
          ]
        }
      ]
    }
  ];

  const journals = [];
  const customTags = new Set(['ai', 'hackathon', 'cloud', 'nextjs', 'sports', 'basketball', 'tournament']);

  let activePersona = personas[0]; // Sarah Chen

  const client = {
    storage,
    activePersona,
    personas,
    organizations,
    events,
    posts,
    journals,
    customTags,
    categories: STANDARDIZED_CATEGORIES,

    // R1: Persistence & Hydration
    saveToStorage() {
      const statePayload = {
        activePersonaId: this.activePersona.id,
        personas: this.personas,
        organizations: this.organizations,
        events: this.events,
        posts: this.posts,
        journals: this.journals,
        customTags: Array.from(this.customTags)
      };
      this.storage.setItem('organice-storage-v1', JSON.stringify(statePayload));
      return true;
    },

    hydrateFromStorage() {
      const raw = this.storage.getItem('organice-storage-v1');
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      this.personas = parsed.personas || this.personas;
      this.organizations = parsed.organizations || this.organizations;
      this.events = parsed.events || this.events;
      this.posts = parsed.posts || this.posts;
      this.journals = parsed.journals || this.journals;
      this.customTags = new Set(parsed.customTags || []);
      const matched = this.personas.find(p => p.id === parsed.activePersonaId);
      if (matched) this.activePersona = matched;
      return true;
    },

    simulatePageReload() {
      // Save in-flight changes, flush memory, and re-hydrate
      this.saveToStorage();
      const freshClient = createPlatformClient();
      freshClient.storage.store = new Map(this.storage.store);
      const hydrated = freshClient.hydrateFromStorage();
      if (!hydrated) {
        throw new Error('HydrationFailed: Unable to restore state from localStorage');
      }
      return freshClient;
    },

    checkRouteIsolation(route) {
      // Route isolation validator: verify that demo controls (/launch) do not leak into core production routes
      const productionRoutes = ['/feed', '/events', '/organizations', '/profile', '/verification', '/search', '/tags'];
      const isProd = productionRoutes.some(p => route === p || route.startsWith(p + '/'));
      return {
        route,
        isProductionRoute: isProd,
        allowPersonaDemoControls: route === '/launch' || route.startsWith('/launch/'),
        allowDevInspectionTools: route === '/launch'
      };
    },

    // R2: Global Search & Faceted Filtering
    searchGlobal(query) {
      if (!query || typeof query !== 'string' || !query.trim()) {
        return { events: [], organizations: [], people: [], posts: [], journals: [] };
      }
      const q = query.trim().toLowerCase();

      const matchedEvents = this.events.filter(e =>
        e.title.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q) ||
        e.tags.some(t => t.toLowerCase().includes(q))
      );

      const matchedOrgs = this.organizations.filter(o =>
        o.name.toLowerCase().includes(q) ||
        o.category.toLowerCase().includes(q)
      );

      const matchedPeople = this.personas.filter(p => {
        // Obey privacy
        if (p.fieldPrivacy?.name === PRIVACY_LEVELS.PRIVATE) return false;
        return p.name.toLowerCase().includes(q) ||
               p.handle.toLowerCase().includes(q) ||
               (p.skills && p.skills.some(s => s.toLowerCase().includes(q)));
      });

      const matchedPosts = this.posts.filter(p =>
        p.content.toLowerCase().includes(q) ||
        p.authorName.toLowerCase().includes(q)
      );

      const matchedJournals = this.journals.filter(j =>
        j.title.toLowerCase().includes(q) ||
        j.summary.toLowerCase().includes(q)
      );

      return {
        events: matchedEvents,
        organizations: matchedOrgs,
        people: matchedPeople,
        posts: matchedPosts,
        journals: matchedJournals
      };
    },

    searchPage({ query = '', categoryTab = 'All', formatFilter, feeFilter, verifiedOnly = false, tagFilter }) {
      let eventsPool = this.events;
      let orgsPool = this.organizations;
      let peoplePool = this.personas.filter(p => p.fieldPrivacy?.name !== PRIVACY_LEVELS.PRIVATE);
      let postsPool = this.posts;
      let journalsPool = this.journals;

      if (query && query.trim()) {
        const global = this.searchGlobal(query);
        eventsPool = global.events;
        orgsPool = global.organizations;
        peoplePool = global.people;
        postsPool = global.posts;
        journalsPool = global.journals;
      }

      let results = [];

      if (categoryTab === 'All') {
        results = [
          ...eventsPool.map(item => ({ ...item, entityType: 'Event' })),
          ...orgsPool.map(item => ({ ...item, entityType: 'Organization' })),
          ...peoplePool.map(item => ({ ...item, entityType: 'People' })),
          ...postsPool.map(item => ({ ...item, entityType: 'Post' })),
          ...journalsPool.map(item => ({ ...item, entityType: 'Journal' }))
        ];
      } else if (categoryTab === 'Events') {
        results = eventsPool.map(item => ({ ...item, entityType: 'Event' }));
      } else if (categoryTab === 'Organizations') {
        results = orgsPool.map(item => ({ ...item, entityType: 'Organization' }));
      } else if (categoryTab === 'People') {
        results = peoplePool.map(item => ({ ...item, entityType: 'People' }));
      } else if (categoryTab === 'Posts') {
        results = postsPool.map(item => ({ ...item, entityType: 'Post' }));
      } else if (categoryTab === 'Journals') {
        results = journalsPool.map(item => ({ ...item, entityType: 'Journal' }));
      }

      // Faceted filters
      if (verifiedOnly) {
        results = results.filter(item => {
          if (item.entityType === 'Organization') return item.verifiedStatus === 'VERIFIED';
          if (item.entityType === 'Event') return item.isOrganizerVerified === true;
          if (item.entityType === 'People') return item.isInstitutionVerified === true;
          return true;
        });
      }

      if (feeFilter !== undefined) {
        results = results.filter(item => {
          if (item.entityType === 'Event') {
            if (feeFilter === 'FREE') return item.fee === 0;
            if (feeFilter === 'PAID') return item.fee > 0;
          }
          return true;
        });
      }

      if (formatFilter) {
        results = results.filter(item => {
          if (item.entityType === 'Event') {
            if (formatFilter === 'ONLINE') return item.isOnline === true;
            if (formatFilter === 'IN_PERSON') return item.isOnline === false;
          }
          return true;
        });
      }

      if (tagFilter) {
        const norm = normalizeTag(tagFilter);
        results = results.filter(item => {
          if (item.entityType === 'Event' && item.tags) {
            return item.tags.map(normalizeTag).includes(norm);
          }
          return true;
        });
      }

      return results;
    },

    // R3: Post Lifecycle & Multi-Format Composer
    createPost({ authorId, asOrg = false, content, type = 'GENERAL', mediaUrls = [], eventId, campaignId, journalId }) {
      if (!content || !content.trim()) {
        throw new Error('ValidationError: Post content cannot be empty');
      }
      const author = this.personas.find(p => p.id === authorId);
      if (!author) throw new Error('AuthorNotFound: Specified persona does not exist');

      let authorName = author.name;
      let isVerifiedOrg = false;
      let organizationId = undefined;

      if (asOrg) {
        if (!author.organizationId) {
          throw new Error('PermissionDenied: Persona does not manage an organization to publish as letterhead');
        }
        authorName = author.organizationName || 'Verified Organization';
        isVerifiedOrg = true;
        organizationId = author.organizationId;
      }

      const newPost = {
        id: `post-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        authorId: author.id,
        authorName,
        authorHandle: author.handle,
        authorAvatar: author.avatar,
        authorRole: author.roleTitle,
        isVerifiedOrg,
        isOrgLetterhead: asOrg,
        organizationId,
        content: content.trim(),
        mediaUrls,
        type,
        eventId,
        campaignId,
        journalId,
        likes: 0,
        isLiked: false,
        reactions: {},
        commentsCount: 0,
        sharesCount: 0,
        bookmarkedBy: [],
        createdAt: new Date().toISOString(),
        comments: []
      };

      this.posts.unshift(newPost);
      return newPost;
    },

    editPost(postId, editorId, updates = {}) {
      const post = this.posts.find(p => p.id === postId);
      if (!post) throw new Error('PostNotFound');
      if (post.authorId !== editorId) {
        throw new Error('PermissionDenied: Only the author can edit this post');
      }
      if (updates.content !== undefined) {
        if (!updates.content.trim()) throw new Error('ValidationError: Post content cannot be empty');
        post.content = updates.content.trim();
      }
      if (updates.mediaUrls !== undefined) {
        post.mediaUrls = updates.mediaUrls;
      }
      post.updatedAt = new Date().toISOString();
      return post;
    },

    deletePost(postId, requesterId) {
      const index = this.posts.findIndex(p => p.id === postId);
      if (index === -1) throw new Error('PostNotFound');
      const post = this.posts[index];
      const requester = this.personas.find(p => p.id === requesterId);

      const isAuthor = post.authorId === requesterId;
      const isAdmin = requester?.role === 'PLATFORM_ADMIN';
      if (!isAuthor && !isAdmin) {
        throw new Error('PermissionDenied: Cannot delete post authored by another user');
      }
      this.posts.splice(index, 1);
      return true;
    },

    reactToPost(postId, personaId, reactionType = '👍') {
      const post = this.posts.find(p => p.id === postId);
      if (!post) throw new Error('PostNotFound');
      if (!post.reactions) post.reactions = {};

      const current = post.reactions[reactionType] || 0;
      post.reactions[reactionType] = current + 1;
      post.likes += 1;
      return post;
    },

    addComment(postId, authorId, text, parentCommentId = null) {
      const post = this.posts.find(p => p.id === postId);
      if (!post) throw new Error('PostNotFound');
      const author = this.personas.find(p => p.id === authorId);
      if (!author) throw new Error('AuthorNotFound');
      if (!text || !text.trim()) throw new Error('ValidationError: Comment cannot be empty');

      const newComment = {
        id: `comm-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        authorId: author.id,
        authorName: author.name,
        authorAvatar: author.avatar,
        content: text.trim(),
        createdAt: new Date().toISOString(),
        replies: []
      };

      if (!parentCommentId) {
        post.comments.push(newComment);
      } else {
        const parent = post.comments.find(c => c.id === parentCommentId);
        if (!parent) throw new Error('ParentCommentNotFound');
        parent.replies.push(newComment);
      }
      post.commentsCount += 1;
      return newComment;
    },

    bookmarkPost(postId, personaId) {
      const post = this.posts.find(p => p.id === postId);
      if (!post) throw new Error('PostNotFound');
      if (!post.bookmarkedBy) post.bookmarkedBy = [];
      const idx = post.bookmarkedBy.indexOf(personaId);
      if (idx > -1) {
        post.bookmarkedBy.splice(idx, 1);
        return { bookmarked: false };
      } else {
        post.bookmarkedBy.push(personaId);
        return { bookmarked: true };
      }
    },

    sharePost(postId, personaId) {
      const post = this.posts.find(p => p.id === postId);
      if (!post) throw new Error('PostNotFound');
      post.sharesCount += 1;
      return { shared: true, totalShares: post.sharesCount };
    },

    // R4: Event Journals & Retrospectives
    createJournal({ eventId, authorId, title, summary, content, galleryUrls = [], milestones = [], metrics = {}, sponsors = [], lessonsLearned = '', status = 'DRAFT' }) {
      const event = this.events.find(e => e.id === eventId);
      if (!event) throw new Error('EventNotFound: Journal must be linked to a valid event');
      const author = this.personas.find(p => p.id === authorId);
      if (!author) throw new Error('AuthorNotFound');

      const isOrganizer = author.organizationId === event.organizerId || author.role === 'PLATFORM_ADMIN';
      if (!isOrganizer) {
        throw new Error('PermissionDenied: Only the event organizer can create retrospective journals');
      }

      if (!title || !title.trim()) throw new Error('ValidationError: Journal title required');
      if (!summary || !summary.trim()) throw new Error('ValidationError: Journal summary required');

      const journalId = `journal-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
      const newJournal = {
        id: journalId,
        eventId,
        eventTitle: event.title,
        organizationId: event.organizerId,
        organizationName: event.organizerName,
        title: title.trim(),
        summary: summary.trim(),
        content: content || summary,
        galleryUrls,
        milestones,
        metrics,
        sponsors,
        lessonsLearned,
        status, // 'DRAFT' | 'PUBLISHED'
        authorId,
        createdAt: new Date().toISOString(),
        publishedAt: status === 'PUBLISHED' ? new Date().toISOString() : null
      };

      this.journals.push(newJournal);
      event.journalId = journalId;
      return newJournal;
    },

    publishJournal(journalId, authorId) {
      const journal = this.journals.find(j => j.id === journalId);
      if (!journal) throw new Error('JournalNotFound');
      if (journal.authorId !== authorId && journal.organizationId !== this.personas.find(p => p.id === authorId)?.organizationId) {
        throw new Error('PermissionDenied');
      }
      journal.status = 'PUBLISHED';
      journal.publishedAt = new Date().toISOString();
      return journal;
    },

    generateAIRecap(journalId) {
      const journal = this.journals.find(j => j.id === journalId);
      if (!journal) throw new Error('JournalNotFound');
      const metricEntries = Object.entries(journal.metrics || {})
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ');
      const milestoneList = (journal.milestones || []).map(m => m.title).join(' -> ');

      return {
        executiveSummary: `The event "${journal.eventTitle}" successfully concluded with key achievements: ${metricEntries || 'high engagement'}. Key milestones executed: ${milestoneList || 'planned roadmap'}.`,
        impactScore: 92,
        keyTakeaways: journal.lessonsLearned || 'Exceptional attendee sentiment with collaborative synergy across partner networks.'
      };
    },

    // R5: Hierarchical Event Categories, Tags & Tag Hubs
    addCustomTag(orgId, rawTag) {
      const norm = normalizeTag(rawTag);
      if (!norm) throw new Error('InvalidTag: Tag cannot be empty or solely special characters');
      if (this.customTags.has(norm)) {
        return { tag: norm, isNew: false };
      }
      this.customTags.add(norm);
      return { tag: norm, isNew: true };
    },

    getTagHub(slug) {
      const norm = normalizeTag(slug);
      if (!norm) throw new Error('InvalidSlug');

      const matchedEvents = this.events.filter(e => e.tags && e.tags.map(normalizeTag).includes(norm));
      const matchedPosts = this.posts.filter(p => p.content.toLowerCase().includes(norm));
      const matchedOrgs = this.organizations.filter(o => o.category.toLowerCase().includes(norm));
      const matchedJournals = this.journals.filter(j => j.title.toLowerCase().includes(norm) || j.summary.toLowerCase().includes(norm));

      return {
        slug: norm,
        count: matchedEvents.length + matchedPosts.length + matchedOrgs.length + matchedJournals.length,
        events: matchedEvents,
        posts: matchedPosts,
        organizations: matchedOrgs,
        journals: matchedJournals
      };
    },

    // R6: Promoter Trust & Confirmation Workflow
    invitePromoter({ eventId, organizerId, partnerOrgId, promoterType, contactEmail, notes }) {
      const event = this.events.find(e => e.id === eventId);
      if (!event) throw new Error('EventNotFound');
      const partner = this.organizations.find(o => o.id === partnerOrgId);
      if (!partner) throw new Error('PartnerOrganizationNotFound');
      if (!PROMOTER_TYPES.includes(promoterType)) {
        throw new Error(`InvalidPromoterType: ${promoterType}`);
      }

      if (!event.promoterInvitations) event.promoterInvitations = [];
      const alreadyInvited = event.promoterInvitations.some(i => i.partnerOrgId === partnerOrgId);
      if (alreadyInvited) {
        throw new Error('DuplicateInvitation: Organization is already invited for this event');
      }

      const invitation = {
        id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        eventId,
        partnerOrgId,
        partnerOrgName: partner.name,
        promoterType,
        status: 'UNCONFIRMED',
        contactEmail,
        notes: notes || '',
        invitedAt: new Date().toISOString()
      };

      event.promoterInvitations.push(invitation);
      return invitation;
    },

    respondPromoterInvitation(eventId, invitationId, respondentOrgId, decision) {
      if (!['CONFIRMED', 'REJECTED'].includes(decision)) {
        throw new Error('InvalidDecision: Must be CONFIRMED or REJECTED');
      }
      const event = this.events.find(e => e.id === eventId);
      if (!event) throw new Error('EventNotFound');
      const inv = event.promoterInvitations?.find(i => i.id === invitationId);
      if (!inv) throw new Error('InvitationNotFound');

      if (inv.partnerOrgId !== respondentOrgId) {
        throw new Error('UnauthorizedRespondent: Only the invited organization representative can respond');
      }

      inv.status = decision;
      inv.respondedAt = new Date().toISOString();
      return inv;
    },

    getEventTrustPanel(eventId) {
      const event = this.events.find(e => e.id === eventId);
      if (!event) throw new Error('EventNotFound');
      const org = this.organizations.find(o => o.id === event.organizerId);

      const confirmedPromoters = (event.promoterInvitations || []).filter(i => i.status === 'CONFIRMED');
      const unconfirmedPromoters = (event.promoterInvitations || []).filter(i => i.status === 'UNCONFIRMED');

      const pastJournals = this.journals.filter(j => j.organizationId === event.organizerId && j.status === 'PUBLISHED');

      let trustScore = 50;
      if (org?.verifiedStatus === 'VERIFIED') trustScore += 30;
      trustScore += Math.min(20, confirmedPromoters.length * 5);

      return {
        eventId,
        organizerName: event.organizerName,
        isOrganizerVerified: org?.verifiedStatus === 'VERIFIED',
        verificationBadge: org?.verificationBadgeLabel || 'Unverified',
        confirmedPartnersCount: confirmedPromoters.length,
        unconfirmedPartnersCount: unconfirmedPromoters.length,
        confirmedPromoters,
        pastJournalsCount: pastJournals.length,
        trustScore: Math.min(100, trustScore)
      };
    },

    // R7: Profile Customization & Privacy Controls
    updateProfile(personaId, updates = {}) {
      const persona = this.personas.find(p => p.id === personaId);
      if (!persona) throw new Error('PersonaNotFound');

      const allowedFields = ['avatar', 'coverPhoto', 'bio', 'institutionAffiliation', 'academicYear', 'skills', 'socialLinks', 'eventPreferences', 'fieldPrivacy'];
      for (const [key, val] of Object.entries(updates)) {
        if (allowedFields.includes(key)) {
          if (key === 'fieldPrivacy') {
            persona.fieldPrivacy = { ...persona.fieldPrivacy, ...val };
          } else {
            persona[key] = val;
          }
        }
      }
      return persona;
    },

    viewProfile(targetPersonaId, viewerPersonaId) {
      const target = this.personas.find(p => p.id === targetPersonaId);
      if (!target) throw new Error('PersonaNotFound');

      const isSelf = targetPersonaId === viewerPersonaId;
      const isConnection = target.connections?.includes(viewerPersonaId);

      const projected = {
        id: target.id,
        name: target.name,
        handle: target.handle,
        role: target.role,
        roleTitle: target.roleTitle,
        avatar: target.avatar,
        bio: target.bio,
        isInstitutionVerified: target.isInstitutionVerified
      };

      const privacy = target.fieldPrivacy || {};

      const checkVisible = (field) => {
        if (isSelf) return true;
        const level = privacy[field] || PRIVACY_LEVELS.PUBLIC;
        if (level === PRIVACY_LEVELS.PUBLIC) return true;
        if (level === PRIVACY_LEVELS.CONNECTIONS_ONLY && isConnection) return true;
        return false;
      };

      if (checkVisible('email')) projected.email = target.email;
      if (checkVisible('institutionAffiliation')) projected.institutionAffiliation = target.institutionAffiliation;
      if (checkVisible('academicYear')) projected.academicYear = target.academicYear;
      if (checkVisible('skills')) projected.skills = target.skills;
      if (checkVisible('socialLinks')) projected.socialLinks = target.socialLinks;
      if (checkVisible('eventPreferences')) projected.eventPreferences = target.eventPreferences;

      return projected;
    },

    // R8: Interactive Non-Placeholder Verification
    executeUIAction(actionName, payload = {}) {
      switch (actionName) {
        case 'SHARE_POST':
          return this.sharePost(payload.postId, payload.personaId);
        case 'BOOKMARK_POST':
          return this.bookmarkPost(payload.postId, payload.personaId);
        case 'REGISTER_EVENT': {
          const event = this.events.find(e => e.id === payload.eventId);
          if (!event) throw new Error('EventNotFound');
          if (event.registeredUserIds.includes(payload.personaId)) {
            throw new Error('AlreadyRegistered');
          }
          if (event.registeredCount >= event.maxParticipants) {
            throw new Error('CapacityExceeded');
          }
          event.registeredCount += 1;
          event.registeredUserIds.push(payload.personaId);
          return { success: true, registeredCount: event.registeredCount };
        }
        case 'SUBMIT_VERIFICATION': {
          const org = this.organizations.find(o => o.id === payload.organizationId);
          if (!org) throw new Error('OrgNotFound');
          org.verifiedStatus = 'PENDING';
          org.verificationBadgeLabel = 'Pending Review';
          return { submitted: true, status: 'PENDING' };
        }
        default:
          throw new Error(`UnknownAction: ${actionName} has no registered real handler`);
      }
    }
  };

  return client;
}
