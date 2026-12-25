import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const bookmarkBodySchema = z.object({
  saved: z.boolean().optional(),
}).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  }

  let desired: boolean | null = null;
  const rawLength = Number(request.headers.get('content-length') || 0);
  if (rawLength > 0) {
    const body = await readMutationBody(request, bookmarkBodySchema);
    if (body.response) return body.response;
    if (typeof body.data.saved === 'boolean') desired = body.data.saved;
  }

  try {
    const { data, error } = await context.client.rpc('toggle_event_bookmark', {
      target_event: id,
      make_saved: desired,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ bookmark: data }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return databaseMutationError({});
  }
}
