import { z } from 'zod';
import { eventCreationSchema, type VisibleEvent } from './events';

export const eventEditDocumentSchema = eventCreationSchema.omit({ organizationId:true,slug:true }).extend({
  posterUrl:eventCreationSchema.shape.posterUrl.unwrap().or(z.literal('')),
});
export type EventEditDocument = z.infer<typeof eventEditDocumentSchema>;
export const eventChangeSchema = z.discriminatedUnion('action',[
  z.object({ action:z.literal('SAVE'),expectedRevision:z.number().int().min(1).max(2147483647),document:eventEditDocumentSchema }).strict(),
  z.object({ action:z.literal('CANCEL'),expectedRevision:z.number().int().min(1).max(2147483647),reason:z.string().trim().min(1).max(500) }).strict(),
]);
export function eventEditDocument(event:VisibleEvent):EventEditDocument {
  return {title:event.title,description:event.description,category:event.category as EventEditDocument['category'],date:event.event_date,
    time:event.event_time.slice(0,5),location:event.location,isOnline:event.is_online,registrationDeadline:event.registration_deadline,
    fee:event.fee,maxParticipants:event.max_participants,registrationRoles:event.registration_roles,posterUrl:event.poster_url||''};
}

export const eventReviewSchema = z.object({
  rating: z.number().int().min(1).max(5), organizationScore: z.number().int().min(1).max(5),
  communicationScore: z.number().int().min(1).max(5), experienceScore: z.number().int().min(1).max(5),
  transparencyScore: z.number().int().min(1).max(5), comment: z.string().trim().min(1).max(3000),
}).strict();
export type AttendanceRow = { id: string; participant_name: string; role: string; status: string; registered_at: string; completed_at: string | null };
export type EventReviewPage = {
  reviews: { id: string; rating: number; comment: string; createdAt: string; isOwn: boolean; isVerifiedParticipant: boolean }[];
  reviewCount: number; averageRating: number | null; hasReviewed: boolean; canReview: boolean;
};
export const reviewCursorSchema = z.object({ createdAt: z.iso.datetime({ offset: true }), id: z.uuid() }).strict();

export function hasEventStarted(date: string, time: string, now: number) {
  const exact = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/.test(time);
  const startsAt = exact ? Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}+07:00`) : Date.parse(`${date}T00:00:00+07:00`) + 86400000;
  return Number.isFinite(startsAt) && now >= startsAt;
}
