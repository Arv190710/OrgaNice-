'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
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
