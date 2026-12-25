import { NextResponse,type NextRequest } from 'next/server';
import { eventCreationSchema } from '@/lib/events';
import { apiError,authorizedMutation,databaseMutationError,readMutationBody } from '@/lib/server/mutations';

export async function POST(request:NextRequest){
  const context=await authorizedMutation(request);
  if(context.response)return context.response;
  const body=await readMutationBody(request,eventCreationSchema);
  if(body.response)return body.response;
  const event=body.data;
  try{
    const {data,error}=await context.client.from('events').insert({
      organization_id:event.organizationId,title:event.title,slug:event.slug,description:event.description,
      category:event.category,event_date:event.date,event_time:event.time,location:event.location,is_online:event.isOnline,
      registration_deadline:event.registrationDeadline,fee:event.fee,max_participants:event.maxParticipants,
      registration_roles:event.registrationRoles,poster_url:event.posterUrl||null,
    }).select('id,slug').single();
    if(error?.code==='23505')return apiError(409,'ADDRESS_TAKEN','That event address is already in use. Choose another one.');
    if(error||!data)return databaseMutationError(error||{});
    let assignedTags: string[] = [];
    if (event.tags && event.tags.length > 0) {
      const { data: tagData } = await context.client.rpc('set_event_tags', { target_event: data.id, raw_tags: event.tags });
      if (tagData && Array.isArray(tagData.tags)) assignedTags = tagData.tags;
    }
    return NextResponse.json(
      assignedTags.length > 0 ? { event: { id: data.id, slug: data.slug, tags: assignedTags } } : { event: { id: data.id, slug: data.slug } },
      { status: 201, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }catch{return databaseMutationError({});}
}
