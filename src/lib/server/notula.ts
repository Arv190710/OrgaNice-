import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../auth/database';
import { getServerSecrets } from './env';
import {
  buildStructuredNotulaFallback,
  notulaActionItemSchema,
  type MeetingMinutesRecord,
  type StructuredNotulaDraft,
} from '../notula';
import { z } from 'zod';

const geminiOutputSchema = z.object({
  summary: z.string().trim().min(1).max(5800),
  decisions: z.array(z.string().trim().min(1).max(480)).max(20).default([]),
  actionItems: z.array(notulaActionItemSchema).max(25).default([]),
});

export async function listOrganizationMeetingMinutes(
  client: SupabaseClient<Database>,
  options: { organizationId?: string | null; eventId?: string | null; pageSize?: number } = {}
): Promise<MeetingMinutesRecord[]> {
  const { data, error } = await client.rpc('list_meeting_minutes', {
    org_filter: options.organizationId || null,
    event_filter: options.eventId || null,
    page_size: options.pageSize ?? 30,
  });
  if (error) return [];
  return (data || []) as MeetingMinutesRecord[];
}

const DEFAULT_GEMINI_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.5-flash',
  'gemini-flash-latest',
];

async function callGeminiGenerate(
  apiKey: string,
  body: Record<string, unknown>
): Promise<{ text: string; modelName: string }> {
  const configuredModel = process.env.GEMINI_MODEL?.trim();
  const candidates = Array.from(
    new Set([configuredModel, ...DEFAULT_GEMINI_MODELS].filter((m): m is string => Boolean(m)))
  );

  let lastStatus = 0;
  for (const modelName of candidates) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(modelName)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey,
      },
      body: JSON.stringify(body),
    });

    if (response.ok) {
      const payload = (await response.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = (payload.candidates?.[0]?.content?.parts?.[0]?.text || '').trim();
      if (!text) {
        throw new Error('GEMINI_PARSE_ERROR');
      }
      return { text, modelName };
    }

    lastStatus = response.status;
    // Try the next candidate only if this model alias is unavailable/deprecated (404).
    if (response.status !== 404) {
      break;
    }
  }

  if (lastStatus === 401 || lastStatus === 403) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }
  throw new Error('GEMINI_UPSTREAM_ERROR');
}

export async function generateNotulaWithGemini(input: {
  title: string;
  meetingDate?: string;
  organizationName?: string;
  rawNotes: string;
  language?: 'id' | 'en';
  allowTemplateFallback?: boolean;
}): Promise<{ draft: StructuredNotulaDraft; configured: boolean }> {
  const { geminiApiKey } = getServerSecrets();
  if (!geminiApiKey) {
    if (input.allowTemplateFallback) {
      return {
        draft: buildStructuredNotulaFallback({
          title: input.title,
          rawNotes: input.rawNotes,
          language: input.language,
        }),
        configured: false,
      };
    }
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const languageLabel = input.language === 'en' ? 'English' : 'Indonesian (Bahasa Indonesia)';
  const prompt = [
    `You are an accurate organizational meeting minutes (Notula Rapat) assistant for OrgaNice.`,
    `Convert the raw notes below into clear, factual meeting minutes in ${languageLabel}.`,
    `STRICT RULES:`,
    `- Never invent names, dates, numbers, or decisions not grounded in the raw notes.`,
    `- Write plain prose without em dashes.`,
    `- Return strict JSON matching: {"summary": string, "decisions": string[], "actionItems": [{"task": string, "owner": string, "dueDate": string}]}.`,
    `Meeting title: ${input.title}`,
    input.organizationName ? `Organization: ${input.organizationName}` : '',
    input.meetingDate ? `Date: ${input.meetingDate}` : '',
    `Raw notes:\n${input.rawNotes}`,
  ]
    .filter(Boolean)
    .join('\n');

  const { text, modelName } = await callGeminiGenerate(geminiApiKey, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.2,
      responseMimeType: 'application/json',
    },
  });

  const cleaned = text.replace(/^```json\s*/i, '').replace(/```\s*$/, '').trim();
  const parsed = geminiOutputSchema.safeParse(JSON.parse(cleaned));
  if (!parsed.success) {
    throw new Error('GEMINI_PARSE_ERROR');
  }

  return {
    draft: {
      summary: parsed.data.summary,
      decisions: parsed.data.decisions,
      actionItems: parsed.data.actionItems,
      generatedBy: 'GEMINI_AI',
      modelName,
    },
    configured: true,
  };
}

export async function generateJournalRecapWithGemini(input: {
  title: string;
  summary: string;
  content: string;
  metrics: Array<{ label: string; value: string | number }>;
  lessonsLearned: string[];
}): Promise<{ recap: string; modelName: string }> {
  const { geminiApiKey } = getServerSecrets();
  if (!geminiApiKey) {
    throw new Error('GEMINI_NOT_CONFIGURED');
  }

  const prompt = [
    `Draft a concise, factual event retrospective recap based ONLY on the organizer data below.`,
    `Do not invent numbers, names, or outcomes. Do not use em dashes.`,
    `Title: ${input.title}`,
    `Summary: ${input.summary}`,
    `Narrative excerpt: ${input.content.slice(0, 3000)}`,
    `Metrics: ${input.metrics.map((m) => `${m.label}: ${m.value}`).join('; ') || 'None entered'}`,
    `Lessons learned: ${input.lessonsLearned.join('; ') || 'None entered'}`,
  ].join('\n');

  const { text, modelName } = await callGeminiGenerate(geminiApiKey, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { temperature: 0.25 },
  });

  return { recap: text.slice(0, 5000), modelName };
}
