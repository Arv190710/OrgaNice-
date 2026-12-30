import { z } from 'zod';

export const notulaActionItemSchema = z
  .object({
    task: z.string().trim().min(1).max(300),
    owner: z.string().trim().max(120).optional().default('Unassigned'),
    dueDate: z.string().trim().max(40).optional().default('TBD'),
  })
  .strict();

export type NotulaActionItem = z.infer<typeof notulaActionItemSchema>;

export const notulaDraftRequestSchema = z
  .object({
    title: z.string().trim().min(2, 'Enter a meeting title.').max(150),
    meetingDate: z.iso.date().optional().default(''),
    organizationName: z.string().trim().max(120).optional().default(''),
    rawNotes: z.string().trim().min(15, 'Enter at least 15 characters of raw meeting notes.').max(25000),
    language: z.enum(['id', 'en']).optional().default('id'),
    allowTemplateFallback: z.boolean().optional().default(false),
  })
  .strict();

export const notulaSaveSchema = z
  .object({
    organizationId: z.uuid(),
    minutesId: z.uuid().optional(),
    expectedRevision: z.number().int().min(0).max(2147483646),
    document: z
      .object({
        eventId: z.uuid().nullable().optional().default(null),
        title: z.string().trim().min(2, 'Enter a meeting title.').max(150),
        meetingDate: z.iso.date(),
        rawNotes: z.string().max(25000).optional().default(''),
        summary: z.string().trim().min(1, 'Provide a meeting summary.').max(6000),
        decisions: z.array(z.string().trim().min(1).max(500)).max(25).default([]),
        actionItems: z.array(notulaActionItemSchema).max(30).default([]),
        generatedBy: z.enum(['GEMINI_AI', 'TEMPLATE', 'MANUAL']).default('MANUAL'),
        status: z.enum(['DRAFT', 'FINAL']).default('DRAFT'),
      })
      .strict(),
  })
  .strict();

export type MeetingMinutesRecord = {
  id: string;
  organizationId: string;
  organizationName: string;
  eventId: string | null;
  eventTitle: string | null;
  createdByName: string;
  title: string;
  meetingDate: string;
  rawNotes: string;
  summary: string;
  decisions: string[];
  actionItems: NotulaActionItem[];
  generatedBy: 'GEMINI_AI' | 'TEMPLATE' | 'MANUAL';
  status: 'DRAFT' | 'FINAL';
  createdAt: string;
  updatedAt: string;
  revision: number;
};

export type StructuredNotulaDraft = {
  summary: string;
  decisions: string[];
  actionItems: NotulaActionItem[];
  generatedBy: 'GEMINI_AI' | 'TEMPLATE';
  modelName: string | null;
};

/**
 * Deterministic local formatter when GEMINI_API_KEY is not configured.
 * Extracts explicit lines without fabricating facts or claiming AI generation.
 */
export function buildStructuredNotulaFallback(input: {
  title: string;
  rawNotes: string;
  language?: 'id' | 'en';
}): StructuredNotulaDraft {
  const lines = input.rawNotes
    .split(/\r?\n/)
    .map((line) => line.replace(/^[-*•\d.)\s]+/, '').trim())
    .filter(Boolean);

  const decisions: string[] = [];
  const actionItems: NotulaActionItem[] = [];
  const discussion: string[] = [];

  for (const line of lines) {
    if (/^(keputusan|decided|decision|agreed|sepakat|hasil)\b[:\s-]*/i.test(line)) {
      const clean = line.replace(/^(keputusan|decided|decision|agreed|sepakat|hasil)\b[:\s-]*/i, '').trim();
      if (clean) decisions.push(clean.slice(0, 480));
    } else if (/^(todo|action|tindak lanjut|tugas|pic|deadline)\b[:\s-]*/i.test(line)) {
      const clean = line.replace(/^(todo|action|tindak lanjut|tugas|pic|deadline)\b[:\s-]*/i, '').trim();
      if (clean) {
        actionItems.push({
          task: clean.slice(0, 280),
          owner: 'Check notes',
          dueDate: 'TBD',
        });
      }
    } else {
      discussion.push(line);
    }
  }

  const summaryHeader =
    input.language === 'en'
      ? `Meeting Summary for "${input.title}" (Structured from provided notes)`
      : `Ringkasan Notula "${input.title}" (Disusun terstruktur dari catatan rapat)`;

  const summaryLines = discussion.slice(0, 6);
  const summary =
    summaryLines.length > 0
      ? `${summaryHeader}\n\n${summaryLines.map((item) => `- ${item}`).join('\n')}`
      : `${summaryHeader}\n\n${lines.slice(0, 5).map((item) => `- ${item}`).join('\n')}`;

  return {
    summary: summary.slice(0, 5800),
    decisions: decisions.slice(0, 15),
    actionItems: actionItems.slice(0, 20),
    generatedBy: 'TEMPLATE',
    modelName: null,
  };
}
