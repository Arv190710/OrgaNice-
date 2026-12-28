'use client';

import { useI18n } from '@/lib/i18n';

export function TopicsSearchInput({ defaultValue }: { defaultValue: string }) {
  const { t } = useI18n();
  return (
    <input
      id="tags-search-input"
      type="search"
      name="q"
      defaultValue={defaultValue}
      placeholder={t('topics.searchPlaceholder')}
      maxLength={60}
      className="w-full min-w-0 bg-transparent text-sm text-[#0F1F18] placeholder:text-[#475B50] focus:outline-none"
    />
  );
}
