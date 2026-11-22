import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getDataMode, getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import { profileDocumentFromRow } from '@/lib/profiles';
import DemoSettings from '@/components/profile/DemoSettings';
import { LiveProfileSettings } from '@/components/profile/LiveProfileSettings';

export const metadata: Metadata = { title: 'Profile settings', robots: { index: false, follow: false } };
export default async function SettingsPage() {
  if (getDataMode() === 'demo') return <DemoSettings/>;
  if (!getPublicSupabaseConfig()) return <p className="p-8 text-sm text-slate-600">Live profile settings are not configured. <Link href="/login" className="font-semibold text-emerald-800 underline">Return to sign in.</Link></p>;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect('/login?next=%2Fsettings');
  return <div className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6"><div><Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Back to your account</Link><h1 className="mt-3 text-2xl font-bold text-slate-900">Profile and customization</h1><p className="mt-2 max-w-prose text-sm text-slate-600">Save your identity, appearance, interests and privacy to your account. Public profile fields follow the visibility you choose.</p></div><LiveProfileSettings key={identity.userId} initial={profileDocumentFromRow(identity.profile)} revision={identity.profile.profile_revision} userId={identity.userId}/></div>;
}
