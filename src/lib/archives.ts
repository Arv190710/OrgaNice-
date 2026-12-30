import { z } from 'zod';

export const ARCHIVE_DOC_CATEGORIES = [
  'ANNOUNCEMENT',
  'MINUTES',
  'PROPOSAL',
  'REPORT',
  'GUIDE',
  'OFFICIAL',
] as const;

export type ArchiveDocCategory = (typeof ARCHIVE_DOC_CATEGORIES)[number];

export const archiveDocCategoryLabels: Record<ArchiveDocCategory, string> = {
  ANNOUNCEMENT: 'Announcement Brief',
  MINUTES: 'Meeting Minutes (Notula)',
  PROPOSAL: 'Event Proposal',
  REPORT: 'Activity Report',
  GUIDE: 'Participant Guide',
  OFFICIAL: 'Official Letter / Decree',
};

export const ARCHIVE_VISIBILITIES = ['PUBLIC', 'ORG_MEMBERS'] as const;
export type ArchiveVisibility = (typeof ARCHIVE_VISIBILITIES)[number];

export const ALLOWED_ARCHIVE_MIME_TYPES = [
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'text/markdown',
  'image/png',
  'image/jpeg',
  'image/webp',
] as const;

export type AllowedArchiveMimeType = (typeof ALLOWED_ARCHIVE_MIME_TYPES)[number];

export const MAX_ARCHIVE_FILE_BYTES = 3 * 1024 * 1024;

export const archiveUploadMetadataSchema = z
  .object({
    organizationId: z.uuid(),
    eventId: z.uuid().nullable().optional().default(null),
    postId: z.uuid().nullable().optional().default(null),
    title: z.string().trim().min(2, 'Enter a document title (2 to 150 characters).').max(150),
    description: z.string().trim().max(1000).optional().default(''),
    docCategory: z.enum(ARCHIVE_DOC_CATEGORIES).default('OFFICIAL'),
    visibility: z.enum(ARCHIVE_VISIBILITIES).default('ORG_MEMBERS'),
  })
  .strict();

export const archiveReviewSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED']),
    notes: z.string().trim().min(1, 'Enter a review note for this document decision.').max(1000),
    expectedRevision: z.number().int().min(1).max(2147483646),
  })
  .strict();

export type ArchiveDocumentItem = {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationSlug: string;
  eventId: string | null;
  eventTitle: string | null;
  postId: string | null;
  uploadedByName: string;
  title: string;
  description: string;
  docCategory: ArchiveDocCategory;
  visibility: ArchiveVisibility;
  approvalStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  reviewerNotes: string | null;
  reviewedAt: string | null;
  fileName: string;
  mimeType: AllowedArchiveMimeType;
  sizeBytes: number;
  createdAt: string;
  updatedAt: string;
  revision: number;
  canReview: boolean;
};

export function detectArchiveFileSignature(
  bytes: Uint8Array,
  declaredMime?: string,
  fileName?: string
): AllowedArchiveMimeType | null {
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
  // DOCX is a ZIP container (PK\x03\x04) whose filename or declared MIME specifies .docx.
  const lowerName = (fileName || '').toLowerCase();
  if (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04 &&
    (lowerName.endsWith('.docx') ||
      declaredMime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document')
  ) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  // Plain text or Markdown (reject NUL bytes / binary streams)
  if (
    (lowerName.endsWith('.md') ||
      lowerName.endsWith('.markdown') ||
      lowerName.endsWith('.txt') ||
      declaredMime === 'text/markdown' ||
      declaredMime === 'text/plain') &&
    bytes.length > 0 &&
    !bytes.includes(0x00)
  ) {
    return lowerName.endsWith('.md') || lowerName.endsWith('.markdown') || declaredMime === 'text/markdown'
      ? 'text/markdown'
      : 'text/plain';
  }
  return null;
}

export function sanitizeArchiveFilename(name: string): string {
  const base = name.split(/[/\\]/).pop() || 'document';
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 140);
  return cleaned || 'document';
}

export function archiveApprovalLabel(status: ArchiveDocumentItem['approvalStatus']): string {
  switch (status) {
    case 'APPROVED':
      return 'Approved';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Pending review';
  }
}
