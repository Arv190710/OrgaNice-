import {NextResponse,type NextRequest} from 'next/server';
import {z} from 'zod';
import {authorizedMutation,readMutationBody,databaseMutationError,uuidSchema} from '@/lib/server/mutations';
export async function POST(request:NextRequest) {
  const context=await authorizedMutation(request);if(context.response)return context.response;
  const body=await readMutationBody(request,z.object({kind:z.enum(['POST','EVENT']),id:uuidSchema}).strict());if(body.response)return body.response;
  try{const {error}=await context.client.rpc('record_community_view',{target_kind:body.data.kind,target_key:body.data.id});if(error)return databaseMutationError(error);return NextResponse.json({recorded:true},{headers:{'Cache-Control':'private, no-store'}});}
  catch{return databaseMutationError({});}
}
