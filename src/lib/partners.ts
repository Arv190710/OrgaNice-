import { z } from 'zod';
import { eventCategories } from './event-categories';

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

export const partnerHubFiltersSchema = z.object({
  q: z.string().trim().max(100).default(''),
  category: z.enum(['ALL', ...eventCategories]).default('ALL'),
  openCommittee: z.enum(['ALL', 'OPEN']).default('ALL'),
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
