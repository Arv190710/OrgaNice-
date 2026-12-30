'use client';

import { useEffect } from 'react';
import { useI18n } from '@/lib/i18n';

export function AccountDocumentTitle() {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t('account.title')} | OrgaNice`;
  }, [t]);
  return null;
}
