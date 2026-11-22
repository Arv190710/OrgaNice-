import { z } from 'zod';

export const networkModes = ['DISCOVER','CONNECTIONS','FOLLOWING','REQUESTS','SENT','ORGANIZATIONS'] as const;
export const networkFiltersSchema = z.object({ mode:z.enum(networkModes).default('DISCOVER'), q:z.string().trim().max(100).default(''), institution:z.string().trim().max(150).default(''), after:z.uuid().optional(), following:z.enum(['ALL','FOLLOWING']).default('ALL') });
export type NetworkFilters = z.infer<typeof networkFiltersSchema>;
export const connectionActionSchema = z.object({ targetId:z.uuid(), action:z.enum(['REQUEST','ACCEPT','DECLINE','CANCEL','DISCONNECT','CLEAR']), connectionId:z.uuid().optional(), expectedStatus:z.enum(['PENDING','CONNECTED','REJECTED']).optional() }).strict().refine(value => value.action === 'REQUEST' ? !value.connectionId && !value.expectedStatus : Boolean(value.connectionId && value.expectedStatus), 'Use the current connection reference and status for this action.');
export const followActionSchema = z.object({ targetId:z.uuid(), kind:z.enum(['PERSON','ORGANIZATION']), following:z.boolean() }).strict();
export type ConnectionAction = z.infer<typeof connectionActionSchema>;
export type NetworkRelationship = { targetId:string; state:'NONE'|'OUTGOING'|'INCOMING'|'CONNECTED'|'DECLINED'; connectionId:string|null; connectionStatus:'PENDING'|'CONNECTED'|'REJECTED'|null; following:boolean; profileAvailable:boolean; canRequest:boolean };
export type NetworkPerson = { id:string; name:string; handle:string; headline:string; avatarUrl:string|null; institution:string|null; skills:string[]; profileAvailable:boolean; requestIdentity:boolean; relationship:NetworkRelationship };
export type NetworkOrganization = { id:string; name:string; category:string; mission:string; logoUrl:string|null; available:boolean; following:boolean; verified:boolean };
export type NetworkSummary = { connections:number; incoming:number; outgoing:number; followedPeople:number; followedOrganizations:number };
