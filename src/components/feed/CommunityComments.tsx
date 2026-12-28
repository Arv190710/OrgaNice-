'use client';
import {useRef,useState,useTransition} from 'react';
import Link from 'next/link';
import {useRouter} from 'next/navigation';
import type {CommunityComment} from '@/lib/community';
import {communityCommentSchema} from '@/lib/community';
import {useI18n} from '@/lib/i18n';

export function CommunityComments({postId,comments,nextCursor,signedIn}:{postId:string;comments:CommunityComment[];nextCursor:string|null;signedIn:boolean}) {
  const {t}=useI18n();
  const router=useRouter(),[pending,setPending]=useState(false),[refreshing,startTransition]=useTransition();
  const [content,setContent]=useState(''),[reply,setReply]=useState<CommunityComment|null>(null),[error,setError]=useState(''),[message,setMessage]=useState('');
  const requestId=useRef<string|null>(null),input=useRef<HTMLTextAreaElement>(null);const busy=pending||refreshing;
  async function submit(event:React.FormEvent) {
    event.preventDefault();if(busy)return;const parsed=communityCommentSchema.safeParse({content,parentId:reply?.parentId||reply?.id||null,requestId:requestId.current||crypto.randomUUID()});
    if(!parsed.success){setError(parsed.error.issues[0]?.message||t('feed.comments.checkError'));return;}requestId.current=parsed.data.requestId;
    await mutate('POST',parsed.data);
  }
  async function mutate(method:string,body:object) {
    setPending(true);setError('');setMessage('');
    try{const response=await fetch(`/api/posts/${postId}/comments`,{method,headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const result=await response.json();
      if(!response.ok){setError(result.error?.message||t('feed.comments.saveError'));return;}
      if(method==='POST'){setContent('');setReply(null);requestId.current=null;}
      setMessage(method==='POST'?t('feed.comments.publishedMessage'):t('feed.comments.removedMessage'));startTransition(()=>router.refresh());
    }catch{setError(t('feed.comments.unavailableError'));}finally{setPending(false);}
  }
  return <section id="comments" aria-labelledby="post-comments-heading" className="scroll-mt-24 space-y-5 rounded-xl border border-slate-200 bg-white p-5"><h2 id="post-comments-heading" className="text-xl font-semibold">{t('feed.comments.heading')}</h2><p className="text-sm text-slate-600">{t('feed.comments.description')}</p>
    {comments.length?<ol className="space-y-4">{comments.map(comment=><li key={comment.id} className={`${comment.parentId?'ml-4 border-l-2 border-slate-200 pl-4':''} min-w-0 space-y-2`}>
      <div className="flex flex-wrap items-center gap-x-3 text-sm">{comment.authorHref?<Link href={comment.authorHref} className="inline-flex min-h-11 items-center break-words font-semibold text-slate-900">{comment.authorName}</Link>:<span className="break-words font-semibold">{comment.authorName}</span>}<time dateTime={comment.createdAt} className="text-slate-600">{new Date(comment.createdAt).toLocaleDateString('en-GB',{timeZone:'Asia/Jakarta'})}</time>{comment.parentId&&<span className="text-slate-600">{t('feed.comments.replyBadge')}</span>}</div>
      <p className="whitespace-pre-wrap break-words text-base text-slate-700">{comment.content}</p><div className="flex flex-wrap gap-3">{signedIn&&!comment.deleted&&<button type="button" disabled={busy} onClick={()=>{setReply(comment);requestId.current=null;input.current?.focus();}} className="min-h-11 text-sm font-semibold text-emerald-800 disabled:opacity-50">{t('feed.comments.replyTo')} {comment.authorName}</button>}{comment.canDelete&&<button type="button" disabled={busy} onClick={()=>void mutate('DELETE',{commentId:comment.id})} className="min-h-11 text-sm font-semibold text-red-800 disabled:opacity-50">{t('feed.comments.removeComment')}</button>}</div>
    </li>)}</ol>:<p className="text-sm text-slate-600">{t('feed.comments.empty')}</p>}
    {nextCursor&&<Link href={`/posts/${postId}?comments=${encodeURIComponent(nextCursor)}#comments`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">{t('feed.comments.nextComments')}</Link>}
    {signedIn?<form onSubmit={submit} aria-label={t('feed.comments.addLabel')} className="space-y-3">{reply&&<div className="flex flex-wrap items-center gap-3 text-sm text-slate-700"><p>{t('feed.comments.replyingTo')} {reply.authorName}</p><button type="button" onClick={()=>{setReply(null);requestId.current=null;}} className="min-h-11 font-semibold underline">{t('feed.comments.cancelReply')}</button></div>}<label htmlFor="comment-text" className="block text-sm font-medium">{t('feed.comments.yourComment')}</label><textarea ref={input} id="comment-text" value={content} onChange={event=>{setContent(event.target.value);requestId.current=null;}} required maxLength={2000} rows={4} disabled={busy} className="w-full rounded-lg border border-slate-300 p-3 text-base disabled:opacity-50"/><button disabled={busy} type="submit" className="min-h-11 rounded-lg bg-emerald-950 px-4 py-2 font-semibold text-white disabled:opacity-50">{busy?t('feed.comments.publishing'):reply?t('feed.comments.publishReply'):t('feed.comments.publishComment')}</button></form>:<Link href={`/login?next=${encodeURIComponent(`/posts/${postId}#comments`)}`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">{t('feed.comments.signInToComment')}</Link>}
    {error&&<p role="alert" className="text-sm text-red-700">{error}</p>}<p role="status" className="text-sm text-emerald-800">{message}</p>
  </section>;
}
