'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { MediaImage } from '@/components/ui/MediaImage';
import { Dialog } from '@/components/ui/Dialog';
import type { CommunityPost } from '@/lib/community';

const button =
  'inline-flex min-h-11 items-center rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50';

export function CommunityPostCard({
  post,
  signedIn,
  detail = false,
}: {
  post: CommunityPost;
  signedIn: boolean;
  detail?: boolean;
}) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [deleting, setDeleting] = useState(false);
  const pending = saving || refreshing;

  async function change(action: 'LIKE' | 'SAVE' | 'SHARE' | 'DELETE') {
    if (pending) return;
    setError('');
    setMessage('');
    setSaving(true);
    try {
      if (action === 'SHARE') {
        try {
          await navigator.clipboard.writeText(`${window.location.origin}/posts/${post.id}`);
        } catch {
          setError(`Copy this post address: ${window.location.origin}/posts/${post.id}`);
          return;
        }
      }
      const response = await fetch(`/api/posts/${post.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          ...(action === 'LIKE'
            ? { enabled: !post.liked }
            : action === 'SAVE'
            ? { enabled: !post.saved }
            : action === 'DELETE'
            ? { expectedRevision: post.revision }
            : {}),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.post?.id) {
        setError(result.error?.message || 'The change could not be confirmed. Refresh before retrying.');
        return;
      }
      setMessage(
        action === 'SHARE'
          ? 'Post link copied. One share is recorded per account.'
          : action === 'LIKE'
          ? 'Reaction saved.'
          : action === 'SAVE'
          ? 'Saved-post preference updated.'
          : 'Post removed.'
      );
      setDeleting(false);
      startTransition(() => {
        if (action === 'DELETE' && detail) router.push('/feed');
        router.refresh();
      });
    } catch {
      setError('The community service is unavailable. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  const author = <span className="break-words font-semibold text-[#0C1712]">{post.authorName}</span>;
  const audienceLabel =
    post.audience === 'CAMPUS'
      ? 'Public'
      : post.audience === 'MEMBERS'
      ? 'Organization members'
      : 'Approved connections';

  return (
    <article
      id={`post-${post.id}`}
      aria-label={`Post by ${post.authorName}`}
      className="min-w-0 space-y-4 rounded-2xl border border-[rgba(4,57,39,0.12)] bg-white p-5"
    >
      <header className="flex items-start gap-3">
        <MediaImage src={post.authorAvatar || undefined} alt="" className="size-11 shrink-0 rounded-full object-cover" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {post.organizationHref ? (
              <Link href={post.organizationHref}>{author}</Link>
            ) : post.authorHref ? (
              <Link href={post.authorHref}>{author}</Link>
            ) : (
              author
            )}
            {post.verified && (
              <span className="inline-flex items-center rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
                Verified representation
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-[#4B5E54]">
            {audienceLabel} · {post.type.replaceAll('_', ' ')}
          </p>
          <Link href={`/posts/${post.id}`} className="inline-flex min-h-11 items-center font-mono text-xs text-[#4B5E54] underline">
            <time dateTime={post.createdAt}>
              {new Date(post.createdAt).toLocaleString('en-GB', {
                timeZone: 'Asia/Jakarta',
                dateStyle: 'medium',
                timeStyle: 'short',
              })}{' '}
              WIB
            </time>
          </Link>
        </div>
      </header>
      <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-slate-800">{post.content}</p>
      {post.mediaUrls.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {post.mediaUrls.map((url, index) => (
            <MediaImage
              key={`${index}:${url}`}
              src={url}
              alt={`Image ${index + 1} attached to this post`}
              className="aspect-[4/3] w-full rounded-lg object-cover"
            />
          ))}
        </div>
      )}
      {post.event ? (
        <Link href={`/events/${post.event.id}`} className="block min-h-11 rounded-lg border border-emerald-200 bg-emerald-50 p-4">
          <span className="block break-words font-semibold text-emerald-950">{post.event.title}</span>
          <span className="mt-1 block text-sm text-emerald-900">
            {post.event.date}
            {post.event.cancelled ? ' · Cancelled' : ''} · View event
          </span>
        </Link>
      ) : (
        post.hasEvent && <p className="text-sm text-slate-600">The linked event is unavailable to this viewer.</p>
      )}
      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label="Post topics">
          {post.tags.map((tag) => (
            <Link
              key={tag}
              href={`/feed?tag=${encodeURIComponent(tag)}`}
              className="inline-flex min-h-11 max-w-full items-center break-all rounded-lg bg-slate-50 px-2.5 text-sm font-semibold text-emerald-800"
            >
              #{tag}
            </Link>
          ))}
        </div>
      )}
      <p className="text-sm text-slate-600">
        {post.likes} likes · {post.comments} comments · {post.shares} shares · {post.views} signed-in views
      </p>
      <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
        {signedIn ? (
          <>
            <button type="button" disabled={pending} aria-pressed={post.liked} onClick={() => void change('LIKE')} className={button}>
              {post.liked ? 'Liked' : 'Like'}
            </button>
            <button type="button" disabled={pending} aria-pressed={post.saved} onClick={() => void change('SAVE')} className={button}>
              {post.saved ? 'Saved' : 'Save post'}
            </button>
            <button type="button" disabled={pending} onClick={() => void change('SHARE')} className={button}>
              Copy share link
            </button>
          </>
        ) : (
          <Link href={`/login?next=${encodeURIComponent(`/posts/${post.id}`)}`} className={button}>
            Sign in to react
          </Link>
        )}
        <Link href={`/posts/${post.id}#comments`} className={button}>
          Comments
        </Link>
        {post.canEdit && (
          <>
            <Link href={`/posts/${post.id}/edit`} className={button}>
              Edit post
            </Link>
            <button type="button" disabled={pending} onClick={() => setDeleting(true)} className={`${button} text-red-800`}>
              Delete post
            </button>
          </>
        )}
      </div>
      {!detail && <p className="text-sm text-slate-600">{post.reason}</p>}
      {error && (
        <p role="alert" className="break-words text-sm text-red-700">
          {error}
        </p>
      )}
      <p role="status" className="text-sm text-emerald-800">
        {message}
      </p>
      <Dialog
        open={deleting}
        onClose={() => {
          if (!pending) setDeleting(false);
        }}
        title="Delete this post"
      >
        <div className="space-y-4 p-5">
          <h2 className="text-xl font-semibold">Delete this post?</h2>
          <p className="text-sm text-slate-600">
            It will disappear from the feed, saved lists and direct links. Download your text from the editor first if you need a copy.
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={pending} onClick={() => setDeleting(false)} className={button}>
              Keep post
            </button>
            <button type="button" disabled={pending} onClick={() => void change('DELETE')} className={`${button} text-red-800`}>
              Confirm deletion
            </button>
          </div>
        </div>
      </Dialog>
    </article>
  );
}
