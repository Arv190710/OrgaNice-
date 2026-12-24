import { z } from 'zod';
import type { VerificationStatus } from './types';

export const ALLOWED_VERIFICATION_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export const MAX_VERIFICATION_FILE_BYTES = 2 * 1024 * 1024;
export const MAX_VERIFICATION_FILES = 3;

export const personalVerificationSubmitSchema = z
  .object({
    legalName: z.string().trim().min(2, 'Enter your legal full name.').max(120),
    affiliationLabel: z.string().trim().min(2, 'Enter your institution or community affiliation.').max(150),
    affiliationRole: z.string().trim().min(2, 'Enter your role or position.').max(100),
    evidenceSummary: z.string().trim().max(1500).optional().default(''),
  })
  .strict();

export const personalVerificationReviewSchema = z
  .object({
    decision: z.enum(['VERIFIED', 'NEEDS_INFO', 'REJECTED']),
    notes: z.string().trim().min(1, 'Provide a clear review note.').max(2000),
    expectedRevision: z.number().int().min(1).max(2147483646),
  })
  .strict();

export type PersonalVerificationDocumentMeta = {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
};

export type PersonalVerificationDecisionEntry = {
  id: string;
  previousStatus: string;
  status: VerificationStatus | string;
  notes: string;
  createdAt: string;
  reviewerLabel: string;
};

export type PersonalVerificationApplicationSummary = {
  id: string;
  legalName: string;
  affiliationLabel: string;
  affiliationRole: string;
  evidenceSummary: string;
  status: VerificationStatus;
  reviewerNotes: string | null;
  submittedAt: string;
  reviewedAt: string | null;
  revision: number;
};

export type OwnPersonalVerificationState = {
  isPersonalVerified: boolean;
  application: PersonalVerificationApplicationSummary | null;
  documents: PersonalVerificationDocumentMeta[];
  history: PersonalVerificationDecisionEntry[];
};

export type PlatformVerificationQueueItem = PersonalVerificationApplicationSummary & {
  userId: string;
  accountName: string;
  accountHandle: string;
  documents: PersonalVerificationDocumentMeta[];
  history: PersonalVerificationDecisionEntry[];
};

export function personalVerificationStatusLabel(status?: VerificationStatus | null): string {
  switch (status) {
    case 'VERIFIED':
      return 'Identity verified';
    case 'PENDING':
      return 'Pending platform review';
    case 'NEEDS_INFO':
      return 'More information requested';
    case 'REJECTED':
      return 'Declined';
    default:
      return 'Not verified';
  }
}

export function detectVerificationFileSignature(bytes: Uint8Array): (typeof ALLOWED_VERIFICATION_MIME_TYPES)[number] | null {
  if (bytes.length >= 4 && bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46) {
    return 'application/pdf';
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'image/jpeg';
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return 'image/webp';
  }
  return null;
}

export function sanitizeVerificationFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || 'evidence';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);
  return cleaned || 'evidence';
}
