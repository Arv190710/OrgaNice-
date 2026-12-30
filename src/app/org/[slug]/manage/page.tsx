import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { getPublicSupabaseConfig } from '@/lib/auth/config';
import { getVerifiedIdentity } from '@/lib/auth/identity';
import {
  getVisibleOrganization,
  getOrganizationManagement,
  organizationManagerFilters,
} from '@/lib/server/organizations';
import { organizationRoleLabel } from '@/lib/organizations';
import { OrganizationEditor } from '@/components/organizations/OrganizationEditor';
import { OrganizationRoster } from '@/components/organizations/OrganizationRoster';
import { OrganizationPermissionsManager } from '@/components/organizations/OrganizationPermissionsManager';
import { OrganizationCollaborationRequests } from '@/components/organizations/OrganizationCollaborationRequests';
import { OrganizationVerificationForm } from '@/components/organizations/OrganizationVerificationForm';
import {
  listOrganizationCollaborationRequests,
  listOrganizationPartnerInvitations,
} from '@/lib/server/partners';
import { IncomingPartnerInvitations } from '@/components/partners/IncomingPartnerInvitations';

export const metadata: Metadata = {
  title: 'Manage organization',
  robots: { index: false, follow: false },
};
const historyAction: Record<string, string> = {
  INSERT: 'Membership created',
  UPDATE: 'Membership updated',
  DELETE: 'Membership removed',
};

export default async function OrganizationManagementPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!getPublicSupabaseConfig()) {
    return <p className="p-8 text-sm text-slate-600">Organization management is not configured.</p>;
  }
  const { slug } = await params;
  const identity = await getVerifiedIdentity();
  if (!identity) redirect(`/login?next=${encodeURIComponent(`/org/${slug}/manage`)}`);
  const organization = await getVisibleOrganization(slug);
  if (!organization?.canManage) notFound();

  const parsed = organizationManagerFilters.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <div className="space-y-4 p-8">
        <h1 className="text-xl font-bold">Invalid membership page</h1>
        <Link
          href={`/org/${organization.id}/manage`}
          className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"
        >
          Reset management filters
        </Link>
      </div>
    );
  }

  const filters = parsed.data;
  const canEditOrg = organization.viewerPermissions?.editOrganization ?? organization.canManage;
  const canManageMembers =
    organization.viewerPermissions?.manageMembersAndRoles ?? organization.canManage;
  const canViewFinance = Boolean(
    organization.viewerPermissions?.viewFinance && organization.viewerStatus === 'ACTIVE'
  );

  const [data, incomingPartners, collaborationRequests, financeSummary] = await Promise.all([
    canManageMembers
      ? getOrganizationManagement(identity.client, organization.id, filters)
      : Promise.resolve({ members: [], audit: [], rolePermissions: [], nextMember: undefined, nextHistory: undefined }),
    canManageMembers
      ? listOrganizationPartnerInvitations(identity.client, organization.id)
      : Promise.resolve([]),
    canManageMembers
      ? listOrganizationCollaborationRequests(identity.client, organization.id)
      : Promise.resolve([]),
    canViewFinance
      ? identity.client
          .from('fundraising_campaigns')
          .select('id,title,target_amount,current_amount,status')
          .eq('organization_id', organization.id)
          .limit(10)
      : Promise.resolve(null),
  ]);

  function pageHref(updates: { after?: string; history?: string }) {
    const next = new URLSearchParams();
    if (filters.status !== 'ALL') next.set('status', filters.status);
    if (filters.after) next.set('after', filters.after);
    if (filters.history) next.set('history', filters.history);
    if (updates.after) next.set('after', updates.after);
    if (updates.history) next.set('history', updates.history);
    return `/org/${organization!.id}/manage?${next}`;
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <Link
          href={`/org/${organization.id}`}
          className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"
        >
          View organization profile
        </Link>
        <h1 className="mt-3 break-words text-2xl font-bold text-[#0C1712]">Manage {organization.name}</h1>
        <p className="mt-2 text-sm text-[#4B5E54]">
          Your scoped role: {organizationRoleLabel(organization.viewerRole)}. Organization roles do not grant platform privileges.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Link href="/dashboard/org" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Switch organization
        </Link>
        <Link href="/account" className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">
          Manage public visibility
        </Link>
      </div>

      {canEditOrg ? (
        <>
          <OrganizationEditor key={`editor:${organization.id}:${identity.userId}`} organization={organization} />
          <OrganizationVerificationForm
            organizationId={organization.id}
            organizationName={organization.name}
            verifiedStatus={organization.verifiedStatus}
          />
        </>
      ) : (
        <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          Your role does not include the Edit organization permission.
        </p>
      )}

      {data.rolePermissions.length > 0 && (
        <OrganizationPermissionsManager
          key={`perms:${organization.id}:${identity.userId}`}
          organizationId={organization.id}
          canManageRoles={organization.canManageRoles}
          initialPermissions={data.rolePermissions}
        />
      )}

      <section
        id="org-finance-heading"
        aria-labelledby="org-finance-title"
        className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2"
      >
        <h2 id="org-finance-title" className="text-lg font-bold text-[#0C1712]">
          Organization Finance Visibility
        </h2>
        {canViewFinance ? (
          financeSummary?.data?.length ? (
            <ul className="space-y-2 text-sm">
              {financeSummary.data.map((campaign) => (
                <li key={campaign.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#FAFBF8] px-3.5 py-2.5">
                  <span className="font-semibold text-[#0C1712]">{campaign.title}</span>
                  <span className="text-xs text-[#4B5E54]">
                    {campaign.status} · Raised {campaign.current_amount ?? 0} / Target {campaign.target_amount}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[#4B5E54]">
              View finance permission is active for your role. No fundraising campaigns have been created yet.
            </p>
          )
        ) : (
          <p className="text-sm text-[#4B5E54]">
            Restricted: your active role does not include View finance permission. Financial campaigns and donation ledgers remain hidden.
          </p>
        )}
      </section>

      {canManageMembers && (
        <>
          <OrganizationCollaborationRequests
            organizationName={organization.name}
            requests={collaborationRequests}
          />
          <IncomingPartnerInvitations organizationName={organization.name} invitations={incomingPartners} />

          <form
            key={filters.status}
            action={`/org/${organization.id}/manage`}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="text-sm font-semibold">
              Membership status
              <select
                name="status"
                defaultValue={parsed.data.status}
                className="mt-1 block min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              >
                <option value="ALL">All memberships</option>
                <option value="PENDING">Pending requests</option>
                <option value="ACTIVE">Active members</option>
                <option value="INACTIVE">Inactive memberships</option>
              </select>
            </label>
            <button
              type="submit"
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold"
            >
              Filter memberships
            </button>
            <Link
              href={`/org/${organization.id}/manage`}
              className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline"
            >
              Reset filters
            </Link>
          </form>

          <OrganizationRoster
            key={`roster:${organization.id}:${identity.userId}`}
            organization={organization}
            members={data.members}
          />

          {data.nextMember && (
            <Link
              href={pageHref({ after: data.nextMember })}
              className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold"
            >
              Next memberships
            </Link>
          )}

          <section aria-labelledby="membership-history-heading" className="space-y-3">
            <h2 id="membership-history-heading" className="text-lg font-bold">
              Membership history
            </h2>
            <p className="text-sm text-slate-600">
              Changes are recorded at the database boundary. Only authorized organization managers can read this history.
            </p>
            {data.audit.length ? (
              <ol className="space-y-3">
                {data.audit.map((entry) => (
                  <li key={entry.id} className="space-y-1 rounded-xl border border-slate-200 bg-white p-4 text-sm">
                    <p className="break-words font-semibold">
                      {entry.memberName} · {historyAction[entry.action] || 'Membership changed'}
                    </p>
                    <p className="text-slate-600">
                      {organizationRoleLabel(entry.previousRole)} / {entry.previousStatus || 'No membership'} →{' '}
                      {entry.role ? organizationRoleLabel(entry.role) : 'Removed'} / {entry.status || 'Removed'}
                    </p>
                    <p className="break-words text-slate-600">
                      Recorded by {entry.actorName} · <time dateTime={entry.occurredAt}>{entry.occurredAt}</time>
                    </p>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="text-sm text-slate-600">No membership changes recorded yet.</p>
            )}
            {data.nextHistory && (
              <Link
                href={pageHref({ history: data.nextHistory })}
                className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 font-semibold"
              >
                Earlier membership history
              </Link>
            )}
          </section>
        </>
      )}
    </div>
  );
}
