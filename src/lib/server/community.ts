import 'server-only';
import {cache} from 'react';
import {z} from 'zod';
import {getServerReadClient} from '../auth/server';
import {communityCursorSchema,communityCommentCursorSchema,type CommunityFilters} from '../community';

export function decodeCommunityCursor(value?:string) {
  if(!value)return undefined;
  try {if(value.length>512)throw new Error('Too long');return communityCursorSchema.parse(JSON.parse(Buffer.from(value,'base64url').toString('utf8')));}
  catch{throw new Error('Invalid feed page. Reset the feed filters.');}
}
export async function listCommunityPosts(filters:CommunityFilters) {
  const client=await getServerReadClient();if(!client)throw new Error('The live community service is not configured.');
  const cursor=decodeCommunityCursor(filters.cursor),asOf=cursor?.asOf||new Date().toISOString();
  const {data,error}=await client.rpc('community_feed',{view_filter:filters.view,tag_filter:filters.tag,page_size:13,as_of:asOf,
    ...(cursor?{before_score:cursor.score,before_created:cursor.createdAt,before_id:cursor.id}:{})});
  if(error)throw new Error('The feed could not be loaded. Please try again.');
  const posts=(data||[]).slice(0,12),last=posts.at(-1);
  return {posts,nextCursor:(data?.length||0)>12&&last?Buffer.from(JSON.stringify({score:last.score,createdAt:last.createdAt,id:last.id,asOf})).toString('base64url'):null};
}
export const getCommunityPost=cache(async(id:string)=>{
  if(!z.uuid().safeParse(id).success)return null;
  const client=await getServerReadClient();if(!client)return null;
  const {data,error}=await client.rpc('community_post',{post_key:id});if(error)throw new Error('This post could not be loaded.');return data;
});
export async function getCommunityHype() {
  const client=await getServerReadClient();if(!client)return [];
  const {data,error}=await client.rpc('community_hype');if(error)throw new Error('Campus highlights could not be loaded.');return data||[];
}
export function decodeCommentCursor(value?:string) {
  if(!value)return undefined;
  try{if(value.length>256)throw new Error('Too long');return communityCommentCursorSchema.parse(JSON.parse(Buffer.from(value,'base64url').toString('utf8')));}
  catch{throw new Error('Invalid comment page. Return to the post to reset it.');}
}
export async function getCommunityComments(id:string,value?:string) {
  const after=decodeCommentCursor(value),client=await getServerReadClient();if(!client)throw new Error('Comments are not configured.');
  const {data,error}=await client.rpc('community_comments',{target_post:id,page_size:21,...(after?{after_created:after.createdAt,after_id:after.id}:{})});
  if(error)throw new Error('Comments could not be loaded.');const comments=(data||[]).slice(0,20),last=comments.at(-1);
  return {comments,nextCursor:(data?.length||0)>20&&last?Buffer.from(JSON.stringify({createdAt:last.createdAt,id:last.id})).toString('base64url'):null};
}
