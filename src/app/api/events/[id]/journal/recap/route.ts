import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, readMutationBody, uuidSchema } from '@/lib/server/mutations';
import { generateJournalRecapWithGemini } from '@/lib/server/notula';
import { getVisibleEvent } from '@/lib/server/events';

const schema = z
  .object({
    title: z.string().trim().min(1).max(150),
    summary: z.string().trim().max(1000).optional().default(''),
    content: z.string().trim().max(20000).optional().default(''),
    metrics: z
      .array(z.object({ label: z.string().max(80), value: z.union([z.string().max(120), z.number()]) }))
      .max(12)
      .default([]),
    lessonsLearned: z.array(z.string().max(500)).max(20).default([]),
  })
  .strict();

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');

  const event = await getVisibleEvent(id.data).catch(() => null);
  if (!event?.can_manage) {
    return apiError(403, 'FORBIDDEN', 'Active event management permission is required.');
  }

  const body = await readMutationBody(request, schema, 32768);
  if (body.response) return body.response;

  try {
    const result = await generateJournalRecapWithGemini(body.data);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (failure) {
    const code = failure instanceof Error ? failure.message : '';
    if (code === 'GEMINI_NOT_CONFIGURED') {
      return apiError(
        503,
        'AI_NOT_CONFIGURED',
        'GEMINI_API_KEY is not configured with a live key on this server. Add GEMINI_API_KEY to .env or use Build recap outline.'
      );
    }
    return apiError(
      502,
      'AI_GENERATION_FAILED',
      'Gemini AI recap failed right now. Use Build recap outline or retry later.'
    );
  }
}
