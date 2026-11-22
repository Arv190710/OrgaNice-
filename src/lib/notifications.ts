import type { OrganiceStore } from './store';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  href: string;
  createdAt: string;
  type: 'CONNECTION' | 'MESSAGE' | 'EVENT' | 'POST' | 'PARTNER';
}

type NotificationState = Pick<OrganiceStore, 'activePersona' | 'personas' | 'connections' | 'directMessages' | 'eventParticipations' | 'events' | 'posts' | 'promoterInvitations' | 'messageReadAt'>;

export function getUnreadMessageCount(state: Pick<NotificationState, 'activePersona' | 'directMessages' | 'messageReadAt'>) {
  return Object.entries(state.directMessages).reduce((count, [key, messages]) => {
    const readAt = state.messageReadAt[key]?.[state.activePersona.id] || '';
    return count + messages.filter((message) => message.recipientId === state.activePersona.id && message.createdAt > readAt).length;
  }, 0);
}

export function buildNotifications(state: NotificationState): NotificationItem[] {
  const viewer = state.activePersona;
  const items: NotificationItem[] = [];
  state.connections.forEach((connection) => {
    if (connection.targetUserId !== viewer.id || connection.status !== 'PENDING') return;
    const sender = state.personas.find((person) => person.id === connection.userId);
    if (sender) items.push({ id: `request:${connection.id}`, title: `${sender.name} wants to connect`,
      description: 'Review this request before sharing connections-only profile fields.', href: '/connections',
      createdAt: connection.createdAt, type: 'CONNECTION' });
  });
  Object.values(state.directMessages).forEach((thread) => {
    const received = thread.filter((message) => message.recipientId === viewer.id);
    const last = received[received.length - 1];
    if (!last) return;
    const sender = state.personas.find((person) => person.id === last.senderId);
    items.push({ id: `message:${last.id}`, title: `Conversation with ${sender?.name || 'a community member'}`,
      description: `${received.length} received ${received.length === 1 ? 'message' : 'messages'}. Open the conversation to read them.`,
      href: `/messages?recipient=${encodeURIComponent(last.senderId)}`, createdAt: last.createdAt, type: 'MESSAGE' });
  });
  state.eventParticipations.filter((participation) => participation.userId === viewer.id).forEach((participation) => {
    const event = state.events.find((item) => item.id === participation.eventId);
    if (event) items.push({ id: `participation:${participation.id}:${participation.status}`, title: event.title,
      description: `${participation.role} · ${participation.status.toLowerCase()}`, href: `/events/${event.id}`,
      createdAt: participation.registeredAt, type: 'EVENT' });
  });
  state.promoterInvitations.filter((invitation) => invitation.organizationId === viewer.organizationId &&
    Boolean(viewer.organizationId) && invitation.status === 'UNCONFIRMED').forEach((invitation) => {
    items.push({ id: `partner:${invitation.id}`, title: 'Partnership invitation awaiting a response',
      description: invitation.promoterName, href: `/events/${invitation.eventId}`, createdAt: invitation.invitedAt, type: 'PARTNER' });
  });
  return items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export function buildActivity(state: NotificationState): NotificationItem[] {
  const posts: NotificationItem[] = state.posts.filter((post) => post.authorId === state.activePersona.id).map((post) => ({
    id: `post:${post.id}`, title: 'You published an update', description: post.content.slice(0, 160),
    href: `/feed#${post.id}`, createdAt: post.createdAt, type: 'POST' as const,
  }));
  return posts.concat(buildNotifications(state).filter((item) => item.type === 'EVENT'))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
