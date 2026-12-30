'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, Heart, MessageCircle, Share2 } from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { Dialog } from '@/components/ui/Dialog';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import type { CommunityPost } from '@/lib/community';
import { useI18n } from '@/lib/i18n';

const button =
  'btn-tactile inline-flex min-h-11 items-center gap-1.5 rounded-full border border-[#DFE7E0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#0F1F18] hover:border-[#CFE0D4] hover:bg-[#EEF5F0] disabled:opacity-50';

export function CommunityPostCard({
  post,
  signedIn,
  detail = false,
}: {
  post: CommunityPost;
  signedIn: boolean;
  detail?: boolean;
}) {
  const { t } = useI18n();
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
          setError(`${t('feed.card.copyFallback')} ${window.location.origin}/posts/${post.id}`);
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
        setError(result.error?.message || t('feed.card.confirmError'));
        return;
      }
      setMessage(
        action === 'SHARE'
          ? t('feed.card.shareCopied')
          : action === 'LIKE'
          ? t('feed.card.likeSaved')
          : action === 'SAVE'
          ? t('feed.card.saveUpdated')
          : t('feed.card.postRemoved')
      );
      setDeleting(false);
      startTransition(() => {
        if (action === 'DELETE' && detail) router.push('/feed');
        router.refresh();
      });
    } catch {
      setError(t('feed.card.unavailableError'));
    } finally {
      setSaving(false);
    }
  }

  const author = <span className="break-words font-semibold text-[#0C1712]">{post.authorName}</span>;
  const audienceLabel =
    post.audience === 'CAMPUS'
      ? t('feed.card.public')
      : post.audience === 'MEMBERS'
      ? t('feed.card.members')
      : t('feed.card.connections');

  return (
    <article
      id={`post-${post.id}`}
      aria-label={`${t('feed.card.postBy')} ${post.authorName}`}
      className="editorial-card ui-enter min-w-0 space-y-4 rounded-2xl p-5 sm:p-6"
    >
      <header className="flex items-start gap-3">
        <AvatarBadge src={post.authorAvatar} name={post.authorName} className="size-11 text-xs" />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            {post.organizationHref ? (
              <Link href={post.organizationHref}>{author}</Link>
            ) : post.authorHref ? (
              <Link href={post.authorHref}>{author}</Link>
            ) : (
              author
            )}
            {post.authorPersonalVerified && <PersonalVerifiedBadge verified />}
            {post.authorPromoterOrgName && (
              <PromoterOrgTag isPromoter organizationName={post.authorPromoterOrgName} />
            )}
            {post.verified && (
              <span className="inline-flex items-center rounded-full bg-[#ECFDF5] border border-[#059669]/25 px-2.5 py-0.5 text-xs font-semibold text-[#043927]">
                {t('feed.card.verifiedRep')}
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
              alt={`${t('feed.card.imageAltPrefix')} ${index + 1} ${t('feed.card.imageAltSuffix')}`}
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
            {post.event.cancelled ? ` · ${t('feed.card.cancelled')}` : ''} · {t('feed.card.viewEvent')}
          </span>
        </Link>
      ) : (
        post.hasEvent && <p className="text-sm text-slate-600">{t('feed.card.eventUnavailable')}</p>
      )}
      {post.tags.length > 0 && (
        <div className="flex flex-wrap gap-2" aria-label={t('feed.card.postTopics')}>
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
      <p className="text-xs font-medium text-[#475B50]">
        {post.likes} {t('feed.card.likes')} · {post.comments} {t('feed.card.comments')} · {post.shares} {t('feed.card.shares')} · {post.views} {t('feed.card.views')}
      </p>
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDF2EE] pt-3">
        <div className="flex flex-wrap items-center gap-2">
          {signedIn ? (
            <>
              <button type="button" disabled={pending} aria-pressed={post.liked} onClick={() => void change('LIKE')} className={button}>
                <Heart className={`size-4 ${post.liked ? 'fill-[#064E3B] text-[#064E3B]' : 'text-[#475B50]'}`} aria-hidden="true" />
                <span>{post.liked ? t('feed.card.liked') : t('feed.card.like')}</span>
              </button>
              <Link href={`/posts/${post.id}#comments`} className={button}>
                <MessageCircle className="size-4 text-[#475B50]" aria-hidden="true" />
                <span>{t('feed.card.commentsBtn')}</span>
              </Link>
              <button type="button" disabled={pending} onClick={() => void change('SHARE')} className={button}>
                <Share2 className="size-4 text-[#475B50]" aria-hidden="true" />
                <span>{t('feed.card.copyShareLink')}</span>
              </button>
            </>
          ) : (
            <>
              <Link href={`/login?next=${encodeURIComponent(`/posts/${post.id}`)}`} className={button}>
                {t('feed.card.signInToReact')}
              </Link>
              <Link href={`/posts/${post.id}#comments`} className={button}>
                <MessageCircle className="size-4 text-[#475B50]" aria-hidden="true" />
                <span>{t('feed.card.commentsBtn')}</span>
              </Link>
            </>
          )}
          {post.canEdit && (
            <>
              <Link href={`/posts/${post.id}/edit`} className={button}>
                {t('feed.card.editPost')}
              </Link>
              <button type="button" disabled={pending} onClick={() => setDeleting(true)} className={`${button} text-red-800`}>
                {t('feed.card.deletePost')}
              </button>
            </>
          )}
        </div>
        {signedIn && (
          <button type="button" disabled={pending} aria-pressed={post.saved} onClick={() => void change('SAVE')} className={button}>
            <Bookmark className={`size-4 ${post.saved ? 'fill-[#064E3B] text-[#064E3B]' : 'text-[#475B50]'}`} aria-hidden="true" />
            <span>{post.saved ? t('feed.card.saved') : t('feed.card.savePost')}</span>
          </button>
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
        title={t('feed.card.deleteTitle')}
      >
        <div className="space-y-4 p-5">
          <h2 className="text-xl font-semibold">{t('feed.card.deleteConfirmTitle')}</h2>
          <p className="text-sm text-slate-600">
            {t('feed.card.deleteDesc')}
          </p>
          <div className="flex flex-wrap gap-3">
            <button type="button" disabled={pending} onClick={() => setDeleting(false)} className={button}>
              {t('feed.card.keepPost')}
            </button>
            <button type="button" disabled={pending} onClick={() => void change('DELETE')} className={`${button} text-red-800`}>
              {t('feed.card.confirmDelete')}
            </button>
          </div>
        </div>
      </Dialog>
    </article>
  );
}
