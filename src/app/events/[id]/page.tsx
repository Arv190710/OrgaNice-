import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getVisibleEvent } from '@/lib/server/events';
import { EventRegistration } from '@/components/events/EventRegistration';
import { MediaImage } from '@/components/ui/MediaImage';
import { EventReviews } from '@/components/events/EventReviews';
import { decodeReviewCursor,getEventReviews,getOwnRegistrationReference } from '@/lib/server/event-management';
import { listPublicEventPartners } from '@/lib/server/partners';
import { EventPartnersPanel } from '@/components/partners/EventPartnersPanel';
import { FeedText } from '@/components/feed/FeedText';
import { LocalizedEventCategory } from '@/components/ui/LocalizedLabels';
import { LocalizedEventDate } from '@/components/events/LocalizedEventDate';
import { buildEventJsonLd, serializeJsonLd } from '@/lib/structured-data';
import {CommunityView} from '@/components/feed/CommunityView';

type Props={params:Promise<{id:string}>;searchParams?:Promise<{reviews?:string|string[];checkin?:string|string[]}>};
export async function generateMetadata({params}:Props):Promise<Metadata>{
  if(!getPublicSupabaseConfig())return {title:'Event details'};
  const event=await getVisibleEvent((await params).id);
  if(!event)notFound();
  return {title:event.title,description:event.description.slice(0,160),robots:{index:event.is_public,follow:event.is_public},openGraph:{title:event.title,description:event.description.slice(0,160),type:'website'}};
}
export default async function EventDetailPage({params,searchParams}:Props){
  if(!getPublicSupabaseConfig())return <div className="p-8 text-sm text-slate-600"><FeedText k="eventsFlow.serviceUnavailableDesc" /></div>;
  const event=await getVisibleEvent((await params).id);if(!event)notFound();
  const resolvedSearch = await searchParams;
  const reviewCursor=resolvedSearch?.reviews;
  const checkinParam = typeof resolvedSearch?.checkin === 'string' ? resolvedSearch.checkin.slice(0, 6) : '';
  try { if (Array.isArray(reviewCursor)) throw new Error('Invalid'); decodeReviewCursor(reviewCursor); }
  catch { return <div className="p-8 space-y-4"><h1 className="text-xl font-semibold"><FeedText k="eventsFlow.invalidReviewPage" /></h1><Link href={`/events/${event.id}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="eventsFlow.returnToEvent" /></Link></div>; }
  const viewer=await getVerifiedIdentity();
  const [reviewPage,registrationReference,partners]=await Promise.all([
    getEventReviews(event.id,reviewCursor as string|undefined),
    viewer?getOwnRegistrationReference(viewer.client,viewer.userId,event.id):Promise.resolve(null),
    listPublicEventPartners(event.id),
  ]);
  return <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
    {event.is_public && (
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(buildEventJsonLd(event, partners)) }}
      />
    )}
    <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#064E3B] hover:underline"><FeedText k="eventsFlow.backToEvents" /></Link>
    <article className="editorial-surface overflow-hidden rounded-2xl">
      <MediaImage src={event.poster_url || '/images/ui/event-thumb-community.jpg'} fallbackSrc="/images/ui/event-thumb-community.jpg" alt="" className="aspect-[16/7] w-full object-cover bg-[#EEF5F0]"/>
      <div className="space-y-4 p-5 sm:p-8"><div className="flex flex-wrap gap-2 text-xs font-semibold text-[#064E3B]"><span className="rounded-full bg-[#EEF5F0] px-3 py-1"><LocalizedEventCategory category={event.category} /></span>{!event.is_public&&<span className="rounded-full border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-1 text-[#475B50]"><FeedText k="eventsFlow.membersOnlyBadge" /></span>}</div><h1 className="break-words text-2xl font-bold text-[#0F1F18] sm:text-3xl">{event.title}</h1>
        <p className="text-sm font-medium text-[#0F1F18]"><FeedText k="events.organizedBy" /> {event.organization_name}</p><p className="text-sm text-[#475B50]"><FeedText k={event.organizer_verified?'eventsFlow.organizerVerifiedNote':'eventsFlow.organizerUnverifiedNote'} /> <FeedText k="eventsFlow.verificationScopeNote" /></p>
        {event.cancelled_at&&<section aria-label="Event cancellation" className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-amber-950"><h2 className="font-semibold"><FeedText k="eventsFlow.eventCancelledTitle" /></h2><p className="whitespace-pre-wrap break-words text-sm">{event.cancellation_reason}</p><p className="text-sm"><FeedText k="eventsFlow.eventCancelledNote" /></p></section>}
        <dl className="grid gap-4 text-sm sm:grid-cols-3"><div><dt className="text-[#475B50]"><FeedText k="eventsFlow.dateTimeLabel" /></dt><dd className="mt-1 font-semibold text-[#0F1F18]"><LocalizedEventDate isoDate={event.event_date} /> · {event.event_time} WIB</dd></div><div><dt className="text-[#475B50]"><FeedText k="eventsFlow.locationLabel" /></dt><dd className="mt-1 break-words text-[#0F1F18]">{event.is_online?<><FeedText k="eventsFlow.online" /> · </>:''}{event.location}</dd></div><div><dt className="text-[#475B50]"><FeedText k="eventsFlow.feeLabel" /></dt><dd className="mt-1 font-semibold text-[#0F1F18]">{event.fee===0?<FeedText k="eventsFlow.free" />:`Rp ${event.fee.toLocaleString('id-ID')}`}</dd></div></dl>
        <div className="whitespace-pre-wrap break-words text-base leading-relaxed text-[#3B4F44]">{event.description}</div>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <a href={`/api/events/${event.id}/calendar`} className="btn-tactile inline-flex min-h-11 items-center rounded-full border border-[#DFE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#064E3B] hover:border-[#064E3B] hover:bg-[#EEF5F0]"><FeedText k={event.cancelled_at?'eventsFlow.downloadCancelledCalendar':'eventsFlow.addToCalendar'} /></a>
          {event.can_manage&&<Link href={`/events/${event.id}/manage`} className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] hover:underline"><FeedText k="eventsFlow.manageEvent" /></Link>}
          {event.journal_id&&<Link href={`/journals/${event.journal_id}`} className="inline-flex min-h-11 items-center font-semibold text-[#064E3B] hover:underline"><FeedText k="eventsFlow.readEventJournal" /></Link>}
        </div>
      </div>
    </article>
    <EventRegistration event={event} signedIn={Boolean(viewer)} registrationReference={registrationReference} initialCheckinCode={checkinParam}/>
    <EventPartnersPanel partners={partners} canManage={event.can_manage} manageHref={`/events/${event.id}/manage`} />
    <EventReviews key={`${viewer?.userId || 'anonymous'}:${event.id}:${reviewCursor || ''}`} eventId={event.id} page={reviewPage} nextCursor={reviewPage.nextCursor}/>
    {viewer&&<CommunityView id={event.id} kind="EVENT"/>}
  </div>;
}
