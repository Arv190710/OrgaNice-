import { create } from 'zustand';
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
} from './data';

interface OrganiceStore {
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

  // Actions
  setActivePersona: (personaId: string) => void;
  toggleCopilot: () => void;
  setCopilotOpen: (open: boolean) => void;

  // Event Actions
  registerForEvent: (eventId: string) => { success: boolean; message: string };

  // Review Actions
  addReview: (review: Omit<ReviewItem, 'id' | 'createdAt' | 'userId' | 'userName' | 'userAvatar'>) => void;

  // Feed Actions
  createPost: (content: string, type: PostItem['type'], mediaUrls?: string[], eventId?: string, campaignId?: string) => void;
  likePost: (postId: string) => void;
  addComment: (postId: string, text: string) => void;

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

export const useOrganiceStore = create<OrganiceStore>((set, get) => ({
  activePersona: INITIAL_PERSONAS[0], // Defaults to Sarah Chen (General Student)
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

  setActivePersona: (personaId: string) => {
    const persona = get().personas.find((p) => p.id === personaId);
    if (persona) {
      set({ activePersona: persona });
    }
  },

  toggleCopilot: () => set((state) => ({ isCopilotOpen: !state.isCopilotOpen })),
  setCopilotOpen: (open: boolean) => set({ isCopilotOpen: open }),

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

    // Recompute organization rating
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

  createPost: (content, type, mediaUrls, eventId, campaignId) => {
    const { activePersona, posts } = get();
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
      content,
      mediaUrls,
      type,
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

  addComment: (postId: string, text: string) => {
    const { activePersona } = get();
    set((state) => ({
      posts: state.posts.map((p) => {
        if (p.id === postId) {
          const newComment = {
            id: `c-${Date.now()}`,
            authorName: activePersona.name,
            authorAvatar: activePersona.avatar,
            content: text,
            createdAt: 'Just now',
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

    // If instantly confirmed by gateway, update campaign currentAmount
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

  reconcileDonation: (donationId: string, status: 'CONFIRMED' | 'REJECTED') => {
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

      // Record in ledger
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
}));
