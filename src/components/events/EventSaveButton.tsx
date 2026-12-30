'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bookmark, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useI18n } from '@/lib/i18n';

export interface EventSaveButtonProps {
  eventId: string;
  initialSaved?: boolean;
  isAuthenticated?: boolean;
  size?: 'sm' | 'md';
  onSavedChange?: (saved: boolean) => void;
  className?: string;
}

export function EventSaveButton({
  eventId,
  initialSaved = false,
  isAuthenticated = false,
  size = 'sm',
  onSavedChange,
  className,
}: EventSaveButtonProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [saved, setSaved] = useState(initialSaved);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function handleToggle() {
    if (!isAuthenticated) {
      router.push(`/login?next=${encodeURIComponent(`/events/${eventId}`)}`);
      return;
    }
    if (busy) return;
    setBusy(true);
    setError('');
    const optimistic = !saved;
    setSaved(optimistic);
    try {
      const response = await fetch(`/api/events/${eventId}/bookmark`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ saved: optimistic }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.bookmark) {
        setSaved(!optimistic);
        setError(payload?.error?.message || t('eventsFlow.bookmarkError'));
      } else {
        const nextSaved = Boolean(payload.bookmark.saved);
        setSaved(nextSaved);
        onSavedChange?.(nextSaved);
        router.refresh();
      }
    } catch {
      setSaved(!optimistic);
      setError(t('events.connectionFailedWhileSaving'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn('inline-flex flex-col items-end gap-1', className)}>
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        aria-pressed={saved}
        aria-label={saved ? t('events.removeEventFromSaved') : t('events.saveEvent')}
        className={cn(
          'btn-tactile inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-lg border font-medium transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#064E3B] disabled:opacity-60',
          size === 'sm' ? 'min-h-11 px-3 text-xs sm:min-h-9' : 'min-h-11 px-3.5 text-sm',
          saved
            ? 'border-[#047857] bg-[#EEF5F0] text-[#064E3B] hover:bg-[#E1EDE4]'
            : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:border-[#047857] hover:bg-[#F6F8F5]'
        )}
      >
        {saved ? (
          <Check className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
        ) : (
          <Bookmark className="size-3.5 shrink-0 text-[#475B50]" aria-hidden="true" />
        )}
        <span className="whitespace-nowrap">{saved ? t('events.saved') : t('events.save')}</span>
      </button>
      {error && (
        <span role="alert" className="text-[11px] font-medium text-[#BE123C]">
          {error}
        </span>
      )}
    </div>
  );
}
