import { create } from 'zustand';
import { engagementCount, recordDemoView } from './demo-engagement';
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
  UserConnection,
  OrganizationFollow,
  UserFollow,
  DirectMessage,
} from './types';
import { areConnected, canManageOrganizationFinance, canPublishAsOrganization, getConnection, getDirectThreadKey } from './relationships';
import { hasCampaignDeadlinePassed, validateDonationRequest } from './donations';
import { getDemoRegistrationRoles, isDemoRegistrationClosed } from './demo-event-participation';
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
  INITIAL_CONNECTIONS,
  INITIAL_FOLLOWS,
  INITIAL_USER_FOLLOWS,
} from './data';
import {
  INITIAL_JOURNALS,
  INITIAL_PROMOTER_INVITATIONS,
  INITIAL_DONATIONS,
  DEFAULT_CUSTOM_TAGS,
} from './seed-fixtures';

export { INITIAL_JOURNALS, INITIAL_PROMOTER_INVITATIONS };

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
  connections: UserConnection[];
  follows: OrganizationFollow[];
  userFollows: UserFollow[];
  directMessages: Record<string, DirectMessage[]>;
  legacyDirectMessages?: Record<string, unknown>;
  readNotificationIds: Record<string, string[]>;
  messageReadAt: Record<string, Record<string, string>>;
  markNotificationsRead: (notificationIds: string[]) => void;
  markThreadRead: (recipientId: string) => void;
  sendDirectMessage: (recipientId: string, text: string) => void;
  updateMembershipRole: (
    membershipId: string,
    role: string,
    status?: OrganizationMembership['status']
  ) => void;
  connectUser: (targetUserId: string) => void;
  respondConnection: (connectionId: string, response: 'CONNECTED' | 'REJECTED') => void;
  disconnectUser: (targetUserId: string) => void;
  followUser: (targetUserId: string) => void;
  unfollowUser: (targetUserId: string) => void;
  isUserFollowed: (targetUserId: string) => boolean;
  followOrganization: (organizationId: string) => void;
  unfollowOrganization: (organizationId: string) => void;
  isUserConnected: (targetUserId: string) => boolean;
  isOrganizationFollowed: (organizationId: string) => boolean;
  _hasHydrated: boolean;

  // Hydration Actions
  setHasHydrated: (hasHydrated: boolean) => void;

  // Legacy Persona & Copilot Actions
  setActivePersona: (personaId: string) => void;
  toggleCopilot: () => void;
  setCopilotOpen: (open: boolean) => void;

  // Event Actions
  registerForEvent: (eventId: string) => { success: boolean; message: string };
  withdrawFromEvent: (eventId: string) => { success: boolean; message: string };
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
  addReview: (review: Omit<ReviewItem, 'id' | 'createdAt' | 'userId' | 'userName' | 'userAvatar'>) => { success: boolean; message: string };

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
  sharePost: (postId: string) => void;
  incrementPostViews: (postId: string) => void;
  incrementEventViews: (eventId: string) => void;
  toggleTopicPreference: (tag: string) => void;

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
      donations: INITIAL_DONATIONS,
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
      connections: INITIAL_CONNECTIONS,
      follows: INITIAL_FOLLOWS,
      userFollows: INITIAL_USER_FOLLOWS,
      directMessages: {},
      readNotificationIds: {},
      messageReadAt: {},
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
          const targetPersona = updatedPersonas.find((p) => p.id === personaId);

          // Synchronize authored posts, comments, and reviews when profile identity changes
          const updatedPosts = state.posts.map((post) => {
            const isPersonalAuthor =
              post.authorId === personaId && post.authorType !== 'ORGANIZATION';
            const updatedComments = (post.comments || []).map((c) => {
              if (c.authorId === personaId) {
                return {
                  ...c,
                  authorId: personaId,
                  authorName: targetPersona?.name ?? c.authorName,
                  authorAvatar: targetPersona?.avatar ?? c.authorAvatar,
                };
              }
              return c;
            });
            if (!isPersonalAuthor) {
              return updatedComments !== post.comments ? { ...post, comments: updatedComments } : post;
            }
            return {
              ...post,
              authorName: targetPersona?.name ?? post.authorName,
              authorHandle: targetPersona?.handle ?? post.authorHandle,
              authorAvatar: targetPersona?.avatar ?? post.authorAvatar,
              authorRole: targetPersona?.roleTitle ?? post.authorRole,
              comments: updatedComments,
            };
          });

          const updatedReviews = state.reviews.map((rev) =>
            rev.userId === personaId
              ? {
                  ...rev,
                  userName: targetPersona?.name ?? rev.userName,
                  userAvatar: targetPersona?.avatar ?? rev.userAvatar,
                }
              : rev
          );

          return {
            personas: updatedPersonas,
            activePersona: updatedActive,
            posts: updatedPosts,
            reviews: updatedReviews,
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

        const previousParticipation = eventParticipations.find(record => record.eventId === eventId && record.userId === activePersona.id);
        if (event.registeredUserIds.includes(activePersona.id) || (previousParticipation && !['WITHDRAWN','CANCELLED'].includes(previousParticipation.status))) {
          return { success: false, message: 'You are already registered for this event!' };
        }

        if (isDemoRegistrationClosed(event.registrationDeadline, Date.now())) return { success: false, message: 'Registration has closed.' };
        if (!getDemoRegistrationRoles(event).includes(role as 'Participant' | 'Competitor' | 'Volunteer')) return { success: false, message: 'Choose a public registration role offered by this event.' };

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
          id: previousParticipation?.id || `ep-${crypto.randomUUID()}`,
          eventId,
          userId: activePersona.id,
          role,
          status: 'UPCOMING',
          registeredAt: new Date().toISOString().split('T')[0],
        };

        set({
          events: updatedEvents,
          eventParticipations: [newParticipation, ...eventParticipations.filter(record => record.id !== previousParticipation?.id)],
        });
        return { success: true, message: `Successfully registered for ${event.title}!` };
      },

      withdrawFromEvent: (eventId) => {
        const { activePersona, events, eventParticipations } = get();
        const participation = eventParticipations.find(record => record.eventId === eventId && record.userId === activePersona.id);
        if (!participation) return { success: false, message: 'Your registration was not found.' };
        if (participation.status === 'WITHDRAWN') return { success: true, message: 'Your registration was withdrawn.' };
        if (participation.status !== 'UPCOMING') return { success: false, message: 'Only upcoming registrations can be withdrawn.' };
        set({
          events: events.map(event => event.id !== eventId ? event : { ...event,
            registeredCount: event.registeredUserIds.includes(activePersona.id) ? Math.max(0,event.registeredCount - 1) : event.registeredCount,
            registeredUserIds: event.registeredUserIds.filter(id => id !== activePersona.id),
          }),
          eventParticipations: eventParticipations.map(record => record.id === participation.id ? { ...record, status: 'WITHDRAWN' } : record),
        });
        return { success: true, message: 'Your registration was withdrawn.' };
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
        const { activePersona, reviews, events, organizations, eventParticipations } = get();
        const event = events.find((e) => e.id === reviewData.eventId);
        if (!event || event.organizerId !== reviewData.organizationId) return { success: false, message: 'Choose the event and its actual organizer.' };
        const isVerifiedParticipant = eventParticipations.some(record => record.eventId === event.id && record.userId === activePersona.id && record.status === 'COMPLETED');
        if (!isVerifiedParticipant) return { success: false, message: 'Reviews open after your participation is marked completed.' };
        if (reviews.some(review => review.eventId === event.id && review.userId === activePersona.id)) return { success: false, message: 'You have already reviewed this event.' };
        const scores = [reviewData.rating, ...['organization','communication','experience','transparency'].map(key => reviewData.categories?.[key as keyof ReviewItem['categories']])];
        if (!scores.every(score => typeof score === 'number' && Number.isInteger(score) && score >= 1 && score <= 5) || !reviewData.comment.trim() || reviewData.comment.trim().length > 3000) return { success: false, message: 'Use ratings from 1 to 5 and feedback of up to 3,000 characters.' };

        const newReview: ReviewItem = {
          ...reviewData,
          id: `rev-${crypto.randomUUID()}`,
          eventTitle: event.title,
          comment: reviewData.comment.trim(),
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
        return { success: true, message: 'Your participant review was saved.' };
      },

      // --- Feed & Post Lifecycle Actions ---
      createPost: (contentOrPost, type, mediaUrls, eventId, campaignId) => {
        const { activePersona, posts } = get();
        const content = typeof contentOrPost === 'string' ? contentOrPost : contentOrPost.content;
        if (!content?.trim()) return;
        if (typeof contentOrPost === 'object') {
          if (contentOrPost.authorId !== activePersona.id) return;
          if (contentOrPost.organizationId && !canPublishAsOrganization(activePersona, get().memberships, contentOrPost.organizationId)) return;
          if (contentOrPost.audience === 'MEMBERS' && !contentOrPost.organizationId) return;
        }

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
            id: `post-${crypto.randomUUID()}`,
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
            createdAt: new Date().toISOString(),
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
          id: `post-${crypto.randomUUID()}`,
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
          createdAt: new Date().toISOString(),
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
                id: `c-${crypto.randomUUID()}`,
                postId,
                authorId: authorInfo.id,
                authorName: authorInfo.name,
                authorAvatar: authorInfo.avatar,
                content: contentOrText,
                createdAt: new Date().toISOString(),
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

      sharePost: (postId: string) => {
        set((state) => ({
          posts: state.posts.map((p) =>
            p.id === postId ? { ...p, sharesCount: (p.sharesCount || 0) + 1 } : p
          ),
        }));
      },

      incrementPostViews: (postId: string) => {
        if (!get().posts.some(post => post.id === postId) || !recordDemoView('post', get().activePersona.id, postId)) return;
        set((state) => ({
          posts: state.posts.map((p) =>
            p.id === postId ? { ...p, views: engagementCount(p.views) + 1 } : p
          ),
        }));
      },

      incrementEventViews: (eventId: string) => {
        if (!get().events.some(event => event.id === eventId) || !recordDemoView('event', get().activePersona.id, eventId)) return;
        set((state) => ({
          events: state.events.map((e) =>
            e.id === eventId ? { ...e, views: engagementCount(e.views) + 1 } : e
          ),
        }));
      },

      toggleTopicPreference: (tag: string) => {
        const clean = tag.trim().replace(/^#+/, '');
        if (!clean) return;
        const { activePersona, updateProfile } = get();
        const current = activePersona.eventPreferences || [];
        const normClean = clean.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
        const exists = current.some(
          (item) => item.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') === normClean
        );
        const nextPrefs = exists
          ? current.filter(
              (item) => item.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') !== normClean
            )
          : [...current, clean];
        updateProfile(activePersona.id, { eventPreferences: nextPrefs });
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
          id: `inv-${crypto.randomUUID()}`,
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
        validateDonationRequest(data);
        if (data.method === 'GATEWAY_CARD') throw new Error('Card payments are unavailable until a payment provider is connected.');
        const campaign = get().campaigns.find((c) => c.id === data.campaignId);
        if (!campaign || campaign.status !== 'ACTIVE') throw new Error('This campaign is not accepting contributions.');
        if (hasCampaignDeadlinePassed(campaign.deadline)) throw new Error('This campaign has ended.');
        if (!data.donorName.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.donorEmail)) throw new Error('Enter your name and a valid email.');
        const refCode = `MANUAL-${crypto.randomUUID()}`;

        const newDonation: DonationRecord = {
          id: `don-${crypto.randomUUID()}`,
          campaignId: data.campaignId,
          campaignTitle: campaign?.title || 'Fundraising Initiative',
          donorName: data.donorName.trim(),
          donorEmail: data.donorEmail,
          amount: data.amount,
          method: data.method,
          status: 'PENDING_CONFIRMATION',
          receiptUrl: data.receiptUrl,
          referenceCode: refCode,
          createdAt: new Date().toISOString(),
          isAnonymous: data.isAnonymous,
          message: data.message,
        };

        set((state) => ({
          donations: [newDonation, ...state.donations],
        }));

        return newDonation;
      },

      reconcileDonation: (donationId, status) => {
        if (status !== 'CONFIRMED' && status !== 'REJECTED') return;
        const { donations, campaigns, activePersona } = get();
        const donation = donations.find((d) => d.id === donationId);
        if (!donation || donation.status !== 'PENDING_CONFIRMATION' || donation.method === 'GATEWAY_CARD') return;
        const campaign = campaigns.find((c) => c.id === donation.campaignId);
        if (!campaign || !canManageOrganizationFinance(activePersona, get().memberships, campaign.organizationId)) return;

        const updatedDonations = donations.map((d) => {
          if (d.id === donationId) {
            return { ...d, status, reviewedBy: activePersona.id, reviewedAt: new Date().toISOString() };
          }
          return d;
        });

        let updatedCampaigns = campaigns;
        let updatedFinRecords = get().financialRecords;

        if (status === 'CONFIRMED') {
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
            id: `fin-${crypto.randomUUID()}`,
            organizationId: campaign.organizationId,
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
        if (!canManageOrganizationFinance(activePersona, get().memberships, record.organizationId)) throw new Error('You cannot manage this organization’s ledger.');
        if (!Number.isSafeInteger(record.amount) || record.amount <= 0 || !record.description.trim()) throw new Error('Enter a description and a positive whole Rupiah amount.');
        if (record.campaignId && !get().campaigns.some((campaign) => campaign.id === record.campaignId && campaign.organizationId === record.organizationId)) throw new Error('The campaign belongs to another organization.');
        const newRecord: FinancialRecord = {
          ...record,
          id: `fin-${crypto.randomUUID()}`,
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
      connectUser: (targetUserId: string) => {
        const { activePersona, connections, personas } = get();
        if (targetUserId === activePersona.id || !personas.some((p) => p.id === targetUserId)) return;
        const existing = getConnection(connections, activePersona.id, targetUserId);
        if (existing && existing.status !== 'REJECTED') return;

        const newConn: UserConnection = {
          id: `conn-${crypto.randomUUID()}`,
          userId: activePersona.id,
          targetUserId,
          status: 'PENDING',
          createdAt: new Date().toISOString(),
        };
        set({ connections: [...connections.filter((c) => c.id !== existing?.id), newConn] });
      },

      respondConnection: (connectionId, response) => {
        if (response !== 'CONNECTED' && response !== 'REJECTED') return;
        const { activePersona, connections } = get();
        set({ connections: connections.map((connection) =>
          connection.id === connectionId &&
          connection.targetUserId === activePersona.id &&
          connection.status === 'PENDING'
            ? { ...connection, status: response }
            : connection
        ) });
      },

      disconnectUser: (targetUserId: string) => {
        const { activePersona, connections } = get();
        const updated = connections.filter(
          (c) =>
            !(
              (c.userId === activePersona.id && c.targetUserId === targetUserId) ||
              (c.userId === targetUserId && c.targetUserId === activePersona.id)
            )
        );
        set({ connections: updated });
      },

      followOrganization: (organizationId: string) => {
        const { activePersona, follows } = get();
        const exists = follows.some(
          (f) => f.userId === activePersona.id && f.organizationId === organizationId
        );
        if (exists) return;

        const newFollow: OrganizationFollow = {
          id: `fol-${Date.now()}`,
          userId: activePersona.id,
          organizationId,
          createdAt: new Date().toISOString(),
        };
        set({ follows: [...follows, newFollow] });
      },

      unfollowOrganization: (organizationId: string) => {
        const { activePersona, follows } = get();
        const updated = follows.filter(
          (f) => !(f.userId === activePersona.id && f.organizationId === organizationId)
        );
        set({ follows: updated });
      },

      isUserConnected: (targetUserId: string) => {
        const { activePersona, connections } = get();
        return areConnected(connections, activePersona.id, targetUserId);
      },

      isOrganizationFollowed: (organizationId: string) => {
        const { activePersona, follows } = get();
        return follows.some(
          (f) => f.userId === activePersona.id && f.organizationId === organizationId
        );
      },

      followUser: (targetUserId: string) => {
        const { activePersona, userFollows } = get();
        if (targetUserId === activePersona.id) return;
        const exists = userFollows.some(
          (f) => f.userId === activePersona.id && f.targetUserId === targetUserId
        );
        if (exists) return;

        const newFollow: UserFollow = {
          id: `ufol-${Date.now()}`,
          userId: activePersona.id,
          targetUserId,
          createdAt: new Date().toISOString(),
        };
        set({ userFollows: [...userFollows, newFollow] });
      },

      unfollowUser: (targetUserId: string) => {
        const { activePersona, userFollows } = get();
        const updated = userFollows.filter(
          (f) => !(f.userId === activePersona.id && f.targetUserId === targetUserId)
        );
        set({ userFollows: updated });
      },

      isUserFollowed: (targetUserId: string) => {
        const { activePersona, userFollows } = get();
        return userFollows.some(
          (f) => f.userId === activePersona.id && f.targetUserId === targetUserId
        );
      },

      sendDirectMessage: (recipientId: string, text: string) => {
        const trimmed = text.trim();
        const { activePersona, personas } = get();
        if (!trimmed || trimmed.length > 4000 || recipientId === activePersona.id ||
          !personas.some((p) => p.id === recipientId)) return;
        const threadKey = getDirectThreadKey(activePersona.id, recipientId);
        const message: DirectMessage = {
          id: crypto.randomUUID(), senderId: activePersona.id, recipientId,
          text: trimmed, createdAt: new Date().toISOString(),
        };
        set((state) => {
          const existing = state.directMessages[threadKey] || [];
          return {
            directMessages: {
              ...state.directMessages,
              [threadKey]: [...existing, message],
            },
          };
        });
      },

      markNotificationsRead: (notificationIds) => {
        set((state) => ({ readNotificationIds: { ...state.readNotificationIds,
          [state.activePersona.id]: Array.from(new Set([...(state.readNotificationIds[state.activePersona.id] || []), ...notificationIds])),
        } }));
      },

      markThreadRead: (recipientId) => {
        const { activePersona, directMessages } = get();
        const key = getDirectThreadKey(activePersona.id, recipientId);
        const received = (directMessages[key] || []).filter((message) => message.recipientId === activePersona.id);
        const last = received[received.length - 1];
        if (!last || get().messageReadAt[key]?.[activePersona.id] === last.createdAt) return;
        set((state) => ({ messageReadAt: { ...state.messageReadAt,
          [key]: { ...state.messageReadAt[key], [activePersona.id]: last.createdAt },
        } }));
      },

      updateMembershipRole: (
        membershipId: string,
        role: string,
        status?: OrganizationMembership['status']
      ) => {
        set((state) => ({
          memberships: state.memberships.map((m) =>
            m.id === membershipId
              ? { ...m, role, ...(status ? { status } : {}) }
              : m
          ),
        }));
      },

    }),
    {
      name: 'organice-storage-v1',
      version: 1,
      skipHydration: true,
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
        memberships: state.memberships,
        eventParticipations: state.eventParticipations,
        connections: state.connections,
        follows: state.follows,
        userFollows: state.userFollows,
        directMessages: state.directMessages,
        legacyDirectMessages: state.legacyDirectMessages,
        readNotificationIds: state.readNotificationIds,
        messageReadAt: state.messageReadAt,
      }),
      merge: (persistedState: any, currentState: OrganiceStore) => {
        const mergedCampaigns: CampaignItem[] = Array.isArray(persistedState?.campaigns)
          ? [
              ...persistedState.campaigns,
              ...currentState.campaigns.filter(
                (seed) => !persistedState.campaigns.some((p: CampaignItem) => p.id === seed.id)
              ),
            ]
          : currentState.campaigns ?? [];

        const mergedMemberships: OrganizationMembership[] = Array.isArray(persistedState?.memberships)
          ? [
              ...persistedState.memberships,
              ...currentState.memberships.filter(
                (seed) =>
                  !persistedState.memberships.some((p: OrganizationMembership) => p.id === seed.id)
              ),
            ]
          : currentState.memberships ?? [];

        // Previous conversations had no sender identity and could mix multiple personas.
        // Retain that data for recovery, but never assign it to an arbitrary participant.
        const savedMessages = persistedState?.directMessages;
        const legacyMessages = savedMessages && Object.keys(savedMessages).some((key) => !key.startsWith('['));

        return {
          ...currentState,
          ...(persistedState as Partial<OrganiceStore>),
          campaigns: mergedCampaigns,
          journals: persistedState?.journals ?? currentState.journals ?? [],
          promoterInvitations:
            persistedState?.promoterInvitations ?? currentState.promoterInvitations ?? [],
          customTags: persistedState?.customTags ?? currentState.customTags ?? [],
          bookmarkedPostIds:
            persistedState?.bookmarkedPostIds ?? currentState.bookmarkedPostIds ?? [],
          memberships: mergedMemberships,
          eventParticipations:
            persistedState?.eventParticipations ?? currentState.eventParticipations ?? [],
          connections: persistedState?.connections ?? currentState.connections ?? [],
          follows: persistedState?.follows ?? currentState.follows ?? [],
          userFollows: persistedState?.userFollows ?? currentState.userFollows ?? [],
          directMessages: legacyMessages ? {} : savedMessages ?? currentState.directMessages ?? {},
          legacyDirectMessages: legacyMessages ? savedMessages : persistedState?.legacyDirectMessages,
          _hasHydrated: false,
        };
      },
      onRehydrateStorage: () => (state) => {
        state?.setHasHydrated(true);
      },
    }
  )
);
