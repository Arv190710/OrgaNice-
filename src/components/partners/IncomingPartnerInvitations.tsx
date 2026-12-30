'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, Clock, Handshake, XCircle } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { IncomingPartnerInvitation } from '@/lib/partners';
import { LocalizedDateTime, LocalizedPartnerRole } from '@/components/ui/LocalizedLabels';

export function IncomingPartnerInvitations({
  organizationName,
  invitations,
}: {
  organizationName: string;
  invitations: IncomingPartnerInvitation[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pendingId, setPendingId] = useState<string | null>(null);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [statusMessage, setStatusMessage] = useState('');

  async function respond(invitationId: string, status: 'CONFIRMED' | 'REJECTED') {
    if (pendingId || refreshing) return;
    setError('');
    setStatusMessage('');

    setPendingId(invitationId);
    try {
      const response = await fetch(`/api/partners/${invitationId}/response`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error?.message || t('partnersFlow.incomingSaveError'));
        return;
      }
      setStatusMessage(
        status === 'CONFIRMED'
          ? t('partnersFlow.incomingConfirmedMsg')
          : t('partnersFlow.incomingDeclinedMsg')
      );
      startTransition(() => router.refresh());
    } catch {
      setError(t('partnersFlow.incomingServiceError'));
    } finally {
      setPendingId(null);
    }
  }

  const pending = invitations.filter((inv) => inv.status === 'UNCONFIRMED');
  const history = invitations.filter((inv) => inv.status !== 'UNCONFIRMED');

  return (
    <section
      aria-labelledby="incoming-partner-invitations-heading"
      className="rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5 sm:p-6 space-y-4"
    >
      <div className="space-y-1">
        <h2
          id="incoming-partner-invitations-heading"
          className="flex items-center gap-2 text-lg font-bold text-[#0C1712]"
        >
          <Handshake className="size-5 shrink-0 text-[#043927]" aria-hidden="true" />
          <span className="min-w-0 [overflow-wrap:anywhere]">
            {t('partnersFlow.incomingHeading', { name: organizationName })}
          </span>
        </h2>
        <p className="text-sm text-[#4B5E54]">
          {t('partnersFlow.incomingDesc')}
        </p>
      </div>

      {statusMessage && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
          {statusMessage}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
          {error}
        </p>
      )}

      {pending.length > 0 ? (
        <ul className="space-y-3">
          {pending.map((invitation) => {
            const isBusy = pendingId === invitation.id || refreshing;
            return (
              <li
                key={invitation.id}
                className="rounded-xl border border-[rgba(4,57,39,0.16)] bg-[#FAFBF8] p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-950">
                      <Clock className="size-3.5" aria-hidden="true" />
                      <span>
                        {t('partnersFlow.incomingAwaiting')} · <LocalizedPartnerRole role={invitation.promoter_type} />
                      </span>
                    </span>
                    <h3 className="text-base font-bold text-[#0C1712]">
                      <Link href={`/events/${invitation.event_id}`} className="hover:underline">
                        {invitation.event_title}
                      </Link>
                    </h3>
                    <p className="text-xs text-[#4B5E54]">
                      {t('partnersFlow.incomingHostedBy', { name: invitation.host_organization_name })} ·{' '}
                      <LocalizedDateTime value={invitation.event_date} /> · {invitation.event_location}
                    </p>
                  </div>
                </div>
                {invitation.notes && (
                  <p className="rounded-lg bg-white border border-[rgba(4,57,39,0.1)] p-3 text-xs text-[#0C1712]">
                    {invitation.notes}
                  </p>
                )}
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void respond(invitation.id, 'CONFIRMED')}
                    className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-[#043927] px-4 py-2 text-xs font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                  >
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                    <span>{pendingId === invitation.id ? t('partnersFlow.incomingSaving') : t('partnersFlow.incomingAccept')}</span>
                  </button>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void respond(invitation.id, 'REJECTED')}
                    className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-[#0C1712] hover:bg-slate-50 disabled:opacity-50"
                  >
                    <XCircle className="size-4 text-rose-700" aria-hidden="true" />
                    <span>{t('partnersFlow.incomingDecline')}</span>
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
          {t('partnersFlow.incomingNoPending')}
        </p>
      )}

      {history.length > 0 && (
        <div className="space-y-2 pt-2 border-t border-[rgba(4,57,39,0.12)]">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[#4B5E54]">
            {t('partnersFlow.incomingRespondedHeading', { count: history.length })}
          </h3>
          <ul className="space-y-2">
            {history.map((invitation) => (
                <li
                  key={invitation.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[rgba(4,57,39,0.1)] bg-[#FAFBF8] px-4 py-3 text-xs"
                >
                  <div className="min-w-0">
                    <Link
                      href={`/events/${invitation.event_id}`}
                      className="font-semibold text-[#0C1712] hover:underline"
                    >
                      {invitation.event_title}
                    </Link>
                    <p className="text-[#4B5E54]">
                      {invitation.host_organization_name} · <LocalizedPartnerRole role={invitation.promoter_type} />
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                      invitation.status === 'CONFIRMED'
                        ? 'bg-emerald-50 text-emerald-900 border border-emerald-200'
                        : 'bg-slate-100 text-slate-700 border border-slate-200'
                    }`}
                  >
                    {invitation.status === 'CONFIRMED'
                      ? t('partnersFlow.managerStatusConfirmed')
                      : t('partnersFlow.managerStatusDeclined')}
                  </span>
                </li>
              ))}
          </ul>
        </div>
      )}
    </section>
  );
}
