import type { OrganizationFollow, OrganizationMembership, Persona, PersonaFieldVisibility, UserConnection, UserFollow } from './types';

export function isOrganizationFollowedBy(follows: OrganizationFollow[], userId: string, organizationId: string) {
  return follows.some((follow) => follow.userId === userId && follow.organizationId === organizationId);
}

export function isUserFollowedBy(follows: UserFollow[], userId: string, targetUserId: string) {
  return follows.some((follow) => follow.userId === userId && follow.targetUserId === targetUserId);
}

export function canPublishAsOrganization(persona: Persona, memberships: OrganizationMembership[], organizationId: string) {
  return (persona.organizationId === organizationId && ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER'].includes(persona.role)) ||
    memberships.some((membership) => membership.userId === persona.id && membership.organizationId === organizationId &&
      membership.status === 'ACTIVE' && ['ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER', 'President', 'Administrator', 'Event Manager'].includes(membership.role));
}

export function canManageOrganizationFinance(persona: Persona, memberships: OrganizationMembership[], organizationId: string) {
  return (persona.organizationId === organizationId && ['TREASURER', 'ORG_OWNER', 'INSTITUTION_ADMIN'].includes(persona.role)) ||
    memberships.some((membership) => membership.userId === persona.id && membership.organizationId === organizationId &&
      membership.status === 'ACTIVE' && ['TREASURER', 'ORG_OWNER', 'INSTITUTION_ADMIN', 'Treasurer', 'President'].includes(membership.role));
}

export function getConnection(
  connections: UserConnection[],
  userId: string,
  targetUserId: string
): UserConnection | undefined {
  return connections.find((connection) =>
    (connection.userId === userId && connection.targetUserId === targetUserId) ||
    (connection.userId === targetUserId && connection.targetUserId === userId)
  );
}

export function areConnected(connections: UserConnection[], userId: string, targetUserId: string) {
  return getConnection(connections, userId, targetUserId)?.status === 'CONNECTED';
}

/** UI visibility in the local demo. Live repositories must apply the same policy before serialization. */
export function canViewProfileField(
  profile: Persona,
  field: keyof PersonaFieldVisibility,
  viewerId: string,
  connections: UserConnection[]
) {
  if (profile.id === viewerId) return true;
  const visibility = profile.fieldVisibility?.[field] ?? (field === 'email' ? 'PRIVATE' : 'PUBLIC');
  return visibility === 'PUBLIC' ||
    (visibility === 'CONNECTIONS_ONLY' && areConnected(connections, viewerId, profile.id));
}

/** Unambiguous key for an unordered pair; every stored message still carries its sender. */
export function getDirectThreadKey(userId: string, targetUserId: string) {
  return JSON.stringify([userId, targetUserId].sort());
}
