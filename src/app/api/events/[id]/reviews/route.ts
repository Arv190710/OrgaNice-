import { NextResponse, type NextRequest } from 'next/server';
import { eventReviewSchema } from '@/lib/event-management';
import { apiError, authorizedMutation, databaseMutationError, readMutationBody, uuidSchema } from '@/lib/server/mutations';

export async function POST(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const context = await authorizedMutation(request);
  if (context.response) return context.response;
  const id = uuidSchema.safeParse((await params).id);
  if (!id.success) return apiError(400,'INVALID_ID','Choose a valid event.');
  const body = await readMutationBody(request,eventReviewSchema);
  if (body.response) return body.response;
  try {
    const { data,error } = await context.client.rpc('submit_event_review',{target_event:id.data,review_data:body.data});
    if (error?.code === '23505') return apiError(409,'ALREADY_REVIEWED','You have already reviewed this event.');
    if (error || !data) return databaseMutationError(error || {});
    return NextResponse.json({review:{id:data.id}},{status:201,headers:{'Cache-Control':'private, no-store'}});
  } catch { return databaseMutationError({}); }
}
