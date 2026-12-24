import type { MembershipStatus, VerificationStatus } from './types';
import { z } from 'zod';
import { isProfileHttpUrl } from './profiles';

export const organizationCategories = ['Technology & Engineering','Academic & Research','Sports & Athletics','Arts & Creativity','Business & Entrepreneurship','Social Impact & Environment','General & Campus Life'];
export const organizationRoles = ['ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN'] as const;
export type OrganizationRoleType = (typeof organizationRoles)[number];
export type OrganizationType = 'COMMUNITY' | 'PROMOTION';

export type OrgRolePermissions = {
  manageMembersAndRoles: boolean;
  editOrganization: boolean;
  publishEventsAndPosts: boolean;
  viewFinance: boolean;
};

export type RolePermissionRow = OrgRolePermissions & {
  role: OrganizationRoleType;
  locked: boolean;
};

export const defaultOrgPermissions: OrgRolePermissions = {
  manageMembersAndRoles: false,
  editOrganization: false,
  publishEventsAndPosts: false,
  viewFinance: false,
};

export const setOrgRolePermissionSchema = z.object({
  role: z.enum(['ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN']),
  manageMembersAndRoles: z.boolean(),
  editOrganization: z.boolean(),
  publishEventsAndPosts: z.boolean(),
  viewFinance: z.boolean(),
}).strict();

export function organizationRoleLabel(role?: string | null) {
  return ({ ORG_OWNER:'Organization owner', ORG_ADMIN:'Organization administrator', TREASURER:'Treasurer', EVENT_MANAGER:'Event manager', ORG_MEMBER:'Regular member', INSTITUTION_ADMIN:'Institution administrator' } as Record<string,string>)[role || ''] || role?.replaceAll('_',' ') || 'No role';
}
const optionalUrl = z.string().trim().max(1000).refine(value => !value || isProfileHttpUrl(value), 'Use an HTTP or HTTPS URL without account credentials.');
export const organizationDocumentSchema = z.object({
  name: z.string().trim().min(2).max(100), category: z.string().trim().min(2).max(100),
  mission: z.string().trim().max(2000), vision: z.string().trim().max(2000), description: z.string().trim().max(6000),
  institutionAffiliation: z.string().trim().max(150), logoUrl: optionalUrl, coverUrl: optionalUrl, websiteUrl: optionalUrl,
  openRecruitment: z.boolean(),
}).strict();
export type OrganizationDocument = z.infer<typeof organizationDocumentSchema>;
export const saveOrganizationSchema = z.object({ document: organizationDocumentSchema, expectedRevision: z.number().int().min(1).max(2147483646) }).strict();
export const organizationFiltersSchema = z.object({ q: z.string().trim().max(100).default(''), category: z.string().trim().max(100).default('ALL'),
  verified: z.enum(['ALL','VERIFIED']).default('ALL'), recruitment: z.enum(['ALL','OPEN']).default('ALL'), cursor: z.string().max(512).optional() });
export type OrganizationFilters = z.infer<typeof organizationFiltersSchema>;
export const organizationCursorSchema = z.object({ name: z.string().min(1).max(100), id: z.uuid() }).strict();
export const organizationManagerFilters = z.object({ status: z.enum(['ALL','ACTIVE','PENDING','INACTIVE']).default('ALL'), after: z.uuid().optional(),
  history: z.string().regex(/^[1-9]\d{0,18}$/).refine(value => /^[1-9]\d{0,18}$/.test(value) && BigInt(value) <= BigInt('9223372036854775807')).optional() });
export const membershipActionSchema = z.object({ action: z.enum(['REQUEST','WITHDRAW','LEAVE']) }).strict();
export const membershipReviewSchema = z.object({ membershipId: z.uuid(), expectedRevision: z.number().int().min(1).max(2147483646), action: z.enum(['APPROVE','DECLINE','CHANGE_ROLE','REMOVE']), role: z.enum(organizationRoles).optional() }).strict()
  .refine(value => value.action === 'CHANGE_ROLE' ? Boolean(value.role) : value.role === undefined, 'Choose a role only when changing a membership role.');
export type MembershipReview = z.infer<typeof membershipReviewSchema>;
export type VisibleOrganization = OrganizationDocument & {
  id: string; slug: string; orgType?: OrganizationType; verifiedStatus: VerificationStatus; isPublic: boolean; memberCount: number;
  viewerRole: string | null; viewerStatus: MembershipStatus | null; viewerMembershipId: string | null; viewerMembershipRevision: number | null;
  viewerPermissions?: OrgRolePermissions;
  canManage: boolean; canManageRoles: boolean; revision: number | null; activeOwnerCount: number | null;
};
export type OrganizationMember = { id: string; name: string; isPersonalVerified?: boolean; role: string; status: MembershipStatus; revision: number; joinedAt: string | null };
export type MembershipAudit = { id: string; memberName: string; actorName: string; action: string; previousRole: string | null; previousStatus: string | null; role: string | null; status: string | null; occurredAt: string };

// A workspace summary never includes other members, contact details or finance.
export type AccountOrganization = {
  id: string; name: string; slug: string; category: string;
  orgType?: OrganizationType;
  verifiedStatus: VerificationStatus; isPublic: boolean;
  membershipRole: string; membershipStatus: MembershipStatus;
  permissions?: OrgRolePermissions;
};
