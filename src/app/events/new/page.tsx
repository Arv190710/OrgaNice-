import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { DocumentTitle } from '@/components/layout/DocumentTitle';
import { FeedText } from '@/components/feed/FeedText';
import { EventPublishingForm } from '@/components/events/EventPublishingForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create event', robots: { index: false, follow: false } };

export default async function NewEventPage() {
  if (!getPublicSupabaseConfig()) return <div className="p-8"><FeedText k="eventsFlow.unconfiguredPublish" /></div>;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fevents%2Fnew');
  const organizations = (await listAccountOrganizations(identity.client, identity.userId))
    .filter(org => org.membershipStatus === 'ACTIVE' && (org.permissions?.publishEventsAndPosts ?? ['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(org.membershipRole)));

  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
    <DocumentTitle k="eventsFlow.createEventTitle" />
    <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline"><FeedText k="eventsFlow.backToEvents" /></Link>
    <div><h1 className="text-2xl font-bold text-slate-900"><FeedText k="eventsFlow.createEventTitle" /></h1><p className="mt-2 text-sm text-slate-600"><FeedText k="eventsFlow.createEventSubtitle" /></p></div>
    {organizations.length ? <EventPublishingForm organizations={organizations}/> : <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-semibold"><FeedText k="eventsFlow.orgRoleRequiredTitle" /></h2><p className="text-sm text-slate-600"><FeedText k="eventsFlow.orgRoleRequiredDesc" /></p><Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"><FeedText k="eventsFlow.manageYourOrgs" /></Link></div>}
  </div>;
}
