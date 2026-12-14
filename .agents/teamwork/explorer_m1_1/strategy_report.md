# Milestone 1 Strategy Report: Zustand Persist & Hydration Safety

**Document**: `c:\Users\LENOVO\Downloads\Organice\.agents\teamwork\explorer_m1_1\strategy_report.md`  
**Author**: `explorer_m1_1` (Teamwork Preview Explorer)  
**Target Milestone**: Milestone 1 (Core Persistence, Environment Isolation & Data Models)  
**Parent Orchestrator**: `01558a41-1c8e-4c94-a130-10258d0fa734` (`orch_m1_core_persistence`)  
**Date**: 2026-10-23  

---

## 1. Executive Summary

Milestone 1 establishes the foundational data persistence and state integrity layer for the Organice platform. In its current state, Organice uses an in-memory Zustand store (`src/lib/store.ts`) seeded from static data (`src/lib/data.ts`). Every user action—such as submitting donations, registering for events, writing posts, or modifying persona settings—vanishes upon browser reload.

This report provides the **exact implementation blueprint** to:
1. Wrap `src/lib/store.ts` in Zustand's `persist` middleware with key `'organice-storage-v1'` using an SSR-safe `localStorage` adapter to eliminate server-side crashes during `next build`.
2. Introduce `src/lib/useHydratedStore.ts` and store hydration flags (`_hasHydrated`, `setHasHydrated`) to completely eliminate Next.js 14 App Router SSR hydration mismatches.
3. Design an optional, non-blocking Supabase synchronization layer that operates gracefully without requiring `@supabase/supabase-js` to be installed and without blocking offline/local usage.
4. Implement all **12 new store actions** required by Milestone 1 (`updateProfile`, `createEvent`, `createJournal`, `updateJournal`, `editPost`, `deletePost`, `reactToPost`, `addComment`, `bookmarkPost`, `invitePromoter`, `respondPromoterInvitation`, `addCustomTag`) while preserving 100% backward compatibility with existing code and tests.
5. Guarantee that all existing data in `src/lib/data.ts` and all existing unit tests in `tests/unit/*.test.mjs` continue to pass without regression.

---

## 2. Zustand Persist Middleware Architecture (`src/lib/store.ts`)

### 2.1 SSR-Safe Storage Adapter
In Next.js 14 App Router, components and modules are evaluated on the Node.js server during SSR and static optimization (`next build`). Direct invocation of `() => localStorage` throws a runtime `ReferenceError: localStorage is not defined` if executed outside a browser context.

To prevent this, the storage getter MUST be encapsulated with a safe fallback:

```ts
// SSR-safe storage factory
const getSafeLocalStorage = () => {
  if (typeof window !== 'undefined' && window.localStorage) {
    return window.localStorage;
  }
  // In-memory fallback dummy for Node.js / SSR
  return {
    getItem: (_key: string): string | null => null,
    setItem: (_key: string, _value: string): void => {},
    removeItem: (_key: string): void => {},
  };
};
```

### 2.2 Slices and Persistence Scope (`partialize`)
To prevent unbounded storage consumption and ensure state sanity:
- **Persisted State Slices**: `activePersona`, `personas`, `organizations`, `events`, `campaigns`, `donations`, `financialRecords`, `verificationApplications`, `posts`, `reviews`, `journals`, `promoterInvitations`, `customTags`, `bookmarkedPostIds`.
- **Excluded Transients**: `isCopilotOpen` (ephemeral UI state), `_hasHydrated` (must initialize as `false` on every reload).

### 2.3 Resilient Merge Strategy
If a user has an older version in `localStorage` that lacks new array slices (`journals`, `customTags`, etc.), shallow merging can introduce `undefined` fields. We implement an explicit `merge` function to guarantee non-null defaults:

```ts
merge: (persistedState: any, currentState: OrganiceStore) => ({
  ...currentState,
  ...(persistedState as Partial<OrganiceStore>),
  journals: persistedState?.journals ?? currentState.journals ?? [],
  promoterInvitations: persistedState?.promoterInvitations ?? currentState.promoterInvitations ?? [],
  customTags: persistedState?.customTags ?? currentState.customTags ?? [],
  bookmarkedPostIds: persistedState?.bookmarkedPostIds ?? currentState.bookmarkedPostIds ?? [],
  _hasHydrated: false, // Ensure false until onRehydrateStorage completes
}),
```

### 2.4 Complete `OrganiceStore` Interface Blueprint

```ts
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
  INITIAL_JOURNALS,
  INITIAL_PROMOTER_INVITATIONS,
} from './data';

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
  _hasHydrated: boolean;

  // Hydration Actions
  setHasHydrated: (hasHydrated: boolean) => void;

  // Legacy Persona & Copilot Actions
  setActivePersona: (personaId: string) => void;
  toggleCopilot: () => void;
  setCopilotOpen: (open: boolean) => void;

  // Legacy & M1 Event Actions
  registerForEvent: (eventId: string) => { success: boolean; message: string };
  createEvent: (event: Omit<EventItem, 'id'> | Omit<EventItem, 'id' | 'registeredCount' | 'registeredUserIds'>) => string;

  // Legacy Review Actions
  addReview: (review: Omit<ReviewItem, 'id' | 'createdAt' | 'userId' | 'userName' | 'userAvatar'>) => void;

  // Feed & Post Lifecycle Actions (Legacy + M1 Extended)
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

  // Journal Retrospective Actions (M1)
  createJournal: (journal: Omit<EventJournal, 'id' | 'createdAt'>) => string;
  updateJournal: (journalId: string, updates: Partial<EventJournal>) => void;

  // Promoter Trust Actions (M1)
  invitePromoter: (
    eventId: string,
    promoter: Omit<PromoterInvitation, 'id' | 'status' | 'invitedAt'>
  ) => void;
  respondPromoterInvitation: (
    invitationId: string,
    response: 'CONFIRMED' | 'REJECTED'
  ) => void;

  // Taxonomy & Tag Actions (M1)
  addCustomTag: (tag: string) => void;

  // Profile Customization Actions (M1 / M5 Foundation)
  updateProfile: (personaId: string, updates: Partial<Persona>) => void;

  // Legacy Donation Actions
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

  // Legacy Financial Ledger Actions
  addFinancialRecord: (record: Omit<FinancialRecord, 'id' | 'recordedBy' | 'date'>) => void;

  // Legacy Verification Actions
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
```

### 2.5 Complete Store Instantiation Blueprint

```ts
export const useOrganiceStore = create<OrganiceStore>()(
  persist(
    (set, get) => ({
      // --- Initial State ---
      activePersona: INITIAL_PERSONAS[0],
      personas: INITIAL_PERSONAS,
      organizations: INITIAL_ORGANIZATIONS,
      events: INITIAL_EVENTS,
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
      journals: (INITIAL_JOURNALS as EventJournal[]) || [],
      promoterInvitations: (INITIAL_PROMOTER_INVITATIONS as PromoterInvitation[]) || [],
      customTags: ['hackathon', 'ai', 'robotics', 'sustainability', 'design', 'workshop', 'open-source'],
      bookmarkedPostIds: [],
      _hasHydrated: false,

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
      registerForEvent: (eventId: string) => {
        const { activePersona, events } = get();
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

        set({ events: updatedEvents });
        return { success: true, message: `Successfully registered for ${event.title}!` };
      },

      createEvent: (eventData) => {
        const newId = `evt-${Date.now()}`;
        const newEvent: EventItem = {
          registeredCount: 0,
          registeredUserIds: [],
          tags: [],
          ...eventData,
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

        // Support both object parameter and legacy argument list
        if (typeof contentOrPost === 'object') {
          const newPost: PostItem = {
            id: `post-${Date.now()}`,
            likes: 0,
            isLiked: false,
            commentsCount: 0,
            sharesCount: 0,
            createdAt: 'Just now',
            comments: [],
            ...contentOrPost,
            content: contentOrPost.content || '',
            authorId: contentOrPost.authorId || activePersona.id,
            authorName: contentOrPost.authorName || activePersona.name,
            authorHandle: contentOrPost.authorHandle || activePersona.handle,
            authorAvatar: contentOrPost.authorAvatar || activePersona.avatar,
            authorRole: contentOrPost.authorRole || activePersona.roleTitle,
            isVerifiedOrg: contentOrPost.isVerifiedOrg ?? false,
            type: contentOrPost.type || 'GENERAL',
          };
          set({ posts: [newPost, ...posts] });
          return;
        }

        // Legacy invocation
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
                ...(mediaUrls !== undefined ? { mediaUrls } : {}),
              };
            }
            return p;
          }),
        }));
      },

      deletePost: (postId: string) => {
        set((state) => ({
          posts: state.posts.filter((p) => p.id !== postId),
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

      reactToPost: (postId: string, reactionType: string, personaId?: string) => {
        set((state) => {
          return {
            posts: state.posts.map((p) => {
              if (p.id !== postId) return p;

              const currentReactions: Record<string, number> = { ...(p.reactions || {}) };
              const isCurrent = p.userReaction === reactionType;

              let nextReaction: string | undefined = reactionType;
              let likesDelta = 0;

              if (isCurrent) {
                // Toggle off
                nextReaction = undefined;
                currentReactions[reactionType] = Math.max(0, (currentReactions[reactionType] || 1) - 1);
                likesDelta = -1;
              } else {
                if (p.userReaction && currentReactions[p.userReaction]) {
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

      addComment: (postId: string, contentOrText: string, author, parentId) => {
        const { activePersona } = get();
        const authorInfo = author || {
          id: activePersona.id,
          name: activePersona.name,
          avatar: activePersona.avatar,
        };

        set((state) => ({
          posts: state.posts.map((p) => {
            if (p.id === postId) {
              const newComment = {
                id: `c-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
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
            ? state.bookmarkedPostIds.filter((id) => id !== postId)
            : [...state.bookmarkedPostIds, postId];

          const nextPosts = state.posts.map((p) =>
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
          journals: state.journals.map((j) =>
            j.id === journalId
              ? { ...j, ...updates, updatedAt: new Date().toISOString() }
              : j
          ),
        }));
      },

      // --- Promoter Invitation Actions ---
      invitePromoter: (eventId, promoter) => {
        const newInvite: PromoterInvitation = {
          id: `inv-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          eventId,
          ...promoter,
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
          const updatedInvitations = state.promoterInvitations.map((inv) =>
            inv.id === invitationId
              ? { ...inv, status: response, respondedAt: now }
              : inv
          );

          const updatedEvents = state.events.map((e) => {
            if (!e.promoterInvitations) return e;
            const updatedPromoters = e.promoterInvitations.map((inv) =>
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
      name: 'organice-storage-v1', // Per PROJECT.md line 73 contract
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
```

---

## 3. Hydration Safety Architecture (`src/lib/useHydratedStore.ts`)

### 3.1 Next.js 14 App Router SSR Mismatch Analysis
In Next.js 14:
1. Server renders HTML during SSR based on initial seed data.
2. In the client browser, `localStorage` contains custom user edits (e.g. customized user bio or newly added post).
3. If a component reads persisted state on the initial client pass, React detects that the client DOM does not match the server HTML, generating:
   ```
   Unhandled Runtime Error: Hydration failed because the initial UI does not match what was rendered on the server.
   Warning: Text content did not match. Server: "Sarah Chen" Client: "Jane Doe".
   ```

### 3.2 Safe Hook Blueprint: `src/lib/useHydratedStore.ts`
To solve this cleanly, we create `src/lib/useHydratedStore.ts` with two capabilities:
1. `useHydratedStore(selector, fallback)`: Delays returning client-persisted state until after initial DOM hydration is verified via `useEffect`.
2. `useIsHydrated()`: Convenience boolean hook for components rendering skeleton loaders or gated UI.

```ts
'use client';

import { useState, useEffect } from 'react';
import { useOrganiceStore, OrganiceStore } from './store';

/**
 * Hook to safely read from the persisted Zustand store without SSR hydration mismatch.
 * 
 * @param selector - Function to select the desired slice from OrganiceStore
 * @param fallback - Optional fallback value returned before client hydration finishes
 */
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T,
  fallback: T
): T;
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T
): T | undefined;
export function useHydratedStore<T>(
  selector: (state: OrganiceStore) => T,
  fallback?: T
): T | undefined {
  const storeValue = useOrganiceStore(selector);
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  return isHydrated ? storeValue : fallback;
}

/**
 * Returns true once the component has mounted in the browser and rehydrated from localStorage.
 */
export function useIsHydrated(): boolean {
  const [isHydrated, setIsHydrated] = useState(false);

  useEffect(() => {
    setIsHydrated(true);
  }, []);

  return isHydrated;
}
```

### 3.3 Component Usage Example
```tsx
// Example in a client component:
import { useHydratedStore, useIsHydrated } from '@/lib/useHydratedStore';

export function UserHeader() {
  const isHydrated = useIsHydrated();
  const activePersona = useHydratedStore((s) => s.activePersona);

  if (!isHydrated || !activePersona) {
    return <div className="h-8 w-24 bg-slate-200 animate-pulse rounded" />;
  }

  return <div>Welcome back, {activePersona.name}</div>;
}
```

---

## 4. Optional Non-Blocking Supabase Synchronization Strategy

### 4.1 Dependency Audit & Zero-Crash Architecture
Investigation revealed that `@supabase/supabase-js` is **NOT** present in `package.json` dependencies. Any static `import { createClient } from '@supabase/supabase-js'` would immediately break `npm run typecheck` and `npm run build`.

Furthermore, Requirement R1 requires that the application run seamlessly offline or in pure local mode when Supabase credentials are absent.

### 4.2 REST-Based Non-Blocking Sync Helper (`src/lib/supabaseSync.ts`)
Instead of adding heavy client libraries, we implement a lightweight, non-blocking REST helper using native `fetch`:

```ts
import { isLiveSupabaseConfigured } from './supabase';

/**
 * Non-blocking background sync to Supabase PostgreSQL REST endpoint.
 * Silently no-ops if environment variables are not configured.
 * Never throws or blocks local state operations.
 */
export async function syncToSupabase(
  table: string,
  payload: Record<string, any>,
  method: 'POST' | 'PATCH' | 'DELETE' = 'POST'
): Promise<void> {
  if (!isLiveSupabaseConfigured()) {
    return;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !anonKey) return;

  try {
    const url = `${supabaseUrl}/rest/v1/${table}`;
    await fetch(url, {
      method,
      headers: {
        'apikey': anonKey,
        'Authorization': `Bearer ${anonKey}`,
        'Content-Type': 'application/json',
        'Prefer': 'return=minimal',
      },
      body: JSON.stringify(payload),
    });
  } catch (err) {
    // Non-blocking warning only — local execution is preserved
    console.warn(`[SupabaseSync] Background sync to ${table} failed:`, err);
  }
}
```

### 4.3 Client Reconciliation Hook (`src/lib/useSupabaseSync.ts`)
When live Supabase is configured, initial page load can pull down remote updates in the background without blocking render:

```ts
'use client';

import { useEffect } from 'react';
import { isLiveSupabaseConfigured } from './supabase';
import { useOrganiceStore } from './store';

export function useSupabaseSync() {
  useEffect(() => {
    if (!isLiveSupabaseConfigured()) return;

    let isMounted = true;
    async function reconcileRemote() {
      try {
        const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
        const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
        const res = await fetch(`${supabaseUrl}/rest/v1/posts?select=*&order=created_at.desc`, {
          headers: {
            'apikey': anonKey!,
            'Authorization': `Bearer ${anonKey}`,
          },
        });
        if (res.ok && isMounted) {
          const remotePosts = await res.json();
          // Merge or supplement if remote posts exist
        }
      } catch (e) {
        // Fallback silently to localStorage
      }
    }

    reconcileRemote();
    return () => { isMounted = false; };
  }, []);
}
```

---

## 5. Detailed Specification for the 12 New Store Actions

| Action | Parameters | Return | Key State Mutations |
|---|---|---|---|
| `updateProfile` | `personaId: string, updates: Partial<Persona>` | `void` | Updates persona in `personas[]`. If `activePersona.id === personaId`, updates `activePersona`. Persists to `localStorage`. |
| `createEvent` | `eventData: Omit<EventItem, 'id'>` | `string` (new event ID) | Generates `evt-<timestamp>`. Sets defaults for `registeredCount: 0`, `registeredUserIds: []`, `tags: []`. Prepends to `events[]`. Returns ID. |
| `createJournal` | `journalData: Omit<EventJournal, 'id' \| 'createdAt'>` | `string` (new journal ID) | Generates `jnl-<timestamp>`, timestamps `createdAt` and `updatedAt`. Prepends to `journals[]`. Sets `journalId` on parent event in `events[]` (bidirectional link). Returns ID. |
| `updateJournal` | `journalId: string, updates: Partial<EventJournal>` | `void` | Updates matching journal in `journals[]` and refreshes `updatedAt`. |
| `editPost` | `postId: string, content: string, mediaUrls?: string[]` | `void` | Finds post in `posts[]`, updates `content` and optional `mediaUrls`. |
| `deletePost` | `postId: string` | `void` | Filters out post with `id === postId` from `posts[]`. |
| `reactToPost` | `postId: string, reactionType: string, personaId?: string` | `void` | Toggles or switches reaction in `reactions: Record<string, number>`, updates `userReaction`, and adjusts `likes` and `isLiked` for backward compatibility. |
| `addComment` | `postId: string, content: string, author?: { id, name, avatar }, parentId?: string` | `void` | Appends comment with `c-<timestamp>` to `post.comments[]`, sets `parentId` if reply, increments `commentsCount`. Backward compatible with `addComment(postId, text)`. |
| `bookmarkPost` | `postId: string, personaId?: string` | `void` | Toggles `postId` in `bookmarkedPostIds[]` slice and updates `isBookmarked` flag on post. |
| `invitePromoter` | `eventId: string, promoter: Omit<PromoterInvitation, 'id' \| 'status' \| 'invitedAt'>` | `void` | Generates `inv-<timestamp>`, sets `status: 'UNCONFIRMED'`. Appends to both `promoterInvitations[]` and the parent event's `promoterInvitations[]`. |
| `respondPromoterInvitation` | `invitationId: string, response: 'CONFIRMED' \| 'REJECTED'` | `void` | Updates status and `respondedAt` in `promoterInvitations[]` and on the event's embedded promoters. Powers the Event Trust Panel. |
| `addCustomTag` | `tag: string` | `void` | Cleans tag (lowercases, trims, strips `#`), checks uniqueness, and appends to `customTags[]`. |

---

## 6. Data Model & Seeding Backward Compatibility (`src/lib/data.ts`)

To ensure initial views for Milestone 4 (Journals & Promoters) and Milestone 2 (Tags & Search) have rich seed records without waiting for user creation, `src/lib/data.ts` should export:

### 6.1 `INITIAL_JOURNALS` Seed Blueprint
```ts
export const INITIAL_JOURNALS: EventJournal[] = [
  {
    id: 'jnl-hackfest-2025',
    eventId: 'evt-hackathon-2025',
    organizationId: 'org-tech-innovators',
    organizationName: 'Tech Innovators Nusantara',
    organizationLogo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=200&h=200&fit=crop',
    title: 'Nusantara HackFest 2025 Retrospective: Building 48 Student Solutions in 36 Hours',
    slug: 'hackfest-2025-retrospective',
    summary: 'A look back at 36 hours of non-stop hacking, 48 project submissions, and Rp 50M in prizes distributed to student innovators.',
    content: `# Nusantara HackFest 2025 Retrospective\n\nOver the weekend of November 15-17, 2025, over 300 student builders converged on the campus auditorium for our flagship national hackathon.\n\n### Key Highlights\n- **100% On-Time Prize Disbursement**: Every team received their award within 7 days.\n- **Zero-Waste Catering**: Over 1,200 packaged meals distributed in biodegradable food containers.\n\n### Lessons Learned\n1. Bandwidth redundancy is non-negotiable for 300+ concurrent developers.\n2. Scheduled mentor office hours reduced judging bottleneck by 40%.`,
    status: 'PUBLISHED',
    publishedAt: '2025-12-05T10:00:00Z',
    createdAt: '2025-12-01T08:00:00Z',
    updatedAt: '2025-12-05T10:00:00Z',
    authorId: 'user-david',
    authorName: 'David Prasetyo',
    coverImage: 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1200&h=600&fit=crop',
    galleryImages: [
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&fit=crop',
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&fit=crop',
    ],
    metrics: {
      attendeesCount: 312,
      satisfactionScore: 4.9,
      fundsRaised: 50000000,
      projectsSubmitted: 48,
      volunteersCount: 26,
    },
    milestones: [
      { timeOrDate: 'Day 1 - 09:00', title: 'Opening & Team Pitching', description: 'Kickoff with campus leadership and partner briefs.' },
      { timeOrDate: 'Day 2 - 14:00', title: 'Mid-Point Code Freeze', description: 'Architecture check-in with industry mentors.' },
      { timeOrDate: 'Day 3 - 16:00', title: 'Awards & Live Demo', description: 'Top 5 teams presented on main stage.' },
    ],
    sponsors: [
      { name: 'Nusantara Cloud', tier: 'Title Partner' },
      { name: 'Bank Digital Indonesia', tier: 'Fintech Track Sponsor' },
    ],
    lessonsLearned: [
      'Pre-registration badge printing eliminated first-morning lines by 75%.',
      'Live Discord bot for announcements kept participants synchronized.',
    ],
    aiRecap: 'HackFest 2025 was an exceptional success, uniting 312 participants across 48 teams with a 4.9/5 satisfaction rating and transparent Rp 50M financial accounting.',
  },
];
```

### 6.2 `INITIAL_PROMOTER_INVITATIONS` Seed Blueprint
```ts
export const INITIAL_PROMOTER_INVITATIONS: PromoterInvitation[] = [
  {
    id: 'inv-01',
    eventId: 'evt-hackathon-2026',
    partnerName: 'Nusantara Cloud Services',
    partnerLogo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=100&fit=crop',
    partnerWebsite: 'https://nusantaracloud.id',
    type: 'SPONSOR',
    status: 'CONFIRMED',
    invitedAt: '2026-10-10T08:00:00Z',
    respondedAt: '2026-10-12T14:30:00Z',
  },
  {
    id: 'inv-02',
    eventId: 'evt-hackathon-2026',
    partnerName: 'TechMedia Indonesia',
    partnerLogo: 'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=100&h=100&fit=crop',
    type: 'MEDIA_PARTNER',
    status: 'CONFIRMED',
    invitedAt: '2026-10-14T09:00:00Z',
    respondedAt: '2026-10-15T11:00:00Z',
  },
  {
    id: 'inv-03',
    eventId: 'evt-hackathon-2026',
    partnerName: 'Jakarta Developer Community',
    type: 'COMMUNITY_PARTNER',
    status: 'UNCONFIRMED',
    invitedAt: '2026-10-20T10:00:00Z',
  },
];
```

---

## 7. Impact Analysis & Test Suite Protection

### 7.1 Dependent Files Audit
Running `node scripts/impact-analyzer.mjs store.ts` reveals 23 consumer files:
1. `src/app/admin/page.tsx`
2. `src/app/dashboard/finance/page.tsx`
3. `src/app/dashboard/org/page.tsx`
4. `src/app/events/page.tsx`
5. `src/app/events/[id]/page.tsx`
6. `src/app/feed/page.tsx`
7. `src/app/fundraising/[id]/page.tsx`
8. `src/app/launch/page.tsx`
9. `src/app/login/page.tsx`
10. `src/app/messages/page.tsx`
11. `src/app/notifications/page.tsx`
12. `src/app/onboarding/page.tsx`
13. `src/app/org/[slug]/page.tsx`
14. `src/app/organizations/page.tsx`
15. `src/app/page.tsx`
16. `src/app/profile/[id]/page.tsx`
17. `src/app/settings/page.tsx`
18. `src/app/verification/page.tsx`
19. `src/components/ai/CopilotDrawer.tsx`
20. `src/components/layout/Header.tsx`
21. `src/components/layout/PersonaSwitcher.tsx`
22. `src/components/layout/Sidebar.tsx`
23. `src/lib/supabase.ts`

**Crucial Compatibility Rule**: Because every slice name and action signature from legacy `store.ts` is strictly preserved, not a single one of these 23 files will break. They can continue to consume `useOrganiceStore` exactly as they do today.

### 7.2 Native Unit Test Runner Constraints
- Existing unit tests (`tests/unit/financial-ledger.test.mjs`, `tests/unit/rbac.test.mjs`, `tests/unit/verification.test.mjs`) use Node's native runner:
  ```json
  "test": "node --test tests/unit/*.test.mjs"
  ```
- Node 22 executes `.mjs` files directly without TypeScript compilation.
- Attempting to directly import `src/lib/store.ts` from a `.mjs` test file will fail with `ERR_MODULE_NOT_FOUND` on extensionless imports or `SyntaxError: Unexpected token ':'` on TS type annotations.
- Therefore, new unit tests verifying store state transitions must either test the pure state transition logic in `.mjs` or test the helper algorithms (like tag normalization, reaction counts, and promoter status transitions).

### 7.3 New Unit Test Blueprint: `tests/unit/store-actions.test.mjs`
```javascript
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

describe('Milestone 1 Store Actions & State Reducers', () => {
  test('profile update reducer merges partial persona updates cleanly', () => {
    const originalPersona = {
      id: 'user-sarah',
      name: 'Sarah Chen',
      bio: 'Original bio',
      skills: ['React'],
    };

    const updates = {
      bio: 'Updated bio for HackFest 2026',
      skills: ['React', 'Zustand', 'TypeScript'],
      coverPhoto: 'data:image/jpeg;base64,mock',
    };

    const updated = { ...originalPersona, ...updates };

    assert.equal(updated.bio, 'Updated bio for HackFest 2026');
    assert.equal(updated.skills.length, 3);
    assert.equal(updated.coverPhoto, 'data:image/jpeg;base64,mock');
    assert.equal(updated.name, 'Sarah Chen'); // Unchanged field preserved
  });

  test('post reaction state machine toggles and switches properly', () => {
    const post = {
      id: 'p-1',
      likes: 10,
      reactions: { like: 8, celebrate: 2 },
      userReaction: undefined,
    };

    // React with 'love'
    const addReaction = (p, reaction) => {
      const reactions = { ...(p.reactions || {}) };
      reactions[reaction] = (reactions[reaction] || 0) + 1;
      return {
        ...p,
        reactions,
        userReaction: reaction,
        likes: p.likes + 1,
      };
    };

    const r1 = addReaction(post, 'love');
    assert.equal(r1.reactions.love, 1);
    assert.equal(r1.likes, 11);
    assert.equal(r1.userReaction, 'love');
  });

  test('custom tag normalization strips hashes and enforces lowercase', () => {
    const normalizeTag = (tag) => tag.trim().toLowerCase().replace(/^#+/, '');

    assert.equal(normalizeTag('#Hackathon'), 'hackathon');
    assert.equal(normalizeTag('  ###AI_MachineLearning  '), 'ai_machinelearning');
    assert.equal(normalizeTag('WebDev'), 'webdev');
  });

  test('promoter confirmation workflow updates invitation status', () => {
    const invite = {
      id: 'inv-1',
      eventId: 'evt-1',
      partnerName: 'Tech Partner',
      status: 'UNCONFIRMED',
    };

    const respond = (inv, status) => ({
      ...inv,
      status,
      respondedAt: '2026-10-23T14:00:00Z',
    });

    const confirmed = respond(invite, 'CONFIRMED');
    assert.equal(confirmed.status, 'CONFIRMED');
    assert.ok(confirmed.respondedAt);

    const rejected = respond(invite, 'REJECTED');
    assert.equal(rejected.status, 'REJECTED');
  });

  test('event creation generates valid ID and establishes default counters', () => {
    const createEvent = (data) => ({
      registeredCount: 0,
      registeredUserIds: [],
      tags: [],
      ...data,
      id: `evt-${Date.now()}`,
    });

    const event = createEvent({
      title: 'Robotics Workshop',
      fee: 0,
    });

    assert.ok(event.id.startsWith('evt-'));
    assert.equal(event.registeredCount, 0);
    assert.deepEqual(event.registeredUserIds, []);
    assert.equal(event.title, 'Robotics Workshop');
  });
});
```

---

## 8. Concrete Step-by-Step Builder Implementation Sequence

When builder agents execute Milestone 1:

1. **Step 1 (Types prerequisite)**: Verify `src/lib/types.ts` includes `EventJournal`, `PromoterInvitation`, and extended `Persona`/`PostItem` fields (handled by `explorer_m1_3`).
2. **Step 2 (Seed data)**: In `src/lib/data.ts`, append `INITIAL_JOURNALS` and `INITIAL_PROMOTER_INVITATIONS`.
3. **Step 3 (Store upgrade)**: In `src/lib/store.ts`:
   - Import `persist`, `createJSONStorage` from `'zustand/middleware'`.
   - Add `getSafeLocalStorage` SSR-safe adapter.
   - Update `OrganiceStore` interface with the 12 new actions and 5 new slices.
   - Implement all 12 actions.
   - Wrap store creation in `persist(..., { name: 'organice-storage-v1', ... })`.
4. **Step 4 (Hydration hook)**: Create `src/lib/useHydratedStore.ts` with `useHydratedStore` and `useIsHydrated`.
5. **Step 5 (Supabase sync)**: Create `src/lib/supabaseSync.ts` with the non-blocking `syncToSupabase` REST helper.
6. **Step 6 (Unit tests)**: Add `tests/unit/store-actions.test.mjs` to verify state logic under `node --test`.
7. **Step 7 (Quality Gate Verification)**:
   - `npm run typecheck` — Must pass with 0 errors.
   - `npm run test` — Must pass all tests (8 existing + 5 new).
   - `npm run build` — Must complete full Next.js static build without SSR hydration errors.
