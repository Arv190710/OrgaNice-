import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound,redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { getVisibleEvent } from '@/lib/server/events';
import { getManagedJournal,getVisibleJournal } from '@/lib/server/journals';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { JournalEditor } from '@/components/journals/JournalEditor';

export const metadata:Metadata={title:'Edit event journal',robots:{index:false,follow:false}};
export default async function EventJournalPage({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{journal?:string}>}){
  if(!getPublicSupabaseConfig())return <p className="p-8"><FeedText k="eventsFlow.unconfiguredJournal" /></p>;
  const {id}=await params;
  const identity=await getVerifiedIdentity();
  if(!identity)redirect(`/login?next=${encodeURIComponent(`/events/${id}/journal`)}`);
  const event=await getVisibleEvent(id);
  if(!event?.can_manage)notFound();
  const requestedJournal=(await searchParams).journal;
  if(requestedJournal&&typeof requestedJournal!=='string')notFound();
  const journal=requestedJournal?await getVisibleJournal(requestedJournal):await getManagedJournal(identity.client,event.id);
  if(requestedJournal&&(!journal?.canManage||journal.eventId!==event.id))notFound();
  return <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"><DocumentTitle k="journalFlow.heading" /><Link href={`/events/${event.id}/manage`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="journalFlow.backToEventManagement" /></Link><div><h1 className="text-2xl font-bold text-slate-900"><FeedText k="journalFlow.heading" /></h1><p className="mt-2 break-words text-sm text-slate-600">{event.title} · {event.organization_name}</p></div><JournalEditor key={`${identity.userId}:${event.id}:${requestedJournal || 'canonical'}`} event={event} journal={journal}/></div>;
}
