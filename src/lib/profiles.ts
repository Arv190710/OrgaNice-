import { z } from 'zod';
import type { ProfileRow } from './auth/database';
import { profileLink } from './profile-links';

export const profileVisibilityFields = ['email', 'institutionAffiliation', 'academicYear', 'skills', 'socialLinks', 'eventPreferences', 'registeredEvents'] as const;
export const profileVisibilitySchema = z.enum(['PUBLIC', 'CONNECTIONS_ONLY', 'PRIVATE']);
export const profileVisibilityDefaults = {
  email: 'PRIVATE', institutionAffiliation: 'PUBLIC', academicYear: 'PUBLIC', skills: 'PUBLIC',
  socialLinks: 'PUBLIC', eventPreferences: 'PUBLIC', registeredEvents: 'CONNECTIONS_ONLY',
} as const;
export const socialProviders = ['github', 'linkedin', 'instagram', 'x', 'website'] as const;

export function isProfileHttpUrl(value: string) {
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !url.username && !url.password && !/[\u0000-\u0020\u007f]/.test(value); }
  catch { return false; }
}
const optionalUrl = z.string().trim().max(1000).refine(value => !value || isProfileHttpUrl(value), 'Use an HTTP or HTTPS URL without account credentials.');
const topicList = (limit: number) => z.array(z.string().trim().min(1).max(60)).max(limit)
  .refine(values => new Set(values.map(value => value.toLowerCase())).size === values.length, 'Remove duplicate entries.');
export const profileDocumentSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  handle: z.string().trim().transform(value => value.replace(/^@/, '').toLowerCase()).pipe(z.string().min(2).max(40).regex(/^[a-z0-9][a-z0-9_-]+$/, 'Use letters, numbers, underscores or hyphens for your handle.')),
  headline: z.string().trim().max(100), bio: z.string().trim().max(2000),
  institutionAffiliation: z.string().trim().max(150), academicYear: z.string().trim().max(60),
  avatarUrl: optionalUrl, coverPhotoUrl: optionalUrl,
  skills: topicList(20), eventPreferences: topicList(30),
  socialLinks: z.object({ github: optionalUrl, linkedin: optionalUrl, instagram: optionalUrl, x: optionalUrl, website: optionalUrl }).strict(),
  emailNotifications: z.boolean(), isDiscoverable: z.boolean(),
  fieldVisibility: z.object({ email: profileVisibilitySchema, institutionAffiliation: profileVisibilitySchema,
    academicYear: profileVisibilitySchema, skills: profileVisibilitySchema, socialLinks: profileVisibilitySchema,
    eventPreferences: profileVisibilitySchema, registeredEvents: profileVisibilitySchema }).strict(),
}).strict();
export type ProfileDocument = z.infer<typeof profileDocumentSchema>;
export const saveProfileSchema = z.object({ document: profileDocumentSchema, expectedRevision: z.number().int().min(1).max(2147483646) }).strict();

export function profileDocumentFromRow(row: ProfileRow): ProfileDocument {
  return {
    fullName: row.full_name, handle: row.handle, headline: row.role_title || '', bio: row.bio || '',
    institutionAffiliation: row.institution_affiliation || '', academicYear: row.academic_year || '',
    avatarUrl: row.avatar_url || '', coverPhotoUrl: row.cover_photo_url || '', skills: row.skills || [], eventPreferences: row.event_preferences || [],
    socialLinks: { github: profileLink('github', row.social_links?.github) || '', linkedin: profileLink('linkedin', row.social_links?.linkedin) || '',
      instagram: profileLink('instagram', row.social_links?.instagram) || '', website: profileLink('website', row.social_links?.website) || '',
      x: profileLink('x', row.social_links?.x) || '' },
    emailNotifications: row.email_notifications, isDiscoverable: row.is_discoverable,
    fieldVisibility: { ...profileVisibilityDefaults, ...row.field_visibility },
  };
}

export type InterestPriorityLevel = 'PRIMARY' | 'SECONDARY';

export const discoveryPreferencesSchema = z.object({
  preferredLocation: z.string().trim().max(120).default(''),
  interestPriorities: z.record(z.string().trim().min(1).max(64), z.enum(['PRIMARY', 'SECONDARY'])).default({}),
  notifyFollowedTags: z.boolean().default(true),
}).strict();

export type DiscoveryPreferences = z.infer<typeof discoveryPreferencesSchema>;

export type VisibleProfile = {
  id: string; fullName: string; handle: string; headline: string; bio: string;
  avatarUrl: string | null; coverPhotoUrl: string | null; isInstitutionVerified: boolean;
  isPersonalVerified?: boolean;
  isPromoter?: boolean;
  promotionOrganization?: { id: string; name: string; slug: string } | null;
  institutionAffiliation: string | null; preferredLocation?: string;
  academicYear: string | null; email: string | null;
  skills: string[]; eventPreferences: string[];
  interestPriorities?: Record<string, InterestPriorityLevel>;
  notifyFollowedTags?: boolean | null;
  socialLinks: Record<string, string>;
  canEdit: boolean; isPublic: boolean;
};
