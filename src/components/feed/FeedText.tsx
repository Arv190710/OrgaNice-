'use client';

import { useI18n, type TranslationValues } from '@/lib/i18n';

export function FeedText({ k, values }: { k: string; values?: TranslationValues }) {
  const { t } = useI18n();
  return <>{t(k, values)}</>;
}
