'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import type { AccountOrganization } from '@/lib/organizations';
import { organizationCategories as categories } from '@/lib/organizations';

export function OrganizationSetup({ organizations }: { organizations: AccountOrganization[] }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [category, setCategory] = useState(categories[0]);
  const [visibilityPending, setVisibilityPending] = useState<string | null>(null);
  const [visibilityError, setVisibilityError] = useState('');

  async function changeVisibility(organization: AccountOrganization) {
    if (visibilityPending) return;
    setVisibilityPending(organization.id); setVisibilityError('');
    try {
      const response = await fetch(`/api/organizations/${organization.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ isPublic: !organization.isPublic }) });
      const result = await response.json();
      if (!response.ok || !result.organization?.id) { setVisibilityError(result.error?.message || 'Visibility could not be confirmed. Refresh and try again.'); return; }
      router.refresh();
    } catch { setVisibilityError('The organization service is unavailable. Please try again.'); }
    finally { setVisibilityPending(null); }
  }

  async function createOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true); setError(''); setMessage('');
    try {
      const response = await fetch('/api/organizations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, slug, category }) });
      const result = await response.json();
      if (!response.ok) { setError(result.error?.message || 'The organization could not be created. Please try again.'); return; }
      if (!result.organization?.id) { setError('The organization could not be confirmed. Refresh your account before trying again.'); return; }
      setName(''); setSlug('');
      setMessage('Organization created. You are its owner; it is private and not verified.');
      router.refresh();
    } catch { setError('The organization service is unavailable. Please try again.'); }
    finally { setPending(false); }
  }

  return <section aria-labelledby="account-organizations" className="space-y-5">
    <div><h2 id="account-organizations" className="text-xl font-semibold text-slate-900">Your organizations</h2><p className="mt-1 text-sm text-slate-600">Organization roles are separate from your platform account.</p></div>
    {organizations.length === 0 ? <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">You do not have an organization membership yet. Create an organization below to start its private workspace.</p> : <ul className="space-y-3" aria-label="Your organization memberships">
      {organizations.map((organization) => <li key={organization.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
        <h3 className="font-semibold text-slate-900 break-words">{organization.name}</h3>
        <p className="text-sm text-slate-600">{organization.category}</p>
        <div className="flex flex-wrap gap-4"><Link href={`/org/${organization.id}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">View organization</Link>{organization.membershipStatus === 'ACTIVE' && ['ORG_OWNER','ORG_ADMIN'].includes(organization.membershipRole) && <Link href={`/org/${organization.id}/manage`} className="inline-flex min-h-11 items-center text-sm font-semibold text-emerald-800 underline">Manage organization</Link>}</div>
        <div className="flex flex-wrap gap-2 text-xs text-slate-700"><span className="rounded-md bg-slate-100 px-2 py-1">{organization.membershipRole.replaceAll('_',' ')} · {organization.membershipStatus}</span><span className="rounded-md bg-slate-100 px-2 py-1">{organization.isPublic ? 'Public' : 'Private'}</span><span className="rounded-md bg-slate-100 px-2 py-1">{organization.verifiedStatus === 'VERIFIED' ? 'Verified representation' : organization.verifiedStatus.replaceAll('_',' ')}</span></div>
        {organization.membershipStatus === 'ACTIVE' && ['ORG_OWNER','ORG_ADMIN'].includes(organization.membershipRole) && <div className="space-y-2">
          <p className="text-sm text-slate-600">{organization.verifiedStatus === 'VERIFIED' ? 'Verified institutional representation and its events are public.' : 'Public visibility makes this organization and its events discoverable to everyone. Financial records remain restricted.'}</p>
          {organization.verifiedStatus !== 'VERIFIED' && <button type="button" disabled={Boolean(visibilityPending)} onClick={() => changeVisibility(organization)} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50">{visibilityPending === organization.id ? 'Saving visibility…' : organization.isPublic ? 'Make private' : 'Make public'}</button>}
        </div>}
      </li>)}
    </ul>}
    {visibilityError && <p role="alert" className="text-sm text-red-700">{visibilityError}</p>}
    <form onSubmit={createOrganization} aria-busy={pending} aria-labelledby="create-organization-heading" className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
      <h3 id="create-organization-heading" className="font-semibold text-slate-900">Create an organization</h3>
      <div><label htmlFor="organization-name" className="block text-sm font-medium text-slate-700">Organization name</label><input id="organization-name" required minLength={2} maxLength={100} value={name} onChange={(event) => setName(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" /></div>
      <div><label htmlFor="organization-slug" className="block text-sm font-medium text-slate-700">Organization address</label><input id="organization-slug" required minLength={2} maxLength={100} pattern="[a-z0-9]+(-[a-z0-9]+)*" value={slug} onChange={(event) => setSlug(event.target.value)} aria-describedby="organization-slug-help" className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base" /><p id="organization-slug-help" className="mt-1 text-sm text-slate-500">Use lowercase letters, numbers and single hyphens, such as campus-science-club.</p></div>
      <div><label htmlFor="organization-category" className="block text-sm font-medium text-slate-700">Category</label><select id="organization-category" value={category} onChange={(event) => setCategory(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-base">{categories.map((value) => <option key={value}>{value}</option>)}</select></div>
      <p className="text-sm text-slate-600">Your organization starts private and unverified. Creating it grants organization ownership, not a platform administrator role. Verification confirms representation, not a financial audit.</p>
      <button type="submit" disabled={pending} className="min-h-11 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50">{pending ? 'Creating organization…' : 'Create organization'}</button>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      <p role="status" className="text-sm text-emerald-800">{message}</p>
    </form>
  </section>;
}
