'use client';

import { useI18n } from '@/lib/i18n';

export function LocalizedEventCategory({ category }: { category: string }) {
  const { t } = useI18n();
  const key = `labels.eventCategory.${category}`;
  const translated = t(key);
  return <>{translated === key ? category.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedOrgRole({ role }: { role?: string | null }) {
  const { t } = useI18n();
  if (!role) return <>{t('labels.orgRole.NONE')}</>;
  const key = `labels.orgRole.${role}`;
  const translated = t(key);
  return <>{translated === key ? role.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedPartnerRole({ role }: { role: string }) {
  const { t } = useI18n();
  const key = `labels.partnerRole.${role}`;
  const translated = t(key);
  return <>{translated === key ? role.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedProposalType({ proposalType }: { proposalType: string }) {
  const { t } = useI18n();
  const key = `labels.proposalType.${proposalType}`;
  const translated = t(key);
  return <>{translated === key ? proposalType.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedVerificationStatus({ status }: { status?: string | null }) {
  const { t } = useI18n();
  const code = status || 'NONE';
  const key = `labels.verificationStatus.${code}`;
  const translated = t(key);
  return <>{translated === key ? code.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedParticipationRole({ role }: { role?: string | null }) {
  const { t } = useI18n();
  if (!role) return null;
  const key = `labels.participationRole.${role}`;
  const translated = t(key);
  return <>{translated === key ? role.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedParticipationStatus({ status }: { status?: string | null }) {
  const { t } = useI18n();
  if (!status) return null;
  const key = `labels.participationStatus.${status}`;
  const translated = t(key);
  return <>{translated === key ? status.replaceAll('_', ' ') : translated}</>;
}

export function LocalizedRecommendationReason({ reason }: { reason: string }) {
  const { t } = useI18n();
  if (reason.startsWith('Because you follow #')) {
    return <>{t('eventsFlow.reasonFollowTag', { tag: reason.slice('Because you follow #'.length) })}</>;
  }
  if (reason.startsWith('Related to your interest in #')) {
    return <>{t('eventsFlow.reasonRelatedTag', { tag: reason.slice('Related to your interest in #'.length) })}</>;
  }
  if (reason.startsWith('Popular in #')) {
    return <>{t('eventsFlow.reasonPopularTag', { tag: reason.slice('Popular in #'.length) })}</>;
  }
  if (reason === 'New event from an organization you follow') {
    return <>{t('eventsFlow.reasonFollowedOrg')}</>;
  }
  if (reason.startsWith('Upcoming near ')) {
    return <>{t('eventsFlow.reasonUpcomingNear', { loc: reason.slice('Upcoming near '.length) })}</>;
  }
  if (reason === 'Outside your current interests') {
    return <>{t('eventsFlow.reasonOutsideInterests')}</>;
  }
  return <>{reason}</>;
}

export function LocalizedDateTime({
  value,
  withTime = true,
  fallback = '',
}: {
  value?: string | null;
  withTime?: boolean;
  fallback?: string;
}) {
  const { locale, t } = useI18n();
  if (!value) return <>{fallback || t('common.dateUnavailable')}</>;
  const parsed = new Date(value);
  if (!Number.isFinite(parsed.getTime())) return <>{fallback || t('common.dateUnavailable')}</>;
  const intlLocale = locale === 'id' ? 'id-ID' : 'en-GB';
  return (
    <time dateTime={value}>
      {new Intl.DateTimeFormat(intlLocale, {
        timeZone: 'Asia/Jakarta',
        dateStyle: 'medium',
        ...(withTime ? { timeStyle: 'short' } : {}),
      }).format(parsed)}
      {withTime ? ' WIB' : ''}
    </time>
  );
}
