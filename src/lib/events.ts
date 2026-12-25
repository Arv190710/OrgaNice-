import { z } from 'zod';
import { eventCategories } from './event-categories';
export { eventCategories, eventCategoryLabels } from './event-categories';

export const publicEventRoles = ['PARTICIPANT','COMPETITOR','VOLUNTEER','COMMITTEE_MEMBER'] as const;
export type PublicEventRole = typeof publicEventRoles[number];
export const publicEventRoleLabels: Record<PublicEventRole, string> = {
  PARTICIPANT: 'Participant',
  COMPETITOR: 'Competitor',
  VOLUNTEER: 'Volunteer',
  COMMITTEE_MEMBER: 'Committee Member',
};
export const eventFiltersSchema = z.object({
  q: z.string().trim().max(100).default(''),
  category: z.enum(['ALL',...eventCategories]).default('ALL'),
  format: z.enum(['ALL','ONLINE','OFFLINE']).default('ALL'),
  fee: z.enum(['ALL','FREE','PAID']).default('ALL'),
  period: z.enum(['UPCOMING','PAST','ALL']).default('UPCOMING'),
  cursor: z.string().max(256).optional(),
});
export type EventFilters = z.infer<typeof eventFiltersSchema>;
export const eventCursorSchema = z.object({ date:z.iso.date(),id:z.string().uuid() }).strict();
export const eventCreationSchema = z.object({
  organizationId:z.string().uuid(),title:z.string().trim().min(2).max(150),
  slug:z.string().min(2).max(120).regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  description:z.string().trim().min(1).max(6000),category:z.enum(eventCategories),
  date:z.iso.date(),time:z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  location:z.string().trim().min(1).max(300),isOnline:z.boolean(),
  registrationDeadline:z.iso.datetime({ offset:true }),
  fee:z.number().int().min(0).max(1000000000),maxParticipants:z.number().int().min(1).max(100000),
  registrationRoles:z.array(z.enum(publicEventRoles)).min(1,'Choose at least one registration role.').max(4).refine(values=>new Set(values).size===values.length,'Choose each registration role once.'),
  posterUrl:z.string().url().max(1000).refine(value=>/^https?:\/\//i.test(value),'Use a public HTTP or HTTPS image URL.').optional(),
  tags:z.array(z.string().trim().min(1).max(60)).max(12).optional(),
}).strict();
export type EventCreation = z.infer<typeof eventCreationSchema>;

export type EventTagDetail = { slug: string; name: string };

export type VisibleEvent = {
  id:string;organization_id:string;organization_name:string;organization_slug:string;organizer_verified:boolean;is_public:boolean;
  title:string;slug:string;poster_url:string|null;category:string;description:string;event_date:string;event_time:string;
  location:string;is_online:boolean;registration_deadline:string;fee:number;max_participants:number;registered_count:number;
  registration_roles:PublicEventRole[];viewer_role:string|null;viewer_status:string|null;can_manage:boolean;journal_id:string|null;
  revision:number;cancelled_at:string|null;cancellation_reason:string|null;
  tags?:string[];tagDetails?:EventTagDetail[];bookmarked?:boolean;bookmarkCount?:number;
};
