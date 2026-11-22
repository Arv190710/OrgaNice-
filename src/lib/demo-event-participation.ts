import type { EventItem } from './types';

export const demoRegistrationRoles = ['Participant','Competitor','Volunteer'] as const;
export type DemoRegistrationRole = typeof demoRegistrationRoles[number];

export function getDemoRegistrationRoles(event: Pick<EventItem, 'registrationRoles'>): DemoRegistrationRole[] {
  // Old demo snapshots did not store the offered roles. Preserve their three
  // public choices, while never allowing staff/judge privileges via sign-up.
  return event.registrationRoles ? [...new Set(event.registrationRoles)].filter(role => demoRegistrationRoles.includes(role)) : [...demoRegistrationRoles];
}

export function isDemoRegistrationClosed(deadline: string, now: number) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
    const midnight = Date.parse(`${deadline}T00:00:00+07:00`);
    // Legacy date-only deadlines include the entire final day in Jakarta.
    return !Number.isFinite(midnight) || new Date(midnight + 7 * 3600000).toISOString().slice(0,10) !== deadline || now >= midnight + 86400000;
  }
  if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(deadline)) return true;
  const instant = Date.parse(deadline);
  return !Number.isFinite(instant) || now >= instant;
}
