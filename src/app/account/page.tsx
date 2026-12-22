import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { AccountControls } from '@/components/auth/AccountControls';
import { OrganizationSetup } from '@/components/auth/OrganizationSetup';
import { listAccountOrganizations } from '@/lib/server/organizations';

export const metadata: Metadata = { title: 'Your account', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  if (!getPublicSupabaseConfig()) redirect('/login?error=unavailable');
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login');
  const organizations = await listAccountOrganizations(identity.client, identity.userId);
  return <div className="mx-auto w-full max-w-2xl px-6 py-12 space-y-6">
    <div><Link href="/" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-[#043927]"><Image src="/images/landing/organice-logo.png" alt="" width={28} height={28} aria-hidden="true" className="size-7 shrink-0 object-contain [image-rendering:pixelated]" /><span>OrgaNice</span></Link><h1 className="mt-3 text-2xl font-bold text-slate-900">Your account</h1><p className="mt-2 text-sm text-slate-600">Manage your profile, organization memberships, and published events.</p></div>
    <dl className="rounded-xl border border-slate-200 bg-white p-6 space-y-4 text-sm">
      <div><dt className="text-slate-500">Name</dt><dd className="mt-1 font-semibold">{identity.profile.full_name}</dd></div>
      <div><dt className="text-slate-500">Email</dt><dd className="mt-1 break-all">{identity.profile.email}</dd></div>
      <div><dt className="text-slate-500">Platform role</dt><dd className="mt-1">{identity.profile.role.replaceAll('_', ' ')}</dd></div>
    </dl>
    <OrganizationSetup organizations={organizations} />
    <div className="flex flex-wrap gap-4">
      <Link href="/settings" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Customize your profile</Link>
      <Link href={`/profile/${identity.userId}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">View your profile</Link>
      <Link href="/events" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Browse and publish events</Link>
      <Link href="/feed" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Open community feed</Link>
    </div>
    <AccountControls />
  </div>;
}
