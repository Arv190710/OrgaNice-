'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Briefcase,
  Building2,
  Calendar,
  CalendarSearch,
  CheckCircle2,
  Megaphone,
  Send,
  Users,
} from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import { TagChip } from '@/components/ui/TagChip';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { useI18n } from '@/lib/i18n';
import {
  COLLABORATION_PROPOSAL_TYPES,
  type CollaborationProposalType,
  type DiscoverableCollaborationTarget,
  type DiscoverablePromotionOrg,
  type PartnerHubFilters,
  type PartnerHubSection,
  type PartnerOpportunity,
  type PromoterCollaborationRequest,
} from '@/lib/partners';
import type { AccountOrganization } from '@/lib/organizations';
import { OrganizationVerifiedBadge, PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { LocalizedEventCategory, LocalizedProposalType } from '@/components/ui/LocalizedLabels';
import { PartnerOpportunitiesPanel } from '@/components/partners/PartnerOpportunitiesPanel';

/**
 * Interactive Promoter workspace organized into four functional mini-pages (`orgs`, `collaborations`,
 * `campaigns`, `events`) synced to `?section=` so users work inside focused views without vertical bloat.
 */
export function PromoterWorkspace({
  initialSection = 'orgs',
  filters,
  signedIn,
  isPromoter,
  activePromotionOrgId,
  promotionOrgs,
  accountPromotionOrgs,
  targets,
  outgoingRequests,
  opportunities = [],
}: {
  initialSection?: PartnerHubSection;
  filters: Pick<PartnerHubFilters, 'q' | 'category' | 'openCommittee'>;
  signedIn: boolean;
  isPromoter: boolean;
  activePromotionOrgId: string | null;
  promotionOrgs: DiscoverablePromotionOrg[];
  accountPromotionOrgs: AccountOrganization[];
  targets: DiscoverableCollaborationTarget[];
  outgoingRequests: PromoterCollaborationRequest[];
  opportunities?: PartnerOpportunity[];
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [activeSection, setActiveSection] = useState<PartnerHubSection>(initialSection);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Create promotion org form
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgCategory, setOrgCategory] = useState('Event Promotion & Media');
  const [orgMission, setOrgMission] = useState('');
  const [orgHub, setOrgHub] = useState('');
  const [orgWebsite, setOrgWebsite] = useState('');

  // Collaboration request form
  const [targetOrgId, setTargetOrgId] = useState(targets[0]?.id || '');
  const [targetMemberId, setTargetMemberId] = useState('');
  const [proposalTitle, setProposalTitle] = useState('');
  const [proposalType, setProposalType] = useState<CollaborationProposalType>('EVENT_PROMOTION');
  const [proposalMessage, setProposalMessage] = useState('');

  const selectedTarget = targets.find((org) => org.id === targetOrgId) || null;
  const activePromotionOrg =
    accountPromotionOrgs.find(
      (org) => org.id === activePromotionOrgId && org.membershipStatus === 'ACTIVE'
    ) || null;
  const activeMemberships = accountPromotionOrgs.filter(
    (org) => org.orgType === 'PROMOTION' && org.membershipStatus === 'ACTIVE'
  );
  const acceptedCampaigns = outgoingRequests.filter((req) => req.status === 'ACCEPTED');

  function selectSection(next: PartnerHubSection) {
    setActiveSection(next);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      url.searchParams.set('section', next);
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  }

  async function togglePromoter(enable: boolean) {
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/promoter', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'toggle', enable }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || t('partnersFlow.togglePromoterError'));
      setMessage(
        enable ? t('partnersFlow.togglePromoterSuccessOn') : t('partnersFlow.togglePromoterSuccessOff')
      );
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.togglePromoterError'));
    } finally {
      setBusy(false);
    }
  }

  async function selectPromotionOrg(organizationId: string | null) {
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/promoter', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'selectOrg', organizationId }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message || t('partnersFlow.selectOrgError'));
      setMessage(t('partnersFlow.selectOrgSuccess'));
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.selectOrgError'));
    } finally {
      setBusy(false);
    }
  }

  async function createPromotionOrg(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/promoter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: orgName,
          slug: orgSlug,
          category: orgCategory,
          mission: orgMission,
          institutionAffiliation: orgHub,
          websiteUrl: orgWebsite,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.organization?.id) {
        throw new Error(result.error?.message || t('partnersFlow.createOrgError'));
      }
      setOrgName('');
      setOrgSlug('');
      setOrgMission('');
      setOrgHub('');
      setOrgWebsite('');
      setMessage(t('partnersFlow.createOrgSuccess', { name: result.organization.name }));
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.createOrgError'));
    } finally {
      setBusy(false);
    }
  }

  async function requestJoinPromotionOrg(orgId: string) {
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/organizations/${orgId}/membership`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'REQUEST' }),
      });
      const result = await response.json();
      if (!response.ok || !result.membership?.id) {
        throw new Error(result.error?.message || t('partnersFlow.joinOrgError'));
      }
      setMessage(t('partnersFlow.joinOrgSuccess'));
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.joinOrgError'));
    } finally {
      setBusy(false);
    }
  }

  async function sendCollaboration(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch('/api/collaborations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetOrganizationId: targetOrgId,
          targetMemberUserId: targetMemberId || null,
          title: proposalTitle,
          proposalType,
          message: proposalMessage,
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.request?.id) {
        throw new Error(result.error?.message || t('partnersFlow.collabSentError'));
      }
      setProposalTitle('');
      setProposalMessage('');
      setTargetMemberId('');
      setMessage(t('partnersFlow.collabSentSuccess'));
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.collabSentError'));
    } finally {
      setBusy(false);
    }
  }

  async function withdrawRequest(request: PromoterCollaborationRequest) {
    if (busy || refreshing) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(`/api/collaborations/${request.id}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ expectedRevision: request.revision }),
      });
      const result = await response.json();
      if (!response.ok || !result.request?.id) {
        throw new Error(result.error?.message || t('partnersFlow.withdrawError'));
      }
      setMessage(t('partnersFlow.withdrawSuccess'));
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : t('partnersFlow.withdrawError'));
    } finally {
      setBusy(false);
    }
  }

  const tabs: Array<{ key: PartnerHubSection; label: string; icon: typeof Building2 }> = [
    { key: 'orgs', label: t('partnersFlow.tabOrgs'), icon: Building2 },
    {
      key: 'collaborations',
      label: t('partnersFlow.tabCollaborations', { count: outgoingRequests.length }),
      icon: Send,
    },
    {
      key: 'campaigns',
      label: t('partnersFlow.tabCampaigns', { count: acceptedCampaigns.length }),
      icon: Briefcase,
    },
    {
      key: 'events',
      label: t('partnersFlow.tabEvents', { count: opportunities.length }),
      icon: CalendarSearch,
    },
  ];

  function renderUnlockCard() {
    return (
      <section className="rounded-2xl border border-[#CFE0D4] bg-[#FAFBF8] p-6 space-y-3">
        <h3 className="text-base font-bold text-[#0F1F18]">{t('partnersFlow.unlockTitle')}</h3>
        <p className="max-w-2xl text-sm text-[#475B50]">{t('partnersFlow.unlockDesc')}</p>
        <button
          type="button"
          disabled={busy || refreshing}
          onClick={() => void togglePromoter(true)}
          className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
        >
          {t('partnersFlow.enablePromoter')}
        </button>
      </section>
    );
  }

  return (
    <section aria-labelledby={signedIn ? 'promoter-workspace-heading' : undefined} className="space-y-6">
      {signedIn ? (
        <div className="editorial-surface relative overflow-hidden rounded-2xl p-5 sm:p-6">
          <svg
            aria-hidden="true"
            viewBox="0 0 120 120"
            className="pointer-events-none absolute -right-4 -top-4 size-32 text-[#064E3B]/[0.06]"
          >
            <path
              fill="currentColor"
              d="M104 16C62 18 28 46 22 92c-1 6 4 10 10 9 46-6 74-40 76-82 0-2-2-3-4-3zm-54 58c10-16 24-30 42-40-12 18-24 32-42 40z"
            />
          </svg>
          <div className="relative space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex min-w-0 items-start gap-3.5 sm:items-center sm:gap-4">
                <div
                  aria-hidden="true"
                  className="flex size-12 shrink-0 items-center justify-center rounded-full border border-[#CFE0D4] bg-[#064E3B] text-white shadow-[var(--shadow-card)] sm:size-14"
                >
                  <Megaphone className="size-5 sm:size-6" />
                </div>
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 id="promoter-workspace-heading" className="text-lg font-bold text-[#0F1F18]">
                      {t('partnersFlow.identityHeading')}
                    </h2>
                    <PromoterOrgTag
                      isPromoter={isPromoter}
                      organizationName={activePromotionOrg?.name}
                      organizationSlug={activePromotionOrg?.slug}
                    />
                  </div>
                  <p className="text-sm text-[#475B50]">{t('partnersFlow.identityDesc')}</p>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || refreshing}
                onClick={() => void togglePromoter(!isPromoter)}
                className={`btn-tactile min-h-11 shrink-0 rounded-full px-5 py-2 text-sm font-semibold disabled:opacity-50 ${
                  isPromoter
                    ? 'border border-[#CFE0D4] bg-white text-[#064E3B] hover:bg-[#EEF5F0]'
                    : 'bg-[#064E3B] text-white hover:bg-[#043927]'
                }`}
              >
                {isPromoter ? t('partnersFlow.pausePromoter') : t('partnersFlow.enablePromoter')}
              </button>
            </div>

            {activeMemberships.length > 0 && (
              <div className="flex flex-col gap-3 rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
                <label className="flex flex-1 flex-col gap-1.5 text-sm font-semibold text-[#0F1F18] sm:flex-row sm:items-center sm:gap-3">
                  <span className="shrink-0">{t('partnersFlow.activeTagLabel')}</span>
                  <select
                    value={activePromotionOrg?.id || ''}
                    disabled={busy || refreshing}
                    onChange={(event) => void selectPromotionOrg(event.target.value || null)}
                    className="min-h-10 w-full rounded-xl border border-[#DFE7E0] bg-white px-3 py-1.5 text-sm font-medium text-[#0F1F18] sm:max-w-xs"
                  >
                    <option value="">{t('partnersFlow.noActiveTag')}</option>
                    {activeMemberships.map((org) => (
                      <option key={org.id} value={org.id}>
                        {org.name} ({t(`labels.orgRole.${org.membershipRole}`)})
                      </option>
                    ))}
                  </select>
                </label>

                {activePromotionOrg && (
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <Link
                      href={`/org/${activePromotionOrg.slug}`}
                      className="btn-tactile inline-flex min-h-10 items-center rounded-xl border border-[#047857]/30 bg-white px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                    >
                      {t('partnersFlow.viewTrustProfile')}
                    </Link>
                    <Link
                      href={`/org/${activePromotionOrg.id}/manage`}
                      className="btn-tactile inline-flex min-h-10 items-center rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#043927]"
                    >
                      {t('partnersFlow.editTrustProfile')}
                    </Link>
                  </div>
                )}
              </div>
            )}

            {message && (
              <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
                {message}
              </p>
            )}
            {error && (
              <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-900">
                {error}
              </p>
            )}
          </div>
        </div>
      ) : (
        <section className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-6 space-y-3">
          <h2 className="text-lg font-bold text-[#0C1712]">{t('partnersFlow.signInTitle')}</h2>
          <p className="text-sm text-[#4B5E54]">{t('partnersFlow.signInDesc')}</p>
          <Link
            href="/login?next=%2Fpartners"
            className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B]"
          >
            {t('partnersFlow.signInBtn')}
          </Link>
        </section>
      )}

      <nav
        aria-label={t('partnersFlow.navTabsAria')}
        className="flex flex-wrap gap-2 rounded-2xl border border-[#DFE7E0] bg-white p-2 shadow-[var(--shadow-card)]"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const selected = activeSection === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              aria-pressed={selected}
              onClick={() => selectSection(tab.key)}
              className={`btn-tactile inline-flex min-h-11 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-colors ${
                selected
                  ? 'bg-[#064E3B] text-white'
                  : 'text-[#475B50] hover:bg-[#EEF5F0] hover:text-[#064E3B]'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {activeSection === 'events' && (
        <PartnerOpportunitiesPanel filters={filters} opportunities={opportunities} />
      )}

      {activeSection !== 'events' && !signedIn && (
        <section className="rounded-2xl border border-[#DFE7E0] bg-[#FAFBF8] p-6 space-y-3">
          <h3 className="text-base font-bold text-[#0F1F18]">{t('partnersFlow.signInTitle')}</h3>
          <p className="text-sm text-[#475B50]">{t('partnersFlow.signInDesc')}</p>
          <Link
            href="/login?next=%2Fpartners"
            className="btn-tactile inline-flex min-h-11 items-center rounded-full bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927]"
          >
            {t('partnersFlow.signInBtn')}
          </Link>
        </section>
      )}

      {signedIn && activeSection === 'orgs' && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={createPromotionOrg}
            aria-labelledby="create-promotion-org-heading"
            className="rounded-2xl border border-[#CFE0D4] bg-[#EEF5F0] p-5 shadow-[var(--shadow-card)] sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 id="create-promotion-org-heading" className="flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                  <Building2 className="size-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  <span>{t('partnersFlow.createHeading')}</span>
                </h3>
                <p className="text-sm text-[#475B50]">{t('partnersFlow.createDesc')}</p>
              </div>
              <div className="hidden size-20 shrink-0 overflow-hidden rounded-2xl border border-[#CFE0D4] bg-[#EBF0EC] sm:block">
                <MediaImage
                  src="/images/ui/promoter-megaphone.jpg"
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            <div>
              <label htmlFor="promo-org-name" className="block text-sm font-semibold text-[#0C1712]">
                {t('partnersFlow.promoNameLabel')}
              </label>
              <input
                id="promo-org-name"
                required
                minLength={2}
                maxLength={100}
                value={orgName}
                onChange={(event) => setOrgName(event.target.value)}
                placeholder={t('partnersFlow.promoNamePlaceholder')}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label htmlFor="promo-org-slug" className="block text-sm font-semibold text-[#0C1712]">
                {t('partnersFlow.promoSlugLabel')}
              </label>
              <input
                id="promo-org-slug"
                required
                minLength={2}
                maxLength={100}
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                value={orgSlug}
                onChange={(event) => setOrgSlug(event.target.value)}
                placeholder={t('partnersFlow.promoSlugPlaceholder')}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
              <p className="mt-1 text-xs text-[#4B5E54]">{t('partnersFlow.promoSlugHelp')}</p>
            </div>

            <div>
              <label htmlFor="promo-org-category" className="block text-sm font-semibold text-[#0C1712]">
                {t('partnersFlow.promoCategoryLabel')}
              </label>
              <input
                id="promo-org-category"
                required
                minLength={2}
                maxLength={100}
                value={orgCategory}
                onChange={(event) => setOrgCategory(event.target.value)}
                className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
              />
            </div>

            <details className="rounded-xl border border-[#CFE0D4] bg-white/80 p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-[#064E3B]">
                {t('partnersFlow.optionalTrustSummary')}
              </summary>
              <div className="mt-3 space-y-3">
                <div>
                  <label htmlFor="promo-org-mission" className="block text-xs font-semibold text-[#0C1712]">
                    {t('partnersFlow.promoMissionOptional')}
                  </label>
                  <textarea
                    id="promo-org-mission"
                    rows={2}
                    maxLength={2000}
                    value={orgMission}
                    onChange={(event) => setOrgMission(event.target.value)}
                    placeholder={t('partnersFlow.promoMissionPlaceholder')}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="promo-org-hub" className="block text-xs font-semibold text-[#0C1712]">
                    {t('partnersFlow.promoHubOptional')}
                  </label>
                  <input
                    id="promo-org-hub"
                    maxLength={150}
                    value={orgHub}
                    onChange={(event) => setOrgHub(event.target.value)}
                    className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="promo-org-website" className="block text-xs font-semibold text-[#0C1712]">
                    {t('partnersFlow.promoWebsiteOptional')}
                  </label>
                  <input
                    id="promo-org-website"
                    type="url"
                    maxLength={1000}
                    value={orgWebsite}
                    onChange={(event) => setOrgWebsite(event.target.value)}
                    placeholder="https://"
                    className="mt-1 min-h-10 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>
              </div>
            </details>

            <button
              type="submit"
              disabled={busy || refreshing}
              className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
            >
              {busy ? t('partnersFlow.creating') : t('partnersFlow.createBtn')}
            </button>
          </form>

          <div className="editorial-surface rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                  <Users className="size-4 shrink-0 text-[#064E3B]" aria-hidden="true" />
                  <span>{t('partnersFlow.joinHeading')}</span>
                </h3>
                <p className="text-sm text-[#475B50]">{t('partnersFlow.joinDesc')}</p>
              </div>
              <div className="hidden size-20 shrink-0 overflow-hidden rounded-2xl border border-[#CFE0D4] bg-[#EBF0EC] sm:block">
                <MediaImage
                  src="/images/ui/promoter-handshake.jpg"
                  alt=""
                  className="h-full w-full object-cover"
                />
              </div>
            </div>

            {promotionOrgs.length === 0 ? (
              <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
                {t('partnersFlow.noPromoOrgs')}
              </p>
            ) : (
              <ul className="space-y-3" aria-label={t('partnersFlow.joinHeading')}>
                {promotionOrgs.map((org) => (
                  <li
                    key={org.id}
                    className="flex flex-col gap-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3.5 sm:flex-row sm:items-start sm:justify-between"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-start gap-1.5">
                        <Link
                          href={`/org/${org.slug}`}
                          className="font-semibold text-[#0C1712] hover:underline break-words"
                        >
                          {org.name}
                        </Link>
                        {org.verifiedStatus === 'VERIFIED' && (
                          <span className="mt-0.5 shrink-0">
                            <OrganizationVerifiedBadge verified compact />
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#4B5E54]">
                        {t('partnersFlow.activeMembersSummary', {
                          category: org.category,
                          count: org.memberCount,
                          word: t(
                            org.memberCount === 1
                              ? 'orgsFlow.activeMemberOne'
                              : 'orgsFlow.activeMemberMany'
                          ),
                        })}
                      </p>
                      {org.mission && (
                        <p className="line-clamp-2 text-xs text-[#475B50]">{org.mission}</p>
                      )}
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        href={`/org/${org.slug}`}
                        className="btn-tactile inline-flex min-h-10 items-center rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                      >
                        {t('partnersFlow.viewProfileBtn')}
                      </Link>

                      {org.viewerStatus === 'ACTIVE' ? (
                        org.isActiveTag ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-900">
                            <CheckCircle2 className="size-3.5" aria-hidden="true" />
                            <span>{t('partnersFlow.activeTagBadge')}</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={busy || refreshing}
                            onClick={() => void selectPromotionOrg(org.id)}
                            className="btn-tactile min-h-10 rounded-lg border border-[rgba(4,57,39,0.2)] bg-white px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                          >
                            {t('partnersFlow.useAsTag')}
                          </button>
                        )
                      ) : org.viewerStatus === 'PENDING' ? (
                        <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-950">
                          {t('partnersFlow.requestPendingBadge')}
                        </span>
                      ) : org.openRecruitment ? (
                        <button
                          type="button"
                          disabled={busy || refreshing}
                          onClick={() => void requestJoinPromotionOrg(org.id)}
                          className="btn-tactile min-h-10 rounded-lg border border-[rgba(4,57,39,0.24)] bg-white px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                        >
                          {t('partnersFlow.joinPromoOrgBtn')}
                        </button>
                      ) : (
                        <span className="text-xs text-[#4B5E54]">{t('partnersFlow.recruitmentClosed')}</span>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {signedIn && activeSection === 'collaborations' && (
        !isPromoter ? (
          renderUnlockCard()
        ) : (
          <div className="space-y-6">
            <section aria-labelledby="promoter-opportunity-discovery-heading" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h3 id="promoter-opportunity-discovery-heading" className="text-lg font-bold text-[#0F1F18]">
                    {t('partnersFlow.opportunityDiscoveryHeading')}
                  </h3>
                  <p className="text-xs text-[#475B50]">
                    {t('partnersFlow.opportunityDiscoveryDesc')}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => selectSection('events')}
                  className="text-xs font-semibold text-[#064E3B] hover:underline"
                >
                  {t('partnersFlow.browseOpenEvents')}
                </button>
              </div>

              {targets.length > 0 ? (
                <div className="grid gap-4 md:grid-cols-2">
                  {targets.slice(0, 6).map((target) => {
                    const existingRequest = outgoingRequests.find(
                      (r) => r.targetOrganizationId === target.id
                    );
                    const relatedEvent = opportunities.find(
                      (opp) => opp.organization_id === target.id
                    );
                    return (
                      <article
                        key={target.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)]"
                      >
                        <div className="space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex min-w-0 items-center gap-2.5">
                              <AvatarBadge name={target.name} className="size-10 shrink-0 text-xs" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <Link
                                    href={`/org/${target.slug}`}
                                    className="truncate text-sm font-bold text-[#0F1F18] hover:text-[#064E3B]"
                                  >
                                    {target.name}
                                  </Link>
                                  {target.verifiedStatus === 'VERIFIED' && (
                                    <span className="shrink-0">
                                      <OrganizationVerifiedBadge verified compact />
                                    </span>
                                  )}
                                </div>
                                <p className="text-xs text-[#047857]">
                                  <LocalizedEventCategory category={target.category} />
                                </p>
                              </div>
                            </div>
                            <span
                              className={`shrink-0 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                                existingRequest?.status === 'ACCEPTED'
                                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                  : existingRequest?.status === 'PENDING'
                                    ? 'border-amber-200 bg-amber-50 text-amber-950'
                                    : 'border-[#DFE7E0] bg-[#EEF5F0] text-[#064E3B]'
                              }`}
                            >
                              {existingRequest
                                ? t(`labels.collaborationStatus.${existingRequest.status}`)
                                : t('labels.collaborationStatus.OPEN')}
                            </span>
                          </div>

                          {target.mission && (
                            <p className="line-clamp-2 text-xs leading-relaxed text-[#475B50]">
                              {target.mission}
                            </p>
                          )}

                          {relatedEvent && (
                            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#0F1F18]">
                              <Calendar className="size-3.5 text-[#047857]" aria-hidden="true" />
                              <span>
                                {t('partnersFlow.upcomingEventInline', {
                                  title: relatedEvent.event_title,
                                  date: relatedEvent.event_date,
                                })}
                              </span>
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7E0]/70 pt-2.5">
                          <TagChip tag={target.category} size="xs" variant="subtle" />
                          <button
                            type="button"
                            onClick={() => {
                              setTargetOrgId(target.id);
                              setTargetMemberId('');
                              if (relatedEvent && !proposalTitle) {
                                setProposalTitle(`Promote ${relatedEvent.event_title}`.slice(0, 140));
                              }
                              const titleInput = window.document.getElementById('collab-title');
                              titleInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              titleInput?.focus();
                            }}
                            className="btn-tactile inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#043927]"
                          >
                            {t('partnersFlow.requestCollabBtn')}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              ) : (
                <p className="rounded-2xl border border-[#DFE7E0] bg-white p-4 text-sm text-[#475B50]">
                  {t('partnersFlow.noCollabTargets')}
                </p>
              )}
            </section>

            <div className="grid gap-6 lg:grid-cols-2">
              <form
                onSubmit={sendCollaboration}
                aria-labelledby="send-collaboration-heading"
                className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h3 id="send-collaboration-heading" className="flex items-center gap-2 text-base font-bold text-[#0C1712]">
                    <Send className="size-4 text-[#043927]" aria-hidden="true" />
                    <span>{t('partnersFlow.sendCollabHeading')}</span>
                  </h3>
                  <p className="text-sm text-[#4B5E54]">{t('partnersFlow.sendCollabDesc')}</p>
                </div>

                {targets.length === 0 ? (
                  <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
                    {t('partnersFlow.noTargetsInForm')}
                  </p>
                ) : (
                  <>
                    <div>
                      <label htmlFor="collab-target-org" className="block text-sm font-semibold text-[#0C1712]">
                        {t('partnersFlow.targetOrgLabel')}
                      </label>
                      <select
                        id="collab-target-org"
                        required
                        value={targetOrgId}
                        onChange={(event) => {
                          setTargetOrgId(event.target.value);
                          setTargetMemberId('');
                        }}
                        className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      >
                        {targets.map((org) => (
                          <option key={org.id} value={org.id}>
                            {org.name} ({org.category})
                          </option>
                        ))}
                      </select>
                    </div>

                    {selectedTarget && selectedTarget.leaders.length > 0 && (
                      <div>
                        <label htmlFor="collab-target-leader" className="block text-sm font-semibold text-[#0C1712]">
                          {t('partnersFlow.targetLeaderLabel')}
                        </label>
                        <select
                          id="collab-target-leader"
                          value={targetMemberId}
                          onChange={(event) => setTargetMemberId(event.target.value)}
                          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          <option value="">{t('partnersFlow.allLeadersOption')}</option>
                          {selectedTarget.leaders.map((leader) => (
                            <option key={leader.userId} value={leader.userId}>
                              {leader.name} ({t(`labels.orgRole.${leader.role}`)})
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="grid gap-3 sm:grid-cols-2">
                      <div>
                        <label htmlFor="collab-type" className="block text-sm font-semibold text-[#0C1712]">
                          {t('partnersFlow.proposalTypeLabel')}
                        </label>
                        <select
                          id="collab-type"
                          value={proposalType}
                          onChange={(event) =>
                            setProposalType(event.target.value as CollaborationProposalType)
                          }
                          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                          {COLLABORATION_PROPOSAL_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {t(`labels.proposalType.${type}`)}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="collab-title" className="block text-sm font-semibold text-[#0C1712]">
                          {t('partnersFlow.proposalTitleLabel')}
                        </label>
                        <input
                          id="collab-title"
                          required
                          minLength={3}
                          maxLength={140}
                          value={proposalTitle}
                          onChange={(event) => setProposalTitle(event.target.value)}
                          placeholder={t('partnersFlow.promoTitlePlaceholder')}
                          className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="collab-message" className="block text-sm font-semibold text-[#0C1712]">
                        {t('partnersFlow.proposalScopeLabel')}
                      </label>
                      <textarea
                        id="collab-message"
                        required
                        minLength={10}
                        maxLength={2000}
                        rows={4}
                        value={proposalMessage}
                        onChange={(event) => setProposalMessage(event.target.value)}
                        placeholder={t('partnersFlow.proposalScopePlaceholder')}
                        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={busy || refreshing}
                      className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                    >
                      {busy ? t('partnersFlow.sending') : t('partnersFlow.sendCollabBtn')}
                    </button>
                  </>
                )}
              </form>

              <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 sm:p-6 space-y-4">
                <h3 className="text-base font-bold text-[#0C1712]">
                  {t('partnersFlow.sentCollabHeading')}
                </h3>
                {outgoingRequests.length === 0 ? (
                  <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
                    {t('partnersFlow.noSentCollab')}
                  </p>
                ) : (
                  <ul className="space-y-3" aria-label={t('partnersFlow.sentCollabHeading')}>
                    {outgoingRequests.map((req) => (
                      <li
                        key={req.id}
                        className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 space-y-2"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="font-bold text-[#0C1712] break-words">{req.title}</p>
                            <p className="text-xs text-[#4B5E54]">
                              {t('partnersFlow.toOrgPrefix')}{' '}
                              <Link
                                href={`/org/${req.targetOrganizationSlug}`}
                                className="font-semibold text-[#043927] underline"
                              >
                                {req.targetOrganizationName}
                              </Link>
                              {req.targetMemberName ? ` (${req.targetMemberName})` : ''}
                            </p>
                          </div>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                              req.status === 'ACCEPTED'
                                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                                : req.status === 'DECLINED'
                                  ? 'border-rose-200 bg-rose-50 text-rose-900'
                                  : req.status === 'WITHDRAWN'
                                    ? 'border-slate-200 bg-slate-100 text-slate-700'
                                    : 'border-amber-200 bg-amber-50 text-amber-950'
                            }`}
                          >
                            {t(`labels.collaborationStatus.${req.status}`)}
                          </span>
                        </div>
                        <p className="text-sm text-[#0C1712] whitespace-pre-wrap break-words">
                          {req.message}
                        </p>
                        {req.reviewNotes && (
                          <p className="rounded-lg border border-[rgba(4,57,39,0.1)] bg-white px-3 py-2 text-xs text-[#4B5E54]">
                            {t('partnersFlow.leaderResponse', { notes: req.reviewNotes })}
                          </p>
                        )}
                        {req.status === 'PENDING' && (
                          <button
                            type="button"
                            disabled={busy || refreshing}
                            onClick={() => void withdrawRequest(req)}
                            className="btn-tactile min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0C1712] hover:bg-slate-50"
                          >
                            {t('partnersFlow.withdrawRequestBtn')}
                          </button>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        )
      )}

      {signedIn && activeSection === 'campaigns' && (
        !isPromoter ? (
          renderUnlockCard()
        ) : (
          <section
            aria-labelledby="promoter-my-campaigns-heading"
            className="rounded-2xl border border-[#DFE7E0] bg-white p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 id="promoter-my-campaigns-heading" className="inline-flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                  <Briefcase className="size-4 text-[#047857]" aria-hidden="true" />
                  <span>{t('partnersFlow.myCampaignsHeading')}</span>
                </h3>
                <p className="text-xs text-[#475B50]">{t('partnersFlow.myCampaignsDesc')}</p>
              </div>
              <button
                type="button"
                onClick={() => selectSection('collaborations')}
                className="btn-tactile inline-flex min-h-10 items-center rounded-xl border border-[#CFE0D4] bg-white px-3.5 text-xs font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
              >
                {t('partnersFlow.quickJumpDiscover')}
              </button>
            </div>

            {acceptedCampaigns.length === 0 ? (
              <p className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 text-sm text-[#475B50]">
                {t('partnersFlow.noCampaigns')}
              </p>
            ) : (
              <div className="grid gap-3 md:grid-cols-2">
                {acceptedCampaigns.map((campaign) => (
                  <article
                    key={campaign.id}
                    className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h4 className="font-bold text-[#0F1F18] break-words">{campaign.title}</h4>
                        <Link
                          href={`/org/${campaign.targetOrganizationSlug}`}
                          className="text-xs font-semibold text-[#064E3B] hover:underline"
                        >
                          {t('partnersFlow.partnerPrefix', { name: campaign.targetOrganizationName })}
                        </Link>
                      </div>
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        {t('partnersFlow.activeCampaignBadge')}
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#475B50]">
                      {campaign.message}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7E0]/70 pt-2 text-[11px] text-[#475B50]">
                      <LocalizedProposalType proposalType={campaign.proposalType} />
                      <span>
                        {t('partnersFlow.startedPrefix', {
                          date: (campaign.respondedAt || campaign.createdAt).slice(0, 10),
                        })}
                      </span>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )
      )}

      {selectedTarget && selectedTarget.leaders.some((l) => l.isPersonalVerified) && (
        <p className="sr-only">
          {t('partnersFlow.verifiedLeadersSr')} <PersonalVerifiedBadge verified />.
        </p>
      )}
    </section>
  );
}
