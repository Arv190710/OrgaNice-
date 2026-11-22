'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import { organizationRoleLabel, type VisibleOrganization } from '@/lib/organizations';

export function OrganizationMembership({ organization, signedIn }: { organization: VisibleOrganization; signedIn: boolean }) {
  const router = useRouter();
  const [pending, setPending] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [confirmation, setConfirmation] = useState<'WITHDRAW' | 'LEAVE' | null>(null);
  async function change(action: 'REQUEST' | 'WITHDRAW' | 'LEAVE') {
    if (pending) return;
    setPending(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/organizations/${organization.id}/membership`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) });
      const result = await response.json();
      if (!response.ok || !result.membership?.id) throw new Error(result.error?.message || 'Your membership could not be confirmed.');
      setConfirmation(null);
      setMessage(action === 'REQUEST' ? 'Your membership request is pending approval.' : action === 'WITHDRAW' ? 'Your request has been withdrawn.' : 'You have left the organization.');
      if (action === 'LEAVE' && !organization.isPublic) router.push('/organizations'); else router.refresh();
    } catch (failure) { setError(failure instanceof Error ? failure.message : 'Unable to update membership. Try again.'); }
    finally { setPending(false); }
  }
  const lastOwner = organization.viewerRole === 'ORG_OWNER' && organization.activeOwnerCount === 1;
  const button = 'inline-flex min-h-11 items-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50';
  return <section aria-labelledby="organization-membership-heading" className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6"><h2 id="organization-membership-heading" className="text-lg font-bold">Your membership</h2>
    {!signedIn ? <p className="text-sm text-slate-600"><Link href={`/login?next=${encodeURIComponent(`/org/${organization.id}`)}`} className={button}>Sign in to join</Link></p> : organization.viewerStatus === 'ACTIVE' ? <>
      <p className="text-sm text-slate-700">Active · {organizationRoleLabel(organization.viewerRole)}. This role applies within this organization.</p>
      <button type="button" className={button} disabled={pending || lastOwner} onClick={() => setConfirmation('LEAVE')}>Leave organization</button>
      {lastOwner && <p className="text-sm text-slate-600">Assign another active owner before leaving.</p>}
    </> : organization.viewerStatus === 'PENDING' ? <><p className="text-sm text-slate-700">Your request is pending approval. Requesting membership does not grant a role.</p><button type="button" className={button} disabled={pending} onClick={() => setConfirmation('WITHDRAW')}>Withdraw request</button></> : organization.openRecruitment && organization.isPublic ? <><p className="text-sm text-slate-600">Request a regular membership. An organizer must approve it before you gain member access.</p><button type="button" className={button} disabled={pending} onClick={() => change('REQUEST')}>{pending ? 'Sending request…' : 'Request to join'}</button></> : <p className="text-sm text-slate-600">Recruitment is currently closed. You can still explore public events.</p>}
    {organization.viewerMembershipId && ['ACTIVE','PENDING'].includes(organization.viewerStatus || '') && <p className="break-all text-xs text-slate-600">Membership reference: <span className="font-mono">{organization.viewerMembershipId}</span>. Share this reference with an organizer if your profile is private.</p>}
    {message && <p role="status" className="text-sm text-emerald-900">{message}</p>}{error && !confirmation && <p role="alert" className="text-sm text-rose-800">{error}</p>}
    <Dialog open={Boolean(confirmation)} onClose={() => { if (!pending) setConfirmation(null); }} title={confirmation === 'LEAVE' ? 'Leave organization' : 'Withdraw membership request'}><div className="space-y-4 p-6"><h2 className="text-xl font-bold">{confirmation === 'LEAVE' ? 'Leave this organization?' : 'Withdraw your request?'}</h2><p className="text-sm text-slate-600">{confirmation === 'LEAVE' ? 'Your active role and private workspace access will end. Your membership history will remain recorded.' : 'Your pending request will become inactive. You can request again when recruitment is open.'}</p><div className="flex flex-wrap gap-3"><button type="button" disabled={pending} onClick={() => confirmation && change(confirmation)} className={button}>{pending ? 'Saving…' : 'Confirm'}</button><button type="button" disabled={pending} onClick={() => setConfirmation(null)} className={button}>Cancel</button></div>{error && <p role="alert" className="text-sm text-rose-800">{error}</p>}</div></Dialog>
  </section>;
}
