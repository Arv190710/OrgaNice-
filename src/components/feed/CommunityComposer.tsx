'use client';

import { useCallback, useState, useSyncExternalStore, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Building2, Calendar, Download, Image as ImageIcon, Send, SlidersHorizontal } from 'lucide-react';
import { z } from 'zod';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { communitySaveSchema, type CommunityPost } from '@/lib/community';
import type { AccountOrganization } from '@/lib/organizations';
import type { VisibleEvent } from '@/lib/events';
import { useI18n } from '@/lib/i18n';

const draftSchema = z
  .object({
    content: z.string().max(6000),
    audience: z.enum(['CAMPUS', 'CONNECTIONS', 'MEMBERS']),
    type: z.enum(['GENERAL', 'ANNOUNCEMENT', 'EVENT', 'COMPETITION', 'RECAP']),
    organizationId: z.string().max(36),
    eventId: z.string().max(36),
    tagText: z.string().max(2000),
    mediaText: z.string().max(4500),
    baseRevision: z.number().int().min(0),
    requestId: z.uuid().nullable(),
  })
  .strict();

type Draft = z.infer<typeof draftSchema>;

const memory = new Map<string, string>();
const changed = 'organice-live-post-draft';
const control =
  'mt-1 min-h-10 w-full rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-1.5 text-sm text-[#0F1F18] transition-colors focus:border-[#064E3B] focus:bg-white focus-visible:outline-none';
const secondaryBtn =
  'btn-tactile inline-flex min-h-9 items-center gap-1.5 rounded-full border border-[#DFE7E0] bg-[#FAFBF8] px-3 py-1 text-xs font-semibold text-[#3B4F44] hover:border-[#CFE0D4] hover:bg-[#EEF5F0] hover:text-[#064E3B] disabled:opacity-50';

export function CommunityComposer({
  viewerId,
  viewerName = 'You',
  viewerAvatar = null,
  organizations,
  events,
  post,
}: {
  viewerId: string;
  viewerName?: string;
  viewerAvatar?: string | null;
  organizations: AccountOrganization[];
  events: VisibleEvent[];
  post?: CommunityPost;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [refreshing, startTransition] = useTransition();
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [activePanel, setActivePanel] = useState<'NONE' | 'IMAGE' | 'EVENT' | 'OPTIONS'>(
    post ? 'OPTIONS' : 'NONE'
  );

  const key = `organice-live-draft:${viewerId}:post:${post?.id || 'new'}`;
  const fallback = JSON.stringify({
    content: post?.content || '',
    audience: post?.audience || 'CAMPUS',
    type: post?.type || 'GENERAL',
    organizationId: post?.organizationId || '',
    eventId: post?.event?.id || '',
    tagText: post?.tags.join(', ') || '',
    mediaText: post?.mediaUrls.join('\n') || '',
    baseRevision: post?.revision || 0,
    requestId: null,
  });

  const subscribe = useCallback(
    (listener: () => void) => {
      const storage = (event: StorageEvent) => {
        if (event.key === key) {
          memory.delete(key);
          listener();
        }
      };
      window.addEventListener('storage', storage);
      window.addEventListener(changed, listener);
      return () => {
        window.removeEventListener('storage', storage);
        window.removeEventListener(changed, listener);
      };
    },
    [key]
  );

  const snapshot = useSyncExternalStore(
    subscribe,
    () => {
      try {
        return memory.get(key) ?? localStorage.getItem(key) ?? fallback;
      } catch {
        return memory.get(key) ?? fallback;
      }
    },
    () => fallback
  );

  let parsed: ReturnType<typeof draftSchema.safeParse>;
  try {
    parsed = draftSchema.safeParse(JSON.parse(snapshot));
  } catch {
    parsed = draftSchema.safeParse(null);
  }
  const draft: Draft = parsed.success ? parsed.data : JSON.parse(fallback);
  const pending = saving || refreshing;
  const stale = Boolean(post && draft.baseRevision !== post.revision) || conflict;

  function write(next: Draft) {
    const value = JSON.stringify(next);
    memory.set(key, value);
    try {
      localStorage.setItem(key, value);
    } catch {
      /* Memory drafts remain downloadable. */
    }
    window.dispatchEvent(new Event(changed));
  }

  function update<K extends keyof Draft>(field: K, value: Draft[K]) {
    write({ ...draft, [field]: value, requestId: null });
    setError('');
  }

  function clear() {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      /* Preserve server fallback. */
    }
    window.dispatchEvent(new Event(changed));
  }

  function download() {
    const url = URL.createObjectURL(new Blob([snapshot], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'organice-post-draft.json';
    link.click();
    URL.revokeObjectURL(url);
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (pending || stale || !parsed.success) return;
    setError('');
    const requestId = draft.requestId || crypto.randomUUID();
    const result = communitySaveSchema.safeParse({
      expectedRevision: draft.baseRevision,
      requestId,
      document: {
        content: draft.content,
        audience: draft.audience,
        type: draft.type,
        organizationId: draft.organizationId || null,
        eventId: draft.eventId || null,
        tags: draft.tagText
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        mediaUrls: draft.mediaText
          .split('\n')
          .map((value) => value.trim())
          .filter(Boolean),
      },
    });
    if (!result.success) {
      setError(result.error.issues[0]?.message || t('feed.composer.checkError'));
      return;
    }
    const payload = JSON.stringify(result.data);
    if (new TextEncoder().encode(payload).byteLength > 16384) {
      setError(t('feed.composer.tooLargeError'));
      return;
    }
    write({ ...draft, requestId });
    setSaving(true);
    try {
      const response = await fetch(post ? `/api/posts/${post.id}` : '/api/posts', {
        method: post ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
      });
      const data = await response.json();
      if (!response.ok) {
        if (data.error?.code === 'STALE_POST') setConflict(true);
        setError(data.error?.message || t('feed.composer.publishError'));
        return;
      }
      if (!data.post?.id) {
        setError(t('feed.composer.unconfirmedError'));
        return;
      }
      clear();
      startTransition(() => {
        router.push(`/posts/${data.post.id}`);
        router.refresh();
      });
    } catch {
      setError(t('feed.composer.unavailableError'));
    } finally {
      setSaving(false);
    }
  }

  const togglePanel = (panel: 'IMAGE' | 'EVENT' | 'OPTIONS') =>
    setActivePanel((curr) => (curr === panel ? 'NONE' : panel));

  return (
    <section
      id="compose"
      aria-labelledby="community-composer-heading"
      className="editorial-surface ui-enter scroll-mt-24 space-y-3 rounded-2xl p-4"
    >
      <h2 id="community-composer-heading" className="sr-only">
        {post ? t('feed.composer.editHeading') : t('feed.composer.createHeading')}
      </h2>

      {(!parsed.success || stale) && (
        <div
          role={error ? 'status' : 'alert'}
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950"
        >
          <p>
            {stale
              ? t('feed.composer.staleDraft')
              : t('feed.composer.unreadableDraft')}
          </p>
          <button
            type="button"
            onClick={() => {
              clear();
              window.location.reload();
            }}
            className={secondaryBtn}
          >
            {t('feed.composer.clearAndReload')}
          </button>
        </div>
      )}

      <form
        onSubmit={publish}
        aria-label={post ? t('feed.composer.editAria') : t('feed.composer.createAria')}
        aria-busy={pending}
        className="space-y-3"
      >
        <fieldset disabled={pending || stale || !parsed.success} className="space-y-3 disabled:opacity-60">
          <div className="flex items-start gap-3">
            <AvatarBadge src={viewerAvatar} name={viewerName} className="mt-0.5 size-10 text-xs" />
            <div className="min-w-0 flex-1 space-y-2">
              <label htmlFor="community-post-content" className="sr-only">
                {t('feed.composer.yourUpdate')}
              </label>
              <textarea
                id="community-post-content"
                value={draft.content}
                onChange={(event) => update('content', event.target.value)}
                required
                maxLength={6000}
                rows={post ? 4 : 2}
                placeholder={t('feed.composer.contentPlaceholder')}
                className="w-full resize-y rounded-2xl border border-[#DFE7E0] bg-[#FAFBF8] px-4 py-2.5 text-sm text-[#0F1F18] placeholder-[#475B50] transition-colors focus:border-[#064E3B] focus:bg-white focus-visible:outline-none"
              />

              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor="composer-tags-input">
                  {t('feed.composer.tagsAria')}
                </label>
                <input
                  id="composer-tags-input"
                  value={draft.tagText}
                  onChange={(event) => update('tagText', event.target.value)}
                  maxLength={1000}
                  placeholder={t('feed.composer.tagsPlaceholder')}
                  className="min-h-9 min-w-0 w-full flex-1 rounded-full border border-[#DFE7E0] bg-[#FAFBF8] px-3.5 py-1 text-xs text-[#0F1F18] placeholder-[#475B50] focus:border-[#064E3B] focus:bg-white focus-visible:outline-none"
                />
                {draft.organizationId && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#EEF5F0] px-2.5 py-1 text-[11px] font-semibold text-[#064E3B]">
                    <Building2 className="size-3" aria-hidden="true" />
                    <span>{organizations.find((o) => o.id === draft.organizationId)?.name || t('feed.composer.orgPostFallback')}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {activePanel === 'OPTIONS' && (
            <div className="ui-enter grid gap-3 rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3 sm:grid-cols-3">
              <label className="block text-xs font-semibold text-[#475B50]">
                {t('feed.composer.publishAs')}
                <select
                  value={draft.organizationId}
                  disabled={Boolean(post)}
                  onChange={(event) => update('organizationId', event.target.value)}
                  className={control}
                >
                  <option value="">{t('feed.composer.personalProfile')}</option>
                  {organizations.map((org) => (
                    <option key={org.id} value={org.id}>
                      {org.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#475B50]">
                {t('feed.composer.audience')}
                <select
                  value={draft.audience}
                  onChange={(event) => update('audience', event.target.value as Draft['audience'])}
                  className={control}
                >
                  <option value="CAMPUS">{t('feed.composer.audienceCampus')}</option>
                  <option value="CONNECTIONS">{t('feed.composer.audienceConnections')}</option>
                  {draft.organizationId && <option value="MEMBERS">{t('feed.composer.audienceMembers')}</option>}
                </select>
              </label>
              <label className="block text-xs font-semibold text-[#475B50]">
                {t('feed.composer.postType')}
                <select
                  value={draft.type}
                  onChange={(event) => update('type', event.target.value as Draft['type'])}
                  className={control}
                >
                  {['GENERAL', 'ANNOUNCEMENT', 'EVENT', 'COMPETITION', 'RECAP'].map((type) => (
                    <option key={type} value={type}>
                      {type.replaceAll('_', ' ')}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}

          {activePanel === 'EVENT' && (
            <div className="ui-enter rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3">
              <label className="block text-xs font-semibold text-[#475B50]">
                {t('feed.composer.linkedEvent')}
                <input
                  value={draft.eventId}
                  list="community-event-options"
                  onChange={(event) => update('eventId', event.target.value)}
                  maxLength={36}
                  placeholder={t('feed.composer.eventPlaceholder')}
                  className={control}
                />
                <datalist id="community-event-options">
                  {events.map((event) => (
                    <option key={event.id} value={event.id}>
                      {event.title}
                    </option>
                  ))}
                </datalist>
              </label>
            </div>
          )}

          {activePanel === 'IMAGE' && (
            <div className="ui-enter rounded-xl border border-[#EDF2EE] bg-[#FAFBF8] p-3 space-y-1">
              <label htmlFor="community-post-media" className="block text-xs font-semibold text-[#475B50]">
                {t('feed.composer.imageUrls')}
              </label>
              <textarea
                id="community-post-media"
                value={draft.mediaText}
                onChange={(event) => update('mediaText', event.target.value)}
                rows={2}
                maxLength={4500}
                placeholder="https://..."
                className={control}
              />
            </div>
          )}

          {post?.hasEvent && !post.event && (
            <p className="text-xs text-amber-950">
              {t('feed.composer.eventUnavailable')}
            </p>
          )}

          <div className="flex flex-col gap-2.5 border-t border-[#EDF2EE] pt-2.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                aria-expanded={activePanel === 'IMAGE'}
                onClick={() => togglePanel('IMAGE')}
                className={secondaryBtn}
              >
                <ImageIcon className="size-3.5 text-[#064E3B]" aria-hidden="true" />
                <span>{t('feed.composer.imageBtn')}</span>
              </button>
              <button
                type="button"
                aria-expanded={activePanel === 'EVENT'}
                onClick={() => togglePanel('EVENT')}
                className={secondaryBtn}
              >
                <Calendar className="size-3.5 text-[#064E3B]" aria-hidden="true" />
                <span>{t('feed.composer.eventBtn')}</span>
              </button>
              <button
                type="button"
                aria-expanded={activePanel === 'OPTIONS'}
                onClick={() => togglePanel('OPTIONS')}
                className={secondaryBtn}
              >
                <SlidersHorizontal className="size-3.5 text-[#064E3B]" aria-hidden="true" />
                <span>{organizations.length > 0 ? t('feed.composer.orgOptionsBtn') : t('feed.composer.optionsBtn')}</span>
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <button type="button" onClick={download} className={secondaryBtn}>
                <Download className="size-3.5 text-[#475B50]" aria-hidden="true" />
                <span>{t('feed.composer.downloadDraft')}</span>
              </button>

              <button
                type="submit"
                className="btn-tactile inline-flex min-h-10 items-center gap-2 rounded-full bg-[#064E3B] px-5 py-1.5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
              >
                <Send className="size-3.5" aria-hidden="true" />
                <span>{pending ? t('feed.composer.saving') : post ? t('feed.composer.saveChanges') : t('feed.composer.publishPost')}</span>
              </button>
            </div>
          </div>
        </fieldset>
      </form>

      {error && (
        <p role="alert" className="text-sm text-rose-800">
          {error}
        </p>
      )}
    </section>
  );
}
