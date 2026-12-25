'use client';

import { useState,useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Dialog } from '@/components/ui/Dialog';
import { TagPicker } from '@/components/tags/TagPicker';
import { eventCategories,eventCategoryLabels,publicEventRoleLabels,publicEventRoles,type VisibleEvent } from '@/lib/events';
import { eventChangeSchema,eventEditDocument,type EventEditDocument } from '@/lib/event-management';

const control='mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const label='block text-sm font-medium text-slate-700';
const button='min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50';
function localDeadline(value:string) {
  const date=new Date(value);
  if(!Number.isFinite(date.getTime()))return '';
  return new Date(date.getTime()+7*3600000).toISOString().slice(0,16);
}

export function EventDetailsEditor({event}:{event:VisibleEvent}) {
  const router=useRouter();
  const [document,setDocument]=useState<EventEditDocument>(()=>eventEditDocument(event));
  const [deadline,setDeadline]=useState(()=>localDeadline(event.registration_deadline));
  const [revision,setRevision]=useState(event.revision);
  const [saving,setSaving]=useState(false),[refreshing,startTransition]=useTransition();
  const [error,setError]=useState(''),[message,setMessage]=useState('');
  const [cancelOpen,setCancelOpen]=useState(false),[reason,setReason]=useState(''),[confirmed,setConfirmed]=useState(false);
  const [cancelled,setCancelled]=useState(Boolean(event.cancelled_at));
  const [conflict,setConflict]=useState(false);
  const [tags,setTags]=useState<string[]>(()=>(event.tagDetails?.map(t=>t.name)||event.tags||[]));
  const pending=saving||refreshing;
  function update<K extends keyof EventEditDocument>(key:K,value:EventEditDocument[K]) {setDocument(current=>({...current,[key]:value}));setMessage('');}
  function draft() {
    const date=new Date(`${deadline}:00+07:00`);
    return {...document,registrationDeadline:Number.isFinite(date.getTime())?date.toISOString():''};
  }
  function download() {
    const url=URL.createObjectURL(new Blob([JSON.stringify({eventId:event.id,expectedRevision:revision,document:draft(),cancellationReason:reason},null,2)],{type:'application/json'}));
    const link=window.document.createElement('a');link.href=url;link.download=`organice-event-${event.id}-draft.json`;link.click();URL.revokeObjectURL(url);
  }
  async function save(action:'SAVE'|'CANCEL') {
    if(pending||conflict||cancelled)return;
    const parsed=eventChangeSchema.safeParse(action==='SAVE'?{action,expectedRevision:revision,document:draft()}:{action,expectedRevision:revision,reason});
    if(!parsed.success){setError(parsed.error.issues[0]?.message||'Check the event details.');return;}
    const payload=JSON.stringify(parsed.data);
    if(new TextEncoder().encode(payload).byteLength>16384){setError('These details are too long. Shorten the description or image address.');return;}
    setSaving(true);setError('');setMessage('');
    try {
      const response=await fetch(`/api/events/${event.id}`,{method:'PATCH',headers:{'Content-Type':'application/json'},body:payload});
      const result=await response.json();
      if(!response.ok){if(result.error?.code==='STALE_EVENT')setConflict(true);setError(result.error?.message||'The event could not be saved.');return;}
      if(!result.event?.revision){setError('The change could not be confirmed. Download your draft before reloading.');setConflict(true);return;}
      setRevision(result.event.revision);setCancelled(Boolean(result.event.cancelledAt));
      if(action==='SAVE'){
        await fetch(`/api/events/${event.id}/tags`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({tags})}).catch(()=>null);
      }
      setCancelOpen(false);setMessage(action==='SAVE'?'Event details saved.':'Event cancelled. Active registrations are cancelled; completed and withdrawn records are retained.');
      startTransition(()=>router.refresh());
    }catch{setError('The event service is unavailable. Your draft is still here.');}
    finally{setSaving(false);}
  }
  return <section aria-labelledby="event-details-heading" className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
    <div><h2 id="event-details-heading" className="text-xl font-semibold text-slate-900">Event details</h2><p className="mt-2 text-sm text-slate-600">The event address and organization stay fixed. Registration roles already recorded are retained. Changes appear on the event page; automatic participant notifications are not connected yet.</p></div>
    {cancelled?<p className="rounded-lg bg-amber-50 p-4 text-sm text-amber-950">This event is cancelled and its details are read only. Participation history and journals remain available to their authorized readers.</p>:<form aria-label="Edit event details" aria-busy={pending} onSubmit={e=>{e.preventDefault();void save('SAVE');}} className="space-y-5">
      <fieldset disabled={pending||conflict} className="space-y-5 disabled:opacity-70">
        <label className={label}>Event title<input required minLength={2} maxLength={150} value={document.title} onChange={e=>update('title',e.target.value)} className={control}/></label>
        <label className={label}>Description<textarea required maxLength={6000} rows={6} value={document.description} onChange={e=>update('description',e.target.value)} className={control}/></label>
        <label className={label}>Category<select value={document.category} onChange={e=>update('category',e.target.value as EventEditDocument['category'])} className={control}>{eventCategories.map(value=><option key={value} value={value}>{eventCategoryLabels[value]}</option>)}</select></label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>Event date (WIB)<input type="date" required value={document.date} onChange={e=>update('date',e.target.value)} className={control}/></label>
          <label className={label}>Start time (WIB)<input type="time" required value={document.time} onChange={e=>update('time',e.target.value)} className={control}/></label>
          <label className={label}>Format<select value={document.isOnline?'ONLINE':'OFFLINE'} onChange={e=>update('isOnline',e.target.value==='ONLINE')} className={control}><option value="OFFLINE">In person</option><option value="ONLINE">Online</option></select></label>
          <label className={label}>Location<input required maxLength={300} value={document.location} onChange={e=>update('location',e.target.value)} className={control}/></label>
        </div>
        <label className={label}>Registration deadline (WIB)<input type="datetime-local" required value={deadline} onChange={e=>{setDeadline(e.target.value);setMessage('');}} className={control}/></label>
        <div className="grid gap-5 sm:grid-cols-2">
          <label className={label}>Fee (IDR)<input type="number" required min={0} max={1000000000} step={1} value={document.fee} onChange={e=>update('fee',e.target.valueAsNumber)} className={control}/></label>
          <label className={label}>Capacity<input type="number" required min={1} max={100000} step={1} value={document.maxParticipants} onChange={e=>update('maxParticipants',e.target.valueAsNumber)} className={control}/></label>
        </div>
        <p className="text-sm text-slate-600">Capacity must cover all active registrations. Fees cannot change while anyone is registered. Started or completed participation cannot be rescheduled. Registration reserves a place; online payment and refunds are not connected.</p>
        <fieldset><legend className="text-sm font-medium text-slate-700">Available registration roles</legend><p className="mt-1 text-xs text-slate-600">Select Committee Member if contributors can sign up to help organize this event.</p>{publicEventRoles.map(role=><label key={role} className="flex min-h-11 items-center gap-3 text-sm text-slate-700"><input type="checkbox" className="size-5 accent-emerald-700" checked={document.registrationRoles.includes(role)} onChange={e=>update('registrationRoles',e.target.checked?[...document.registrationRoles,role]:document.registrationRoles.filter(value=>value!==role))}/>{publicEventRoleLabels[role]}</label>)}</fieldset>
        <label className={label}>Poster URL (optional)<input type="url" maxLength={1000} value={document.posterUrl} onChange={e=>update('posterUrl',e.target.value)} className={control}/></label>
        <div className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <TagPicker selectedTags={tags} onChange={setTags} categoryHint={document.category} />
        </div>
        <button type="submit" className={`${button} bg-emerald-950 text-white`}>{pending?'Saving event…':'Save event details'}</button>
      </fieldset>
    </form>}
    <div className="flex flex-wrap gap-3"><button type="button" onClick={download} className={`${button} text-slate-700`}>Download event draft</button>{conflict&&<button type="button" onClick={()=>window.location.reload()} className={`${button} text-slate-700`}>Reload saved event</button>}{!cancelled&&<button type="button" disabled={pending||conflict} onClick={()=>{setConfirmed(false);setCancelOpen(true);setError('');}} className={`${button} text-red-800`}>Cancel event</button>}</div>
    {error&&!cancelOpen&&<p role="alert" className="break-words text-sm text-red-700">{error}</p>}
    <p role="status" className="text-sm text-emerald-800">{message}</p>
    <Dialog open={cancelOpen} onClose={()=>{if(!pending)setCancelOpen(false);}} title="Cancel this event">
      <form className="space-y-4 p-5" onSubmit={e=>{e.preventDefault();if(confirmed)void save('CANCEL');}} aria-busy={pending}>
        <h2 className="break-words text-xl font-semibold text-slate-900">Cancel {event.title}?</h2>
        <p className="text-sm text-slate-600">This closes registration and attendance. Active registrations become cancelled; completed and withdrawn records stay intact. The event remains visible to its existing audience. Cancellation cannot be undone here.</p>
        <label className={label}>Public cancellation reason<textarea required maxLength={500} rows={4} value={reason} onChange={e=>setReason(e.target.value)} disabled={pending||conflict} className={control}/></label>
        <p className="text-sm text-slate-600">Do not include private contact details. Participants must be contacted separately; this does not issue refunds or send notifications.</p>
        <label className="flex min-h-11 items-start gap-3 text-sm text-slate-700"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)} disabled={pending||conflict} className="mt-1 size-5 shrink-0 accent-emerald-700"/>I understand this cancels active registrations.</label>
        {error&&<p role="alert" className="break-words text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap gap-3"><button type="button" disabled={pending} onClick={()=>setCancelOpen(false)} className={button}>Keep event</button><button type="submit" disabled={!confirmed||pending||conflict} className={`${button} bg-red-800 text-white`}>{pending?'Cancelling…':'Confirm cancellation'}</button></div>
      </form>
    </Dialog>
  </section>;
}
