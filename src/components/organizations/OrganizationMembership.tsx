'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { Dialog } from '@/components/ui/Dialog';
import { type VisibleOrganization } from '@/lib/organizations';

export function OrganizationMembership({ organization, signedIn }: { organization: VisibleOrganization; signedIn: boolean }) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, setPending] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState<'WITHDRAW' | 'LEAVE' | null>(null);
  function roleText(role?: string | null) {
    const code = role || 'NONE';
    const key = `labels.orgRole.${code}`;
    const res = t(key);
    return res === key ? code.replaceAll('_', ' ') : res;
  }
  async function change(action: 'REQUEST' | 'WITHDRAW' | 'LEAVE') {
    if (pending) return;
    setPending(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/organizations/${organization.id}/membership`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const result = await response.json();
      if (!response.ok || !result.membership?.id) throw new Error(result.error?.message || t('orgsFlow.membershipUnconfirmed'));
      setConfirmation(null);
      setMessage(action === 'REQUEST' ? t('orgsFlow.membershipPendingApproval') : action === 'WITHDRAW' ? t('orgsFlow.membershipWithdrawn') : t('orgsFlow.membershipLeft'));
      if (action === 'LEAVE' && !organization.isPublic) router.push('/organizations'); else router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : t('orgsFlow.membershipUpdateFailed')); }
    finally { setPending(false); }
  }
  const lastOwner = organization.viewerRole === 'ORG_OWNER' && organization.activeOwnerCount === 1;
  const button = 'inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50';
  return <section aria-labelledby="organization-membership-heading" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="organization-membership-heading" className="text-lg font-bold">{t('orgsFlow.yourMembershipHeading')}</h2>
    {!signedIn ? <p className="text-sm text-slate-600"><Link href={`/login?next=${encodeURIComponent(`/org/${organization.id}`)}`} className={button}>{t('orgsFlow.signInToJoin')}</Link></p> : organization.viewerStatus === 'ACTIVE' ? <>
      <p className="text-sm text-slate-700">{t('orgsFlow.activeMembershipLine', { role: roleText(organization.viewerRole) })}</p>
      <button type="button" className={button} disabled={pending || lastOwner} onClick={() => setConfirmation('LEAVE')}>{t('orgsFlow.leaveOrganization')}</button>
      {lastOwner && <p className="text-sm text-slate-600">{t('orgsFlow.assignAnotherOwner')}</p>}
    </> : organization.viewerStatus === 'PENDING' ? <><p className="text-sm text-slate-700">{t('orgsFlow.pendingRequestLine')}</p><button type="button" className={button} disabled={pending} onClick={() => setConfirmation('WITHDRAW')}>{t('orgsFlow.withdrawRequest')}</button></> : organization.openRecruitment && organization.isPublic ? <><p className="text-sm text-slate-600">{t('orgsFlow.requestJoinLine')}</p><button type="button" className={button} disabled={pending} onClick={() => change('REQUEST')}>{pending ? t('orgsFlow.sendingRequest') : t('orgsFlow.requestToJoin')}</button></> : <p className="text-sm text-slate-600">{t('orgsFlow.closedRecruitmentLine')}</p>}
    {organization.viewerMembershipId && ['ACTIVE','PENDING'].includes(organization.viewerStatus || '') && <p className="break-all text-xs text-slate-600">{t('orgsFlow.membershipRef')} <span className="font-mono">{organization.viewerMembershipId}</span>. {t('orgsFlow.membershipRefHelp')}</p>}
    {message && <p role="status" className="text-sm text-emerald-900">{message}</p>}{error && !confirmation && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    <Dialog open={Boolean(confirmation)} onClose={() => { if (!pending) setConfirmation(null); }} title={confirmation === 'LEAVE' ? t('orgsFlow.leaveDialogTitle') : t('orgsFlow.withdrawDialogTitle')}><div className="space-y-4 p-6"><h2 className="text-xl font-bold">{confirmation === 'LEAVE' ? t('orgsFlow.leaveOrgConfirmTitle') : t('orgsFlow.withdrawConfirmTitle')}</h2><p className="text-sm text-slate-600">{confirmation === 'LEAVE' ? t('orgsFlow.leaveOrgConfirmDesc') : t('orgsFlow.withdrawConfirmDesc')}</p><div className="flex flex-wrap gap-3"><button type="button" disabled={pending} onClick={() => confirmation && change(confirmation)} className={button}>{pending ? t('orgsFlow.saving') : t('orgsFlow.confirm')}</button><button type="button" disabled={pending} onClick={() => setConfirmation(null)} className={button}>{t('common.cancel')}</button></div>{error && <p role="alert" className="text-sm text-rose-800">{error}</p>}</div></Dialog>
  </section>;
}
