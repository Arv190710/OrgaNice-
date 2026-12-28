'use client';

import { useI18n } from '@/lib/i18n';

export function EventAvailabilityText({
  remaining,
  max,
  registered,
}: {
  remaining: number;
  max: number;
  registered: number;
}) {
  const { t } = useI18n();
  const values = { remaining, max, registered };
  return t('events.spotsLeft').replace(/\{(remaining|max|registered)\}/g, (_, key: keyof typeof values) => String(values[key]));
}
