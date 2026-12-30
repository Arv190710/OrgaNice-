'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { hasEventStarted,type AttendanceRow } from '@/lib/event-management';
import { useCurrentTime } from '@/components/layout/Clock';
import { LocalizedDateTime, LocalizedParticipationRole, LocalizedParticipationStatus } from '@/components/ui/LocalizedLabels';

export function AttendanceList({ eventId,rows,eventDate,eventTime,cancelled=false }: { eventId: string; rows: AttendanceRow[]; eventDate:string;eventTime:string;cancelled?:boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const now = useCurrentTime();
  const started = hasEventStarted(eventDate,eventTime,now);
  const [pending,setPending] = useState<string | null>(null);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  async function confirm(row: AttendanceRow) {
    if (pending) return;
    setPending(row.id); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}/attendance`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({registrationId:row.id})});
      const result = await response.json();
      if (!response.ok || result.registration?.status !== 'COMPLETED') { setError(result.error?.message || t('eventsFlow.attendanceError')); return; }
      setMessage(t('eventsFlow.attendanceConfirmed')); router.refresh();
    } catch { setError(t('eventsFlow.attendanceServiceDown')); }
    finally { setPending(null); }
  }
  return <section aria-labelledby="attendance-heading" className="space-y-4">
    <div><h2 id="attendance-heading" className="text-lg font-semibold text-slate-900">{t('eventsFlow.attendanceHeading')}</h2><p className="mt-2 text-sm text-slate-600">{t('eventsFlow.attendanceDesc')}</p></div>
    {cancelled?<p className="text-sm text-amber-950">{t('eventsFlow.attendanceCancelledNote')}</p>:!started && <p className="text-sm text-slate-600">{t('eventsFlow.attendanceNotOpenYet',{date:eventDate,time:eventTime})}</p>}
    {rows.length ? <ul className="space-y-3" aria-label={t('eventsFlow.eventRegistrationsAria')}>{rows.map(row => <li key={row.id} className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4">
      <div className="min-w-0"><h3 className="break-words font-semibold text-slate-900">{row.participant_name}</h3><p className="mt-1 text-sm text-slate-600">{locale==='en' ? <>{row.role.replaceAll('_',' ')} · {row.status}</> : <><LocalizedParticipationRole role={row.role} /> · <LocalizedParticipationStatus status={row.status} /></>}</p><p className="mt-1 break-all text-xs text-slate-500">{t('eventsFlow.registrationNumber',{id:row.id})}</p></div>
      {!cancelled&&['UPCOMING','ONGOING'].includes(row.status) && <button type="button" disabled={Boolean(pending)||!started} onClick={() => confirm(row)} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50">{pending === row.id ? t('eventsFlow.confirming') : t('eventsFlow.confirmAttendance')}</button>}
      {row.completed_at && <p className="text-sm text-slate-600">{t('eventsFlow.confirmedAt')} <LocalizedDateTime value={row.completed_at} /></p>}
    </li>)}</ul> : <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">{t('eventsFlow.noRegistrations')}</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}<p role="status" className="text-sm text-emerald-800">{message}</p>
  </section>;
}
