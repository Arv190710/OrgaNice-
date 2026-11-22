import {NextResponse,type NextRequest} from 'next/server';
import {z} from 'zod';
import {communityCommentSchema} from '@/lib/community';
import {authorizedMutation,readMutationBody,databaseMutationError,apiError,uuidSchema} from '@/lib/server/mutations';

export async function POST(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const context=await authorizedMutation(request);if(context.response)return context.response;const {id}=await params;
  if(!uuidSchema.safeParse(id).success)return apiError(400,'INVALID_ID','Choose a valid post.');
  const body=await readMutationBody(request,communityCommentSchema);if(body.response)return body.response;
  try{
    const {data,error}=await context.client.rpc('add_community_comment',{target_post:id,comment_content:body.data.content,request_key:body.data.requestId,...(body.data.parentId?{parent_comment:body.data.parentId}:{})});
    if(error||!data)return databaseMutationError(error||{});return NextResponse.json({commentId:data},{status:201,headers:{'Cache-Control':'private, no-store'}});
  }catch{return databaseMutationError({});}
}
export async function DELETE(request:NextRequest,{params}:{params:Promise<{id:string}>}) {
  const context=await authorizedMutation(request);if(context.response)return context.response;const {id}=await params;
  if(!uuidSchema.safeParse(id).success)return apiError(400,'INVALID_ID','Choose a valid post.');
  const body=await readMutationBody(request,z.object({commentId:uuidSchema}).strict());if(body.response)return body.response;
  try{const {error}=await context.client.rpc('remove_community_comment',{target_post:id,target_comment:body.data.commentId});if(error)return databaseMutationError(error);return NextResponse.json({removed:true},{headers:{'Cache-Control':'private, no-store'}});}
  catch{return databaseMutationError({});}
}
