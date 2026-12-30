'use client';

import { useEffect } from 'react';
import { useI18n } from '@/lib/i18n';

export function OrganizationDashboardDocumentTitle() {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t('organizationDashboard.title')} | OrgaNice`;
  }, [t]);
  return null;
}
