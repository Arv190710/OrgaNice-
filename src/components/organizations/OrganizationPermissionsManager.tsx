'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Lock, Shield } from 'lucide-react';
import {
  organizationRoleLabel,
  type OrgRolePermissions,
  type RolePermissionRow,
} from '@/lib/organizations';

const permissionLabels: Array<{
  key: keyof OrgRolePermissions;
  title: string;
  description: string;
}> = [
  {
    key: 'manageMembersAndRoles',
    title: 'Manage members and roles',
    description: 'View member roster, review membership requests, and review promoter collaboration requests.',
  },
  {
    key: 'editOrganization',
    title: 'Edit organization',
    description: 'Edit organization profile details, recruitment state, and public visibility.',
  },
  {
    key: 'publishEventsAndPosts',
    title: 'Publish events and posts',
    description: 'Create and edit organization events, journals, attendance, partner invites, and posts.',
  },
  {
    key: 'viewFinance',
    title: 'View finance',
    description: 'Read restricted organization financial records and donation ledgers.',
  },
];

export function OrganizationPermissionsManager({
  organizationId,
  canManageRoles,
  initialPermissions,
}: {
  organizationId: string;
  canManageRoles: boolean;
  initialPermissions: RolePermissionRow[];
}) {
  const router = useRouter();
  const [rows, setRows] = useState<RolePermissionRow[]>(initialPermissions);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function togglePermission(role: string, key: keyof OrgRolePermissions) {
    if (!canManageRoles || savingRole) return;
    setError('');
    setMessage('');
    setRows((current) =>
      current.map((row) =>
        row.role === role && !row.locked ? { ...row, [key]: !row[key] } : row
      )
    );
  }

  async function saveRole(row: RolePermissionRow) {
    if (!canManageRoles || row.locked || savingRole) return;
    setSavingRole(row.role);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/organizations/${organizationId}/permissions`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: row.role,
          manageMembersAndRoles: row.manageMembersAndRoles,
          editOrganization: row.editOrganization,
          publishEventsAndPosts: row.publishEventsAndPosts,
          viewFinance: row.viewFinance,
        }),
      });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.permissions)) {
        throw new Error(result.error?.message || 'Role permissions could not be saved.');
      }
      setRows(result.permissions);
      setMessage(`Updated permissions for ${organizationRoleLabel(row.role)}.`);
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save permissions.');
    } finally {
      setSavingRole(null);
    }
  }

  return (
    <section
      aria-labelledby="org-role-permissions-heading"
      className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <h2
          id="org-role-permissions-heading"
          className="flex items-center gap-2 text-lg font-bold text-[#0C1712]"
        >
          <Shield className="size-5 shrink-0 text-[#043927]" aria-hidden="true" />
          <span>Organization Role Permissions</span>
        </h2>
        <p className="text-sm text-[#4B5E54]">
          Configure what each built-in role can do inside this organization. Changes are enforced at the server and database boundary.
          {!canManageRoles && ' Only active organization owners can edit these role toggles.'}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
          Role permissions are unavailable for this organization.
        </p>
      ) : (
        <div className="space-y-3">
          {rows.map((row, index) => {
            const isSaving = savingRole === row.role;
            const enabledCount = permissionLabels.filter((item) => row[item.key]).length;
            return (
              <details
                key={row.role}
                open={index === 1}
                className="group rounded-xl border border-[rgba(4,57,39,0.14)] bg-[#FAFBF8]"
              >
                <summary className="flex min-h-11 cursor-pointer flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-[#0C1712]">
                  <span className="flex items-center gap-2">
                    <span>{organizationRoleLabel(row.role)}</span>
                    {row.locked && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(4,57,39,0.16)] bg-white px-2 py-0.5 text-xs font-medium text-[#4B5E54]">
                        <Lock className="size-3" aria-hidden="true" />
                        <span>Locked</span>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 text-xs font-medium text-[#4B5E54]">
                    <span>{enabledCount} of 4 enabled</span>
                    <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </span>
                </summary>

                <div className="space-y-4 border-t border-[rgba(4,57,39,0.12)] bg-white p-4 rounded-b-xl">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {permissionLabels.map((perm) => (
                      <label
                        key={perm.key}
                        className="flex min-h-11 items-start gap-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3 text-sm"
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(row[perm.key])}
                          disabled={!canManageRoles || row.locked || Boolean(savingRole)}
                          onChange={() => togglePermission(row.role, perm.key)}
                          className="mt-0.5 size-5 shrink-0 accent-[#043927]"
                        />
                        <span className="min-w-0">
                          <span className="block font-semibold text-[#0C1712]">{perm.title}</span>
                          <span className="mt-0.5 block text-xs text-[#4B5E54]">{perm.description}</span>
                        </span>
                      </label>
                    ))}
                  </div>

                  {canManageRoles && !row.locked && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#4B5E54]">
                        Privileged role assignment and ownership handoff remain restricted to organization owners.
                      </p>
                      <button
                        type="button"
                        disabled={Boolean(savingRole)}
                        onClick={() => void saveRole(row)}
                        className="btn-tactile min-h-11 rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                      >
                        {isSaving ? 'Saving permissions...' : `Save ${organizationRoleLabel(row.role)}`}
                      </button>
                    </div>
                  )}
                </div>
              </details>
            );
          })}
        </div>
      )}

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </p>
      )}
    </section>
  );
}
