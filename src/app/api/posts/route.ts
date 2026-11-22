import {NextResponse,type NextRequest} from 'next/server';
import {communitySaveSchema} from '@/lib/community';
import {authorizedMutation,readMutationBody,databaseMutationError} from '@/lib/server/mutations';

export async function POST(request:NextRequest) {
  const context=await authorizedMutation(request);if(context.response)return context.response;
  const body=await readMutationBody(request,communitySaveSchema,16384);if(body.response)return body.response;
  try {
    const {data,error}=await context.client.rpc('save_community_post',{document:body.data.document,expected_revision:body.data.expectedRevision,request_key:body.data.requestId});
    if(error||!data)return databaseMutationError(error||{});
    return NextResponse.json({post:data},{status:201,headers:{'Cache-Control':'private, no-store',Location:`/posts/${data.id}`}});
  }catch{return databaseMutationError({});}
}
