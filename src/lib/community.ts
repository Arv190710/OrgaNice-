import {z} from 'zod';
import {normalizeTag} from './tags';

export const communityTag=z.string().trim().max(100).transform(normalizeTag).pipe(z.string().min(1).max(64));
export const communityDocumentSchema=z.object({
  content:z.string().trim().min(1).max(6000),audience:z.enum(['CAMPUS','CONNECTIONS','MEMBERS']),
  type:z.enum(['GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP']),
  organizationId:z.uuid().nullable(),eventId:z.uuid().nullable(),
  tags:z.array(communityTag).max(12).refine(values=>new Set(values).size===values.length,'Choose each tag once.'),
  mediaUrls:z.array(z.url().max(1000).refine(value=>/^https?:\/\//i.test(value),'Use public HTTP or HTTPS images.')).max(4),
}).strict().refine(value=>value.audience!=='MEMBERS'||Boolean(value.organizationId),'Choose an organization for a members-only post.');
export type CommunityDocument=z.infer<typeof communityDocumentSchema>;
export const communitySaveSchema=z.object({document:communityDocumentSchema,expectedRevision:z.number().int().min(0).max(2147483646),requestId:z.uuid()}).strict();
export const communityActionSchema=z.discriminatedUnion('action',[
  z.object({action:z.enum(['LIKE','SAVE']),enabled:z.boolean()}).strict(),
  z.object({action:z.literal('SHARE')}).strict(),
  z.object({action:z.literal('DELETE'),expectedRevision:z.number().int().min(1)}).strict(),
]);
export const communityCommentSchema=z.object({content:z.string().trim().min(1).max(2000),parentId:z.uuid().nullable(),requestId:z.uuid()}).strict();
export const communityFiltersSchema=z.object({
  view:z.enum(['FOR_YOU','FOLLOWING','SAVED']).default('FOR_YOU'),
  tag:z.string().max(100).transform(value=>value?normalizeTag(value):'').pipe(z.string().max(64)).default(''),
  cursor:z.string().min(1).max(512).optional(),
});
export type CommunityFilters=z.infer<typeof communityFiltersSchema>;
export const communityCursorSchema=z.object({score:z.number().finite().min(0).max(1),createdAt:z.iso.datetime({offset:true}),id:z.uuid(),asOf:z.iso.datetime({offset:true})}).strict();
export const communityCommentCursorSchema=z.object({createdAt:z.iso.datetime({offset:true}),id:z.uuid()}).strict();
export type CommunityPost={
  id:string;content:string;audience:string;type:string;tags:string[];mediaUrls:string[];createdAt:string;updatedAt:string;revision:number;
  authorName:string;authorAvatar:string|null;authorHref:string|null;authorPersonalVerified?:boolean;authorPromoterOrgName?:string|null;
  organizationId:string|null;organizationName:string|null;organizationHref:string|null;verified:boolean;
  event:{id:string;title:string;date:string;cancelled:boolean}|null;hasEvent:boolean;canEdit:boolean;
  likes:number;comments:number;shares:number;views:number;liked:boolean;saved:boolean;score:number;reason:string;
};
export type CommunityComment={id:string;parentId:string|null;content:string;createdAt:string;authorName:string;authorAvatar:string|null;authorHref:string|null;canDelete:boolean;deleted:boolean};
export type CommunityHype={id:string;kind:'POST'|'EVENT';title:string;name:string;image:string|null;href:string;views:number;likes:number;comments:number;shares:number;score:number;tags:string[]};
