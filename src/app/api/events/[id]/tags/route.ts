import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const eventTagsSchema = z.object({
  tags: z.array(z.string().trim().min(1).max(60)).max(12),
}).strict();

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const { id } = await params;
  if (!uuidSchema.safeParse(id).success) {
    return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  }
  const body = await readMutationBody(request, eventTagsSchema);
  if (body.response) return body.response;

  try {
    const { data, error } = await context.client.rpc('set_event_tags', {
      target_event: id,
      raw_tags: body.data.tags,
    });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json(data, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return databaseMutationError({});
  }
}
