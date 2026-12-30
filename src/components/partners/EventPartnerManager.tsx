'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Handshake, Plus, XCircle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { LocalizedPartnerRole } from '@/components/ui/LocalizedLabels';
import {
  PROMOTER_TYPES,
  partnerInvitationSchema,
  type ManagedEventPartner,
  type PartnerRoleType,
} from '@/lib/partners';

export interface PartnerOrganizationOption {
  id: string;
  name: string;
  category: string;
  logo?: string | null;
}

const fieldClass =
  'mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-[#0C1712]';

export function EventPartnerManager({
  eventId,
  hostOrganizationId,
  invitations,
  organizations,
  disabled = false,
}: {
  eventId: string;
  hostOrganizationId: string;
  invitations: ManagedEventPartner[];
  organizations: PartnerOrganizationOption[];
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const router = useRouter();

  const selectableOrgs = organizations.filter((org) => org.id !== hostOrganizationId);
  const [selectedOrgId, setSelectedOrgId] = useState('');
  const [partnerName, setPartnerName] = useState('');
  const [partnerType, setPartnerType] = useState<PartnerRoleType>('EVENT_PROMOTER');
  const [contactEmail, setContactEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [pending, setPending] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const busy = pending || refreshing;

  async function handleInvite(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || disabled) return;
    setError('');
    setMessage('');

    const matchedOrg = selectableOrgs.find((org) => org.id === selectedOrgId);
    const resolvedName = partnerName.trim() || matchedOrg?.name || '';

    const parsed = partnerInvitationSchema.safeParse({
      organizationId: selectedOrgId || null,
      partnerName: resolvedName,
      partnerType,
      contactEmail: contactEmail.trim(),
      notes: notes.trim(),
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message || t('partnersFlow.managerInviteError'));
      return;
    }

    setPending(true);
    try {
      const response = await fetch(`/api/events/${eventId}/partners`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed.data),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message || t('partnersFlow.managerInviteError'));
        return;
      }
      setSelectedOrgId('');
      setPartnerName('');
      setContactEmail('');
      setNotes('');
      setMessage(t('partnersFlow.managerInviteSuccess'));
      startTransition(() => router.refresh());
    } catch {
      setError(t('partnersFlow.managerServiceError'));
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      aria-labelledby="manage-event-partners-heading"
      className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 sm:p-8 space-y-6"
    >
      <div className="space-y-1">
        <h2
          id="manage-event-partners-heading"
          className="flex items-center gap-2 text-xl font-semibold text-[#0C1712]"
        >
          <Handshake className="size-5 text-[#043927]" aria-hidden="true" />
          <span>{t('partnersFlow.managerHeading')}</span>
        </h2>
        <p className="text-sm text-[#4B5E54]">
          {t('partnersFlow.managerDesc')}
        </p>
      </div>

      {!disabled ? (
        <form onSubmit={handleInvite} aria-busy={busy} className="space-y-4 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 sm:p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-medium text-[#0C1712]">
              {t('partnersFlow.managerRegisteredOrg')}
              <select
                value={selectedOrgId}
                onChange={(e) => {
                  const orgId = e.target.value;
                  setSelectedOrgId(orgId);
                  const chosen = selectableOrgs.find((o) => o.id === orgId);
                  if (chosen && !partnerName.trim()) {
                    setPartnerName(chosen.name);
                  }
                }}
                className={fieldClass}
              >
                <option value="">{t('partnersFlow.managerExternalOption')}</option>
                {selectableOrgs.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.category})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-[#0C1712]">
              {t('partnersFlow.managerPartnerRole')}
              <select
                value={partnerType}
                onChange={(e) => setPartnerType(e.target.value as PartnerRoleType)}
                className={fieldClass}
              >
                {PROMOTER_TYPES.map((type) => (
                  <option key={type} value={type}>
                    {t(`labels.partnerRole.${type}`)}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-medium text-[#0C1712]">
              {t('partnersFlow.managerDisplayName')}
              <input
                type="text"
                maxLength={150}
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder={t('partnersFlow.managerDisplayNamePlaceholder')}
                className={fieldClass}
              />
            </label>

            <label className="block text-sm font-medium text-[#0C1712]">
              {t('partnersFlow.managerContactEmail')}
              <input
                type="email"
                maxLength={160}
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                placeholder="partnerships@partner.id"
                className={fieldClass}
              />
            </label>
          </div>

          <label className="block text-sm font-medium text-[#0C1712]">
            {t('partnersFlow.managerScopeLabel')}
            <textarea
              rows={3}
              maxLength={1000}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={t('partnersFlow.managerScopePlaceholder')}
              className={fieldClass}
            />
          </label>

          {error && (
            <p role="alert" className="text-sm text-rose-800">
              {error}
            </p>
          )}
          {message && (
            <p role="status" className="text-sm text-emerald-900">
              {message}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[#043927] px-5 py-2 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
          >
            <Plus className="size-4" aria-hidden="true" />
            <span>{busy ? t('partnersFlow.managerSendingInvite') : t('partnersFlow.managerInviteBtn')}</span>
          </button>
        </form>
      ) : (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-950">
          {t('partnersFlow.managerClosedCancelled')}
        </p>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-[#0C1712]">
          {t('partnersFlow.managerStatusHeading', { count: invitations.length })}
        </h3>
        {invitations.length > 0 ? (
          <ul className="space-y-3">
            {invitations.map((inv) => (
                <li
                  key={inv.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-bold text-[#0C1712]">
                      {inv.promoter_name}
                    </p>
                    <p className="text-xs text-[#4B5E54]">
                      <LocalizedPartnerRole role={inv.promoter_type} />
                      {inv.contact_email ? ` · ${inv.contact_email}` : ''}
                    </p>
                    {inv.notes && <p className="text-xs text-[#0C1712]">{inv.notes}</p>}
                    {inv.organization_id && (
                      <Link
                        href={`/org/${inv.organization_id}`}
                        className="inline-flex min-h-11 items-center text-xs font-semibold text-[#043927] underline"
                      >
                        {t('partnersFlow.managerViewOrg')}
                      </Link>
                    )}
                  </div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ${
                      inv.status === 'CONFIRMED'
                        ? 'border border-emerald-200 bg-emerald-50 text-emerald-900'
                        : inv.status === 'REJECTED'
                        ? 'border border-rose-200 bg-rose-50 text-rose-900'
                        : 'border border-amber-200 bg-amber-50 text-amber-900'
                    }`}
                  >
                    {inv.status === 'CONFIRMED' ? (
                      <CheckCircle2 className="size-3.5" aria-hidden="true" />
                    ) : inv.status === 'REJECTED' ? (
                      <XCircle className="size-3.5" aria-hidden="true" />
                    ) : (
                      <Clock className="size-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {inv.status === 'CONFIRMED'
                        ? t('partnersFlow.managerStatusConfirmed')
                        : inv.status === 'REJECTED'
                        ? t('partnersFlow.managerStatusDeclined')
                        : t('partnersFlow.managerStatusPending')}
                    </span>
                  </span>
                </li>
              ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
            {t('partnersFlow.managerEmptyInvites')}
          </p>
        )}
      </div>
    </section>
  );
}
