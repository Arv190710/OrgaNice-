import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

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
