import { z } from 'zod';

export const profileActivityFiltersSchema=z.object({activityStatus:z.enum(['ALL','UPCOMING','ONGOING','COMPLETED','WITHDRAWN','CANCELLED']).default('ALL'),activityCursor:z.string().min(1).max(256).optional()});
export const profileActivityCursorSchema=z.discriminatedUnion('undated',[
  z.object({undated:z.literal(false),registeredAt:z.iso.datetime({offset:true}),eventId:z.uuid()}).strict(),
  z.object({undated:z.literal(true),eventId:z.uuid()}).strict(),
]);
export type ProfileActivityFilters=z.infer<typeof profileActivityFiltersSchema>;
export type ProfileParticipationEntry={eventId:string;registeredAt:string|null;role:string;status:string;completedAt:string|null;available:boolean;title:string;eventDate:string|null;organizationName:string|null};
export type ProfileParticipation={entries:ProfileParticipationEntry[];visibility:'PUBLIC'|'CONNECTIONS_ONLY'|'PRIVATE'|null};
export function participationRoleLabel(role:string){return ({PARTICIPANT:'Participant',COMPETITOR:'Competitor',VOLUNTEER:'Volunteer',COMMITTEE_MEMBER:'Committee member',JUDGE:'Judge',PROMOTER:'Promoter',EVENT_ORGANIZER:'Event organizer'} as Record<string,string>)[role]||role.replaceAll('_',' ');}
export function participationStatusLabel(status:string){return ({UPCOMING:'Registered',ONGOING:'In progress',COMPLETED:'Completed',WITHDRAWN:'Withdrawn',CANCELLED:'Cancelled'} as Record<string,string>)[status]||status.replaceAll('_',' ');}
