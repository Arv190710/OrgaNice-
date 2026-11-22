import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const schema = z.object({ status: z.enum(['VERIFIED','REJECTED','NEEDS_INFO']), notes: z.string().trim().min(1).max(2000) }).strict();
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) return apiError(400, 'INVALID_ID', 'Choose a valid application.');
  const body = await readMutationBody(request, schema);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('review_verification', { application: id, decision: body.data.status, notes: body.data.notes });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ application: { id: data.id, status: data.status, reviewedBy: data.reviewed_by, reviewedAt: data.reviewed_at } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
