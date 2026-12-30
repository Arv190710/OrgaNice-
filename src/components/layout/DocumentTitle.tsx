'use client';

import { useEffect } from 'react';
import { useI18n, type TranslationValues } from '@/lib/i18n';

export function DocumentTitle({
  k,
  values,
  suffix = 'OrgaNice',
}: {
  k: string;
  values?: TranslationValues;
  suffix?: string;
}) {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t(k, values)} | ${suffix}`;
  }, [k, suffix, t, values]);
  return null;
}
