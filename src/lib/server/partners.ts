import 'server-only';
import { getServerReadClient } from '../auth/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type {
  ConfirmedPromotionPartnership,
  DiscoverableCollaborationTarget,
  DiscoverablePromotionOrg,
  IncomingPartnerInvitation,
  ManagedEventPartner,
  OrganizationCollaborationRequest,
  PartnerHubFilters,
  PartnerOpportunity,
  PromoterCollaborationRequest,
  PublicEventPartner,
} from '../partners';
import type { VisibleEvent } from '../events';

export async function listPublicEventPartners(eventId: string): Promise<PublicEventPartner[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  const { data, error } = await client.rpc('visible_partners', { target_event: eventId });
  if (error) return [];
  return (data || []) as PublicEventPartner[];
}

export async function listManagedEventPartners(
  client: SupabaseClient<Database>,
  eventId: string
): Promise<ManagedEventPartner[]> {
  const { data, error } = await client.rpc('event_partner_invitations', { target_event: eventId });
  if (error) throw new Error('Partner invitations could not be loaded.');
  return (data || []) as ManagedEventPartner[];
}

export async function listOrganizationPartnerInvitations(
  client: SupabaseClient<Database>,
  organizationId: string
): Promise<IncomingPartnerInvitation[]> {
  const { data, error } = await client.rpc('organization_partner_invitations', {
    target_organization: organizationId,
  });
  if (error) throw new Error('Incoming partner invitations could not be loaded.');
  return (data || []) as IncomingPartnerInvitation[];
}

export async function listVisiblePartnerOpportunities(
  filters: PartnerHubFilters
): Promise<PartnerOpportunity[]> {
  const client = await getServerReadClient();
  if (!client) throw new Error('Live partner discovery is not configured.');
  const { data, error } = await client.rpc('visible_partner_opportunities', {
    search_text: filters.q,
    category_filter: filters.category,
    needs_committee: filters.openCommittee === 'OPEN',
    page_size: 24,
  });
  if (error) throw new Error('Partner opportunities could not be loaded. Please try again.');
  return (data || []) as PartnerOpportunity[];
}

export async function listPromotionOrganizations(searchText = ''): Promise<DiscoverablePromotionOrg[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  const { data, error } = await client.rpc('discoverable_promotion_organizations', {
    search_text: searchText,
    page_size: 20,
  });
  if (error) return [];
  return (data || []) as DiscoverablePromotionOrg[];
}

export async function listCollaborationTargets(
  client: SupabaseClient<Database>,
  searchText = '',
  category = 'ALL'
): Promise<DiscoverableCollaborationTarget[]> {
  const { data, error } = await client.rpc('discoverable_collaboration_targets', {
    search_text: searchText,
    category_filter: category,
    page_size: 24,
  });
  if (error) return [];
  return (data || []) as DiscoverableCollaborationTarget[];
}

export async function listPromoterCollaborationRequests(
  client: SupabaseClient<Database>
): Promise<PromoterCollaborationRequest[]> {
  const { data, error } = await client.rpc('promoter_collaboration_requests');
  if (error) throw new Error('Your collaboration requests could not be loaded.');
  return (data || []) as PromoterCollaborationRequest[];
}

export async function listOrganizationCollaborationRequests(
  client: SupabaseClient<Database>,
  organizationId: string
): Promise<OrganizationCollaborationRequest[]> {
  const { data, error } = await client.rpc('organization_collaboration_requests', {
    target_organization: organizationId,
  });
  if (error) return [];
  return (data || []) as OrganizationCollaborationRequest[];
}

export async function listPromotionOrganizationPartnerships(
  organizationId: string
): Promise<ConfirmedPromotionPartnership[]> {
  const client = await getServerReadClient();
  if (!client) return [];
  try {
    const { data, error } = await client.rpc('visible_events', {
      search_text: '',
      category_filter: 'ALL',
      format_filter: 'ALL',
      fee_filter: 'ALL',
      period_filter: 'ALL',
      page_size: 36,
    });
    if (error || !Array.isArray(data) || data.length === 0) return [];
    const candidateEvents = (data as VisibleEvent[]).filter((ev) => ev.organization_id !== organizationId);
    const partnerLists = await Promise.all(
      candidateEvents.map(async (event) => ({
        event,
        partners: await listPublicEventPartners(event.id),
      }))
    );

    const confirmed: ConfirmedPromotionPartnership[] = [];
    for (const { event, partners } of partnerLists) {
      for (const partner of partners) {
        if (partner.organization_id === organizationId) {
          confirmed.push({
            eventId: event.id,
            eventTitle: event.title,
            eventDate: event.event_date,
            eventTime: event.event_time,
            location: event.location,
            isOnline: Boolean(event.is_online),
            hostOrganizationName: event.organization_name,
            hostOrganizationSlug: event.organization_slug,
            organizerVerified: Boolean(event.organizer_verified),
            partnerRole: partner.promoter_type,
          });
        }
      }
    }
    return confirmed;
  } catch {
    return [];
  }
}
