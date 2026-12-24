import 'server-only';
import { withEventLifecycle } from './events';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import type { AccountOrganization, OrgRolePermissions, RolePermissionRow } from '../organizations';
import { cache } from 'react';
import { z } from 'zod';
import { getServerReadClient } from '../auth/server';
import { organizationCursorSchema, organizationManagerFilters, type OrganizationFilters } from '../organizations';
export { organizationManagerFilters } from '../organizations';
import { decodeEventCursor } from './events';

export function decodeOrganizationCursor(cursor?: string) {
  if (!cursor) return undefined;
  try {
    if (cursor.length > 512) throw new Error('Too long');
    return organizationCursorSchema.parse(JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')));
  } catch { throw new Error('Invalid organization page. Clear filters and try again.'); }
}
export async function listVisibleOrganizations(filters: OrganizationFilters) {
  const client = await getServerReadClient();
  if (!client) throw new Error('Live organizations are not configured.');
  const cursor = decodeOrganizationCursor(filters.cursor);
  const [page,facets] = await Promise.all([client.rpc('visible_organizations', { search_text: filters.q, category_filter: filters.category,
    verified_only: filters.verified === 'VERIFIED', recruiting_only: filters.recruitment === 'OPEN', page_size: 13,
    ...(cursor ? { after_name: cursor.name, after_id: cursor.id } : {}) }), client.rpc('visible_organization_categories')]);
  const {data,error}=page;
  if (error || facets.error) throw new Error('Organizations could not be loaded. Please try again.');
  const organizations = (data || []).slice(0, 12);
  const last = organizations.at(-1);
  const nextCursor = (data?.length || 0) > 12 && last ? Buffer.from(JSON.stringify({ name: last.name.slice(0, 100), id: last.id })).toString('base64url') : null;
  return { organizations, nextCursor, categories:facets.data || [] };
}
export const getVisibleOrganization = cache(async (key: string) => {
  if (!key || key.length > 100) return null;
  const client = await getServerReadClient();
  if (!client) return null;
  const { data, error } = await client.rpc('visible_organizations', { organization_key: key, page_size: 1 });
  if (error) throw new Error('This organization could not be loaded. Please try again.');
  return data?.[0] || null;
});
export async function getOrganizationManagement(client: SupabaseClient<Database>, organizationId: string, filters: z.infer<typeof organizationManagerFilters>) {
  const [roster, history, rolePermissions] = await Promise.all([
    client.rpc('organization_members', { target_organization: organizationId, status_filter: filters.status, after_id: filters.after, page_size: 51 }),
    client.rpc('organization_membership_history', { target_organization: organizationId, before_id: filters.history, page_size: 21 }),
    client.rpc('organization_role_permissions', { target_organization: organizationId }),
  ]);
  if (roster.error || history.error) throw new Error('Organization management could not be loaded. Please try again.');
  const members = (roster.data || []).slice(0, 50), audit = (history.data || []).slice(0, 20);
  return { members, audit, rolePermissions: (rolePermissions.data || []) as RolePermissionRow[], nextMember: (roster.data?.length || 0) > 50 ? members.at(-1)?.id : undefined,
    nextHistory: (history.data?.length || 0) > 20 ? audit.at(-1)?.id : undefined };
}
export async function listOrganizationEvents(organizationId: string, cursor?: string) {
  const client = await getServerReadClient(); if (!client) throw new Error('Live organizations are not configured.');
  const after = decodeEventCursor(cursor);
  const { data, error } = await client.rpc('visible_organization_events', { target_organization: organizationId, page_size: 13, ...(after ? { after_date: after.date, after_id: after.id } : {}) });
  if (error) throw new Error('Organization events could not be loaded. Please try again.');
  const events = await withEventLifecycle((data || []).slice(0, 12)), last = events.at(-1);
  return { events, nextCursor: (data?.length || 0) > 12 && last ? Buffer.from(JSON.stringify({ date: last.event_date, id: last.id })).toString('base64url') : null };
}

function defaultPermissionsForRole(role: string): OrgRolePermissions {
  return {
    manageMembersAndRoles: role === 'ORG_OWNER' || role === 'ORG_ADMIN',
    editOrganization: role === 'ORG_OWNER' || role === 'ORG_ADMIN',
    publishEventsAndPosts: role === 'ORG_OWNER' || role === 'ORG_ADMIN' || role === 'EVENT_MANAGER',
    viewFinance: role === 'ORG_OWNER' || role === 'TREASURER' || role === 'INSTITUTION_ADMIN',
  };
}

export async function listAccountOrganizations(client: SupabaseClient<Database>, userId: string): Promise<AccountOrganization[]> {
  // Filter by the verified account even though RLS also enforces visibility.
  const { data: memberships, error: membershipError } = await client.from('org_memberships')
    .select('organization_id,role,status').eq('user_id', userId).order('joined_at', { ascending: false }).limit(100);
  if (membershipError) throw new Error('Your organization memberships could not be loaded. Please try again.');
  if (!memberships?.length) return [];
  const ids = [...new Set(memberships.map((membership) => membership.organization_id))];
  const [{ data: organizations, error }, { data: permissionRows }] = await Promise.all([
    client.from('organizations').select('id,name,slug,category,org_type,verified_status,is_public').in('id', ids).order('name').limit(100),
    client.from('org_role_permissions').select('organization_id,role,manage_members_and_roles,edit_organization,publish_events_and_posts,view_finance').in('organization_id', ids),
  ]);
  if (error) throw new Error('Your organizations could not be loaded. Please try again.');
  const membershipsByOrg = new Map(memberships.map((membership) => [membership.organization_id, membership]));
  const permissionsByOrgRole = new Map(
    (permissionRows || []).map((row) => [`${row.organization_id}:${row.role}`, row])
  );
  return (organizations || []).flatMap((organization) => {
    const membership = membershipsByOrg.get(organization.id);
    if (!membership) return [];
    const customPerm = permissionsByOrgRole.get(`${organization.id}:${membership.role}`);
    const permissions: OrgRolePermissions = membership.role === 'ORG_OWNER'
      ? defaultPermissionsForRole('ORG_OWNER')
      : customPerm
        ? {
            manageMembersAndRoles: customPerm.manage_members_and_roles,
            editOrganization: customPerm.edit_organization,
            publishEventsAndPosts: customPerm.publish_events_and_posts,
            viewFinance: customPerm.view_finance,
          }
        : defaultPermissionsForRole(membership.role);
    return [{ id: organization.id, name: organization.name, slug: organization.slug, category: organization.category,
      orgType: organization.org_type || 'COMMUNITY',
      verifiedStatus: organization.verified_status, isPublic: organization.is_public || organization.verified_status === 'VERIFIED',
      membershipRole: membership.role, membershipStatus: membership.status, permissions }];
  });
}
