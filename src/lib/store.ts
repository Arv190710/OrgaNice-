import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import {
  Persona,
  Organization,
  EventItem,
  CampaignItem,
  DonationRecord,
  FinancialRecord,
  VerificationApplication,
  PostItem,
  ReviewItem,
  VerificationStatus,
  EventJournal,
  PromoterInvitation,
  PostComment,
  OrganizationMembership,
  EventParticipation,
  EventParticipationRole,
  EventParticipationStatus,
} from './types';
import {
  INITIAL_PERSONAS,
  INITIAL_ORGANIZATIONS,
  INITIAL_EVENTS,
  INITIAL_CAMPAIGNS,
  INITIAL_FINANCIAL_RECORDS,
  INITIAL_VERIFICATION_APPLICATIONS,
  INITIAL_POSTS,
  INITIAL_REVIEWS,
  INITIAL_MEMBERSHIPS,
  INITIAL_EVENT_PARTICIPATIONS,
} from './data';

export const INITIAL_JOURNALS: EventJournal[] = [
  {
    id: 'jnl-hackfest-2025',
    eventId: 'evt-hackathon-2026',
    organizationId: 'org-tech-innovators',
    title: 'Nusantara HackFest Retrospective: Engineering Scalable Solutions',
    summary: 'A 36-hour sprint uniting 450+ student developers across 18 universities, shipping 82 open-source climate and AI solutions.',
    content: 'Nusantara HackFest brought together the brightest minds in student engineering to tackle urgent real-world challenges. Over 36 intense hours, 82 teams conceptualized, coded, and demonstrated prototypes ranging from automated flood detection systems to community solar grid managers.\n\nOur post-event audit confirmed that 100% of prize funds were disbursed transparently within 7 business days, and two winning projects were accepted into regional university venture incubators.',
    coverUrl: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1200&h=600&fit=crop',
    galleryUrls: [
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&fit=crop',
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&fit=crop',
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&fit=crop',
    ],
    metrics: [
      { label: 'Participants', value: '482', change: '+28%', icon: 'Users' },
      { label: 'Projects Built', value: '82', change: '+15', icon: 'Cpu' },
      { label: 'Prize Pool Disbursed', value: 'Rp 75,000,000', icon: 'Award' },
      { label: 'Incubator Picks', value: '2 Teams', icon: 'Rocket' },
    ],
    milestones: [
      { title: 'Opening Keynote & Team Formation', description: '480+ hackers gathered; 82 teams formed.', achieved: true },
      { title: 'Mentorship Rounds 1 & 2', description: '24 industry mentors from leading tech firms reviewed codebases.', achieved: true },
      { title: 'Final Pitch Gala & Winner Announcement', description: 'Top 10 finalists presented live on stage.', achieved: true },
    ],
    sponsors: [
      { name: 'Nusantara Cloud', tier: 'TITLE', logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&fit=crop' },
      { name: 'TechVenture Capital', tier: 'PLATINUM', logo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=120&fit=crop' },
    ],
    lessonsLearned: [
      'Expanding hardware lab access improved IoT project submission rate by 40%.',
      'Staggered catering queues significantly reduced lunchtime delays for participants.',
      'Mandating transparent prize disbursement timelines bolstered sponsor confidence.',
    ],
    aiRecap: {
      executiveSummary: 'Nusantara HackFest demonstrated exceptional student innovation with an 88% project completion rate and zero compliance flags.',
      highlights: [
        '82 working prototypes submitted across Climate Tech and Generative AI.',
        'Zero logistical downtime across the 36-hour continuous hackathon period.',
        'High participant satisfaction (4.9/5 verified rating).',
      ],
      sentimentScore: 94,
      keyTakeaways: [
        'Strong industry-student alignment drives high project viability.',
        'Live financial tracking creates institutional trust.',
      ],
      generatedAt: '2025-12-05T10:00:00Z',
    },
    publishedAt: '2025-12-05',
    createdAt: '2025-12-02T14:00:00Z',
    updatedAt: '2025-12-05T10:00:00Z',
    status: 'PUBLISHED',
    author: {
      id: 'user-david',
      name: 'David Prasetyo',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
      role: 'President & Founder',
    },
  },
];

export const INITIAL_PROMOTER_INVITATIONS: PromoterInvitation[] = [
  {
    id: 'inv-01',
    eventId: 'evt-hackathon-2026',
    promoterName: 'IndoTech Media Daily',
    promoterLogo: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=100&h=100&fit=crop',
    promoterType: 'MEDIA_PARTNER',
    status: 'CONFIRMED',
    invitedAt: '2026-10-10T08:00:00Z',
    respondedAt: '2026-10-12T10:30:00Z',
    tier: 'Platinum Media Partner',
    contactEmail: 'press@indotechmedia.id',
  },
  {
    id: 'inv-02',
    eventId: 'evt-hackathon-2026',
    promoterName: 'Nusantara Developer Circle',
    promoterLogo: 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=100&h=100&fit=crop',
    promoterType: 'COMMUNITY_PARTNER',
    status: 'CONFIRMED',
    invitedAt: '2026-10-11T09:00:00Z',
    respondedAt: '2026-10-13T14:15:00Z',
    tier: 'Community Outreach',
    contactEmail: 'partnerships@devcircle.or.id',
  },
  {
    id: 'inv-03',
    eventId: 'evt-hackathon-2026',
    promoterName: 'Apex Cloud Innovations',
    promoterLogo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=100&fit=crop',
    promoterType: 'SPONSOR',
    status: 'UNCONFIRMED',
    invitedAt: '2026-10-20T11:00:00Z',
    tier: 'Gold Sponsor',
    contactEmail: 'sponsorship@apexcloud.io',
  },
];

// SSR-safe storage factory
const getSafeLocalStorage = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  return {
    getItem: (_key: string): string | null => null,
    setItem: (_key: string, _value: string): void => {},
    removeItem: (_key: string): void => {},
  };
};

export interface OrganiceStore {
  // Existing Slices
  activePersona: Persona;
  personas: Persona[];
  organizations: Organization[];
  events: EventItem[];
  campaigns: CampaignItem[];
  donations: DonationRecord[];
  financialRecords: FinancialRecord[];
  verificationApplications: VerificationApplication[];
  posts: PostItem[];
  reviews: ReviewItem[];
  isCopilotOpen: boolean;

  // Milestone 1 Slices
  journals: EventJournal[];
  promoterInvitations: PromoterInvitation[];
  customTags: string[];
  bookmarkedPostIds: string[];
  memberships: OrganizationMembership[];
  eventParticipations: EventParticipation[];
  _hasHydrated: boolean;

  // Hydration Actions
  setHasHydrated: (hasHydrated: boolean) => void;

  // Legacy Persona & Copilot Actions
  setActivePersona: (personaId: string) => void;
  toggleCopilot: () => void;
  setCopilotOpen: (open: boolean) => void;

  // Event Actions
  registerForEvent: (eventId: string) => { success: boolean; message: string };
  registerForEventWithRole: (
    eventId: string,
    role?: EventParticipationRole
  ) => { success: boolean; message: string };
  addOrganizationMembership: (
    membership: Omit<OrganizationMembership, 'id' | 'joinedAt'>
  ) => void;
  createCampaign: (
    campaign: Omit<CampaignItem, 'id' | 'currentAmount' | 'donorCount' | 'budgetItems' | 'updates'>
  ) => string;
  createEvent: (
    event: Omit<EventItem, 'id'> | Omit<EventItem, 'id' | 'registeredCount' | 'registeredUserIds'>
  ) => string;

  // Review Actions
  addReview: (review: Omit<ReviewItem, 'id' | 'createdAt' | 'userId' | 'userName' | 'userAvatar'>) => void;

  // Feed & Post Lifecycle Actions
  createPost: (
    contentOrPost: string | (Omit<PostItem, 'id' | 'createdAt' | 'likes' | 'comments' | 'reactions'> & { content?: string }),
    type?: PostItem['type'],
    mediaUrls?: string[],
    eventId?: string,
    campaignId?: string
  ) => void;
  likePost: (postId: string) => void;
  editPost: (postId: string, content: string, mediaUrls?: string[]) => void;
  deletePost: (postId: string) => void;
  reactToPost: (postId: string, reactionType: string, personaId?: string) => void;
  addComment: (
    postId: string,
    contentOrText: string,
    author?: { id: string; name: string; avatar: string },
    parentId?: string
  ) => void;
  bookmarkPost: (postId: string, personaId?: string) => void;

  // Journal Retrospective Actions
  createJournal: (journal: Omit<EventJournal, 'id' | 'createdAt'>) => string;
  updateJournal: (journalId: string, updates: Partial<EventJournal>) => void;

  // Promoter Trust Actions
  invitePromoter: (
    eventId: string,
    promoter: Omit<PromoterInvitation, 'id' | 'status' | 'invitedAt'>
  ) => void;
  respondPromoterInvitation: (
    invitationId: string,
    response: 'CONFIRMED' | 'REJECTED'
  ) => void;

  // Taxonomy & Tag Actions
  addCustomTag: (tag: string) => void;

  // Profile Customization Actions
  updateProfile: (personaId: string, updates: Partial<Persona>) => void;

  // Donation Actions
  submitDonation: (donation: {
    campaignId: string;
    amount: number;
    method: DonationRecord['method'];
    donorName: string;
    donorEmail: string;
    isAnonymous?: boolean;
    receiptUrl?: string;
    message?: string;
  }) => DonationRecord;
  reconcileDonation: (donationId: string, status: 'CONFIRMED' | 'REJECTED') => void;

  // Financial Ledger Actions
  addFinancialRecord: (record: Omit<FinancialRecord, 'id' | 'recordedBy' | 'date'>) => void;

  // Verification Actions
  submitVerification: (data: {
    organizationId: string;
    organizationName: string;
    category: string;
    representativeName: string;
    representativeRole: string;
    officialEmail: string;
    officialPhone: string;
    letterheadFileName: string;
    letterheadDocumentUrl: string;
  }) => void;
  adjudicateVerification: (
    applicationId: string,
    status: VerificationStatus,
    notes: string
  ) => void;
}

const DEFAULT_CUSTOM_TAGS = [
  'hackathon',
  'ai',
  'robotics',
  'sustainability',
  'design',
  'workshop',
  'open-source',
  'climate',
  'social-impact',
  'technology',
  'athletics',
  'entrepreneurship',
];

export const useOrganiceStore = create<OrganiceStore>()(
  persist(
    (set, get): OrganiceStore => ({
      // --- Initial State ---
      activePersona: INITIAL_PERSONAS[0],
      personas: INITIAL_PERSONAS,
      organizations: INITIAL_ORGANIZATIONS,
      events: INITIAL_EVENTS.map((evt) => {
        if (evt.id === 'evt-hackathon-2026') {
          return {
            ...evt,
            journalId: 'jnl-hackfest-2025',
            promoterInvitations: INITIAL_PROMOTER_INVITATIONS,
          };
        }
        return evt;
      }),
      campaigns: INITIAL_CAMPAIGNS,
      donations: [
        {
          id: 'don-01',
          campaignId: 'camp-robotics-national',
          campaignTitle: 'Funding the Student Autonomous Rover for RoboCup 2026',
          donorName: 'Sarah Chen',
          donorEmail: 'sarah.chen@student.ac.id',
          amount: 150000,
          method: 'QRIS_MANUAL',
          status: 'CONFIRMED',
          referenceCode: 'QRIS-89218',
          createdAt: '2026-10-18T11:20:00Z',
          message: 'Go team RoboCup! Excited to see the autonomous rover run.',
        },
        {
          id: 'don-02',
          campaignId: 'camp-robotics-national',
          campaignTitle: 'Funding the Student Autonomous Rover for RoboCup 2026',
          donorName: 'Alumni Tech Collective',
          donorEmail: 'alumni@nusantara.ac.id',
          amount: 5000000,
          method: 'GATEWAY_CARD',
          status: 'CONFIRMED',
          referenceCode: 'GATEWAY-TX-9901',
          createdAt: '2026-10-15T09:12:00Z',
        },
        {
          id: 'don-03',
          campaignId: 'camp-mangrove-seedlings',
          campaignTitle: 'Sponsor 10,000 Rhizophora Seedlings for Coastal Barrier',
          donorName: 'Budi Darmawan',
          donorEmail: 'budi.d@gmail.com',
          amount: 250000,
          method: 'QRIS_MANUAL',
          status: 'PENDING_CONFIRMATION',
          receiptUrl: 'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&fit=crop',
          referenceCode: 'QRIS-MANUAL-7712',
          createdAt: '2026-10-21T14:45:00Z',
          message: 'Plant 25 seedlings on my behalf!',
        },
      ],
      financialRecords: INITIAL_FINANCIAL_RECORDS,
      verificationApplications: INITIAL_VERIFICATION_APPLICATIONS,
      posts: INITIAL_POSTS,
      reviews: INITIAL_REVIEWS,
      isCopilotOpen: false,

      // M1 Slices
      journals: INITIAL_JOURNALS,
      promoterInvitations: INITIAL_PROMOTER_INVITATIONS,
      customTags: DEFAULT_CUSTOM_TAGS,
      bookmarkedPostIds: [],
      memberships: INITIAL_MEMBERSHIPS,
      eventParticipations: INITIAL_EVENT_PARTICIPATIONS,
      _hasHydrated: false as boolean,

      // --- Hydration Action ---
      setHasHydrated: (hasHydrated: boolean) => set({ _hasHydrated: hasHydrated }),

      // --- Persona Actions ---
      setActivePersona: (personaId: string) => {
        const persona = get().personas.find((p) => p.id === personaId);
        if (persona) {
          set({ activePersona: persona });
        }
      },

      updateProfile: (personaId: string, updates: Partial<Persona>) => {
        set((state) => {
          const updatedPersonas = state.personas.map((p) =>
            p.id === personaId ? { ...p, ...updates } : p
          );
          const updatedActive =
            state.activePersona.id === personaId
              ? { ...state.activePersona, ...updates }
              : state.activePersona;
          return {
            personas: updatedPersonas,
            activePersona: updatedActive,
          };
        });
      },

      // --- Copilot Actions ---
      toggleCopilot: () => set((state) => ({ isCopilotOpen: !state.isCopilotOpen })),
      setCopilotOpen: (open: boolean) => set({ isCopilotOpen: open }),

      // --- Event Actions ---
      registerForEventWithRole: (
        eventId: string,
        role: EventParticipationRole = 'Participant'
      ) => {
        const { activePersona, events, eventParticipations } = get();
        const event = events.find((e) => e.id === eventId);
        if (!event) return { success: false, message: 'Event not found' };

        if (event.registeredUserIds.includes(activePersona.id)) {
          return { success: false, message: 'You are already registered for this event!' };
        }

        if (event.registeredCount >= event.maxParticipants) {
          return { success: false, message: 'This event has reached maximum capacity.' };
        }

        const updatedEvents = events.map((e) => {
          if (e.id === eventId) {
            return {
              ...e,
              registeredCount: e.registeredCount + 1,
              registeredUserIds: [...e.registeredUserIds, activePersona.id],
            };
          }
          return e;
        });

        const newParticipation: EventParticipation = {
          id: `ep-${Date.now()}`,
          eventId,
          userId: activePersona.id,
          role,
          status: 'UPCOMING',
          registeredAt: new Date().toISOString().split('T')[0],
        };

        set({
          events: updatedEvents,
          eventParticipations: [newParticipation, ...eventParticipations],
        });
        return { success: true, message: `Successfully registered for ${event.title}!` };
      },

      addOrganizationMembership: (membershipData) => {
        const newMembership: OrganizationMembership = {
          ...membershipData,
          id: `mem-${Date.now()}`,
          joinedAt: new Date().toISOString().split('T')[0],
        };
        set((state) => ({
          memberships: [newMembership, ...state.memberships],
        }));
      },

      createCampaign: (campaignData) => {
        const { activePersona, campaigns } = get();
        const isAuthorized =
          activePersona.role === 'PLATFORM_ADMIN' ||
          activePersona.role === 'INSTITUTION_ADMIN' ||
          activePersona.role === 'ORG_OWNER' ||
          activePersona.role === 'ORG_ADMIN' ||
          activePersona.role === 'TREASURER';

        if (!isAuthorized) {
          throw new Error('Unauthorized: only authorized organization leaders can create fundraising campaigns.');
        }

        const newId = `camp-${Date.now()}`;
        const newCampaign: CampaignItem = {
          ...campaignData,
          id: newId,
          currentAmount: 0,
          donorCount: 0,
          budgetItems: [],
          updates: [
            {
              date: new Date().toISOString().split('T')[0],
              title: 'Campaign Initiated',
              content: 'Campaign verified and officially listed by organization leadership.',
            },
          ],
        };

        set({ campaigns: [newCampaign, ...campaigns] });
        return newId;
      },

      registerForEvent: (eventId: string) => {
        return get().registerForEventWithRole(eventId, 'Participant');
      },
      createEvent: (eventData) => {
        const newId = `evt-${Date.now()}`;
        const newEvent: EventItem = {
          registeredCount: 0,
          registeredUserIds: [],
          ...eventData,
          tags: eventData.tags || [],
          id: newId,
        };
        set((state) => ({
          events: [newEvent, ...state.events],
        }));
        return newId;
      },

      // --- Review Actions ---
      addReview: (reviewData) => {
        const { activePersona, reviews, events, organizations } = get();
        const event = events.find((e) => e.id === reviewData.eventId);
        const isVerifiedParticipant = event
          ? event.registeredUserIds.includes(activePersona.id)
          : false;

        const newReview: ReviewItem = {
          ...reviewData,
          id: `rev-${Date.now()}`,
          userId: activePersona.id,
          userName: activePersona.name,
          userAvatar: activePersona.avatar,
          isVerifiedParticipant,
          createdAt: new Date().toISOString().split('T')[0],
        };

        const updatedReviews = [newReview, ...reviews];

        const orgReviews = updatedReviews.filter(
          (r) => r.organizationId === reviewData.organizationId
        );
        const avgRating =
          orgReviews.reduce((acc, r) => acc + r.rating, 0) / (orgReviews.length || 1);

        const updatedOrgs = organizations.map((org) => {
          if (org.id === reviewData.organizationId) {
            return {
              ...org,
              rating: Number(avgRating.toFixed(1)),
              reviewCount: orgReviews.length,
            };
          }
          return org;
        });

        set({ reviews: updatedReviews, organizations: updatedOrgs });
      },

      // --- Feed & Post Lifecycle Actions ---
      createPost: (contentOrPost, type, mediaUrls, eventId, campaignId) => {
        const { activePersona, posts } = get();

        // Object parameter format
        if (typeof contentOrPost === 'object') {
          const {
            content,
            authorId,
            authorName,
            authorHandle,
            authorAvatar,
            authorRole,
            isVerifiedOrg,
            type: pType,
            ...rest
          } = contentOrPost;

          const newPost: PostItem = {
            id: `post-${Date.now()}`,
            ...rest,
            content: content || '',
            authorId: authorId || activePersona.id,
            authorName: authorName || activePersona.name,
            authorHandle: authorHandle || activePersona.handle,
            authorAvatar: authorAvatar || activePersona.avatar,
            authorRole: authorRole || activePersona.roleTitle,
            isVerifiedOrg: isVerifiedOrg ?? false,
            type: pType || 'GENERAL',
            likes: 0,
            isLiked: false,
            commentsCount: 0,
            sharesCount: 0,
            createdAt: 'Just now',
            comments: [],
          };
          set({ posts: [newPost, ...posts] });
          return;
        }

        // Legacy argument format
        const isOrg =
          activePersona.role === 'ORG_OWNER' ||
          activePersona.role === 'ORG_ADMIN' ||
          activePersona.role === 'INSTITUTION_ADMIN';

        const newPost: PostItem = {
          id: `post-${Date.now()}`,
          authorId: activePersona.id,
          authorName: isOrg && activePersona.organizationName
            ? activePersona.organizationName
            : activePersona.name,
          authorHandle: activePersona.handle,
          authorAvatar: activePersona.avatar,
          authorRole: activePersona.roleTitle,
          isVerifiedOrg: isOrg,
          content: contentOrPost,
          mediaUrls,
          type: type || 'ANNOUNCEMENT',
          eventId,
          campaignId,
          likes: 0,
          isLiked: false,
          commentsCount: 0,
          sharesCount: 0,
          createdAt: 'Just now',
          comments: [],
        };

        set({ posts: [newPost, ...posts] });
      },

      editPost: (postId: string, content: string, mediaUrls?: string[]) => {
        set((state) => ({
          posts: state.posts.map((p) => {
            if (p.id === postId) {
              return {
                ...p,
                content,
                updatedAt: new Date().toISOString(),
                ...(mediaUrls !== undefined ? { mediaUrls } : {}),
              };
            }
            return p;
          }),
        }));
      },

      deletePost: (postId: string) => {
        set((state) => ({
          posts: state.posts.filter((p: PostItem) => p.id !== postId),
          bookmarkedPostIds: state.bookmarkedPostIds.filter((id: string) => id !== postId),
        }));
      },

      likePost: (postId: string) => {
        set((state) => ({
          posts: state.posts.map((p) => {
            if (p.id === postId) {
              const isLiked = !p.isLiked;
              return {
                ...p,
                isLiked,
                likes: isLiked ? p.likes + 1 : p.likes - 1,
              };
            }
            return p;
          }),
        }));
      },

      reactToPost: (postId: string, reactionType: string, _personaId?: string) => {
        set((state) => {
          return {
            posts: state.posts.map((p) => {
              if (p.id !== postId) return p;

              const currentReactions: Record<string, number> = Array.isArray(p.reactions)
                ? {}
                : { ...(p.reactions || {}) };

              const isCurrent = p.userReaction === reactionType;
              let nextReaction: string | undefined = reactionType;
              let likesDelta = 0;

              if (isCurrent) {
                nextReaction = undefined;
                currentReactions[reactionType] = Math.max(0, (currentReactions[reactionType] || 1) - 1);
                likesDelta = -1;
              } else {
                if (p.userReaction && typeof p.userReaction === 'string' && currentReactions[p.userReaction]) {
                  currentReactions[p.userReaction] = Math.max(0, currentReactions[p.userReaction] - 1);
                } else {
                  likesDelta = 1;
                }
                currentReactions[reactionType] = (currentReactions[reactionType] || 0) + 1;
              }

              const newLikes = Math.max(0, p.likes + likesDelta);
              return {
                ...p,
                reactions: currentReactions,
                userReaction: nextReaction,
                likes: newLikes,
                isLiked: nextReaction !== undefined,
              };
            }),
          };
        });
      },

      addComment: (postId: string, contentOrText: string, author?: { id: string; name: string; avatar: string }, parentId?: string) => {
        const { activePersona } = get();
        const authorInfo = author || {
          id: activePersona.id,
          name: activePersona.name,
          avatar: activePersona.avatar,
        };

        set((state) => ({
          posts: state.posts.map((p) => {
            if (p.id === postId) {
              const newComment: PostComment = {
                id: `c-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
                postId,
                authorId: authorInfo.id,
                authorName: authorInfo.name,
                authorAvatar: authorInfo.avatar,
                content: contentOrText,
                createdAt: 'Just now',
                parentId,
              };
              return {
                ...p,
                commentsCount: p.commentsCount + 1,
                comments: [...(p.comments || []), newComment],
              };
            }
            return p;
          }),
        }));
      },

      bookmarkPost: (postId: string, _personaId?: string) => {
        set((state) => {
          const isCurrentlyBookmarked = state.bookmarkedPostIds.includes(postId);
          const nextBookmarkIds = isCurrentlyBookmarked
            ? state.bookmarkedPostIds.filter((id: string) => id !== postId)
            : [...state.bookmarkedPostIds, postId];

          const nextPosts = state.posts.map((p: PostItem) =>
            p.id === postId ? { ...p, isBookmarked: !isCurrentlyBookmarked } : p
          );

          return {
            bookmarkedPostIds: nextBookmarkIds,
            posts: nextPosts,
          };
        });
      },

      // --- Event Journal Retrospective Actions ---
      createJournal: (journal) => {
        const newId = `jnl-${Date.now()}`;
        const now = new Date().toISOString();
        const newJournal: EventJournal = {
          ...journal,
          id: newId,
          createdAt: now,
          updatedAt: now,
        };

        set((state) => {
          const updatedEvents = state.events.map((e) =>
            e.id === journal.eventId ? { ...e, journalId: newId } : e
          );
          return {
            journals: [newJournal, ...state.journals],
            events: updatedEvents,
          };
        });

        return newId;
      },

      updateJournal: (journalId: string, updates: Partial<EventJournal>) => {
        set((state) => ({
          journals: state.journals.map((j: EventJournal) =>
            j.id === journalId
              ? { ...j, ...updates, updatedAt: new Date().toISOString() }
              : j
          ),
        }));
      },

      // --- Promoter Invitation Actions ---
      invitePromoter: (eventId, promoter) => {
        const newInvite: PromoterInvitation = {
          ...promoter,
          id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          eventId,
          status: 'UNCONFIRMED',
          invitedAt: new Date().toISOString(),
        };

        set((state) => {
          const updatedEvents = state.events.map((e) => {
            if (e.id === eventId) {
              const existingPromoters = e.promoterInvitations || [];
              return {
                ...e,
                promoterInvitations: [...existingPromoters, newInvite],
              };
            }
            return e;
          });

          return {
            promoterInvitations: [newInvite, ...state.promoterInvitations],
            events: updatedEvents,
          };
        });
      },

      respondPromoterInvitation: (invitationId, response) => {
        const now = new Date().toISOString();
        set((state) => {
          const updatedInvitations = state.promoterInvitations.map((inv: PromoterInvitation) =>
            inv.id === invitationId
              ? { ...inv, status: response, respondedAt: now }
              : inv
          );

          const updatedEvents = state.events.map((e: EventItem) => {
            if (!e.promoterInvitations) return e;
            const updatedPromoters = e.promoterInvitations.map((inv: PromoterInvitation) =>
              inv.id === invitationId
                ? { ...inv, status: response, respondedAt: now }
                : inv
            );
            return { ...e, promoterInvitations: updatedPromoters };
          });

          return {
            promoterInvitations: updatedInvitations,
            events: updatedEvents,
          };
        });
      },

      // --- Taxonomy & Tag Actions ---
      addCustomTag: (tag: string) => {
        const normalized = tag.trim().toLowerCase().replace(/^#+/, '');
        if (!normalized) return;

        set((state) => {
          if (state.customTags.includes(normalized)) {
            return state;
          }
          return {
            customTags: [...state.customTags, normalized],
          };
        });
      },

      // --- Donation Actions (Preserved) ---
      submitDonation: (data) => {
        const refCode = `${data.method === 'GATEWAY_CARD' ? 'GW' : 'QRIS'}-${Math.floor(100000 + Math.random() * 900000)}`;
        const status: DonationRecord['status'] =
          data.method === 'GATEWAY_CARD' ? 'CONFIRMED' : 'PENDING_CONFIRMATION';

        const campaign = get().campaigns.find((c) => c.id === data.campaignId);

        const newDonation: DonationRecord = {
          id: `don-${Date.now()}`,
          campaignId: data.campaignId,
          campaignTitle: campaign?.title || 'Fundraising Initiative',
          donorName: data.isAnonymous ? 'Generous Supporter' : data.donorName,
          donorEmail: data.donorEmail,
          amount: data.amount,
          method: data.method,
          status,
          receiptUrl: data.receiptUrl,
          referenceCode: refCode,
          createdAt: new Date().toISOString(),
          isAnonymous: data.isAnonymous,
          message: data.message,
        };

        let updatedCampaigns = get().campaigns;
        if (status === 'CONFIRMED') {
          updatedCampaigns = updatedCampaigns.map((c) => {
            if (c.id === data.campaignId) {
              return {
                ...c,
                currentAmount: c.currentAmount + data.amount,
                donorCount: c.donorCount + 1,
              };
            }
            return c;
          });
        }

        set((state) => ({
          donations: [newDonation, ...state.donations],
          campaigns: updatedCampaigns,
        }));

        return newDonation;
      },

      reconcileDonation: (donationId, status) => {
        const { donations, campaigns, activePersona } = get();
        const donation = donations.find((d) => d.id === donationId);
        if (!donation) return;

        const updatedDonations = donations.map((d) => {
          if (d.id === donationId) {
            return { ...d, status };
          }
          return d;
        });

        let updatedCampaigns = campaigns;
        let updatedFinRecords = get().financialRecords;

        if (status === 'CONFIRMED' && donation.status !== 'CONFIRMED') {
          updatedCampaigns = campaigns.map((c) => {
            if (c.id === donation.campaignId) {
              return {
                ...c,
                currentAmount: c.currentAmount + donation.amount,
                donorCount: c.donorCount + 1,
              };
            }
            return c;
          });

          const newRecord: FinancialRecord = {
            id: `fin-${Date.now()}`,
            organizationId: activePersona.organizationId || 'org-tech-innovators',
            campaignId: donation.campaignId,
            type: 'INCOME',
            category: 'Donations (Reconciled QRIS)',
            amount: donation.amount,
            description: `Reconciled donation from ${donation.donorName} (${donation.referenceCode})`,
            date: new Date().toISOString().split('T')[0],
            verifiedStatus: 'CONFIRMED',
            recordedBy: `${activePersona.name} (${activePersona.roleTitle})`,
          };
          updatedFinRecords = [newRecord, ...updatedFinRecords];
        }

        set({
          donations: updatedDonations,
          campaigns: updatedCampaigns,
          financialRecords: updatedFinRecords,
        });
      },

      // --- Financial Records (Preserved) ---
      addFinancialRecord: (record) => {
        const { activePersona, financialRecords } = get();
        const newRecord: FinancialRecord = {
          ...record,
          id: `fin-${Date.now()}`,
          date: new Date().toISOString().split('T')[0],
          recordedBy: `${activePersona.name} (${activePersona.roleTitle})`,
        };

        set({ financialRecords: [newRecord, ...financialRecords] });
      },

      // --- Verification Actions (Preserved) ---
      submitVerification: (data) => {
        const newApp: VerificationApplication = {
          id: `verif-${Date.now()}`,
          ...data,
          status: 'PENDING',
          submittedAt: new Date().toISOString(),
          reviewerNotes: 'Application submitted. Document is undergoing administrative compliance review.',
        };

        set((state) => ({
          verificationApplications: [newApp, ...state.verificationApplications],
          organizations: state.organizations.map((org) => {
            if (org.id === data.organizationId) {
              return {
                ...org,
                verifiedStatus: 'PENDING',
                verificationBadgeLabel: 'Pending Official Review',
              };
            }
            return org;
          }),
        }));
      },

      adjudicateVerification: (applicationId, status, notes) => {
        const { verificationApplications, organizations } = get();
        const app = verificationApplications.find((a) => a.id === applicationId);
        if (!app) return;

        const updatedApps = verificationApplications.map((a) => {
          if (a.id === applicationId) {
            return {
              ...a,
              status,
              reviewedAt: new Date().toISOString(),
              reviewerNotes: notes,
            };
          }
          return a;
        });

        const badgeLabel =
          status === 'VERIFIED'
            ? 'Verified Institutional Club'
            : status === 'NEEDS_INFO'
            ? 'Additional Info Requested'
            : status === 'REJECTED'
            ? 'Application Declined'
            : 'Pending Official Review';

        const updatedOrgs = organizations.map((org) => {
          if (org.id === app.organizationId) {
            return {
              ...org,
              verifiedStatus: status,
              verifiedAt: status === 'VERIFIED' ? new Date().toISOString().split('T')[0] : undefined,
              verificationBadgeLabel: badgeLabel,
            };
          }
          return org;
        });

        set({
          verificationApplications: updatedApps,
          organizations: updatedOrgs,
        });
      },
    }),
    {
      name: 'organice-storage-v1',
      version: 1,
      storage: createJSONStorage(getSafeLocalStorage),
      partialize: (state) => ({
        activePersona: state.activePersona,
        personas: state.personas,
        organizations: state.organizations,
        events: state.events,
        campaigns: state.campaigns,
        donations: state.donations,
        financialRecords: state.financialRecords,
        verificationApplications: state.verificationApplications,
        posts: state.posts,
        reviews: state.reviews,
        journals: state.journals,
        promoterInvitations: state.promoterInvitations,
        customTags: state.customTags,
        bookmarkedPostIds: state.bookmarkedPostIds,
      }),
      merge: (persistedState: any, currentState: OrganiceStore) => ({
        ...currentState,
        ...(persistedState as Partial<OrganiceStore>),
        journals: persistedState?.journals ?? currentState.journals ?? [],
        promoterInvitations: persistedState?.promoterInvitations ?? currentState.promoterInvitations ?? [],
        customTags: persistedState?.customTags ?? currentState.customTags ?? [],
        bookmarkedPostIds: persistedState?.bookmarkedPostIds ?? currentState.bookmarkedPostIds ?? [],
        _hasHydrated: false,
      }),
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
