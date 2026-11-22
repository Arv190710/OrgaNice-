import {NextResponse,type NextRequest} from 'next/server';
import {communitySaveSchema,communityActionSchema} from '@/lib/community';
import {authorizedMutation,readMutationBody,databaseMutationError,apiError,uuidSchema} from '@/lib/server/mutations';

export async function PATCH(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const context=await authorizedMutation(request);if(context.response)return context.response;const {id}=await params;
  if(!uuidSchema.safeParse(id).success)return apiError(400,'INVALID_ID','Choose a valid post.');
  const body=await readMutationBody(request,communitySaveSchema,16384);if(body.response)return body.response;
  try {
    const {data,error}=await context.client.rpc('save_community_post',{document:body.data.document,expected_revision:body.data.expectedRevision,request_key:body.data.requestId,target_post:id});
    if(error?.code==='40001')return apiError(409,'STALE_POST','This post changed. Download your draft, then reload before saving.');
    if(error||!data)return databaseMutationError(error||{});return NextResponse.json({post:data},{headers:{'Cache-Control':'private, no-store'}});
  }catch{return databaseMutationError({});}
}
export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const context=await authorizedMutation(request);if(context.response)return context.response;const {id}=await params;
  if(!uuidSchema.safeParse(id).success)return apiError(400,'INVALID_ID','Choose a valid post.');
  const body=await readMutationBody(request,communityActionSchema);if(body.response)return body.response;
  const action=body.data;
  try{
    const {data,error}=await context.client.rpc('change_community_post',{target_post:id,post_action:action.action,...('enabled'in action?{make_enabled:action.enabled}:{}),...('expectedRevision'in action?{expected_revision:action.expectedRevision}:{})});
    if(error||!data)return databaseMutationError(error||{});return NextResponse.json({post:data},{headers:{'Cache-Control':'private, no-store'}});
  }catch{return databaseMutationError({});}
}
