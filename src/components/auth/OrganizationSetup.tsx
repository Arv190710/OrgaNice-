'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Building2, Plus } from 'lucide-react';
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
    setVisibilityPending(organization.id);
    setVisibilityError('');
    try {
      const response = await fetch(`/api/organizations/${organization.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ isPublic: !organization.isPublic }),
      });
      const result = await response.json();
      if (!response.ok || !result.organization?.id) {
        setVisibilityError(result.error?.message || 'Visibility could not be confirmed. Refresh and try again.');
        return;
      }
      router.refresh();
    } catch {
      setVisibilityError('The organization service is unavailable. Please try again.');
    } finally {
      setVisibilityPending(null);
    }
  }

  async function createOrganization(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/organizations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, slug, category }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message || 'The organization could not be created. Please try again.');
        return;
      }
      if (!result.organization?.id) {
        setError('The organization could not be confirmed. Refresh your account before trying again.');
        return;
      }
      setName('');
      setSlug('');
      setMessage('Organization created. You are its owner; it is private and not verified.');
      router.refresh();
    } catch {
      setError('The organization service is unavailable. Please try again.');
    } finally {
      setPending(false);
    }
  }

  const inputClass =
    'mt-1 min-h-11 min-w-0 w-full rounded-xl border border-[#DFE7E0] bg-white px-3.5 py-2 text-sm text-[#0F1F18] focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20';

  return (
    <section aria-labelledby="account-organizations" className="space-y-5">
      <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4">
        <div className="flex items-start gap-2.5">
          <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#EEF5F0] text-[#064E3B]">
            <Building2 className="size-4.5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="account-organizations" className="text-base font-bold text-[#0F1F18]">
              Your organizations
            </h2>
            <p className="mt-0.5 text-xs text-[#475B50]">
              Organization roles are separate from your platform account.
            </p>
          </div>
        </div>

        {organizations.length === 0 ? (
          <p className="rounded-xl border border-dashed border-[#DFE7E0] bg-[#F9FAF8] p-4 text-sm text-[#475B50]">
            You do not have an organization membership yet. Create an organization below to start its private workspace.
          </p>
        ) : (
          <ul className="space-y-3" aria-label="Your organization memberships">
            {organizations.map((organization) => (
              <li key={organization.id} className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 space-y-2.5">
                <div>
                  <h3 className="font-bold text-[#0F1F18] break-words">{organization.name}</h3>
                  <p className="text-xs text-[#475B50]">{organization.category}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href={`/org/${organization.id}`}
                    className="inline-flex min-h-10 items-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                  >
                    View organization
                  </Link>
                  {organization.membershipStatus === 'ACTIVE' &&
                    ['ORG_OWNER', 'ORG_ADMIN'].includes(organization.membershipRole) && (
                      <Link
                        href={`/org/${organization.id}/manage`}
                        className="inline-flex min-h-10 items-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                      >
                        Manage organization
                      </Link>
                    )}
                </div>
                <div className="flex flex-wrap gap-1.5 text-xs font-medium text-[#475B50]">
                  <span className="rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5">
                    {organization.membershipRole.replaceAll('_', ' ')} · {organization.membershipStatus}
                  </span>
                  <span className="rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5">
                    {organization.isPublic ? 'Public' : 'Private'}
                  </span>
                  <span className="rounded-md border border-[#DFE7E0] bg-white px-2 py-0.5">
                    {organization.verifiedStatus === 'VERIFIED'
                      ? 'Verified representation'
                      : organization.verifiedStatus.replaceAll('_', ' ')}
                  </span>
                </div>
                {organization.membershipStatus === 'ACTIVE' &&
                  ['ORG_OWNER', 'ORG_ADMIN'].includes(organization.membershipRole) && (
                    <div className="space-y-2 border-t border-[#DFE7E0]/70 pt-2">
                      <p className="text-xs text-[#475B50]">
                        {organization.verifiedStatus === 'VERIFIED'
                          ? 'Verified institutional representation and its events are public.'
                          : 'Public visibility makes this organization and its events discoverable to everyone. Financial records remain restricted.'}
                      </p>
                      {organization.verifiedStatus !== 'VERIFIED' && (
                        <button
                          type="button"
                          disabled={Boolean(visibilityPending)}
                          onClick={() => changeVisibility(organization)}
                          className="min-h-10 cursor-pointer rounded-xl border border-[#DFE7E0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0] disabled:opacity-50"
                        >
                          {visibilityPending === organization.id
                            ? 'Saving visibility…'
                            : organization.isPublic
                              ? 'Make private'
                              : 'Make public'}
                        </button>
                      )}
                    </div>
                  )}
              </li>
            ))}
          </ul>
        )}
        {visibilityError && <p role="alert" className="text-sm text-[#BE123C]">{visibilityError}</p>}
      </div>

      <form
        onSubmit={createOrganization}
        aria-busy={pending}
        aria-labelledby="create-organization-heading"
        className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4"
      >
        <div className="flex items-center gap-2">
          <Plus className="size-4 text-[#047857]" aria-hidden="true" />
          <h3 id="create-organization-heading" className="text-base font-bold text-[#0F1F18]">
            Create an organization
          </h3>
        </div>
        <div>
          <label htmlFor="organization-name" className="block text-sm font-semibold text-[#0F1F18]">
            Organization name
          </label>
          <input
            id="organization-name"
            required
            minLength={2}
            maxLength={100}
            value={name}
            onChange={(event) => setName(event.target.value)}
            className={inputClass}
          />
        </div>
        <div>
          <label htmlFor="organization-slug" className="block text-sm font-semibold text-[#0F1F18]">
            Organization address
          </label>
          <input
            id="organization-slug"
            required
            minLength={2}
            maxLength={100}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            value={slug}
            onChange={(event) => setSlug(event.target.value)}
            aria-describedby="organization-slug-help"
            className={inputClass}
          />
          <p id="organization-slug-help" className="mt-1 text-xs text-[#475B50]">
            Use lowercase letters, numbers and single hyphens, such as campus-science-club.
          </p>
        </div>
        <div>
          <label htmlFor="organization-category" className="block text-sm font-semibold text-[#0F1F18]">
            Category
          </label>
          <select
            id="organization-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={inputClass}
          >
            {categories.map((value) => (
              <option key={value}>{value}</option>
            ))}
          </select>
        </div>
        <p className="text-xs leading-relaxed text-[#475B50]">
          Your organization starts private and unverified. Creating it grants organization ownership, not a platform administrator role. Verification confirms representation, not a financial audit.
        </p>
        <button
          type="submit"
          disabled={pending}
          className="btn-tactile min-h-11 w-full cursor-pointer rounded-xl bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
        >
          {pending ? 'Creating organization…' : 'Create organization'}
        </button>
        {error && <p role="alert" className="text-sm text-[#BE123C]">{error}</p>}
        <p role="status" className="text-sm font-medium text-[#064E3B]">{message}</p>
      </form>
    </section>
  );
}
