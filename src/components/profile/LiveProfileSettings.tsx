'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  Lock,
  Plus,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  User,
} from 'lucide-react';
import { INTEREST_CATALOG, type TagSummary } from '@/lib/discovery';
import type { AccountOrganization } from '@/lib/organizations';
import { personalVerificationStatusLabel, type OwnPersonalVerificationState } from '@/lib/personal-verification';
import {
  isProfileHttpUrl,
  profileDocumentSchema,
  profileVisibilityFields,
  type DiscoveryPreferences,
  type InterestPriorityLevel,
  type ProfileDocument,
} from '@/lib/profiles';
import { normalizeTag } from '@/lib/tags';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { useI18n } from '@/lib/i18n';

export type SettingsSectionId = 'interests' | 'affiliations' | 'verification' | 'privacy' | 'account';

const fieldClass =
  'mt-1 min-h-11 min-w-0 w-full rounded-xl border border-[#DFE7E0] bg-white px-3 py-2 text-sm text-[#0F1F18] placeholder:text-[#475B50] focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20';
const buttonClass =
  'inline-flex min-h-11 cursor-pointer items-center justify-center rounded-xl border border-[#DFE7E0] bg-white px-4 py-2 text-sm font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#F9FAF8] disabled:opacity-50';

const visibilityLabelKeys = {
  email: 'settings.privacy.fields.email',
  institutionAffiliation: 'settings.privacy.fields.institutionAffiliation',
  academicYear: 'settings.privacy.fields.academicYear',
  skills: 'settings.privacy.fields.skills',
  socialLinks: 'settings.privacy.fields.socialLinks',
  eventPreferences: 'settings.privacy.fields.eventPreferences',
  registeredEvents: 'settings.privacy.fields.registeredEvents',
};

const SETTINGS_TABS: { id: SettingsSectionId; labelKey: string; icon: typeof Tag }[] = [
  { id: 'interests', labelKey: 'settings.tabs.interests', icon: Tag },
  { id: 'affiliations', labelKey: 'settings.tabs.affiliations', icon: Building2 },
  { id: 'verification', labelKey: 'settings.tabs.verification', icon: ShieldCheck },
  { id: 'privacy', labelKey: 'settings.tabs.privacy', icon: Lock },
  { id: 'account', labelKey: 'settings.tabs.account', icon: Settings },
];

function sectionFromHash(hash: string): SettingsSectionId | null {
  switch (hash) {
    case '#profile-topics-heading':
      return 'interests';
    case '#profile-affiliations-heading':
      return 'affiliations';
    case '#profile-verification-heading':
      return 'verification';
    case '#profile-privacy-heading':
      return 'privacy';
    case '#profile-account-heading':
      return 'account';
    default:
      return null;
  }
}

function TopicList({
  label,
  addLabel,
  values,
  limit,
  onChange,
}: {
  label: string;
  addLabel: string;
  values: string[];
  limit: number;
  onChange: (values: string[]) => void;
}) {
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');

  function add() {
    const value = draft.trim().replace(/^#+/, '');
    if (!value) return;
    if (values.some((item) => item.toLowerCase() === value.toLowerCase())) {
      setMessage('This entry is already added.');
      return;
    }
    if (values.length >= limit) {
      setMessage(`Use at most ${limit} entries.`);
      return;
    }
    onChange([...values, value]);
    setDraft('');
    setMessage('');
  }

  return (
    <div className="min-w-0 w-full space-y-2">
      <label className="block text-sm font-semibold text-[#0F1F18]">
        {label}
        <input
          aria-label={`Add ${label.toLowerCase()}`}
          maxLength={60}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              add();
            }
          }}
          className={fieldClass}
        />
      </label>
      <div className="flex min-w-0 flex-wrap gap-2">
        {values.map((value) => (
          <span
            key={value}
            className="inline-flex min-w-0 max-w-full items-center rounded-lg border border-[#047857]/30 bg-[#EEF5F0] pl-3 text-sm font-medium text-[#064E3B]"
          >
            <span className="min-w-0 break-all">{value}</span>
            <button
              type="button"
              aria-label={`Remove ${value} from ${label.toLowerCase()}`}
              onClick={() => onChange(values.filter((item) => item !== value))}
              className="min-h-11 min-w-11 cursor-pointer px-2 font-semibold hover:text-[#BE123C]"
            >
              ×
            </button>
          </span>
        ))}
      </div>
      <button type="button" onClick={add} className={buttonClass}>
        {addLabel}
      </button>
      <p className="text-xs text-[#475B50]">
        {values.length} of {limit} entries
      </p>
      {message && (
        <p role="status" className="text-sm font-medium text-amber-900">
          {message}
        </p>
      )}
    </div>
  );
}

export interface LiveProfileSettingsProps {
  initial: ProfileDocument;
  revision: number;
  userId: string;
  initialSection?: SettingsSectionId;
  initialDiscoveryPrefs?: DiscoveryPreferences;
  accountOrganizations?: AccountOrganization[];
  isPersonalVerified?: boolean;
  isPromoter?: boolean;
  promotionOrganization?: { id: string; name: string; slug: string } | null;
  ownVerification?: OwnPersonalVerificationState | null;
  availableTags?: TagSummary[];
}

export function LiveProfileSettings({
  initial,
  revision: initialRevision,
  userId,
  initialSection = 'interests',
  initialDiscoveryPrefs = {
    preferredLocation: '',
    interestPriorities: {},
    notifyFollowedTags: true,
  },
  accountOrganizations = [],
  isPersonalVerified = false,
  isPromoter = false,
  promotionOrganization = null,
  ownVerification = null,
  availableTags = [],
}: LiveProfileSettingsProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [activeSection, setActiveSection] = useState<SettingsSectionId>(initialSection);
  const [document, setDocument] = useState(initial);
  const [savedDocument, setSavedDocument] = useState(initial);
  const [discoveryPrefs, setDiscoveryPrefs] = useState<DiscoveryPreferences>(initialDiscoveryPrefs);
  const [savedDiscoveryPrefs, setSavedDiscoveryPrefs] = useState<DiscoveryPreferences>(initialDiscoveryPrefs);
  const [revision, setRevision] = useState(initialRevision);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [conflict, setConflict] = useState(false);
  const [interestSearch, setInterestSearch] = useState('');
  const [activeCategorySlug, setActiveCategorySlug] = useState<string>('ALL');

  const dirty = JSON.stringify(document) !== JSON.stringify(savedDocument);
  const prefsDirty = JSON.stringify(discoveryPrefs) !== JSON.stringify(savedDiscoveryPrefs);
  const hasAnyUnsaved = dirty || prefsDirty;

  useEffect(() => {
    const syncFromHash = () => {
      const target = sectionFromHash(window.location.hash);
      if (target) setActiveSection(target);
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  useEffect(() => {
    if (!hasAnyUnsaved) return;
    const protect = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', protect);
    return () => window.removeEventListener('beforeunload', protect);
  }, [hasAnyUnsaved]);

  const update = <K extends keyof ProfileDocument>(key: K, value: ProfileDocument[K]) => {
    setDocument((current) => ({ ...current, [key]: value }));
    setMessage('');
  };

  function toggleInterestTopic(name: string, defaultPriority: InterestPriorityLevel = 'PRIMARY') {
    const clean = name.trim().replace(/^#+/, '');
    const slug = normalizeTag(clean);
    if (!slug) return;
    const exists = document.eventPreferences.some((item) => normalizeTag(item) === slug);
    if (exists) {
      update(
        'eventPreferences',
        document.eventPreferences.filter((item) => normalizeTag(item) !== slug)
      );
      setDiscoveryPrefs((prev) => {
        const next = { ...prev.interestPriorities };
        delete next[slug];
        return { ...prev, interestPriorities: next };
      });
    } else if (document.eventPreferences.length < 30) {
      update('eventPreferences', [...document.eventPreferences, clean]);
      setDiscoveryPrefs((prev) => ({
        ...prev,
        interestPriorities: { ...prev.interestPriorities, [slug]: defaultPriority },
      }));
    }
    setMessage('');
  }

  function setInterestPriority(topic: string, level: InterestPriorityLevel) {
    const slug = normalizeTag(topic);
    if (!slug) return;
    setDiscoveryPrefs((prev) => ({
      ...prev,
      interestPriorities: { ...prev.interestPriorities, [slug]: level },
    }));
    setMessage('');
  }

  const selectedTopicSlugs = useMemo(
    () => new Set(document.eventPreferences.map((t) => normalizeTag(t)).filter(Boolean)),
    [document.eventPreferences]
  );

  const primaryInterests = useMemo(
    () =>
      document.eventPreferences.filter((topic) => {
        const slug = normalizeTag(topic);
        return (discoveryPrefs.interestPriorities[slug] || 'PRIMARY') === 'PRIMARY';
      }),
    [document.eventPreferences, discoveryPrefs.interestPriorities]
  );

  const secondaryInterests = useMemo(
    () =>
      document.eventPreferences.filter((topic) => {
        const slug = normalizeTag(topic);
        return discoveryPrefs.interestPriorities[slug] === 'SECONDARY';
      }),
    [document.eventPreferences, discoveryPrefs.interestPriorities]
  );

  const browseTagOptions = useMemo(() => {
    const map = new Map<string, { slug: string; name: string; domain: string }>();
    for (const cat of INTEREST_CATALOG) {
      if (activeCategorySlug === 'ALL' || activeCategorySlug === cat.slug) {
        map.set(cat.slug, { slug: cat.slug, name: cat.label, domain: cat.label });
        for (const sub of cat.subTags) {
          const s = normalizeTag(sub);
          if (s && !map.has(s)) map.set(s, { slug: s, name: sub, domain: cat.label });
        }
      }
    }
    if (activeCategorySlug === 'ALL') {
      for (const tag of availableTags) {
        if (!map.has(tag.slug)) {
          map.set(tag.slug, {
            slug: tag.slug,
            name: tag.name,
            domain: tag.categoryDomain || 'Community',
          });
        }
      }
    }
    const q = interestSearch.trim().toLowerCase();
    const normQ = normalizeTag(interestSearch);
    return Array.from(map.values()).filter((item) => {
      if (!q) return true;
      return item.name.toLowerCase().includes(q) || (normQ && item.slug.includes(normQ));
    });
  }, [activeCategorySlug, availableTags, interestSearch]);

  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setConflict(false);
    setMessage('');

    const parsed = profileDocumentSchema.safeParse(document);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setError(`${issue.path.join(' · ')}: ${issue.message}`);
      return;
    }
    if (new TextEncoder().encode(JSON.stringify({ document: parsed.data, expectedRevision: revision })).length > 16384) {
      setError('These settings are too large. Shorten your links or topic lists.');
      return;
    }

    setPending(true);
    try {
      const response = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: parsed.data, expectedRevision: revision }),
      });
      const result = await response.json();
      if (!response.ok) {
        setConflict(result.error?.code === 'PROFILE_CHANGED');
        throw new Error(result.error?.message || 'Your settings could not be saved.');
      }
      const saved = profileDocumentSchema.safeParse(result.document);
      if (!saved.success || !Number.isInteger(result.revision) || result.revision < 1) {
        throw new Error('The saved profile could not be confirmed. Reload before trying again.');
      }

      if (prefsDirty) {
        const prefResponse = await fetch('/api/profile/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(discoveryPrefs),
        });
        if (prefResponse.ok) {
          const prefResult = await prefResponse.json().catch(() => ({}));
          if (prefResult?.preferences) {
            setDiscoveryPrefs(prefResult.preferences);
            setSavedDiscoveryPrefs(prefResult.preferences);
          }
        }
      }

      setDocument(saved.data);
      setSavedDocument(saved.data);
      setRevision(result.revision);
      setMessage('Your profile, appearance, interests, and privacy settings are saved.');
      router.refresh();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to save. Please try again.');
    } finally {
      setPending(false);
    }
  }

  function download() {
    const url = URL.createObjectURL(
      new Blob([JSON.stringify({ ...document, ...discoveryPrefs }, null, 2)], { type: 'application/json' })
    );
    const anchor = window.document.createElement('a');
    anchor.href = url;
    anchor.download = 'organice-profile-draft.json';
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const verificationStatusText = isPersonalVerified
    ? 'Verified'
    : personalVerificationStatusLabel(ownVerification?.application?.status || null);

  const actionFooter = (
    <div className="space-y-4 border-t border-[#DFE7E0]/80 pt-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <Link href="/account" className={buttonClass}>
            <ArrowLeft className="mr-1.5 size-4 text-[#064E3B]" aria-hidden="true" />
            <span>{t('settings.actions.back')}</span>
          </Link>
          <button
            type="button"
            className={buttonClass}
            disabled={!hasAnyUnsaved}
            onClick={() => {
              setDocument(savedDocument);
              setDiscoveryPrefs(savedDiscoveryPrefs);
              setError('');
              setMessage('Unsaved changes reset.');
            }}
          >
            {t('settings.actions.reset')}
          </button>
          <Link href={`/profile/${userId}`} className={buttonClass}>
            {t('settings.actions.viewProfile')}
          </Link>
        </div>
        <button
          type="submit"
          className="btn-tactile min-h-11 cursor-pointer rounded-xl bg-[#064E3B] px-5 py-2 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-50"
        >
          {pending ? t('settings.actions.saving') : t('settings.actions.save')}
        </button>
      </div>

      {message && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-[#EEF5F0] p-4 text-sm font-medium text-[#064E3B]">
          {message}
        </p>
      )}
      {error && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-medium text-[#BE123C]">
          {error}
        </p>
      )}

      {(conflict || hasAnyUnsaved) && (
        <div className="flex flex-wrap gap-3">
          <button type="button" onClick={download} className={buttonClass}>
            Download unsaved settings
          </button>
          {conflict && (
            <button type="button" onClick={() => window.location.reload()} className={buttonClass}>
              Reload latest profile
            </button>
          )}
        </div>
      )}
    </div>
  );

  return (
    <div className="grid min-w-0 w-full grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Navigation + Identity Summary */}
      <aside className="min-w-0 w-full space-y-4 lg:sticky lg:top-20 lg:col-span-4 xl:col-span-3">
        <div className="min-w-0 rounded-2xl border border-[#DFE7E0] bg-white p-4 shadow-[var(--shadow-card)] space-y-3">
          <div className="flex min-w-0 items-center gap-3">
            <AvatarBadge
              src={isProfileHttpUrl(document.avatarUrl) ? document.avatarUrl : null}
              name={document.fullName || 'User'}
              className="size-12 shrink-0 text-sm"
            />
            <div className="min-w-0 flex-1">
              <div className="flex min-w-0 items-center gap-1">
                <p className="min-w-0 truncate text-sm font-bold text-[#0F1F18]">{document.fullName}</p>
                <PersonalVerifiedBadge verified={isPersonalVerified} compact />
              </div>
              <p className="min-w-0 truncate text-xs text-[#475B50]">@{document.handle}</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 border-t border-[#DFE7E0]/70 pt-2.5 text-[11px] font-semibold">
            <span className="rounded-md border border-[#DFE7E0] bg-[#F9FAF8] px-2 py-0.5 text-[#0F1F18]">
              {t('nav.generalUser')}
            </span>
            {isPromoter && (
              <span className="rounded-md border border-[#E5D3A3] bg-[#FFFBEB] px-2 py-0.5 text-[#78350F]">
                Promoter
              </span>
            )}
            {accountOrganizations.filter((o) => o.membershipStatus === 'ACTIVE').length > 0 && (
              <span className="rounded-md border border-[#DFE7E0] bg-[#EEF5F0] px-2 py-0.5 text-[#064E3B]">
                {accountOrganizations.filter((o) => o.membershipStatus === 'ACTIVE').length} org affiliation(s)
              </span>
            )}
          </div>
        </div>

        <nav
          aria-label="Profile customization sections"
          className="flex min-w-0 max-w-full flex-wrap gap-1.5 lg:flex-col lg:flex-nowrap lg:rounded-2xl lg:border lg:border-[#DFE7E0] lg:bg-white lg:p-2 lg:shadow-[var(--shadow-card)]"
        >
          {/* Personal Info leads directly to the profile studio (/account) */}
          <Link
            href="/account"
            className="inline-flex min-h-11 shrink-0 items-center justify-between gap-2.5 rounded-xl border border-[#DFE7E0] bg-white px-3 py-2 text-xs font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0] hover:text-[#064E3B] lg:border-transparent lg:bg-transparent lg:text-sm"
          >
            <span className="inline-flex items-center gap-2.5">
              <User className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
              <span className="whitespace-nowrap">{t('settings.tabs.personalInfo')}</span>
            </span>
            <ArrowRight className="hidden size-3.5 shrink-0 text-[#475B50] lg:block" aria-hidden="true" />
          </Link>

          <div role="tablist" aria-label="Settings panels" className="contents lg:flex lg:flex-col lg:gap-1">
            {SETTINGS_TABS.map((sec) => {
              const Icon = sec.icon;
              const selected = activeSection === sec.id;
              return (
                <button
                  key={sec.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => {
                    setActiveSection(sec.id);
                    setError('');
                    setMessage('');
                  }}
                  className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors lg:text-sm ${
                    selected
                      ? 'border-[#064E3B] bg-[#064E3B] text-white'
                      : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0] hover:text-[#064E3B] lg:border-transparent lg:bg-transparent'
                  }`}
                >
                  <Icon
                    className={`size-4 shrink-0 ${selected ? 'text-white' : 'text-[#047857]'}`}
                    aria-hidden="true"
                  />
                  <span className="whitespace-nowrap">{t(sec.labelKey)}</span>
                </button>
              );
            })}
          </div>
        </nav>

        {hasAnyUnsaved && (
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950">
            You have unsaved changes. Save below to update your settings.
          </div>
        )}
      </aside>

      {/* Main Separated Section Panel */}
      <div className="min-w-0 w-full space-y-5 lg:col-span-8 xl:col-span-9">
        <form onSubmit={save} className="min-w-0 w-full">
          <fieldset disabled={pending} className="min-w-0 w-full space-y-5 disabled:opacity-70">
            {/* Section 1: Interests, Tags & Skills ONLY */}
            {activeSection === 'interests' && (
              <section
                role="tabpanel"
                aria-labelledby="profile-topics-heading"
                className="space-y-5 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFE7E0]/80 pb-4">
                  <div>
                    <h2 id="profile-topics-heading" className="text-lg font-bold text-[#0F1F18]">
                      Interests, Tags &amp; Skills
                    </h2>
                    <p className="mt-1 text-sm text-[#475B50]">
                      Manage the topics you follow and your community skills to tailor feed recommendations.
                    </p>
                  </div>
                  <Link
                    href="/account"
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
                  >
                    <span>Edit Personal Info</span>
                    <ArrowRight className="size-3.5" aria-hidden="true" />
                  </Link>
                </div>

                {/* Priority Grouping & Live Impact Preview */}
                <div className="space-y-4 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
                  <div className="space-y-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
                      Primary interests (Strongest ranking signal)
                    </p>
                    {primaryInterests.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {primaryInterests.map((topic) => (
                          <div
                            key={`prim-${topic}`}
                            className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-lg border border-[#047857]/35 bg-[#EEF5F0] pl-2.5 pr-1 py-1 text-xs font-semibold text-[#064E3B]"
                          >
                            <span className="min-w-0 break-all">#{topic.replace(/^#+/, '')}</span>
                            <button
                              type="button"
                              onClick={() => setInterestPriority(topic, 'SECONDARY')}
                              title="Move to secondary interest"
                              className="min-h-8 shrink-0 cursor-pointer rounded px-1.5 text-[11px] font-medium text-[#475B50] hover:bg-white"
                            >
                              Make secondary
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleInterestTopic(topic)}
                              aria-label={`Remove ${topic} primary interest`}
                              className="min-h-8 min-w-7 shrink-0 cursor-pointer rounded text-[#064E3B] hover:bg-white"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#475B50]">
                        Select interests below or add custom topics to prioritize them in your discovery dashboard.
                      </p>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-[#DFE7E0]/70 pt-3">
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#475B50]">
                      {t('settings.interests.secondaryHeading')}
                    </p>
                    {secondaryInterests.length > 0 ? (
                      <div className="flex flex-wrap gap-2">
                        {secondaryInterests.map((topic) => (
                          <div
                            key={`sec-${topic}`}
                            className="inline-flex max-w-full min-w-0 items-center gap-1 rounded-lg border border-[#DFE7E0] bg-white pl-2.5 pr-1 py-1 text-xs font-medium text-[#0F1F18]"
                          >
                            <span className="min-w-0 break-all">#{topic.replace(/^#+/, '')}</span>
                            <button
                              type="button"
                              onClick={() => setInterestPriority(topic, 'PRIMARY')}
                              className="min-h-8 shrink-0 cursor-pointer rounded px-1.5 text-[11px] font-semibold text-[#064E3B] hover:bg-[#EEF5F0]"
                            >
                              Make primary
                            </button>
                            <button
                              type="button"
                              onClick={() => toggleInterestTopic(topic)}
                              aria-label={`Remove ${topic} secondary interest`}
                              className="min-h-8 min-w-7 shrink-0 cursor-pointer rounded text-[#475B50] hover:bg-[#F9FAF8]"
                            >
                              ×
                            </button>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-[#475B50]">
                        {t('settings.interests.secondaryEmpty')}
                      </p>
                    )}
                  </div>

                  <p className="flex min-w-0 items-start gap-2 border-t border-[#DFE7E0]/70 pt-3 text-xs font-medium text-[#064E3B]">
                    <Sparkles className="mt-0.5 size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                    <span className="min-w-0 flex-1 break-words [overflow-wrap:anywhere]">
                      {document.eventPreferences.length > 0
                        ? `Your interests currently connect you to events in ${document.eventPreferences.slice(0, 5).join(', ')}.`
                        : t('settings.interests.chooseAtLeastOne')}
                    </span>
                  </p>
                </div>

                {/* Searchable Interest Categories & Tag Browser */}
                <div className="space-y-3 rounded-xl border border-[#DFE7E0] bg-white p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                    <label htmlFor="interest-browser-search" className="text-xs font-semibold uppercase tracking-wider text-[#475B50]">
                      {t('settings.interests.discoverMore')}
                    </label>
                    <div className="relative sm:w-64">
                      <Search className="pointer-events-none absolute left-3 top-1/2 size-3.5 -translate-y-1/2 text-[#475B50]" aria-hidden="true" />
                      <input
                        id="interest-browser-search"
                        type="search"
                        value={interestSearch}
                        onChange={(e) => setInterestSearch(e.target.value)}
                        placeholder="Search Environment, AI, Robotics..."
                        className="min-h-10 w-full rounded-lg border border-[#DFE7E0] bg-[#F9FAF8] pl-8 pr-3 text-xs text-[#0F1F18] placeholder:text-[#475B50] focus:border-[#047857] focus:bg-white focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter interest categories">
                    <button
                      type="button"
                      onClick={() => setActiveCategorySlug('ALL')}
                      className={`min-h-8 cursor-pointer rounded-md border px-2.5 text-xs font-semibold ${
                        activeCategorySlug === 'ALL'
                          ? 'border-[#064E3B] bg-[#064E3B] text-white'
                          : 'border-[#DFE7E0] bg-[#F9FAF8] text-[#475B50] hover:text-[#0F1F18]'
                      }`}
                    >
                      {t('settings.interests.allCategories')}
                    </button>
                    {INTEREST_CATALOG.map((cat) => (
                      <button
                        key={cat.slug}
                        type="button"
                        onClick={() => setActiveCategorySlug(cat.slug)}
                        className={`min-h-8 cursor-pointer rounded-md border px-2.5 text-xs font-medium ${
                          activeCategorySlug === cat.slug
                            ? 'border-[#064E3B] bg-[#064E3B] text-white'
                            : 'border-[#DFE7E0] bg-white text-[#475B50] hover:border-[#047857] hover:text-[#064E3B]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap gap-2 pt-1">
                    {browseTagOptions.slice(0, 24).map((opt) => {
                      const selected = selectedTopicSlugs.has(opt.slug);
                      return (
                        <button
                          key={opt.slug}
                          type="button"
                          onClick={() => toggleInterestTopic(opt.name)}
                          aria-pressed={selected}
                          className={`inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                            selected
                              ? 'border-[#047857] bg-[#EEF5F0] font-semibold text-[#064E3B]'
                              : 'border-[#DFE7E0] bg-[#F9FAF8] text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]'
                          }`}
                        >
                          {selected ? (
                            <Check className="size-3.5 shrink-0 text-[#047857]" aria-hidden="true" />
                          ) : (
                            <Plus className="size-3.5 shrink-0 text-[#475B50]" aria-hidden="true" />
                          )}
                          <span className="whitespace-nowrap">#{opt.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Custom Topics & Skills Inputs */}
                <div className="grid min-w-0 gap-5 border-t border-[#DFE7E0]/70 pt-4 sm:grid-cols-2">
                  <TopicList
                    label={t('settings.interests.topics')}
                    addLabel={t('settings.interests.addTopics')}
                    values={document.eventPreferences}
                    limit={30}
                    onChange={(values) => update('eventPreferences', values)}
                  />
                  <TopicList
                    label={t('settings.interests.skills')}
                    addLabel={t('settings.interests.addSkills')}
                    values={document.skills}
                    limit={20}
                    onChange={(values) => update('skills', values)}
                  />
                </div>

                {actionFooter}
              </section>
            )}

            {/* Section 2: Affiliations & Roles */}
            {activeSection === 'affiliations' && (
              <section
                role="tabpanel"
                aria-labelledby="profile-affiliations-heading"
                className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div>
                  <h2 id="profile-affiliations-heading" className="text-lg font-bold text-[#0F1F18]">
                    Affiliations &amp; Roles
                  </h2>
                  <p className="mt-1 text-xs text-[#475B50]">
                    OrgaNice supports multiple simultaneous identities on one account without switching personas.
                  </p>
                </div>

                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-3.5">
                    <div>
                      <p className="text-sm font-bold text-[#0F1F18]">Personal Account</p>
                      <p className="text-xs text-[#475B50]">General User · Always active for event &amp; community discovery</p>
                    </div>
                    <span className="rounded-md border border-[#DFE7E0] bg-white px-2.5 py-1 text-xs font-semibold text-[#064E3B]">
                      Active
                    </span>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F1F18]">Organization Affiliations</h3>
                      <Link href="/organizations" className="text-xs font-semibold text-[#064E3B] hover:underline">
                        Find organizations
                      </Link>
                    </div>
                    {accountOrganizations.length > 0 ? (
                      <ul className="space-y-2">
                        {accountOrganizations.map((org) => (
                          <li
                            key={org.id}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFE7E0] bg-white p-3"
                          >
                            <div>
                              <Link href={`/org/${org.slug}`} className="text-sm font-bold text-[#0F1F18] hover:text-[#064E3B] hover:underline">
                                {org.name}
                              </Link>
                              <p className="text-xs text-[#475B50]">
                                {org.membershipRole.replaceAll('_', ' ')} · {org.membershipStatus}
                              </p>
                            </div>
                            {(org.permissions?.manageMembersAndRoles || org.permissions?.editOrganization) && (
                              <Link
                                href={`/org/${org.id}/manage`}
                                className="inline-flex min-h-9 items-center rounded-lg border border-[#DFE7E0] bg-[#F9FAF8] px-3 text-xs font-semibold text-[#064E3B] hover:border-[#047857]"
                              >
                                Manage
                              </Link>
                            )}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-[#475B50]">No organization memberships yet.</p>
                    )}
                  </div>

                  <div className="space-y-2 border-t border-[#DFE7E0]/70 pt-3">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-[#0F1F18]">Promoter Affiliation</h3>
                      <Link href="/partners" className="inline-flex items-center gap-1 text-xs font-semibold text-[#064E3B] hover:underline">
                        <span>Open Promoter Workspace</span>
                        <ArrowRight className="size-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                    {isPromoter ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5D3A3] bg-[#FFFBEB] p-3">
                        <PromoterOrgTag
                          isPromoter={isPromoter}
                          organizationName={promotionOrganization?.name}
                          organizationSlug={promotionOrganization?.slug}
                        />
                        <span className="text-xs font-medium text-[#78350F]">Active Promoter capability</span>
                      </div>
                    ) : (
                      <p className="text-xs text-[#475B50]">
                        Promoter mode is not enabled. Enable it anytime in Promoters &amp; Partners to collaborate on campaigns.
                      </p>
                    )}
                  </div>
                </div>
              </section>
            )}

            {/* Section 3: Independent Personal Verification */}
            {activeSection === 'verification' && (
              <section
                role="tabpanel"
                aria-labelledby="profile-verification-heading"
                className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 id="profile-verification-heading" className="text-lg font-bold text-[#0F1F18]">
                      Verification
                    </h2>
                    <p className="max-w-xl text-xs text-[#475B50]">
                      Personal verification confirms your individual identity via administrator review. Belonging to a verified organization does not automatically verify members.
                    </p>
                  </div>
                  <PersonalVerifiedBadge verified={isPersonalVerified} />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
                  <div className="space-y-0.5">
                    <p className="text-sm font-bold text-[#0F1F18]">Status: {verificationStatusText}</p>
                    <p className="text-xs text-[#475B50]">
                      {isPersonalVerified
                        ? 'Your emerald identity verification check appears beside your name.'
                        : 'Submit identity and affiliation documentation for platform administrator review.'}
                    </p>
                  </div>
                  <Link
                    href="/identity/verification"
                    className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#064E3B] px-4 text-xs font-semibold text-white hover:bg-[#043927]"
                  >
                    {isPersonalVerified ? 'View verification status' : 'Verify personal identity'}
                  </Link>
                </div>
              </section>
            )}

            {/* Section 4: Privacy & Discovery */}
            {activeSection === 'privacy' && (
              <section
                role="tabpanel"
                aria-labelledby="profile-privacy-heading"
                className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div>
                  <h2 id="profile-privacy-heading" className="text-lg font-bold text-[#0F1F18]">
                    Privacy &amp; Discovery
                  </h2>
                  <p className="mt-1 text-xs text-[#475B50]">
                    Control who can discover your profile and see individual profile fields.
                  </p>
                </div>

                <label className="flex min-h-11 items-start gap-3 text-sm font-semibold text-[#0F1F18]">
                  <input
                    type="checkbox"
                    checked={document.isDiscoverable}
                    onChange={(event) => update('isDiscoverable', event.target.checked)}
                    className="mt-1 size-5 shrink-0 accent-[#064E3B]"
                  />
                  <span>
                    Make my profile discoverable
                    <span className="mt-1 block font-normal text-[#475B50]">
                      Turning this off hides your profile from visitors and unconnected accounts. Approved connections can still open it.
                    </span>
                  </span>
                </label>

                <div className="grid gap-4 sm:grid-cols-2">
                  {profileVisibilityFields.map((field) => (
                    <label key={field} className="text-sm font-semibold text-[#0F1F18]">
                      {t(visibilityLabelKeys[field])} {t('settings.privacy.visibilitySuffix')}
                      <select
                        value={document.fieldVisibility[field]}
                        onChange={(event) =>
                          update('fieldVisibility', {
                            ...document.fieldVisibility,
                            [field]: event.target.value as ProfileDocument['fieldVisibility'][typeof field],
                          })
                        }
                        className={fieldClass}
                      >
                        <option value="PUBLIC">{t('settings.privacy.everyone')}</option>
                        <option value="CONNECTIONS_ONLY">{t('settings.privacy.approvedConnections')}</option>
                        <option value="PRIVATE">{t('settings.privacy.onlyMe')}</option>
                      </select>
                    </label>
                  ))}
                </div>

                <label className="flex min-h-11 items-start gap-3 border-t border-[#DFE7E0]/70 pt-3 text-sm font-semibold text-[#0F1F18]">
                  <input
                    type="checkbox"
                    checked={discoveryPrefs.notifyFollowedTags}
                    onChange={(event) => {
                      setDiscoveryPrefs((prev) => ({
                        ...prev,
                        notifyFollowedTags: event.target.checked,
                      }));
                      setMessage('');
                    }}
                    className="mt-1 size-5 shrink-0 accent-[#064E3B]"
                  />
                  <span>
                    {t('settings.privacy.highlightEvents')}
                    <span className="mt-1 block font-normal text-[#475B50]">
                      {t('settings.privacy.highlightEventsDesc')}
                    </span>
                  </span>
                </label>

                <p className="text-xs text-[#475B50]">
                  Event-history visibility controls your shared participation history. Private events still require organization access; withdrawn/cancelled records remain visible only to you. Sensitive finance and verification documents always remain private.
                </p>

                {actionFooter}
              </section>
            )}

            {/* Section 5: Account Preferences */}
            {activeSection === 'account' && (
              <section
                role="tabpanel"
                aria-labelledby="profile-account-heading"
                className="space-y-4 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 id="profile-account-heading" className="text-lg font-bold text-[#0F1F18]">
                      Account Preferences
                    </h2>
                    <p className="mt-1 text-xs text-[#475B50]">
                      Manage default discovery area, email notification settings, and account access.
                    </p>
                  </div>
                  <Link href="/account" className="text-xs font-semibold text-[#064E3B] hover:underline">
                    Open Account Studio
                  </Link>
                </div>

                <label className="block text-sm font-semibold text-[#0F1F18]">
                  Preferred discovery location
                  <input
                    maxLength={120}
                    placeholder="e.g. Jakarta, Bandung, or Online"
                    value={discoveryPrefs.preferredLocation}
                    onChange={(event) => {
                      setDiscoveryPrefs((prev) => ({ ...prev, preferredLocation: event.target.value }));
                      setMessage('');
                    }}
                    className={fieldClass}
                  />
                </label>

                <label className="flex min-h-11 items-start gap-3 text-sm font-semibold text-[#0F1F18]">
                  <input
                    type="checkbox"
                    checked={document.emailNotifications}
                    onChange={(event) => update('emailNotifications', event.target.checked)}
                    className="mt-1 size-5 shrink-0 accent-[#064E3B]"
                  />
                  <span>
                    Email notification preference
                    <span className="mt-1 block font-normal text-[#475B50]">
                      Save your preference for future email notifications.
                    </span>
                  </span>
                </label>

                {actionFooter}
              </section>
            )}
          </fieldset>
        </form>
      </div>
    </div>
  );
}
