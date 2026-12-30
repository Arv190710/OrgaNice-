'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, QrCode, RefreshCw, Search, Lock, Unlock } from 'lucide-react';
import { hasEventStarted, type AttendanceRow } from '@/lib/event-management';
import { useCurrentTime } from '@/components/layout/Clock';
import { QrCodeSvg } from '@/components/ui/QrCodeSvg';

type CheckinSession = {
  eventId: string;
  checkinCode: string | null;
  isOpen: boolean;
  updatedAt: string | null;
};

export function AttendanceList({
  eventId,
  rows: initialRows,
  eventDate,
  eventTime,
  cancelled = false,
}: {
  eventId: string;
  rows: AttendanceRow[];
  eventDate: string;
  eventTime: string;
  cancelled?: boolean;
}) {
import { useI18n } from '@/lib/i18n';
import { hasEventStarted,type AttendanceRow } from '@/lib/event-management';
import { useCurrentTime } from '@/components/layout/Clock';
import { LocalizedDateTime, LocalizedParticipationRole, LocalizedParticipationStatus } from '@/components/ui/LocalizedLabels';

export function AttendanceList({ eventId,rows,eventDate,eventTime,cancelled=false }: { eventId: string; rows: AttendanceRow[]; eventDate:string;eventTime:string;cancelled?:boolean }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const now = useCurrentTime();
  const started = hasEventStarted(eventDate, eventTime, now);

  const [searchResults, setSearchResults] = useState<AttendanceRow[] | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [searching, setSearching] = useState(false);

  const [checkinSession, setCheckinSession] = useState<CheckinSession | null>(null);
  const [loadingCheckin, setLoadingCheckin] = useState(false);
  const [originUrl, setOriginUrl] = useState('');

  const [pending, setPending] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const rows = searchResults ?? initialRows;

  useEffect(() => {
    let ignore = false;
    fetch(`/api/events/${eventId}/checkin`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!ignore) {
          setOriginUrl(window.location.origin);
          if (data?.session) {
            setCheckinSession(data.session);
          }
        }
      })
      .catch(() => null);
    return () => {
      ignore = true;
    };
  }, [eventId]);

  async function confirm(row: AttendanceRow) {
    if (pending) return;
    setPending(row.id);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}/attendance`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ registrationId: row.id }),
      });
      const result = await response.json();
      if (!response.ok || result.registration?.status !== 'COMPLETED') {
        setError(
          result.error?.message ||
            'Attendance could not be confirmed. Refresh and try again.'
        );
        return;
      }
      setSearchResults((curr) =>
        curr
          ? curr.map((item) =>
              item.id === row.id
                ? {
                    ...item,
                    status: 'COMPLETED',
                    completed_at: result.registration.completedAt || new Date().toISOString(),
                  }
                : item
            )
          : null
      );
      setMessage('Attendance confirmed. The participant can now submit a review.');
      router.refresh();
    } catch {
      setError('The attendance service is unavailable. Please try again.');
    } finally {
      setPending(null);
    }
  }

  async function handleSearch(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searching) return;
    setSearching(true);
    setError('');
    try {
      const response = await fetch(
        `/api/events/${eventId}/attendance?q=${encodeURIComponent(searchQuery.trim())}`
      );
      const data = await response.json();
      if (!response.ok) {
        setError(data.error?.message || 'Unable to filter registrations.');
        return;
      }
      setSearchResults(Array.isArray(data.rows) ? data.rows : []);
    } catch {
      setError('Attendance search is unavailable right now.');
    } finally {
      setSearching(false);
    }
  }

  async function updateCheckinSession(open: boolean) {
    if (loadingCheckin || cancelled) return;
    setLoadingCheckin(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}/checkin`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ open }),
      });
      const result = await response.json();
      if (!response.ok || !result.session) {
        setError(result.error?.message || 'Could not update check-in session.');
        return;
      }
      setCheckinSession(result.session);
      setMessage(
        result.session.isOpen
          ? `Online check-in code active: ${result.session.checkinCode}`
          : 'Online self-check-in closed.'
      );
    } catch {
      setError('Check-in service is unavailable right now.');
    } finally {
      setLoadingCheckin(false);
    }
  }

  async function copyCheckinLink() {
    if (!checkinSession?.checkinCode) return;
    const base = originUrl || window.location.origin;
    const url = `${base}/events/${eventId}?checkin=${checkinSession.checkinCode}`;
    try {
      await navigator.clipboard.writeText(url);
      setMessage('Check-in QR link copied.');
    } catch {
      setMessage(`Share this link: ${url}`);
    }
  }

  const checkinQrValue =
    checkinSession?.checkinCode
      ? `${originUrl || 'https://organice.app'}/events/${eventId}?checkin=${checkinSession.checkinCode}`
      : '';

  return (
    <section aria-labelledby="attendance-heading" className="space-y-5">
      <div>
        <h2 id="attendance-heading" className="text-lg font-semibold text-slate-900">
          Attendance
        </h2>
        <p className="mt-2 text-sm text-slate-600">
          Confirm only people whose participation you have checked. Completion is available after the event starts and records your account and confirmation time.
        </p>
      </div>

      {!cancelled && (
        <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="inline-flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                <QrCode className="size-4 text-[#047857]" aria-hidden="true" />
                <span>Online Check-In Code &amp; QR (Presensi Daring)</span>
              </h3>
              <p className="text-xs text-[#475B50]">
                Generate a 6-character code or QR link so registered participants can verify their attendance once the event starts.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={loadingCheckin}
                onClick={() => void updateCheckinSession(true)}
                className="btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
              >
                <RefreshCw className="size-3.5" aria-hidden="true" />
                <span>
                  {checkinSession?.checkinCode
                    ? checkinSession.isOpen
                      ? 'Rotate check-in code'
                      : 'Reopen & rotate code'
                    : 'Generate check-in code'}
                </span>
              </button>
              {checkinSession?.isOpen && (
                <button
                  type="button"
                  disabled={loadingCheckin}
                  onClick={() => void updateCheckinSession(false)}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-xs font-semibold text-[#0F1F18] hover:bg-[#EEF5F0] disabled:opacity-50"
                >
                  <Lock className="size-3.5" aria-hidden="true" />
                  <span>Close check-in</span>
                </button>
              )}
            </div>
          </div>

          {checkinSession?.checkinCode && (
            <div className="flex flex-col gap-4 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#475B50]">
                    Active Code:
                  </span>
                  <code className="rounded-lg border border-[#CFE0D4] bg-white px-3 py-1 font-mono text-lg font-bold tracking-widest text-[#064E3B]">
                    {checkinSession.checkinCode}
                  </code>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      checkinSession.isOpen
                        ? 'bg-[#EEF5F0] text-[#064E3B]'
                        : 'bg-amber-100 text-amber-950'
                    }`}
                  >
                    {checkinSession.isOpen ? (
                      <>
                        <Unlock className="size-3" aria-hidden="true" />
                        <span>Open</span>
                      </>
                    ) : (
                      <>
                        <Lock className="size-3" aria-hidden="true" />
                        <span>Closed</span>
                      </>
                    )}
                  </span>
                </div>
                <p className="text-xs text-[#475B50]">
                  Participants enter this code on the event page or scan the QR code to mark attendance.
                </p>
                <button
                  type="button"
                  onClick={() => void copyCheckinLink()}
                  className="inline-flex min-h-10 items-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                >
                  Copy check-in link
                </button>
              </div>
              {checkinSession.isOpen && checkinQrValue && (
                <div className="shrink-0">
                  <QrCodeSvg
                    value={checkinQrValue}
                    label={`QR code for event check-in code ${checkinSession.checkinCode}`}
                    size={136}
                  />
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {cancelled ? (
        <p className="text-sm text-amber-950">
          This event is cancelled. Attendance confirmation is closed.
        </p>
      ) : (
        !started && (
          <p className="text-sm text-slate-600">
            Confirmation is not open yet. The event is scheduled for {eventDate} · {eventTime} WIB. Schedules without an exact time open the following day.
          </p>
        )
      )}

      <form
        onSubmit={handleSearch}
        aria-label="Search attendance registrations"
        className="flex flex-wrap items-center gap-2"
      >
        <div className="flex min-h-11 flex-1 min-w-[220px] items-center gap-2 rounded-xl border border-[#DFE7E0] bg-white px-3">
          <Search className="size-4 shrink-0 text-[#475B50]" aria-hidden="true" />
          <label htmlFor="attendance-reference-search" className="sr-only">
            Search registration reference or participant name
          </label>
          <input
            id="attendance-reference-search"
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by participant name or registration reference ID..."
            maxLength={120}
            className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] focus:outline-none"
          />
        </div>
        <button
          type="submit"
          disabled={searching}
          className="min-h-11 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#064E3B] hover:bg-[#EEF5F0] disabled:opacity-50"
        >
          {searching ? 'Searching…' : 'Find registrant'}
        </button>
        {searchQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSearchResults(null);
            }}
            className="min-h-11 px-2 text-xs font-semibold text-[#064E3B] underline"
          >
            Reset
          </button>
        )}
      </form>

      {rows.length ? (
        <ul className="space-y-3" aria-label="Event registrations">
          {rows.map((row) => (
            <li
              key={row.id}
              className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4"
            >
              <div className="min-w-0">
                <h3 className="break-words font-semibold text-slate-900">
                  {row.participant_name}
                </h3>
                <p className="mt-1 text-sm text-slate-600">
                  {row.role.replaceAll('_', ' ')} · {row.status}
                </p>
                <p className="mt-1 break-all text-xs text-slate-500">
                  Registration {row.id}
                </p>
              </div>
              {!cancelled && ['UPCOMING', 'ONGOING'].includes(row.status) && (
                <button
                  type="button"
                  disabled={Boolean(pending) || !started}
                  onClick={() => void confirm(row)}
                  className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50"
                >
                  {pending === row.id ? 'Confirming…' : 'Confirm attendance'}
                </button>
              )}
              {row.completed_at && (
                <p className="inline-flex items-center gap-1.5 text-sm font-medium text-[#064E3B]">
                  <CheckCircle2 className="size-4" aria-hidden="true" />
                  <span>
                    Confirmed{' '}
                    {new Date(row.completed_at).toLocaleString('en-GB', {
                      timeZone: 'Asia/Jakarta',
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}{' '}
                    WIB
                  </span>
                </p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-slate-200 bg-white p-5 text-sm text-slate-600">
          No registrations match this filter. Share the event with eligible participants to open attendance.
        </p>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <p role="status" className="text-sm text-emerald-800">
        {message}
      </p>
    </section>
  );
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
