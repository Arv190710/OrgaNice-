'use client';

import { useI18n } from '@/lib/i18n';

export function InstitutionFilterInput({ defaultValue, className }: { defaultValue: string; className: string }) {
  const { t } = useI18n();
  return (
    <input
      className={className}
      name="institution"
      maxLength={150}
      defaultValue={defaultValue}
      placeholder={t('connections.filters.institutionPlaceholder')}
    />
  );
}
