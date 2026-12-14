import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { publicEventRoles } from '@/lib/events';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

const schema = z.object({ role: z.enum(publicEventRoles).default('PARTICIPANT') }).strict();
export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  const body = await readMutationBody(request, schema);
  if (body.response) return body.response;
  try {
    const { data, error } = await context.client.rpc('register_for_event', { target_event: id, participation_role: body.data.role });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ registration: { id: data.id, eventId: data.event_id, userId: data.user_id, role: data.role, status: data.status, registeredAt: data.registered_at } }, { status: 201, headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  if (!uuidSchema.safeParse(id).success) return apiError(400, 'INVALID_ID', 'Choose a valid event.');
  try {
    const { data, error } = await context.client.rpc('withdraw_from_event', { target_event: id });
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({ registration: { id: data.id, eventId: data.event_id, status: data.status } }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch { return databaseMutationError({}); }
}
