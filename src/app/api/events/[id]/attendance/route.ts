import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  const identity = await getVerifiedIdentity();
  if (!identity) return apiError(401, 'SIGN_IN_REQUIRED', 'Sign in to continue.');
  const q = (request.nextUrl.searchParams.get('q') || '').slice(0, 120);
  try {
    const { data, error } = await identity.client.rpc('search_event_attendance', {
      target_event: id.data,
      search_text: q,
      page_size: 50,
    });
    if (error) return databaseMutationError(error);
    return NextResponse.json(
      { rows: data || [] },
      { headers: { 'Cache-Control': 'private, no-store' } }
    );
  } catch {
    return databaseMutationError({});
  }
}

const schema = z.object({ registrationId: z.uuid() }).strict();
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400,'INVALID_ID','Choose a valid event.');
  const body = await readMutationBody(request,schema);
  if (body.response) return body.response;
  try {
    const { data,error } = await context.client.rpc('complete_event_participation',{ target_event:id.data,registration:body.data.registrationId });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ registration:{ id:data.id,status:data.status,completedAt:data.completed_at } },{ headers:{'Cache-Control':'private, no-store'} });
  } catch { return databaseMutationError({}); }
}
