'use client';
import {useCallback,useState,useSyncExternalStore,useTransition} from 'react';
import {useRouter} from 'next/navigation';
import {z} from 'zod';
import {communitySaveSchema,type CommunityPost} from '@/lib/community';
import type {AccountOrganization} from '@/lib/organizations';
import type {VisibleEvent} from '@/lib/events';

const draftSchema=z.object({content:z.string().max(6000),audience:z.enum(['CAMPUS','CONNECTIONS','MEMBERS']),type:z.enum(['GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP']),organizationId:z.string().max(36),eventId:z.string().max(36),tagText:z.string().max(2000),mediaText:z.string().max(4500),baseRevision:z.number().int().min(0),requestId:z.uuid().nullable()}).strict();
type Draft=z.infer<typeof draftSchema>;
const memory=new Map<string,string>(),changed='organice-live-post-draft';
const control='mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base text-slate-900';
const button='min-h-11 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold disabled:opacity-50';
export function CommunityComposer({viewerId,organizations,events,post}:{viewerId:string;organizations:AccountOrganization[];events:VisibleEvent[];post?:CommunityPost}) {
  const router=useRouter(),[saving,setSaving]=useState(false),[refreshing,startTransition]=useTransition(),[error,setError]=useState(''),[conflict,setConflict]=useState(false);
  const key=`organice-live-draft:${viewerId}:post:${post?.id||'new'}`;
  const fallback=JSON.stringify({content:post?.content||'',audience:post?.audience||'CAMPUS',type:post?.type||'GENERAL',organizationId:post?.organizationId||'',eventId:post?.event?.id||'',tagText:post?.tags.join(', ')||'',mediaText:post?.mediaUrls.join('\n')||'',baseRevision:post?.revision||0,requestId:null});
  const subscribe=useCallback((listener:()=>void)=>{const storage=(event:StorageEvent)=>{if(event.key===key){memory.delete(key);listener();}};window.addEventListener('storage',storage);window.addEventListener(changed,listener);return()=>{window.removeEventListener('storage',storage);window.removeEventListener(changed,listener);};},[key]);
  const snapshot=useSyncExternalStore(subscribe,()=>{try{return memory.get(key)??localStorage.getItem(key)??fallback;}catch{return memory.get(key)??fallback;}},()=>fallback);
  let parsed:ReturnType<typeof draftSchema.safeParse>;
  try{parsed=draftSchema.safeParse(JSON.parse(snapshot));}catch{parsed=draftSchema.safeParse(null);}
  const draft:Draft=parsed.success?parsed.data:JSON.parse(fallback);
  const pending=saving||refreshing,stale=Boolean(post&&draft.baseRevision!==post.revision)||conflict;
  function write(next:Draft) {const value=JSON.stringify(next);memory.set(key,value);try{localStorage.setItem(key,value);}catch{/* Memory drafts remain downloadable. */}window.dispatchEvent(new Event(changed));}
  function update<K extends keyof Draft>(field:K,value:Draft[K]) {write({...draft,[field]:value,requestId:null});setError('');}
  function clear() {memory.delete(key);try{localStorage.removeItem(key);}catch{/* Preserve server fallback. */}window.dispatchEvent(new Event(changed));}
  function download() {const url=URL.createObjectURL(new Blob([snapshot],{type:'application/json'}));const link=document.createElement('a');link.href=url;link.download='organice-post-draft.json';link.click();URL.revokeObjectURL(url);}
  async function publish(event:React.FormEvent) {
    event.preventDefault();if(pending||stale||!parsed.success)return;setError('');const requestId=draft.requestId||crypto.randomUUID();
    const result=communitySaveSchema.safeParse({expectedRevision:draft.baseRevision,requestId,document:{content:draft.content,audience:draft.audience,type:draft.type,organizationId:draft.organizationId||null,eventId:draft.eventId||null,tags:draft.tagText.split(',').map(value=>value.trim()).filter(Boolean),mediaUrls:draft.mediaText.split('\n').map(value=>value.trim()).filter(Boolean)}});
    if(!result.success){setError(result.error.issues[0]?.message||'Check your post.');return;}
    const payload=JSON.stringify(result.data);if(new TextEncoder().encode(payload).byteLength>16384){setError('This post is too large. Shorten the text or image addresses.');return;}
    write({...draft,requestId});setSaving(true);
    try{const response=await fetch(post?`/api/posts/${post.id}`:'/api/posts',{method:post?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:payload});const data=await response.json();
      if(!response.ok){if(data.error?.code==='STALE_POST')setConflict(true);setError(data.error?.message||'The post could not be published.');return;}
      if(!data.post?.id){setError('Publication could not be confirmed. Check your feed before retrying.');return;}
      clear();startTransition(()=>{router.push(`/posts/${data.post.id}`);router.refresh();});
    }catch{setError('Publication could not be confirmed. Your draft is retained; check your feed before retrying.');}finally{setSaving(false);}
  }
  return <section id="compose" aria-labelledby="community-composer-heading" className="scroll-mt-24 space-y-4 rounded-xl border border-slate-200 bg-white p-5"><h2 id="community-composer-heading" className="text-xl font-semibold">{post?'Edit your post':'Share a campus update'}</h2><p className="text-sm text-slate-600">Draft text stays in this browser for this account. Published posts are saved to your live workspace.</p>
    {(!parsed.success||stale)&&<p role="alert" className="text-sm text-amber-950">{stale?'This draft is based on an older revision. Download it before reloading the saved post.':'The saved browser draft is unreadable. Download it before clearing it.'}</p>}
    <form onSubmit={publish} aria-label={post?'Edit community post':'Publish community post'} aria-busy={pending} className="space-y-4"><fieldset disabled={pending||stale||!parsed.success} className="space-y-4 disabled:opacity-60">
      <label className="block text-sm font-medium">Publish as<select value={draft.organizationId} disabled={Boolean(post)} onChange={event=>update('organizationId',event.target.value)} className={control}><option value="">Your personal profile</option>{organizations.map(org=><option key={org.id} value={org.id}>{org.name}</option>)}</select></label>
      <div className="grid gap-4 sm:grid-cols-2"><label className="block text-sm font-medium">Audience<select value={draft.audience} onChange={event=>update('audience',event.target.value as Draft['audience'])} className={control}><option value="CAMPUS">Campus</option><option value="CONNECTIONS">Approved connections</option>{draft.organizationId&&<option value="MEMBERS">Organization members</option>}</select></label><label className="block text-sm font-medium">Post type<select value={draft.type} onChange={event=>update('type',event.target.value as Draft['type'])} className={control}>{['GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP'].map(type=><option key={type} value={type}>{type.replaceAll('_',' ')}</option>)}</select></label></div>
      <p className="text-sm text-slate-600">Private organizations stay restricted even with Campus selected. Connections require recipient approval.</p>
      <label htmlFor="community-post-content" className="block text-sm font-medium">Your update</label><textarea id="community-post-content" value={draft.content} onChange={event=>update('content',event.target.value)} required maxLength={6000} rows={5} className={control}/>
      <label className="block text-sm font-medium">Topic tags, separated by commas<input value={draft.tagText} onChange={event=>update('tagText',event.target.value)} maxLength={1000} placeholder="robotics, campus-life" className={control}/></label>
      <label className="block text-sm font-medium">Linked event ID (optional)<input value={draft.eventId} list="community-event-options" onChange={event=>update('eventId',event.target.value)} maxLength={36} className={control}/></label><datalist id="community-event-options">{events.map(event=><option key={event.id} value={event.id}>{event.title}</option>)}</datalist>
      <p className="text-sm text-slate-600">Choose a recent visible event or paste its ID. Hidden event details are not shared with readers who lack access.</p>{post?.hasEvent&&!post.event&&<p className="text-sm text-amber-950">The original event is unavailable. Saving clears that link.</p>}
      <details><summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-slate-700">Attach public images</summary><label htmlFor="community-post-media" className="block text-sm font-medium">Image URLs (one per line, up to four)</label><textarea id="community-post-media" value={draft.mediaText} onChange={event=>update('mediaText',event.target.value)} rows={3} maxLength={4500} className={control}/><p className="mt-2 text-sm text-slate-600">Use public HTTP/HTTPS images you can share. Direct cloud uploads are not connected yet.</p></details>
      <button type="submit" className={`${button} bg-emerald-950 text-white`}>{pending?'Saving post…':post?'Save post changes':'Publish post'}</button>
    </fieldset></form>
    <div className="flex flex-wrap gap-3"><button type="button" onClick={download} className={button}>Download post draft</button>{(!parsed.success||stale)&&<button type="button" onClick={()=>{clear();window.location.reload();}} className={button}>Clear draft and reload</button>}</div>
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
