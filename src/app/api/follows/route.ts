import { NextResponse, type NextRequest } from 'next/server';
import { followActionSchema } from '@/lib/network';
import { authorizedMutation, databaseMutationError, readMutationBody } from '@/lib/server/mutations';

export async function POST(request:NextRequest) {
  const context=await authorizedMutation(request); if(context.response)return context.response;
  const body=await readMutationBody(request,followActionSchema); if(body.response)return body.response;
  try {
    const {data,error}=await context.client.rpc('set_network_follow',{target_kind:body.data.kind,target_id:body.data.targetId,make_following:body.data.following});
    if(error || typeof data!=='boolean')return databaseMutationError(error || {});
    return NextResponse.json({following:data},{headers:{'Cache-Control':'private, no-store'}});
  } catch { return databaseMutationError({}); }
}
