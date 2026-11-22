import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const schema = z.object({ status: z.enum(['CONFIRMED','REJECTED']) }).strict();
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) return apiError(400, 'INVALID_ID', 'Choose a valid invitation.');
  const body = await readMutationBody(request, schema);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('respond_to_partner', { invitation: id, response: body.data.status });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ invitation: { id: data.id, status: data.status, respondedAt: data.responded_at } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
