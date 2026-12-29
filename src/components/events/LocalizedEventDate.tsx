'use client';

import { useI18n } from '@/lib/i18n';

export function LocalizedEventDate({ isoDate }: { isoDate: string }) {
  const { locale } = useI18n();
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return <>{isoDate}</>;
  const intlLocale = locale === 'id' ? 'id-ID' : 'en-US';
  return (
    <>
      {new Intl.DateTimeFormat(intlLocale, {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        timeZone: 'UTC',
      }).format(parsed)}
    </>
  );
}

export function LocalizedEventMonth({ isoDate }: { isoDate: string }) {
  const { locale } = useI18n();
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return <>TBD</>;
  const intlLocale = locale === 'id' ? 'id-ID' : 'en-US';
  return (
    <>
      {parsed
        .toLocaleString(intlLocale, { month: 'short', timeZone: 'UTC' })
        .replace(/\.$/, '')
        .toUpperCase()}
    </>
  );
}
