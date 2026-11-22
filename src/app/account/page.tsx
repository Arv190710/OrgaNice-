import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDataMode, getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { AccountControls } from '@/components/auth/AccountControls';
import { OrganizationSetup } from '@/components/auth/OrganizationSetup';
import { listAccountOrganizations } from '@/lib/server/organizations';

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  if (getDataMode() !== 'live' || !getPublicSupabaseConfig()) redirect('/login');
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login');
  const organizations = await listAccountOrganizations(identity.client, identity.userId);
  return <div className="mx-auto w-full max-w-2xl px-6 py-12 space-y-6">
    <div><Link href="/" className="text-sm font-semibold text-emerald-700">Organice</Link><h1 className="mt-3 text-2xl font-bold text-slate-900">Your account</h1><p className="mt-2 text-sm text-slate-600">Your identity has been checked with the account service.</p></div>
    <dl className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm">
      <div><dt className="text-slate-500">Name</dt><dd className="mt-1 font-semibold">{identity.profile.full_name}</dd></div>
      <div><dt className="text-slate-500">Email</dt><dd className="mt-1 break-all">{identity.profile.email}</dd></div>
      <div><dt className="text-slate-500">Platform role</dt><dd className="mt-1">{identity.profile.role.replaceAll('_', ' ')}</dd></div>
    </dl>
    <OrganizationSetup organizations={organizations} />
    <div className="flex flex-wrap gap-4"><Link href="/settings" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Customize your profile</Link><Link href={`/profile/${identity.userId}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">View your profile</Link></div>
    <Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Browse and publish events</Link>
    <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">Organization setup and events are connected. Community feeds, payments and messaging are still being connected. Sample records and demo roles are kept separate from this account.</p>
    <AccountControls />
  </div>;
}
