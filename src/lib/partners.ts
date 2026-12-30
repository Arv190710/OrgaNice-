import { z } from 'zod';
import { eventCategories } from './event-categories';
import { isProfileHttpUrl } from './profiles';

export const PROMOTER_TYPES = [
  'EVENT_PROMOTER',
  'MEDIA_PARTNER',
  'COMMUNITY_PARTNER',
  'SPONSOR',
  'VENUE_PARTNER',
  'ACADEMIC_PARTNER',
] as const;

export type PartnerRoleType = (typeof PROMOTER_TYPES)[number];

export const promoterTypeLabels: Record<PartnerRoleType, string> = {
  EVENT_PROMOTER: 'Event Promoter',
  MEDIA_PARTNER: 'Media Partner',
  COMMUNITY_PARTNER: 'Community Partner',
  SPONSOR: 'Sponsor',
  VENUE_PARTNER: 'Venue Partner',
  ACADEMIC_PARTNER: 'Academic Partner',
};

export const partnerInvitationSchema = z
  .object({
    organizationId: z.string().uuid().optional().nullable(),
    partnerName: z.string().trim().max(150).optional().default(''),
    partnerType: z.enum(PROMOTER_TYPES),
    notes: z.string().trim().max(1000).optional().default(''),
    contactEmail: z
      .string()
      .trim()
      .max(160)
      .refine((value) => !value || z.string().email().safeParse(value).success, 'Enter a valid contact email.')
      .optional()
      .default(''),
  })
  .strict()
  .refine(
    (data) => Boolean(data.organizationId) || data.partnerName.trim().length >= 2,
    'Select an organization or enter a partner name of at least 2 characters.'
  );

export type PartnerInvitationInput = z.infer<typeof partnerInvitationSchema>;

export const PARTNER_HUB_SECTIONS = ['orgs', 'collaborations', 'campaigns', 'events'] as const;
export type PartnerHubSection = (typeof PARTNER_HUB_SECTIONS)[number];

export const partnerHubFiltersSchema = z.object({
  q: z.string().trim().max(100).default(''),
  category: z.enum(['ALL', ...eventCategories]).default('ALL'),
  openCommittee: z.enum(['ALL', 'OPEN']).default('ALL'),
  section: z.enum(PARTNER_HUB_SECTIONS).optional(),
});

export type PartnerHubFilters = z.infer<typeof partnerHubFiltersSchema>;

export interface PublicEventPartner {
  id: string;
  event_id: string;
  organization_id: string | null;
  promoter_name: string;
  promoter_logo: string | null;
  promoter_type: PartnerRoleType | string;
}

export interface ManagedEventPartner extends PublicEventPartner {
  status: 'UNCONFIRMED' | 'CONFIRMED' | 'REJECTED';
  invited_at: string;
  responded_at: string | null;
  notes: string | null;
  contact_email: string | null;
}

export interface IncomingPartnerInvitation {
  id: string;
  event_id: string;
  event_title: string;
  event_date: string;
  event_location: string;
  host_organization_id: string;
  host_organization_name: string;
  host_organization_slug: string;
  promoter_type: PartnerRoleType | string;
  status: 'UNCONFIRMED' | 'CONFIRMED' | 'REJECTED';
  invited_at: string;
  responded_at: string | null;
  notes: string | null;
}

export interface PartnerOpportunity {
  event_id: string;
  event_title: string;
  event_slug: string;
  event_date: string;
  event_time: string;
  location: string;
  is_online: boolean;
  category: string;
  fee: number;
  max_participants: number;
  registered_count: number;
  registration_roles: string[];
  poster_url: string | null;
  organization_id: string;
  organization_name: string;
  organization_slug: string;
  organizer_verified: boolean;
  confirmed_partner_count: number;
  confirmed_partner_types: string[];
}

export const COLLABORATION_PROPOSAL_TYPES = [
  'EVENT_PROMOTION',
  'SPONSORSHIP',
  'MEDIA_PARTNERSHIP',
  'CO_HOSTING',
  'COMMUNITY_PARTNERSHIP',
] as const;

export type CollaborationProposalType = (typeof COLLABORATION_PROPOSAL_TYPES)[number];

export const collaborationProposalTypeLabels: Record<CollaborationProposalType, string> = {
  EVENT_PROMOTION: 'Event Promotion',
  SPONSORSHIP: 'Sponsorship',
  MEDIA_PARTNERSHIP: 'Media Partnership',
  CO_HOSTING: 'Co-hosting',
  COMMUNITY_PARTNERSHIP: 'Community Partnership',
};

export type CollaborationRequestStatus = 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'WITHDRAWN';

export const promoterStatusSchema = z.object({
  enable: z.boolean(),
}).strict();

const optionalPromoUrl = z
  .string()
  .trim()
  .max(1000)
  .refine((value) => !value || isProfileHttpUrl(value), 'Use an HTTP or HTTPS URL without account credentials.')
  .optional()
  .default('');

export const createPromotionOrgSchema = z.object({
  name: z.string().trim().min(2).max(100),
  slug: z.string().min(2).max(100).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  category: z.string().trim().min(2).max(100).default('Event Promotion & Media'),
  mission: z.string().trim().max(2000).optional().default(''),
  description: z.string().trim().max(6000).optional().default(''),
  institutionAffiliation: z.string().trim().max(150).optional().default(''),
  websiteUrl: optionalPromoUrl,
}).strict();

export type ConfirmedPromotionPartnership = {
  eventId: string;
  eventTitle: string;
  eventDate: string;
  eventTime: string;
  location: string;
  isOnline: boolean;
  hostOrganizationName: string;
  hostOrganizationSlug: string;
  organizerVerified: boolean;
  partnerRole: string;
};

export const activePromotionOrgSchema = z.object({
  organizationId: z.string().uuid().nullable(),
}).strict();

export const collaborationRequestSchema = z.object({
  targetOrganizationId: z.string().uuid(),
  targetMemberUserId: z.string().uuid().nullable().optional().default(null),
  title: z.string().trim().min(3, 'Enter a proposal title of at least 3 characters.').max(140),
  proposalType: z.enum(COLLABORATION_PROPOSAL_TYPES),
  message: z.string().trim().min(10, 'Write at least 10 characters explaining the collaboration.').max(2000),
}).strict();

export const collaborationReviewSchema = z.object({
  decision: z.enum(['ACCEPTED', 'DECLINED']),
  notes: z.string().trim().max(1000).optional().default(''),
  expectedRevision: z.number().int().min(1).max(2147483646),
}).strict();

export const collaborationWithdrawSchema = z.object({
  expectedRevision: z.number().int().min(1).max(2147483646),
}).strict();

export type DiscoverablePromotionOrg = {
  id: string;
  slug: string;
  name: string;
  category: string;
  mission: string;
  openRecruitment: boolean;
  isPublic: boolean;
  verifiedStatus: string;
  memberCount: number;
  viewerStatus: string | null;
  viewerRole: string | null;
  isActiveTag: boolean;
};

export type CollaborationTargetLeader = {
  userId: string;
  name: string;
  role: string;
  isPersonalVerified: boolean;
};

export type DiscoverableCollaborationTarget = {
  id: string;
  slug: string;
  name: string;
  category: string;
  mission: string;
  verifiedStatus: string;
  leaders: CollaborationTargetLeader[];
};

export type PromoterCollaborationRequest = {
  id: string;
  title: string;
  proposalType: CollaborationProposalType;
  message: string;
  status: CollaborationRequestStatus;
  reviewNotes: string | null;
  revision: number;
  createdAt: string;
  respondedAt: string | null;
  promoterOrgName: string | null;
  targetOrganizationId: string;
  targetOrganizationName: string;
  targetOrganizationSlug: string;
  targetMemberName: string | null;
};

export type OrganizationCollaborationRequest = {
  id: string;
  title: string;
  proposalType: CollaborationProposalType;
  message: string;
  status: CollaborationRequestStatus;
  reviewNotes: string | null;
  revision: number;
  createdAt: string;
  respondedAt: string | null;
  promoterName: string;
  promoterPersonalVerified: boolean;
  promoterOrgName: string | null;
  promoterOrgSlug: string | null;
  targetMemberName: string | null;
};
