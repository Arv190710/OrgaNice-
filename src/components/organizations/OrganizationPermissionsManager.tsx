'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronDown, Lock, Shield } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { LocalizedOrgRole } from '@/components/ui/LocalizedLabels';
import {
  type OrgRolePermissions,
  type RolePermissionRow,
} from '@/lib/organizations';

const permissionLabels: Array<{
  key: keyof OrgRolePermissions;
  titleKey: string;
  descKey: string;
}> = [
  {
    key: 'manageMembersAndRoles',
    titleKey: 'orgsFlow.permManageMembersTitle',
    descKey: 'orgsFlow.permMgrMembersDesc',
  },
  {
    key: 'editOrganization',
    titleKey: 'orgsFlow.permEditOrgTitle',
    descKey: 'orgsFlow.permMgrEditDesc',
  },
  {
    key: 'publishEventsAndPosts',
    titleKey: 'orgsFlow.permMgrPublishTitle',
    descKey: 'orgsFlow.permMgrPublishDesc',
  },
  {
    key: 'viewFinance',
    titleKey: 'orgsFlow.permViewFinanceTitle',
    descKey: 'orgsFlow.permMgrFinanceDesc',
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
  const { t } = useI18n();
  const router = useRouter();
  const [rows, setRows] = useState<RolePermissionRow[]>(initialPermissions);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  function roleLabel(role: string) {
    const key = `labels.orgRole.${role}`;
    const res = t(key);
    return res === key ? role.replaceAll('_', ' ') : res;
  }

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
        throw new Error(result.error?.message || t('orgsFlow.permSaveErr'));
      }
      setRows(result.permissions);
      setMessage(t('orgsFlow.permUpdatedMsg', { role: roleLabel(row.role) }));
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('orgsFlow.permSaveErr'));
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
          <span>{t('orgsFlow.permTitle')}</span>
        </h2>
        <p className="text-sm text-[#4B5E54]">
          {t('orgsFlow.permDesc')}
          {!canManageRoles && ` ${t('orgsFlow.permOwnersOnly')}`}
        </p>
      </div>

      {rows.length === 0 ? (
        <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
          {t('orgsFlow.permUnavailable')}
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
                    <span><LocalizedOrgRole role={row.role} /></span>
                    {row.locked && (
                      <span className="inline-flex items-center gap-1 rounded-full border border-[rgba(4,57,39,0.16)] bg-white px-2 py-0.5 text-xs font-medium text-[#4B5E54]">
                        <Lock className="size-3" aria-hidden="true" />
                        <span>{t('orgsFlow.permLocked')}</span>
                      </span>
                    )}
                  </span>
                  <span className="flex items-center gap-2 text-xs font-medium text-[#4B5E54]">
                    <span>{t('orgsFlow.permEnabledCount', { count: enabledCount })}</span>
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
                          <span className="block font-semibold text-[#0C1712]">{t(perm.titleKey)}</span>
                          <span className="mt-0.5 block text-xs text-[#4B5E54]">{t(perm.descKey)}</span>
                        </span>
                      </label>
                    ))}
                  </div>

                  {canManageRoles && !row.locked && (
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <p className="text-xs text-[#4B5E54]">
                        {t('orgsFlow.permOwnerFootnote')}
                      </p>
                      <button
                        type="button"
                        disabled={Boolean(savingRole)}
                        onClick={() => void saveRole(row)}
                        className="btn-tactile min-h-11 rounded-lg bg-[#043927] px-4 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                      >
                        {isSaving ? t('orgsFlow.permSaving') : t('orgsFlow.permSaveBtn', { role: roleLabel(row.role) })}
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
