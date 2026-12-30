import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound,redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getVisibleEvent } from '@/lib/server/events';
import { uuidSchema } from '@/lib/server/mutations';
import { AttendanceList } from '@/components/events/AttendanceList';
import { EventDetailsEditor } from '@/components/events/EventDetailsEditor';
import { listManagedEventPartners } from '@/lib/server/partners';
import { listVisibleOrganizations } from '@/lib/server/organizations';
import { organizationFiltersSchema } from '@/lib/organizations';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { EventPartnerManager } from '@/components/partners/EventPartnerManager';

export const metadata: Metadata = { title:'Manage event',robots:{index:false,follow:false} };
export default async function ManageEventPage({ params,searchParams }: { params:Promise<{id:string}>;searchParams:Promise<{after?:string}> }) {
  if (!getPublicSupabaseConfig()) return <p className="p-8"><FeedText k="eventsFlow.unconfiguredManage" /></p>;
  const { id } = await params;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect(`/login?next=${encodeURIComponent(`/events/${id}/manage`)}`);
  const event = await getVisibleEvent(id);
  if (!event?.can_manage) notFound();
  const after = (await searchParams).after;
  if (after && !uuidSchema.safeParse(after).success) return <div className="p-8 space-y-4"><h1 className="text-xl font-semibold"><FeedText k="eventsFlow.invalidAttendancePage" /></h1><Link href={`/events/${event.id}/manage`} className="inline-flex min-h-11 items-center text-emerald-800 underline"><FeedText k="eventsFlow.resetAttendancePage" /></Link></div>;
  const [{ data,error }, partnerInvitations, directoryOrganizations] = await Promise.all([
    identity.client.rpc('event_attendance',{target_event:event.id,page_size:51,...(after?{after_id:after}:{})}),
    listManagedEventPartners(identity.client, event.id),
    listVisibleOrganizations(organizationFiltersSchema.parse({})),
  ]);
  if (error) throw new Error('Attendance could not be loaded. Please try again.');
  const rows = (data || []).slice(0,50);
  const partnerOrgOptions = directoryOrganizations.organizations.map((org) => ({
    id: org.id,
    name: org.name,
    category: org.category,
    logo: org.logoUrl || null,
  }));
  return <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"><DocumentTitle k="eventsFlow.manageEvent" /><Link href={`/events/${event.id}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="eventsFlow.backToEvent" /></Link><h1 className="break-words text-2xl font-bold text-slate-900"><FeedText k="eventsFlow.manageEventHeading" values={{ title: event.title }} /></h1>
    <Link href={`/events/${event.id}/journal`} className="inline-flex min-h-11 items-center rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white"><FeedText k="eventsFlow.editEventJournal" /></Link>
    <EventDetailsEditor key={`${identity.userId}:${event.id}`} event={event}/>
    <EventPartnerManager
      eventId={event.id}
      hostOrganizationId={event.organization_id}
      invitations={partnerInvitations}
      organizations={partnerOrgOptions}
      disabled={Boolean(event.cancelled_at)}
    />
    <AttendanceList key={`${identity.userId}:${event.id}:${after || ''}`} eventId={event.id} rows={rows} eventDate={event.event_date} eventTime={event.event_time} cancelled={Boolean(event.cancelled_at)}/>
    {(data?.length || 0)>50 && <Link href={`/events/${event.id}/manage?after=${rows.at(-1)!.id}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="eventsFlow.nextRegistrations" /></Link>}
  </div>;
}
