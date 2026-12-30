'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { GitMerge } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import type { TagSummary } from '@/lib/discovery';

export function AdminTagMergeForm({ tags }: { tags: TagSummary[] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [sourceSlug, setSourceSlug] = useState('');
  const [targetSlug, setTargetSlug] = useState('');
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  async function handleMerge(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || refreshing) return;
    setError('');
    setStatus('');
    if (!sourceSlug || !targetSlug || sourceSlug === targetSlug) {
      setError(t('topicsFlow.mergeDistinctErr'));
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'merge',
          sourceSlug,
          targetSlug,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.merge) {
        setError(payload?.error?.message || t('topicsFlow.mergeFailed'));
        return;
      }
      setStatus(
        t('topicsFlow.mergeSuccess', {
          from: payload.merge.mergedFrom,
          into: payload.merge.mergedInto,
        })
      );
      setSourceSlug('');
      setTargetSlug('');
      startTransition(() => router.refresh());
    } catch {
      setError(t('topicsFlow.mergeConnErr'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="admin-tag-merge-heading"
      className="rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] space-y-4"
    >
      <div className="space-y-1">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#064E3B]">
          {t('topicsFlow.adminEyebrow')}
        </p>
        <h2 id="admin-tag-merge-heading" className="inline-flex items-center gap-2 text-lg font-bold text-[#0F1F18]">
          <GitMerge className="size-4 text-[#047857]" aria-hidden="true" />
          <span>{t('topicsFlow.mergeHeading')}</span>
        </h2>
        <p className="text-xs text-[#475B50]">
          {t('topicsFlow.mergeDesc')}
        </p>
      </div>

      <form onSubmit={handleMerge} className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:items-end">
        <label className="block text-xs font-semibold text-[#0F1F18]">
          {t('topicsFlow.sourceTagLabel')}
          <select
            value={sourceSlug}
            onChange={(e) => setSourceSlug(e.target.value)}
            required
            className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-sm text-[#0F1F18]"
          >
            <option value="">{t('topicsFlow.selectSourceTag')}</option>
            {tags.map((tag) => (
              <option key={tag.slug} value={tag.slug}>
                #{tag.name} ({tag.slug})
              </option>
            ))}
          </select>
        </label>

        <label className="block text-xs font-semibold text-[#0F1F18]">
          {t('topicsFlow.targetTagLabel')}
          <select
            value={targetSlug}
            onChange={(e) => setTargetSlug(e.target.value)}
            required
            className="mt-1 min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-sm text-[#0F1F18]"
          >
            <option value="">{t('topicsFlow.selectTargetTag')}</option>
            {tags.map((tag) => (
              <option key={tag.slug} value={tag.slug}>
                #{tag.name} ({tag.slug})
              </option>
            ))}
          </select>
        </label>

        <button
          type="submit"
          disabled={busy || refreshing}
          className="btn-tactile min-h-11 cursor-pointer rounded-xl bg-[#064E3B] px-4 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60"
        >
          {busy ? t('topicsFlow.merging') : t('topicsFlow.mergeBtn')}
        </button>
      </form>

      {error && (
        <p role="alert" className="text-xs font-medium text-[#BE123C]">
          {error}
        </p>
      )}
      {status && (
        <p role="status" className="text-xs font-medium text-[#064E3B]">
          {status}
        </p>
      )}
    </section>
  );
}
