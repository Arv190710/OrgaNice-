import { NextResponse,type NextRequest } from 'next/server';
import { eventChangeSchema } from '@/lib/event-management';
import { apiError,authorizedMutation,databaseMutationError,readMutationBody,uuidSchema } from '@/lib/server/mutations';

export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const context=await authorizedMutation(request);
  if(context.response)return context.response;
  const {id}=await params;
  if(!uuidSchema.safeParse(id).success)return apiError(400,'INVALID_ID','Choose a valid event.');
  const body=await readMutationBody(request,eventChangeSchema,16384);
  if(body.response)return body.response;
  const change=body.data;
  try {
    const {data,error}=change.action==='SAVE'
      ?await context.client.rpc('save_event_details',{target_event:id,document:change.document,expected_revision:change.expectedRevision})
      :await context.client.rpc('cancel_event',{target_event:id,reason:change.reason,expected_revision:change.expectedRevision});
    if(error?.code==='40001')return apiError(409,'STALE_EVENT','This event changed. Download your draft, then reload before trying again.');
    if(error?.code==='23514')return apiError(409,'EVENT_CONFLICT','Check the current event: capacity must cover existing registrations; fees cannot change with active registrations; started participation cannot be rescheduled; the deadline must be before the start. Cancelled events are read only.');
    if(error||!data)return databaseMutationError(error||{});
    return NextResponse.json({event:{id:data.id,revision:data.revision,cancelledAt:data.cancelled_at,cancellationReason:data.cancellation_reason}},{headers:{'Cache-Control':'private, no-store'}});
  }catch{return databaseMutationError({});}
}
