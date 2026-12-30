import { z } from 'zod';
import type { Role, VerificationStatus } from './types';

export const platformAssignRolesSchema = z
  .object({
    targetUserId: z.uuid(),
    makePromoter: z.boolean().nullable().optional().default(null),
    targetPromotionOrgId: z.uuid().nullable().optional().default(null),
    targetOrgId: z.uuid().nullable().optional().default(null),
    makeOrgLeader: z.boolean().nullable().optional().default(null),
    nextPlatformRole: z.enum(['PLATFORM_ADMIN', 'GENERAL_USER']).nullable().optional().default(null),
  })
  .strict()
  .refine(
    (v) =>
      v.makePromoter !== null ||
      v.targetPromotionOrgId !== null ||
      (v.targetOrgId !== null && v.makeOrgLeader !== null) ||
      v.nextPlatformRole !== null,
    'Choose at least one role update to save.'
  );

export const orgVerificationSubmitSchema = z
  .object({
    representativeName: z.string().trim().min(2).max(120),
    representativeRole: z.string().trim().min(2).max(100),
    officialEmail: z.email().max(180),
    officialPhone: z.string().trim().min(5).max(40),
    letterheadDocumentUrl: z
      .url()
      .max(1000)
      .refine((v) => /^https?:\/\//i.test(v), 'Use an HTTP or HTTPS URL for the letterhead document.'),
    letterheadFileName: z.string().trim().min(1).max(150).default('letterhead.pdf'),
  })
  .strict();

export type PlatformAdminUserMembership = {
  organizationId: string;
  organizationName: string;
  orgType: 'COMMUNITY' | 'PROMOTION';
  role: string;
  status: string;
};

export type PlatformAdminUser = {
  id: string;
  email: string;
  fullName: string;
  handle: string;
  role: Role;
  isPromoter: boolean;
  promotionOrgId: string | null;
  promotionOrgName: string | null;
  isPersonalVerified: boolean;
  memberships: PlatformAdminUserMembership[];
};

export type PlatformOrgSummary = {
  id: string;
  name: string;
  slug: string;
  category: string;
  orgType: 'COMMUNITY' | 'PROMOTION';
  isPublic: boolean;
  verifiedStatus: VerificationStatus;
  memberCount: number;
};

export type OrgVerificationQueueItem = {
  id: string;
  organizationId: string;
  organizationName: string;
  category: string;
  representativeName: string;
  representativeRole: string;
  officialEmail: string;
  officialPhone: string;
  letterheadDocumentUrl: string;
  letterheadFileName: string;
  status: VerificationStatus;
  submittedAt: string;
  reviewedAt: string | null;
  reviewerNotes: string | null;
};

export type PlatformAdminOverview = {
  users: PlatformAdminUser[];
  organizations: PlatformOrgSummary[];
  orgVerifications: OrgVerificationQueueItem[];
  pendingArchivesCount: number;
  pendingPersonalVerificationsCount: number;
  pendingOrgVerificationsCount: number;
};
