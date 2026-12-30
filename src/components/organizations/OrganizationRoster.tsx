'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { Dialog } from '@/components/ui/Dialog';
import { PersonalVerifiedBadge } from '@/components/ui/IdentityBadges';
import { LocalizedOrgRole } from '@/components/ui/LocalizedLabels';
import {
  organizationRoles,
  type MembershipReview,
  type OrganizationMember,
  type VisibleOrganization,
} from '@/lib/organizations';

export function OrganizationRoster({
  organization,
  members,
}: {
  organization: VisibleOrganization;
  members: OrganizationMember[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [roles, setRoles] = useState<Record<string, string>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [decision, setDecision] = useState<{
    member: OrganizationMember;
    action: MembershipReview['action'];
    role?: string;
  } | null>(null);

  async function confirm() {
    if (!decision || pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/organizations/${organization.id}/membership`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          membershipId: decision.member.id,
          expectedRevision: decision.member.revision,
          action: decision.action,
          ...(decision.role ? { role: decision.role } : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.membership?.id) {
        throw new Error(result.error?.message || t('orgsFlow.membershipUnconfirmed'));
      }
      setDecision(null);
      setMessage(t('orgsFlow.rosterUpdatedMsg'));
      if (
        result.membership.id === organization.viewerMembershipId &&
        (result.membership.status !== 'ACTIVE' ||
          !['ORG_OWNER', 'ORG_ADMIN'].includes(result.membership.role))
      ) {
        router.push(
          result.membership.status === 'ACTIVE' || organization.isPublic
            ? `/org/${organization.id}`
            : '/organizations'
        );
      } else {
        router.refresh();
      }
    } catch (failure) {
      setError(
        failure instanceof Error ? failure.message : t('orgsFlow.membershipUpdateFailed')
      );
    } finally {
      setPending(false);
    }
  }

  const button =
    'min-h-11 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50';

  return (
    <section aria-labelledby="organization-roster-heading" className="space-y-4">
      <h2 id="organization-roster-heading" className="text-lg font-bold">
        {t('orgsFlow.rosterHeading')}
      </h2>
      <p className="text-sm text-slate-600">
        {t('orgsFlow.rosterDesc')}
      </p>
      {members.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          {t('orgsFlow.rosterEmpty')}
        </p>
      ) : (
        <ul aria-label={t('orgsFlow.rosterListAria')} className="space-y-3">
          {members.map((member) => {
            const canReview = organization.canManageRoles || member.role === 'ORG_MEMBER';
            const lastOwner = member.role === 'ORG_OWNER' && organization.activeOwnerCount === 1;
            return (
              <li key={member.id} className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <h3 className="min-w-0 break-words text-base font-semibold">{member.name}</h3>
                    <PersonalVerifiedBadge verified={member.isPersonalVerified} />
                  </div>
                  <span className="text-sm text-slate-600">
                    {member.status} · <LocalizedOrgRole role={member.role} />
                  </span>
                </div>
                <p className="break-all font-mono text-xs text-slate-600">{member.id}</p>
                <div className="flex flex-wrap items-end gap-3">
                  {canReview && member.status === 'PENDING' && (
                    <>
                      <button
                        type="button"
                        className={button}
                        disabled={pending}
                        onClick={() => setDecision({ member, action: 'APPROVE' })}
                      >
                        {t('orgsFlow.rosterApproveBtn')}
                      </button>
                      <button
                        type="button"
                        className={button}
                        disabled={pending}
                        onClick={() => setDecision({ member, action: 'DECLINE' })}
                      >
                        {t('orgsFlow.rosterDeclineBtn')}
                      </button>
                    </>
                  )}
                  {organization.canManageRoles && member.status === 'ACTIVE' && (
                    <>
                      <label className="max-w-full text-sm font-semibold">
                        {t('orgsFlow.rosterRoleLabel')}
                        <select
                          aria-label={`${t('orgsFlow.rosterRoleLabel')} · ${member.name}`}
                          value={roles[member.id] || member.role}
                          onChange={(event) =>
                            setRoles((current) => ({ ...current, [member.id]: event.target.value }))
                          }
                          disabled={pending}
                          className="mt-1 block min-h-11 max-w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {organizationRoles.map((role) => (
                            <option key={role} value={role}>
                              {t(`labels.orgRole.${role}`)}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        type="button"
                        className={button}
                        disabled={
                          pending ||
                          !roles[member.id] ||
                          roles[member.id] === member.role ||
                          (lastOwner && roles[member.id] !== 'ORG_OWNER')
                        }
                        onClick={() =>
                          setDecision({ member, action: 'CHANGE_ROLE', role: roles[member.id] })
                        }
                      >
                        {t('orgsFlow.rosterSaveRoleBtn')}
                      </button>
                    </>
                  )}
                  {canReview && member.status === 'ACTIVE' && (
                    <button
                      type="button"
                      className={button}
                      disabled={pending || lastOwner}
                      onClick={() => setDecision({ member, action: 'REMOVE' })}
                    >
                      {t('orgsFlow.rosterRemoveBtn')}
                    </button>
                  )}
                </div>
                {lastOwner && (
                  <p className="text-sm text-slate-600">
                    {t('orgsFlow.rosterLastOwnerNote')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {message && (
        <p role="status" className="text-sm text-emerald-900">
          {message}
        </p>
      )}
      {error && !decision && (
        <p role="alert" className="text-sm text-rose-800">
          {error}
        </p>
      )}
      <Dialog
        open={Boolean(decision)}
        onClose={() => {
          if (!pending) setDecision(null);
        }}
        title={t('orgsFlow.rosterDialogTitle')}
      >
        <div className="space-y-4 p-6">
          <h2 className="text-xl font-bold">{t('orgsFlow.rosterDialogTitle')}</h2>
          <p className="break-words text-sm text-slate-700">
            {decision?.member.name} · {decision?.action.replaceAll('_', ' ')}
            {decision?.role ? <> → <LocalizedOrgRole role={decision.role} /></> : ''}
          </p>
          <p className="text-sm text-slate-600">
            {t('orgsFlow.rosterDialogNote')}
          </p>
          <p className="break-all font-mono text-xs text-slate-600">{decision?.member.id}</p>
          <div className="flex flex-wrap gap-3">
            <button type="button" className={button} disabled={pending} onClick={confirm}>
              {pending ? t('orgsFlow.saving') : t('orgsFlow.rosterConfirmChangeBtn')}
            </button>
            <button type="button" className={button} disabled={pending} onClick={() => setDecision(null)}>
              {t('common.cancel')}
            </button>
          </div>
          {error && (
            <p role="alert" className="text-sm text-rose-800">
              {error}
            </p>
          )}
        </div>
      </Dialog>
    </section>
  );
}
