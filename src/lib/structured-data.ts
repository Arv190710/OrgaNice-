import type { VisibleEvent } from './events';
import type { VisibleOrganization } from './organizations';
import type { PublicEventPartner } from './partners';
import { isProfileHttpUrl } from './profiles';

export function getSiteUrl(): string {
  const configured = (
    process.env.SITE_URL ||
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.NEXT_PUBLIC_APP_URL
  )?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, '');
  }
  return 'https://organice.app';
}

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, '\\u003c');
}

export function buildWebSiteJsonLd() {
  const baseUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'OrgaNice',
    url: baseUrl,
    description:
      'Event coordination, consent-based partner invitations, and organizing committee network uniting organizations, promoters, sponsors, and contributors.',
    potentialAction: {
      '@type': 'SearchAction',
      target: `${baseUrl}/events?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  };
}

export function buildEventJsonLd(
  event: VisibleEvent,
  partners: PublicEventPartner[]
) {
  const baseUrl = getSiteUrl();
  const startDate = `${event.event_date}T${event.event_time}:00+07:00`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Event',
    name: event.title,
    description: event.description.slice(0, 300),
    url: `${baseUrl}/events/${event.id}`,
    startDate,
    eventStatus: event.cancelled_at
      ? 'https://schema.org/EventCancelled'
      : 'https://schema.org/EventScheduled',
    eventAttendanceMode: event.is_online
      ? 'https://schema.org/OnlineEventAttendanceMode'
      : 'https://schema.org/OfflineEventAttendanceMode',
    location: event.is_online
      ? { '@type': 'VirtualLocation', name: event.location }
      : { '@type': 'Place', name: event.location },
    organizer: {
      '@type': 'Organization',
      name: event.organization_name,
      url: `${baseUrl}/org/${event.organization_slug}`,
    },
    ...(partners.length > 0
      ? {
          sponsor: partners.map((partner) => ({
            '@type': 'Organization',
            name: partner.promoter_name,
            ...(partner.organization_id
              ? { url: `${baseUrl}/org/${partner.organization_id}` }
              : {}),
          })),
        }
      : {}),
    ...(isProfileHttpUrl(event.poster_url || '') ? { image: [event.poster_url] } : {}),
  };
}

export function buildOrganizationJsonLd(organization: VisibleOrganization) {
  const baseUrl = getSiteUrl();
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    name: organization.name,
    description: (organization.mission || organization.description).slice(0, 300),
    url: `${baseUrl}/org/${organization.slug}`,
    ...(isProfileHttpUrl(organization.websiteUrl) ? { sameAs: [organization.websiteUrl] } : {}),
    ...(isProfileHttpUrl(organization.logoUrl) ? { logo: organization.logoUrl } : {}),
  };
}
