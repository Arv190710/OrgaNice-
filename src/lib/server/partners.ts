import 'server-only';
import { getServerReadClient } from '../auth/server';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type {
  IncomingPartnerInvitation,
  ManagedEventPartner,
  PartnerHubFilters,
  PartnerOpportunity,
  PublicEventPartner,
} from '../partners';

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
