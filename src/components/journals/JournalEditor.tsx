'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useI18n } from '@/lib/i18n';
import { journalDocumentSchema,journalRecapOutline,type JournalDocument,type VisibleJournal } from '@/lib/journals';
import type { VisibleEvent } from '@/lib/events';
import { JournalArticle } from './JournalArticle';
import { JournalSectionsEditor } from './JournalSectionsEditor';

const input='mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const secondary='min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-emerald-900 disabled:opacity-50';

export function JournalEditor({event,journal}:{event:VisibleEvent;journal:VisibleJournal|null}) {
  const {t}=useI18n();
  const router=useRouter();
  const [document,setDocument]=useState<JournalDocument>(() => journal ? {
    title:journal.title,summary:journal.summary,content:journal.content,coverUrl:journal.coverUrl,
    galleryUrls:journal.galleryUrls,metrics:journal.metrics,milestones:journal.milestones,sponsors:journal.sponsors,
    lessonsLearned:journal.lessonsLearned,status:journal.status,
  } : {title:`${event.title} ${t('eventsFlow.retrospective').toLowerCase()}`.slice(0,150),summary:'',content:'',coverUrl:'',galleryUrls:[],metrics:[],milestones:[],sponsors:[],lessonsLearned:[],status:'DRAFT'});
  const [journalId,setJournalId]=useState(journal?.id);
  const [revision,setRevision]=useState(journal?.revision || 0);
  const [preview,setPreview]=useState(false);
  const [outline,setOutline]=useState('');
  const [aiDraft,setAiDraft]=useState('');
  const [aiPending,setAiPending]=useState(false);
  const [pending,setPending]=useState(false);
  const [error,setError]=useState('');
  const [message,setMessage]=useState('');
  async function generateAiRecap(){
    if(aiPending)return;
    setAiPending(true);setError('');setMessage('');
    try{
      const response=await fetch(`/api/events/${event.id}/journal/recap`,{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({title:document.title,summary:document.summary,content:document.content,metrics:document.metrics,lessonsLearned:document.lessonsLearned}),
      });
      const result=await response.json();
      if(!response.ok || !result.recap){setError(result.error?.message || 'Gemini AI recap is unavailable right now. Use Build recap outline below.');return;}
      setAiDraft(result.recap);
      setMessage(`AI recap drafted with ${result.modelName}. Review carefully before adding to your narrative.`);
    }catch{setError('AI recap service is unavailable right now.');}
    finally{setAiPending(false);}
  }
  async function save(formEvent: React.FormEvent<HTMLFormElement>) {
    formEvent.preventDefault(); if(pending)return;
    const submitter=(formEvent.nativeEvent as SubmitEvent).submitter as HTMLButtonElement|null;
    const status=submitter?.value || document.status;
    const parsed=journalDocumentSchema.safeParse({...document,status});
    if(!parsed.success){setError(parsed.error.issues[0]?.message || t('journalFlow.checkJournalErr'));return;}
    const payload=JSON.stringify({journalId,expectedRevision:revision,document:parsed.data});
    if(new TextEncoder().encode(payload).length>65536){setError(t('journalFlow.journalTooLarge'));return;}
    setPending(true);setError('');setMessage('');
    try{
      const response=await fetch(`/api/events/${event.id}/journal`,{method:'POST',headers:{'Content-Type':'application/json'},body:payload});
      const result=await response.json();
      if(!response.ok || !result.journal?.id){setError(result.error?.message || t('journalFlow.journalUnconfirmed'));return;}
      setJournalId(result.journal.id);setRevision(result.journal.revision);setDocument({...parsed.data,status:result.journal.status});
      setMessage(result.journal.status==='PUBLISHED'?t('journalFlow.publishedMsg'):result.journal.status==='ARCHIVED'?t('journalFlow.archivedMsg'):t('journalFlow.draftSavedMsg'));
      router.refresh();
    }catch{setError(t('journalFlow.journalServiceDown'));}
    finally{setPending(false);}
  }
  function downloadDraft(){
    const url=URL.createObjectURL(new Blob([JSON.stringify(document,null,2)],{type:'application/json'}));
    const anchor=window.document.createElement('a');anchor.href=url;anchor.download='organice-journal-draft.json';
    window.document.body.appendChild(anchor);anchor.click();anchor.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
    setMessage(t('journalFlow.draftDownloadedMsg'));
  }
  const previewJournal:VisibleJournal={...document,id:journalId || 'preview',eventId:event.id,eventTitle:event.title,organizationId:event.organization_id,organizationName:event.organization_name,isPublic:event.is_public,organizerVerified:event.organizer_verified,publishedAt:journal?.publishedAt || null,updatedAt:journal?.updatedAt || '',revision,canManage:true};

  return <div className="space-y-5">
    <div className="flex flex-wrap gap-3"><button type="button" disabled={pending} aria-pressed={!preview} onClick={()=>setPreview(false)} className={secondary}>{t('journalFlow.editJournal')}</button><button type="button" disabled={pending} aria-pressed={preview} onClick={()=>setPreview(true)} className={secondary}>{t('journalFlow.previewJournal')}</button><button type="button" onClick={downloadDraft} className={secondary}>{t('journalFlow.downloadDraft')}</button>{journalId && <Link href={`/journals/${journalId}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">{t('journalFlow.viewSavedJournal')}</Link>}</div>
    <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">{event.is_public?t('journalFlow.publicJournalNotice'):t('journalFlow.privateJournalNotice')} {t('journalFlow.draftRetentionNotice')}</p>
    {preview ? <JournalArticle journal={previewJournal} preview/> : <form onSubmit={save} aria-label={t('journalFlow.editJournal')} aria-busy={pending} className="space-y-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
      <fieldset disabled={pending} className="space-y-6">
      <label className="block text-sm font-medium text-slate-700">{t('journalFlow.fieldTitle')}<input required minLength={2} maxLength={150} value={document.title} onChange={e=>setDocument(current=>({...current,title:e.target.value}))} className={input}/></label>
      <label className="block text-sm font-medium text-slate-700">{t('journalFlow.fieldSummary')}<textarea required maxLength={1000} rows={3} value={document.summary} onChange={e=>setDocument(current=>({...current,summary:e.target.value}))} className={input}/></label>
      <label className="block text-sm font-medium text-slate-700">{t('journalFlow.fieldNarrative')}<textarea required maxLength={20000} rows={10} value={document.content} onChange={e=>setDocument(current=>({...current,content:e.target.value}))} className={input}/></label>
      <label className="block text-sm font-medium text-slate-700">{t('journalFlow.fieldCoverUrl')}<input type="url" maxLength={1000} value={document.coverUrl} onChange={e=>setDocument(current=>({...current,coverUrl:e.target.value}))} className={input}/></label>
      <JournalSectionsEditor document={document} setDocument={setDocument}/>
      <section aria-labelledby="recap-assistance" className="space-y-3 rounded-xl bg-slate-50 p-4"><h2 id="recap-assistance" className="font-semibold text-slate-900">Recap outline &amp; AI draft</h2><p className="text-sm text-slate-600">Build a local template outline from your metrics and lessons, or generate an AI recap draft with Gemini when configured.</p><div className="flex flex-wrap gap-2"><button type="button" className={secondary} onClick={()=>setOutline(journalRecapOutline(document))}>Build recap outline</button><button type="button" disabled={aiPending} className={secondary} onClick={()=>void generateAiRecap()}>{aiPending?'Drafting with Gemini…':'Draft recap with Gemini AI'}</button></div>{outline && <><label className="block text-sm font-medium text-slate-700">Local recap outline<textarea readOnly rows={6} value={outline} className={input}/></label><button type="button" className={secondary} onClick={()=>{if(document.content.length+outline.length+2>20000){setError('The outline would exceed the narrative limit. Shorten the text first.');return;}setDocument(current=>({...current,content:`${current.content}\n\n${outline}`.trim()}));setMessage('Outline added to your unsaved narrative.');}}>Add outline to narrative</button></>}{aiDraft && <><label className="block text-sm font-medium text-slate-700">Gemini AI recap draft<textarea readOnly rows={6} value={aiDraft} className={input}/></label><button type="button" className={secondary} onClick={()=>{if(document.content.length+aiDraft.length+2>20000){setError('The AI draft would exceed the narrative limit. Shorten the text first.');return;}setDocument(current=>({...current,content:`${current.content}\n\n${aiDraft}`.trim()}));setMessage('AI recap draft added to your unsaved narrative.');}}>Add AI draft to narrative</button></>}</section>
      <section aria-labelledby="recap-assistance" className="space-y-3 rounded-xl bg-slate-50 p-4"><h2 id="recap-assistance" className="font-semibold text-slate-900">{t('journalFlow.recapOutlineHeading')}</h2><p className="text-sm text-slate-600">{t('journalFlow.recapOutlineDesc')}</p><button type="button" className={secondary} onClick={()=>setOutline(journalRecapOutline(document))}>{t('journalFlow.buildOutlineBtn')}</button>{outline && <><label className="block text-sm font-medium text-slate-700">{t('journalFlow.localOutlineLabel')}<textarea readOnly rows={6} value={outline} className={input}/></label><button type="button" className={secondary} onClick={()=>{if(document.content.length+outline.length+2>20000){setError(t('journalFlow.outlineTooLong'));return;}setDocument(current=>({...current,content:`${current.content}\n\n${outline}`.trim()}));setMessage(t('journalFlow.outlineAddedMsg'));}}>{t('journalFlow.addOutlineBtn')}</button></>}</section>
      <div className="flex flex-wrap gap-3">
        <button type="submit" value={document.status==='PUBLISHED'?'PUBLISHED':'DRAFT'} disabled={pending} className={secondary}>{pending?t('journalFlow.saving'):document.status==='PUBLISHED'?t('journalFlow.publishChanges'):t('journalFlow.saveDraft')}</button>
        {document.status==='PUBLISHED'?<button type="submit" value="DRAFT" disabled={pending} className={secondary}>{t('journalFlow.unpublishToDraft')}</button>:<button type="submit" value="PUBLISHED" disabled={pending} className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{t('journalFlow.publishJournal')}</button>}
        {journalId && <button type="submit" value="ARCHIVED" disabled={pending} className={secondary}>{t('journalFlow.archiveJournal')}</button>}
      </div>
      </fieldset>
    </form>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}<p role="status" className="text-sm text-emerald-800">{message}</p>
  </div>;
}
