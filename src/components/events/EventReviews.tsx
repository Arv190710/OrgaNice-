'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { eventReviewSchema,type EventReviewPage } from '@/lib/event-management';

const scores = [['rating','Overall rating'],['organizationScore','Organization'],['communicationScore','Communication'],['experienceScore','Experience'],['transparencyScore','Transparency']] as const;
export function EventReviews({eventId,page,nextCursor}:{eventId:string;page:EventReviewPage;nextCursor:string|null}) {
  const router = useRouter();
  const [pending,setPending] = useState(false);
  const [error,setError] = useState('');
  const [message,setMessage] = useState('');
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (pending) return;
    const values = new FormData(event.currentTarget);
    const parsed = eventReviewSchema.safeParse({...Object.fromEntries(scores.map(([key]) => [key,Number(values.get(key))])),comment:values.get('comment')});
    if (!parsed.success) { setError(parsed.error.issues[0]?.message || 'Check your review.'); return; }
    const payload = JSON.stringify(parsed.data);
    if (new TextEncoder().encode(payload).length > 8192) { setError('Please shorten your feedback and try again.'); return; }
    setPending(true); setError(''); setMessage('');
    try {
      const response = await fetch(`/api/events/${eventId}/reviews`,{method:'POST',headers:{'Content-Type':'application/json'},body:payload});
      const result = await response.json();
      if (!response.ok || !result.review?.id) { setError(result.error?.message || 'Your review could not be confirmed. Refresh before trying again.'); return; }
      setMessage('Your participant review was saved.'); router.refresh();
    } catch { setError('The review service is unavailable. Please try again.'); }
    finally { setPending(false); }
  }
  return <section aria-labelledby="event-reviews" className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 sm:p-8">
    <h2 id="event-reviews" className="text-lg font-semibold text-slate-900">Participant reviews</h2>
    <p className="text-sm text-slate-600">{page.reviewCount ? `${page.reviewCount} reviews · ${page.averageRating?.toFixed(1)} / 5 average` : 'No reviews yet. Completed participants can share their experience.'} Reviews reflect participants’ experiences and are not financial audits.</p>
    {page.reviews.map(review => <article key={review.id} className="space-y-2 rounded-xl border border-slate-200 p-4"><h3 className="text-sm font-semibold text-slate-900">{review.isOwn?'Your review':'Participant review'} · {review.rating} / 5</h3>{review.isVerifiedParticipant && <p className="text-xs font-medium text-emerald-800">Completed participation confirmed</p>}<p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">{review.comment}</p><time dateTime={review.createdAt} className="block text-xs text-slate-500">{new Date(review.createdAt).toLocaleDateString('en-GB',{timeZone:'Asia/Jakarta'})}</time></article>)}
    {nextCursor && <Link href={`/events/${eventId}?reviews=${encodeURIComponent(nextCursor)}#event-reviews`} className="inline-flex min-h-11 items-center font-semibold text-emerald-800 underline">Older reviews</Link>}
    {page.hasReviewed ? <p className="text-sm text-emerald-800">You have reviewed this event.</p> : page.canReview ? <form onSubmit={submit} aria-busy={pending} aria-label="Write a participant review" className="space-y-4 border-t border-slate-200 pt-5"><div className="grid gap-3 sm:grid-cols-2">{scores.map(([key,label]) => <label key={key} className="text-sm font-medium text-slate-700">{label}<select name={key} defaultValue="5" className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2">{[5,4,3,2,1].map(value => <option key={value} value={value}>{value} / 5</option>)}</select></label>)}</div><label className="block text-sm font-medium text-slate-700">Your feedback<textarea name="comment" required maxLength={3000} rows={4} className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"/></label><button type="submit" disabled={pending} className="min-h-11 rounded-full bg-emerald-950 px-5 py-2 text-sm font-semibold text-white disabled:opacity-50">{pending?'Saving review…':'Submit participant review'}</button></form> : <p className="text-sm text-slate-600">Reviews open after an organizer confirms your completed participation.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}<p role="status" className="text-sm text-emerald-800">{message}</p>
  </section>;
}
