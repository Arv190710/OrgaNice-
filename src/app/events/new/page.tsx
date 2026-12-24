import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { listAccountOrganizations } from '@/lib/server/organizations';
import { EventPublishingForm } from '@/components/events/EventPublishingForm';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Create event', robots: { index: false, follow: false } };

export default async function NewEventPage() {
  if (!getPublicSupabaseConfig()) return <div className="p-8">Event publishing is not configured.</div>;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fevents%2Fnew');
  const organizations = (await listAccountOrganizations(identity.client, identity.userId))
    .filter(org => org.membershipStatus === 'ACTIVE' && (org.permissions?.publishEventsAndPosts ?? ['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'].includes(org.membershipRole)));

  return <div className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
    <Link href="/events" className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">Back to events</Link>
    <div><h1 className="text-2xl font-bold text-slate-900">Create event</h1><p className="mt-2 text-sm text-slate-600">Publish the details and open registration for your organization.</p></div>
    {organizations.length ? <EventPublishingForm organizations={organizations}/> : <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6"><h2 className="text-lg font-semibold">An organization role is required</h2><p className="text-sm text-slate-600">Owners, administrators and event managers with an active membership can publish events. Create an organization or ask its owner to add you.</p><Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Manage your organizations</Link></div>}
  </div>;
}
