'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { Plus, Search, X } from 'lucide-react';
import { useI18n } from '@/lib/i18n';
import { INTEREST_CATALOG, type TagSummary } from '@/lib/discovery';
import { normalizeTag } from '@/lib/tags';
import { cn } from '@/lib/utils';

export interface TagPickerProps {
  selectedTags: string[];
  onChange: (nextTags: string[]) => void;
  maxTags?: number;
  categoryHint?: string;
  label?: string;
  helperText?: string;
  initialSuggestions?: TagSummary[];
  className?: string;
}

function formatReadableTag(raw: string): string {
  const cleaned = raw.trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 60);
  if (!cleaned) return '';
  if (cleaned === cleaned.toLowerCase()) {
    return cleaned
      .split(/[\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(' ');
  }
  return cleaned;
}

export function TagPicker({
  selectedTags,
  onChange,
  maxTags = 12,
  categoryHint,
  label,
  helperText,
  initialSuggestions = [],
  className,
}: TagPickerProps) {
  const { t } = useI18n();
  const resolvedLabel = label ?? t('topicsFlow.pickerLabel');
  const resolvedHelper = helperText ?? t('topicsFlow.pickerHelper');
  const inputId = useId();
  const [query, setQuery] = useState('');
  const [remoteTags, setRemoteTags] = useState<TagSummary[]>(initialSuggestions);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    let active = true;
    const trimmed = query.trim();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/tags?q=${encodeURIComponent(trimmed)}${trimmed ? '' : '&trending=1'}`);
        if (!res.ok) return;
        const payload = await res.json();
        if (active && Array.isArray(payload.tags)) {
          setRemoteTags(payload.tags);
        }
      } catch {
        // Keep local fallback suggestions on transient fetch failure
      }
    }, 150);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const selectedSlugs = useMemo(
    () => new Set(selectedTags.map((t) => normalizeTag(t)).filter(Boolean)),
    [selectedTags]
  );

  const localFallbackOptions = useMemo(() => {
    const items: { slug: string; name: string; domain: string }[] = [];
    const seen = new Set<string>();
    for (const cat of INTEREST_CATALOG) {
      if (!seen.has(cat.slug)) {
        seen.add(cat.slug);
        items.push({ slug: cat.slug, name: cat.label, domain: cat.label });
      }
      for (const sub of cat.subTags) {
        const s = normalizeTag(sub);
        if (s && !seen.has(s)) {
          seen.add(s);
          items.push({ slug: s, name: sub, domain: cat.label });
        }
      }
    }
    return items;
  }, []);

  const suggestions = useMemo(() => {
    const merged = new Map<string, { slug: string; name: string; domain?: string | null; count?: number }>();
    for (const tag of remoteTags) {
      if (!selectedSlugs.has(tag.slug)) {
        merged.set(tag.slug, {
          slug: tag.slug,
          name: tag.name,
          domain: tag.categoryDomain,
          count: tag.eventCount + tag.orgCount + tag.postCount,
        });
      }
    }
    for (const local of localFallbackOptions) {
      if (!selectedSlugs.has(local.slug) && !merged.has(local.slug)) {
        merged.set(local.slug, {
          slug: local.slug,
          name: local.name,
          domain: local.domain,
        });
      }
    }
    const q = query.trim().toLowerCase();
    const normQ = normalizeTag(query);
    return Array.from(merged.values())
      .filter((item) => {
        if (!q) return true;
        return (
          item.name.toLowerCase().includes(q) ||
          (normQ && item.slug.includes(normQ)) ||
          (item.domain && item.domain.toLowerCase().includes(q))
        );
      })
      .slice(0, 10);
  }, [remoteTags, localFallbackOptions, selectedSlugs, query]);

  const trimmedQuery = query.trim().replace(/^#+/, '');
  const normalizedQuery = normalizeTag(trimmedQuery);
  const exactExisting = useMemo(() => {
    if (!normalizedQuery) return null;
    const fromRemote = remoteTags.find((t) => t.slug === normalizedQuery);
    if (fromRemote) return { slug: fromRemote.slug, name: fromRemote.name };
    const fromLocal = localFallbackOptions.find((t) => t.slug === normalizedQuery);
    if (fromLocal) return { slug: fromLocal.slug, name: fromLocal.name };
    return null;
  }, [normalizedQuery, remoteTags, localFallbackOptions]);

  function addTagDisplay(rawName: string) {
    setFeedback('');
    const norm = normalizeTag(rawName);
    if (!norm) {
      setFeedback(t('topicsFlow.pickerEnterChars'));
      return;
    }
    if (selectedSlugs.has(norm)) {
      setFeedback(t('topicsFlow.pickerAlreadySelected', { tag: formatReadableTag(rawName) }));
      setQuery('');
      return;
    }
    if (selectedTags.length >= maxTags) {
      setFeedback(t('topicsFlow.pickerMaxTags', { max: maxTags }));
      return;
    }
    onChange([...selectedTags, formatReadableTag(rawName)]);
    setQuery('');
  }

  async function handleCreateNewTag() {
    if (!normalizedQuery || trimmedQuery.length < 2 || creating) return;
    if (selectedSlugs.has(normalizedQuery)) {
      setFeedback(t('topicsFlow.pickerAlreadySelected', { tag: trimmedQuery }));
      setQuery('');
      return;
    }
    if (exactExisting) {
      addTagDisplay(exactExisting.name);
      return;
    }
    setCreating(true);
    setFeedback('');
    try {
      const response = await fetch('/api/tags', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          name: trimmedQuery,
          categoryDomain: categoryHint || undefined,
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok && payload?.tag?.name) {
        addTagDisplay(String(payload.tag.name));
      } else {
        addTagDisplay(trimmedQuery);
      }
    } catch {
      addTagDisplay(trimmedQuery);
    } finally {
      setCreating(false);
    }
  }

  function removeTag(index: number) {
    onChange(selectedTags.filter((_, i) => i !== index));
    setFeedback('');
  }

  const showCreateButton = Boolean(normalizedQuery && trimmedQuery.length >= 2 && !exactExisting && !selectedSlugs.has(normalizedQuery));

  return (
    <div className={cn('space-y-2.5', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="block text-xs font-semibold uppercase tracking-wider text-[#475B50]">
          {resolvedLabel}
        </label>
        <span className="text-xs font-medium text-[#475B50]">
          {selectedTags.length}/{maxTags}
        </span>
      </div>

      {/* Selected tags preview */}
      {selectedTags.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Selected event tags">
          {selectedTags.map((tag, idx) => (
            <span
              key={normalizeTag(tag) || tag}
              className="inline-flex min-h-8 items-center gap-1 rounded-md border border-[#047857]/30 bg-[#EEF5F0] px-2.5 py-1 text-xs font-semibold text-[#064E3B]"
            >
              <span className="min-w-0 truncate whitespace-nowrap">#{tag.replace(/^#+/, '')}</span>
              <button
                type="button"
                onClick={() => removeTag(idx)}
                aria-label={`Remove tag ${tag}`}
                className="inline-flex size-5 shrink-0 cursor-pointer items-center justify-center rounded hover:bg-[#064E3B] hover:text-white focus-visible:outline-2 focus-visible:outline-[#064E3B]"
              >
                <X className="size-3" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      )}

      {/* Search existing or create new tag */}
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#475B50]" aria-hidden="true" />
        <input
          id={inputId}
          type="text"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            setFeedback('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (exactExisting) {
                addTagDisplay(exactExisting.name);
              } else if (showCreateButton) {
                void handleCreateNewTag();
              }
            }
          }}
          placeholder={t('topicsFlow.pickerPlaceholder')}
          maxLength={60}
          className="min-h-11 w-full rounded-xl border border-[#DFE7E0] bg-white pl-9 pr-3 text-sm text-[#0F1F18] placeholder:text-[#475B50]/75 focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20"
        />
      </div>

      {showCreateButton && (
        <button
          type="button"
          onClick={handleCreateNewTag}
          disabled={creating}
          className="inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-dashed border-[#047857] bg-[#F6F8F5] px-3.5 py-2 text-left text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0] focus-visible:outline-2 focus-visible:outline-[#064E3B]"
        >
          <span className="inline-flex items-center gap-2">
            <Plus className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
            <span>{t('topicsFlow.pickerCreateTag', { tag: formatReadableTag(trimmedQuery) })}</span>
          </span>
          <span className="text-[11px] font-medium text-[#475B50]">{t('topicsFlow.pickerCanonical', { slug: normalizedQuery })}</span>
        </button>
      )}

      {suggestions.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-[11px] font-medium text-[#475B50]">
            {query.trim() ? t('topicsFlow.pickerMatching') : t('topicsFlow.pickerSuggested')}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {suggestions.map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => addTagDisplay(item.name)}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1 rounded-md border border-[#DFE7E0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F1F18] transition-colors hover:border-[#047857] hover:bg-[#EEF5F0] hover:text-[#064E3B] focus-visible:outline-2 focus-visible:outline-[#064E3B]"
              >
                <Plus className="size-3 shrink-0 text-[#047857]" aria-hidden="true" />
                <span className="whitespace-nowrap">#{item.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="text-xs text-[#475B50]">{resolvedHelper}</p>
      {feedback && (
        <p role="status" className="text-xs font-medium text-[#047857]">
          {feedback}
        </p>
      )}
    </div>
  );
}
