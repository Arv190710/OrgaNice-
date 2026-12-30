'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, QrCode } from 'lucide-react';
import { useCurrentTime } from '@/components/layout/Clock';
import { hasEventStarted } from '@/lib/event-management';
import { publicEventRoleLabels, type VisibleEvent, type PublicEventRole } from '@/lib/events';
import { QrCodeSvg } from '@/components/ui/QrCodeSvg';

export function EventRegistration({
  event,
  signedIn,
  registrationReference,
  initialCheckinCode = '',
}: {
  event: VisibleEvent;
  signedIn: boolean;
  registrationReference: string | null;
  initialCheckinCode?: string;
}) {
  const router = useRouter();
  const now = useCurrentTime();
  const [role, setRole] = useState<PublicEventRole>(
    event.registration_roles[0] || 'PARTICIPANT'
  );
  const [checkinCode, setCheckinCode] = useState(
    initialCheckinCode.toUpperCase().slice(0, 6)
  );
  const [checkinPending, setCheckinPending] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const registered = Boolean(
    event.viewer_status && !['WITHDRAWN', 'CANCELLED'].includes(event.viewer_status)
  );
  const closed = Date.parse(event.registration_deadline) <= now;
  const full = event.registered_count >= event.max_participants;
  const started = hasEventStarted(event.event_date, event.event_time, now);

  async function changeRegistration(withdraw = false) {
    if (pending) return;
    setPending(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/events/${event.id}/registrations`, {
        method: withdraw ? 'DELETE' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        ...(withdraw ? {} : { body: JSON.stringify({ role }) }),
      });
      const result = await response.json();
      if (!response.ok) {
        setError(
          result.error?.message ||
            'Your registration could not be saved. Please try again.'
        );
        return;
      }
      if (!result.registration?.id) {
        setError(
          'Your registration could not be confirmed. Refresh this page before trying again.'
        );
        return;
      }
      setMessage(
        withdraw ? 'Your registration was withdrawn.' : 'Your registration is saved.'
      );
      router.refresh();
    } catch {
      setError('The registration service is unavailable. Please try again.');
    } finally {
      setPending(false);
    }
  }

  async function submitCheckin(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault();
    if (checkinPending) return;
    setCheckinPending(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/events/${event.id}/checkin`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: checkinCode.trim().toUpperCase() }),
      });
      const result = await response.json();
      if (!response.ok || result.registration?.status !== 'COMPLETED') {
        setError(
          result.error?.message ||
            'Check-in could not be verified. Check the 6-character code from the organizer.'
        );
        return;
      }
      setMessage('Attendance verified! You can now submit a verified participant review.');
      router.refresh();
    } catch {
      setError('Check-in service is unavailable right now.');
    } finally {
      setCheckinPending(false);
    }
  }

  return (
    <section
      aria-labelledby="event-registration"
      className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4"
    >
      <h2 id="event-registration" className="text-lg font-semibold text-slate-900">
        Registration
      </h2>
      <p className="text-sm text-slate-600">
        {event.registered_count.toLocaleString('id-ID')} of{' '}
        {event.max_participants.toLocaleString('id-ID')} places filled.
      </p>
      <p className="text-sm text-slate-600">
        Closes{' '}
        {new Date(event.registration_deadline).toLocaleString('en-GB', {
          timeZone: 'Asia/Jakarta',
          dateStyle: 'medium',
          timeStyle: 'short',
        })}{' '}
        WIB.
      </p>

      {registered && registrationReference && (
        <div className="flex flex-col gap-4 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 text-sm text-slate-700">
            <p className="font-semibold text-[#0F1F18]">
              Your registration reference:{' '}
              <code className="break-all rounded bg-white px-2 py-0.5 font-mono text-xs border border-[#DFE7E0]">
                {registrationReference}
              </code>
            </p>
            <p className="text-xs text-slate-600">
              Share this reference or QR pass with the organizer when they check your attendance.
            </p>
          </div>
          <div className="shrink-0">
            <QrCodeSvg
              value={registrationReference}
              label={`Registration pass QR for ${registrationReference}`}
              size={104}
            />
          </div>
        </div>
      )}

      {event.fee > 0 && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          Registration reserves a place. Online payment is not connected; contact the organizer for payment instructions. A registration is not a payment confirmation.
        </p>
      )}

      {event.cancelled_at ? (
        <div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950">
          <p>Registration is closed because this event is cancelled.</p>
          {event.viewer_status && (
            <p>
              Your recorded participation: {event.viewer_role?.replaceAll('_', ' ')} ·{' '}
              {event.viewer_status}
            </p>
          )}
        </div>
      ) : registered ? (
        <div className="space-y-4">
          <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald-800">
            {event.viewer_status === 'COMPLETED' && (
              <CheckCircle2 className="size-4" aria-hidden="true" />
            )}
            <span>
              Registered as {event.viewer_role?.replaceAll('_', ' ')} · {event.viewer_status}
            </span>
          </p>

          {['UPCOMING', 'ONGOING'].includes(event.viewer_status || '') && (
            <form
              onSubmit={submitCheckin}
              aria-label="Online attendance self-check-in"
              className="rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] p-4 space-y-3"
            >
              <div className="flex items-center gap-2">
                <QrCode className="size-4 text-[#047857]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#0F1F18]">
                  Verify Attendance Online (Presensi Daring)
                </h3>
              </div>
              <p className="text-xs text-[#475B50]">
                {started
                  ? 'Enter the 6-character check-in code announced by the event organizer to confirm your attendance.'
                  : 'Self-check-in opens once the event starts.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <label htmlFor="self-checkin-code" className="sr-only">
                  6-character check-in code
                </label>
                <input
                  id="self-checkin-code"
                  type="text"
                  maxLength={6}
                  minLength={6}
                  required
                  value={checkinCode}
                  onChange={(e) => setCheckinCode(e.target.value.toUpperCase())}
                  placeholder="e.g. A7K9M2"
                  disabled={!started || checkinPending}
                  className="min-h-11 w-40 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase tracking-widest text-[#0F1F18] disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={!started || checkinPending}
                  className="btn-tactile min-h-11 rounded-lg bg-[#064E3B] px-4 py-2 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
                >
                  {checkinPending ? 'Verifying…' : 'Verify attendance'}
                </button>
              </div>
            </form>
          )}

          {event.viewer_status === 'UPCOMING' && (
            <button
              type="button"
              onClick={() => void changeRegistration(true)}
              disabled={pending}
              className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50"
            >
              {pending ? 'Please wait…' : 'Withdraw registration'}
            </button>
          )}
        </div>
      ) : closed || full ? (
        <p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">
          {closed ? 'Registration has closed.' : 'This event has reached capacity.'}
        </p>
      ) : !signedIn ? (
        <Link
          href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`}
          className="inline-flex min-h-11 items-center rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white"
        >
          Sign in to register
        </Link>
      ) : (
        <div className="space-y-3">
          <label htmlFor="participation-role" className="block text-sm font-medium text-slate-700">
            Participation role
            <select
              id="participation-role"
              value={role}
              onChange={(e) => setRole(e.target.value as PublicEventRole)}
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            >
              {event.registration_roles.map((value) => (
                <option key={value} value={value}>
                  {publicEventRoleLabels[value] || value.replaceAll('_', ' ')}
                </option>
              ))}
            </select>
          </label>
          <p className="text-xs text-slate-600">
            {role === 'COMMITTEE_MEMBER'
              ? 'Committee Member lets you join the organizing team for logistics, program, or partnerships.'
              : null}
          </p>
          <button
            type="button"
            onClick={() => void changeRegistration()}
            disabled={pending}
            className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50"
          >
            {pending ? 'Saving registration…' : 'Register for event'}
          </button>
        </div>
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
import { useI18n } from '@/lib/i18n';
import { useCurrentTime } from '@/components/layout/Clock';
import { type VisibleEvent, type PublicEventRole } from '@/lib/events';

export function EventRegistration({event,signedIn,registrationReference}:{event:VisibleEvent;signedIn:boolean;registrationReference:string|null}){
  const {locale,t}=useI18n();
  const router=useRouter();const now=useCurrentTime();
  const [role,setRole]=useState<PublicEventRole>(event.registration_roles[0]||'PARTICIPANT');
  const [pending,setPending]=useState(false);const [error,setError]=useState('');const [message,setMessage]=useState('');
  const registered=Boolean(event.viewer_status&&!['WITHDRAWN','CANCELLED'].includes(event.viewer_status));
  const closed=Date.parse(event.registration_deadline)<=now;
  const full=event.registered_count>=event.max_participants;
  function formatRole(value?:string|null){
    if(!value)return '';
    if(locale==='en')return value.replaceAll('_',' ');
    const key=`labels.participationRole.${value}`;
    const res=t(key);
    return res===key?value.replaceAll('_',' '):res;
  }
  function formatStatus(value?:string|null){
    if(!value)return '';
    if(locale==='en')return value;
    const key=`labels.participationStatus.${value}`;
    const res=t(key);
    return res===key?value.replaceAll('_',' '):res;
  }
  async function changeRegistration(withdraw=false){
    if(pending)return;setPending(true);setError('');setMessage('');
    try{
      const response=await fetch(`/api/events/${event.id}/registrations`,{method:withdraw?'DELETE':'POST',headers:{'Content-Type':'application/json'},...(withdraw?{}:{body:JSON.stringify({role})})});
      const result=await response.json();
      if(!response.ok){setError(result.error?.message||t('eventsFlow.regSaveFailed'));return;}
      if(!result.registration?.id){setError(t('eventsFlow.regSaveUnconfirmed'));return;}
      setMessage(withdraw?t('eventsFlow.regWithdrawn'):t('eventsFlow.regSaved'));router.refresh();
    }catch{setError(t('eventsFlow.regServiceDown'));}finally{setPending(false);}
  }
  return <section aria-labelledby="event-registration" className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
    <h2 id="event-registration" className="text-lg font-semibold text-slate-900">{t('eventsFlow.registrationHeading')}</h2>
    <p className="text-sm text-slate-600">{t('eventsFlow.placesFilled',{registered:event.registered_count.toLocaleString('id-ID'),max:event.max_participants.toLocaleString('id-ID')})}</p>
    <p className="text-sm text-slate-600">{t('eventsFlow.closesAt')} {new Date(event.registration_deadline).toLocaleString(locale==='id'?'id-ID':'en-GB',{timeZone:'Asia/Jakarta',dateStyle:'medium',timeStyle:'short'})} WIB.</p>
    {registered&&registrationReference&&<div className="space-y-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700"><p>{t('eventsFlow.registrationRefLabel')} <code className="break-all">{registrationReference}</code></p><p className="text-xs text-slate-600">{t('eventsFlow.registrationRefHelp')}</p></div>}
    {event.fee>0&&<p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{t('eventsFlow.paidReserveNote')}</p>}
    {event.cancelled_at?<div className="space-y-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950"><p>{t('eventsFlow.regClosedCancelled')}</p>{event.viewer_status&&<p>{t('eventsFlow.recordedParticipation',{role:formatRole(event.viewer_role),status:formatStatus(event.viewer_status)})}</p>}</div>:registered?<><p className="text-sm font-semibold text-emerald-800">{t('eventsFlow.registeredAs',{role:formatRole(event.viewer_role),status:formatStatus(event.viewer_status)})}</p>{event.viewer_status==='UPCOMING'&&<button type="button" onClick={()=>changeRegistration(true)} disabled={pending} className="min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50">{pending?t('eventsFlow.pleaseWait'):t('eventsFlow.withdrawRegistration')}</button>}</>:closed||full?<p className="rounded-lg bg-slate-100 p-3 text-sm text-slate-700">{closed?t('eventsFlow.regHasClosed'):t('eventsFlow.regAtCapacity')}</p>:!signedIn?<Link href={`/login?next=${encodeURIComponent(`/events/${event.id}`)}`} className="inline-flex min-h-11 items-center rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white">{t('eventsFlow.signInToRegister')}</Link>:<div className="space-y-3"><label htmlFor="participation-role" className="block text-sm font-medium text-slate-700">{t('eventsFlow.participationRoleLabel')}<select id="participation-role" value={role} onChange={e=>setRole(e.target.value as PublicEventRole)} className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm">{event.registration_roles.map(value=><option key={value} value={value}>{(t(`labels.participationRole.${value}`)===`labels.participationRole.${value}`)?value.replaceAll('_',' '):t(`labels.participationRole.${value}`)}</option>)}</select></label><p className="text-xs text-slate-600">{role==='COMMITTEE_MEMBER'?t('eventsFlow.committeeRoleHelp'):null}</p><button type="button" onClick={()=>changeRegistration()} disabled={pending} className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending?t('eventsFlow.savingRegistration'):t('eventsFlow.registerForEvent')}</button></div>}
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}<p role="status" className="text-sm text-emerald-800">{message}</p>
  </section>;
}
