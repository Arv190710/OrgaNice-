import 'server-only';
import { cache } from 'react';
import { z } from 'zod';
import { getServerReadClient } from '../auth/server';
import { profileActivityCursorSchema,type ProfileActivityFilters } from '../profile-activity';

export const getVisibleProfile = cache(async (key: string) => {
  if (!z.uuid().safeParse(key).success) return null;
  const client = await getServerReadClient();
  if (!client) return null;
  const { data, error } = await client.rpc('visible_profile', { profile_key: key });
  if (error) throw new Error('This profile could not be loaded. Please try again.');
  return data;
});

export function decodeProfileActivityCursor(cursor?:string){
  if(!cursor)return undefined;
  try{if(cursor.length>256)throw new Error('Too long');return profileActivityCursorSchema.parse(JSON.parse(Buffer.from(cursor,'base64url').toString('utf8')));}
  catch{throw new Error('Invalid participation page. Reset the activity filters and try again.');}
}
export async function getProfileParticipation(profileId:string,filters:ProfileActivityFilters){
  const client=await getServerReadClient();if(!client)return null;
  const cursor=decodeProfileActivityCursor(filters.activityCursor);
  const {data,error}=await client.rpc('visible_profile_participation',{profile_key:profileId,status_filter:filters.activityStatus,page_size:13,...(cursor?{before_event:cursor.eventId,...(cursor.undated?{before_undated:true}:{before_registered:cursor.registeredAt})}:{})});
  if(error)throw new Error('Profile participation could not be loaded. Please try again.');if(!data)return null;
  const entries=data.entries.slice(0,12),last=entries.at(-1);
  return {...data,entries,nextCursor:data.entries.length>12&&last?Buffer.from(JSON.stringify(last.registeredAt?{undated:false,registeredAt:last.registeredAt,eventId:last.eventId}:{undated:true,eventId:last.eventId})).toString('base64url'):null};
}
