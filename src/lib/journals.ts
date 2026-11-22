import { z } from 'zod';

export function isPublicJournalUrl(value: string) {
  try { const url = new URL(value); return ['http:','https:'].includes(url.protocol) && !url.username && !url.password; }
  catch { return false; }
}
const publicUrl = z.url().max(1000).refine(isPublicJournalUrl, 'Use a public HTTP or HTTPS URL without account credentials.');
const optionalUrl = z.union([publicUrl,z.literal('')]).default('');
export const journalMetricSchema = z.object({ label: z.string().trim().min(1).max(80), value: z.union([z.string().trim().min(1).max(120),z.number().finite()]), change: z.string().max(80).optional() });
export const journalMilestoneSchema = z.object({ title: z.string().trim().min(1).max(120), description: z.string().max(500), date: z.union([z.iso.date(),z.literal('')]).optional(), achieved: z.boolean() });
export const journalSponsorSchema = z.object({ name: z.string().trim().min(1).max(120), logo: optionalUrl, websiteUrl: optionalUrl, tier: z.enum(['TITLE','PLATINUM','GOLD','SILVER','COMMUNITY','MEDIA']).optional() });
export const journalDocumentSchema = z.object({
  title: z.string().trim().min(2).max(150), summary: z.string().trim().min(1).max(1000), content: z.string().trim().min(1).max(20000),
  coverUrl: optionalUrl, galleryUrls: z.array(publicUrl).max(8).default([]), metrics: z.array(journalMetricSchema).max(12).default([]),
  milestones: z.array(journalMilestoneSchema).max(20).default([]), sponsors: z.array(journalSponsorSchema).max(12).default([]),
  lessonsLearned: z.array(z.string().trim().min(1).max(500)).max(20).default([]), status: z.enum(['DRAFT','PUBLISHED','ARCHIVED']),
}).strict();
export const saveJournalSchema = z.object({ journalId: z.uuid().optional(), expectedRevision: z.number().int().nonnegative().max(2147483647), document: journalDocumentSchema }).strict();
export type JournalDocument = z.infer<typeof journalDocumentSchema>;
export type VisibleJournal = JournalDocument & {
  id: string; eventId: string; eventTitle: string; organizationId: string; organizationName: string;
  isPublic: boolean; organizerVerified: boolean; publishedAt: string | null; updatedAt: string; revision: number; canManage: boolean;
};

export function journalRecapOutline(document: JournalDocument) {
  return `${document.title}\n\nReported results\n${document.metrics.length ? document.metrics.map(metric => `- ${metric.label}: ${metric.value}`).join('\n') : '- Add the results your organization recorded.'}\n\nLessons learned\n${document.lessonsLearned.length ? document.lessonsLearned.map(lesson => `- ${lesson}`).join('\n') : '- Add what worked and what you would change.'}`;
}
