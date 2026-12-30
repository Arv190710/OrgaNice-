import { NextResponse, type NextRequest } from 'next/server';
import { notulaDraftRequestSchema } from '@/lib/notula';
import { apiError, authorizedMutation, readMutationBody } from '@/lib/server/mutations';
import { generateNotulaWithGemini } from '@/lib/server/notula';

export async function POST(request: NextRequest) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;

  const body = await readMutationBody(request, notulaDraftRequestSchema, 32768);
  if (body.response) return body.response;

  try {
    const result = await generateNotulaWithGemini(body.data);
    return NextResponse.json(result, {
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (failure) {
    const code = failure instanceof Error ? failure.message : '';
    if (code === 'GEMINI_NOT_CONFIGURED') {
      return apiError(
        503,
        'AI_NOT_CONFIGURED',
        'GEMINI_API_KEY is not configured with a live key on this server. Add GEMINI_API_KEY to .env or Vercel Environment Variables, or use the structured template fallback.'
      );
    }
    return apiError(
      502,
      'AI_GENERATION_FAILED',
      'Gemini AI could not generate a meeting draft right now. Try again or use the structured template fallback.'
    );
  }
}
