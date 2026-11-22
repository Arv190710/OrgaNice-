import { NextResponse, type NextRequest } from 'next/server';
import { connectionActionSchema } from '@/lib/network';
import { authorizedMutation, apiError, databaseMutationError, readMutationBody } from '@/lib/server/mutations';

export async function POST(request:NextRequest) {
  const context=await authorizedMutation(request); if(context.response)return context.response;
  const body=await readMutationBody(request,connectionActionSchema); if(body.response)return body.response;
  try {
    const input=body.data;
    const {data,error}=await context.client.rpc('change_network_connection',{target_person:input.targetId,connection_action:input.action,expected_connection:input.connectionId,expected_status:input.expectedStatus});
    if(error?.code==='40001')return apiError(409,'CONNECTION_CHANGED','This connection changed in another tab. Reload the latest network before trying again.');
    if(error || !data)return databaseMutationError(error || {});
    return NextResponse.json({relationship:data},{headers:{'Cache-Control':'private, no-store'}});
  } catch { return databaseMutationError({}); }
}
