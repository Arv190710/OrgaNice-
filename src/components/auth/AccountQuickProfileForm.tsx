'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  Check,
  GraduationCap,
  Image as ImageIcon,
  Link2,
  MapPin,
  Megaphone,
  Save,
  Upload,
} from 'lucide-react';
import {
  isProfileHttpUrl,
  profileDocumentSchema,
  socialProviders,
  type ProfileDocument,
} from '@/lib/profiles';
import type { AccountOrganization } from '@/lib/organizations';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import { PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';
import { MediaImage } from '@/components/ui/MediaImage';
import { useI18n } from '@/lib/i18n';

const AVATAR_PRESETS = [
  { labelKey: 'auth.quickProfile.presets.communityPhoto', path: '/images/ui/event-thumb-community.jpg' },
  { labelKey: 'auth.quickProfile.presets.campusPhoto', path: '/images/landing/hero-campus.jpg' },
  { labelKey: 'auth.quickProfile.presets.organizerPhoto', path: '/images/landing/mindmap-organizer.jpg' },
  { labelKey: 'auth.quickProfile.presets.studentsPhoto', path: '/images/landing/mindmap-students.jpg' },
] as const;

const COVER_PRESETS = [
  { labelKey: 'auth.quickProfile.presets.botanicalCove', path: '/images/ui/org-cover-botanical.jpg' },
  { labelKey: 'auth.quickProfile.presets.campusStreet', path: '/images/landing/campus-street.jpg' },
  { labelKey: 'auth.quickProfile.presets.partners', path: '/images/landing/mindmap-partners.jpg' },
] as const;

const fieldClass =
  'mt-1 min-h-11 min-w-0 w-full rounded-xl border border-[#DFE7E0] bg-white px-3.5 py-2 text-sm text-[#0F1F18] placeholder:text-[#475B50]/75 focus:border-[#047857] focus:outline-none focus:ring-2 focus:ring-[#047857]/20';

export interface AccountQuickProfileFormProps {
  userId: string;
  email: string;
  platformRole: string;
  initial: ProfileDocument;
  initialRevision: number;
  initialPreferredLocation: string;
  initialPriorities: Record<string, 'PRIMARY' | 'SECONDARY'>;
  initialNotifyTags: boolean;
  isPersonalVerified: boolean;
  isPromoter: boolean;
  organizations: AccountOrganization[];
  activePromotionOrg: AccountOrganization | null;
}

export function AccountQuickProfileForm({
  userId,
  email,
  platformRole,
  initial,
  initialRevision,
  initialPreferredLocation,
  initialPriorities,
  initialNotifyTags,
  isPersonalVerified,
  isPromoter,
  organizations,
  activePromotionOrg,
}: AccountQuickProfileFormProps) {
  const { t } = useI18n();
  const router = useRouter();
  const [doc, setDoc] = useState<ProfileDocument>(initial);
  const [savedDoc, setSavedDoc] = useState<ProfileDocument>(initial);
  const [preferredLocation, setPreferredLocation] = useState(initialPreferredLocation);
  const [savedLocation, setSavedLocation] = useState(initialPreferredLocation);
  const [revision, setRevision] = useState(initialRevision);
  const [pending, setPending] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  const dirty =
    JSON.stringify(doc) !== JSON.stringify(savedDoc) ||
    preferredLocation.trim() !== savedLocation.trim();

  const update = <K extends keyof ProfileDocument>(key: K, value: ProfileDocument[K]) => {
    setDoc((prev) => ({ ...prev, [key]: value }));
    setStatusMessage('');
    setErrorMessage('');
  };

  function applyPresetAvatar(relativePath: string) {
    if (typeof window === 'undefined') return;
    update('avatarUrl', `${window.location.origin}${relativePath}`);
  }

  function applyPresetCover(relativePath: string) {
    if (typeof window === 'undefined') return;
    update('coverPhotoUrl', `${window.location.origin}${relativePath}`);
  }

  async function handleAvatarFileSelect(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setErrorMessage('');
    setStatusMessage('');

    if (file.size > 2 * 1024 * 1024) {
      setErrorMessage(t('auth.quickProfile.imageTooLarge'));
      return;
    }

    setUploadingAvatar(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/profile/avatar', {
        method: 'POST',
        body: formData,
      });
      const result = await res.json();
      if (!res.ok || !result?.url) {
        throw new Error(result?.error?.message || t('auth.quickProfile.uploadError'));
      }
      const fullUrl =
        typeof window !== 'undefined' && String(result.url).startsWith('/')
          ? `${window.location.origin}${result.url}`
          : String(result.url);
      setDoc((prev) => ({ ...prev, avatarUrl: fullUrl }));
      setStatusMessage(t('auth.quickProfile.uploadSuccess'));
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('auth.quickProfile.uploadGenericError'));
    } finally {
      setUploadingAvatar(false);
    }
  }

  async function handleSave(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || uploadingAvatar) return;
    setErrorMessage('');
    setStatusMessage('');

    const parsed = profileDocumentSchema.safeParse(doc);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      setErrorMessage(`${issue.path.join(' · ')}: ${issue.message}`);
      return;
    }

    setPending(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ document: parsed.data, expectedRevision: revision }),
      });
      const result = await res.json();
      if (!res.ok) {
        throw new Error(result.error?.message || t('auth.quickProfile.saveError'));
      }

      if (preferredLocation.trim() !== savedLocation.trim()) {
        await fetch('/api/profile/preferences', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            preferredLocation: preferredLocation.trim(),
            interestPriorities: initialPriorities,
            notifyFollowedTags: initialNotifyTags,
          }),
        });
        setSavedLocation(preferredLocation.trim());
      }

      if (result.document) {
        const nextParsed = profileDocumentSchema.safeParse(result.document);
        if (nextParsed.success) {
          setDoc(nextParsed.data);
          setSavedDoc(nextParsed.data);
        }
      }
      if (Number.isInteger(result.revision)) {
        setRevision(result.revision);
      }
      setStatusMessage(t('auth.quickProfile.saveSuccess'));
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : t('auth.quickProfile.saveGenericError'));
    } finally {
      setPending(false);
    }
  }

  const activeLeaderOrgs = organizations.filter(
    (org) => org.membershipStatus === 'ACTIVE' && org.orgType !== 'PROMOTION'
  );
  const activePromoOrgs = organizations.filter(
    (org) => org.membershipStatus === 'ACTIVE' && org.orgType === 'PROMOTION'
  );

  return (
    <div className="space-y-6">
      {/* Identity Showcase Banner */}
      <section className="overflow-hidden rounded-2xl border border-[#DFE7E0] bg-white shadow-[var(--shadow-card)]">
        <div
          className="h-28 border-b border-[#DFE7E0] bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(to right, rgba(6,78,59,0.78), rgba(4,120,87,0.52)), url(${
              isProfileHttpUrl(doc.coverPhotoUrl)
                ? doc.coverPhotoUrl
                : '/images/ui/org-cover-botanical.jpg'
            })`,
          }}
        />
        <div className="px-5 pb-6 sm:px-7">
          <div className="-mt-10 space-y-3 sm:-mt-12">
            <div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-end">
              <div className="w-fit shrink-0 rounded-full border-4 border-white bg-white shadow-sm">
                <AvatarBadge
                  src={isProfileHttpUrl(doc.avatarUrl) ? doc.avatarUrl : null}
                  name={doc.fullName || t('auth.quickProfile.userFallback')}
                  className="size-20 text-xl sm:size-24 sm:text-2xl"
                />
              </div>
              <div className="min-w-0 flex-1 pb-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="break-words text-xl font-bold leading-snug text-[#0F1F18] sm:text-2xl">
                    {doc.fullName}
                  </h2>
                  <PersonalVerifiedBadge verified={isPersonalVerified} showDescription />
                </div>
                <p className="break-all text-sm text-[#475B50]">
                  @{doc.handle} · {email}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[#DFE7E0] bg-[#EEF5F0] px-3 py-1 text-xs font-semibold text-[#064E3B]">
                {t('auth.quickProfile.generalUser')}
              </span>
              <span className="rounded-full border border-[#DFE7E0] bg-[#F9FAF8] px-3 py-1 text-xs font-semibold text-[#475B50]">
                {platformRole === 'GENERAL_USER' ? t('auth.quickProfile.generalUserRole') : platformRole.replaceAll('_', ' ')}
              </span>
              {organizations.some(
                (org) =>
                  org.membershipStatus === 'ACTIVE' &&
                  ['ORG_OWNER', 'ORG_ADMIN'].includes(org.membershipRole)
              ) && (
                <span className="rounded-full border border-[#DFE7E0] bg-[#EEF5F0] px-3 py-1 text-xs font-semibold text-[#064E3B]">
                  {t('auth.quickProfile.orgLeader')}
                </span>
              )}
              <PromoterOrgTag
                isPromoter={isPromoter}
                organizationName={activePromotionOrg?.name}
                organizationSlug={activePromotionOrg?.slug}
              />
            </div>
          </div>

          {(doc.headline || doc.institutionAffiliation || preferredLocation) && (
            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#DFE7E0]/70 pt-3 text-xs font-medium text-[#475B50]">
              {doc.headline && <span className="font-semibold text-[#0F1F18]">{doc.headline}</span>}
              {doc.institutionAffiliation && (
                <span className="inline-flex items-center gap-1.5 text-[#064E3B]">
                  <GraduationCap className="size-3.5 shrink-0" aria-hidden="true" />
                  <span>{doc.institutionAffiliation}</span>
                  {doc.academicYear ? <span>({doc.academicYear})</span> : null}
                </span>
              )}
              {preferredLocation && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="size-3.5 text-[#047857]" aria-hidden="true" />
                  <span>{preferredLocation}</span>
                </span>
              )}
            </div>
          )}
        </div>
      </section>

      {/* Interactive Quick Profile & Affiliation Customizer */}
      <form
        onSubmit={handleSave}
        aria-labelledby="quick-profile-editor-heading"
        className="space-y-5 rounded-2xl border border-[#DFE7E0] bg-white p-5 shadow-[var(--shadow-card)] sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#DFE7E0]/80 pb-4">
          <div>
            <h2 id="quick-profile-editor-heading" className="text-lg font-bold text-[#0F1F18]">
              {t('auth.quickProfile.customizeHeading')}
            </h2>
            <p className="mt-1 text-xs text-[#475B50]">
              {t('auth.quickProfile.customizeSubtitle')}
            </p>
          </div>
          <Link
            href={`/profile/${userId}`}
            className="inline-flex min-h-10 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3.5 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
          >
            {t('auth.quickProfile.previewPublicPage')}
          </Link>
        </div>

        {/* Profile Picture Customizer (Device File Upload + Presets + Custom URL) */}
        <div className="space-y-3 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              <ImageIcon className="size-3.5" aria-hidden="true" />
              <span>{t('auth.quickProfile.profilePicture')}</span>
            </span>
            {doc.avatarUrl && (
              <button
                type="button"
                onClick={() => update('avatarUrl', '')}
                className="text-xs font-semibold text-[#475B50] hover:text-[#BE123C]"
              >
                {t('auth.quickProfile.useInitials')}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-start gap-3.5">
            <AvatarBadge
              src={isProfileHttpUrl(doc.avatarUrl) ? doc.avatarUrl : null}
              name={doc.fullName || t('auth.quickProfile.userFallback')}
              className="size-16 shrink-0 text-sm"
            />
            <div className="min-w-0 flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  id="quick-avatar-file"
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  disabled={uploadingAvatar || pending}
                  onChange={handleAvatarFileSelect}
                  className="sr-only"
                />
                <label
                  htmlFor="quick-avatar-file"
                  className={`btn-tactile inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#043927] ${
                    uploadingAvatar || pending ? 'pointer-events-none opacity-60' : ''
                  }`}
                >
                  <Upload className="size-3.5" aria-hidden="true" />
                  <span>{uploadingAvatar ? t('auth.quickProfile.uploadingPhoto') : t('auth.quickProfile.chooseImageFile')}</span>
                </label>
                <span className="text-[11px] text-[#475B50]">{t('auth.quickProfile.imageHint')}</span>
              </div>

              <div className="flex flex-wrap gap-2">
                {AVATAR_PRESETS.map((preset) => {
                  const active = doc.avatarUrl.endsWith(preset.path);
                  return (
                    <button
                      key={preset.path}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPresetAvatar(preset.path)}
                      className={`inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-colors ${
                        active
                          ? 'border-[#047857] bg-[#EEF5F0] text-[#064E3B]'
                          : 'border-[#DFE7E0] bg-white text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]'
                      }`}
                    >
                      <MediaImage
                        src={preset.path}
                        alt=""
                        className="size-6 shrink-0 rounded-full border border-[#DFE7E0] object-cover"
                      />
                      <span>{t(preset.labelKey)}</span>
                    </button>
                  );
                })}
              </div>

              <label className="block text-xs font-semibold text-[#475B50]">
                {t('auth.quickProfile.customImageUrl')}
                <input
                  type="url"
                  maxLength={1000}
                  value={doc.avatarUrl}
                  onChange={(e) => update('avatarUrl', e.target.value)}
                  placeholder="https://example.com/your-photo.jpg"
                  className={fieldClass}
                />
              </label>
            </div>
          </div>

          <div className="space-y-2 border-t border-[#DFE7E0]/70 pt-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-[#475B50]">{t('auth.quickProfile.coverBannerTheme')}</span>
              <div className="flex flex-wrap gap-1.5">
                {COVER_PRESETS.map((preset) => {
                  const active = doc.coverPhotoUrl.endsWith(preset.path);
                  return (
                    <button
                      key={preset.path}
                      type="button"
                      aria-pressed={active}
                      onClick={() => applyPresetCover(preset.path)}
                      className={`min-h-8 cursor-pointer rounded-lg border px-2.5 text-xs font-medium transition-colors ${
                        active
                          ? 'border-[#047857] bg-[#EEF5F0] font-semibold text-[#064E3B]'
                          : 'border-[#DFE7E0] bg-white text-[#475B50] hover:border-[#047857] hover:text-[#0F1F18]'
                      }`}
                    >
                      {t(preset.labelKey)}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-xs font-semibold text-[#475B50]">
              {t('auth.quickProfile.customCoverUrl')}
              <input
                type="url"
                maxLength={1000}
                value={doc.coverPhotoUrl}
                onChange={(e) => update('coverPhotoUrl', e.target.value)}
                placeholder="https://example.com/cover-banner.jpg"
                className={fieldClass}
              />
            </label>
          </div>
        </div>

        {/* Name, Handle, School / Institution */}
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold text-[#0F1F18]">
            {t('auth.quickProfile.displayName')}
            <input
              required
              minLength={2}
              maxLength={100}
              value={doc.fullName}
              onChange={(e) => update('fullName', e.target.value)}
              className={fieldClass}
            />
          </label>
          <label className="text-sm font-semibold text-[#0F1F18]">
            {t('auth.quickProfile.usernameHandle')}
            <input
              required
              maxLength={41}
              value={doc.handle}
              onChange={(e) => update('handle', e.target.value)}
              className={fieldClass}
            />
          </label>

          <div>
            <label htmlFor="quick-institution-input" className="text-sm font-semibold text-[#0F1F18]">
              {t('auth.quickProfile.institution')}
            </label>
            <input
              id="quick-institution-input"
              aria-describedby="quick-institution-help"
              maxLength={150}
              value={doc.institutionAffiliation}
              onChange={(e) => update('institutionAffiliation', e.target.value)}
              placeholder={t('auth.quickProfile.institutionPlaceholder')}
              className={fieldClass}
            />
            <p id="quick-institution-help" className="mt-1 text-xs font-normal text-[#475B50]">
              {t('auth.quickProfile.institutionHelp')}
            </p>
          </div>

          <label className="text-sm font-semibold text-[#0F1F18]">
            {t('auth.quickProfile.academicYear')}
            <input
              maxLength={60}
              value={doc.academicYear}
              onChange={(e) => update('academicYear', e.target.value)}
              placeholder={t('auth.quickProfile.academicYearPlaceholder')}
              className={fieldClass}
            />
          </label>

          <label className="text-sm font-semibold text-[#0F1F18]">
            {t('auth.quickProfile.city')}
            <input
              maxLength={120}
              value={preferredLocation}
              onChange={(e) => {
                setPreferredLocation(e.target.value);
                setStatusMessage('');
              }}
              placeholder={t('auth.quickProfile.cityPlaceholder')}
              className={fieldClass}
            />
          </label>

          <label className="text-sm font-semibold text-[#0F1F18]">
            {t('auth.quickProfile.headline')}
            <input
              maxLength={100}
              value={doc.headline}
              onChange={(e) => update('headline', e.target.value)}
              placeholder={t('auth.quickProfile.headlinePlaceholder')}
              className={fieldClass}
            />
          </label>
        </div>

        {/* Organization & Promotion Organization quick feature links */}
        <div className="space-y-2.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              <Building2 className="size-3.5" aria-hidden="true" />
              <span>{t('auth.quickProfile.orgsHeading')}</span>
            </span>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <Link href="/organizations" className="text-[#064E3B] hover:underline">
                {t('auth.quickProfile.browseOrgs')}
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/partners" className="text-[#064E3B] hover:underline">
                {t('auth.quickProfile.promoterWorkspace')}
              </Link>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {activeLeaderOrgs.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() =>
                  update(
                    'headline',
                    `${
                      org.membershipRole === 'ORG_OWNER' || org.membershipRole === 'ORG_ADMIN'
                        ? t('auth.quickProfile.leaderAt')
                        : t('auth.quickProfile.memberAt')
                    } ${t('auth.quickProfile.at')} ${org.name}`.slice(0, 100)
                  )
                }
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-medium text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]"
              >
                <Building2 className="size-3.5 text-[#047857]" aria-hidden="true" />
                <span>{t('auth.quickProfile.feature')} {org.name}</span>
              </button>
            ))}
            {activePromoOrgs.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => update('headline', `${t('auth.quickProfile.promoterPrefix')} ${org.name}`.slice(0, 100))}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5D3A3] bg-[#FFFBEB] px-3 text-xs font-medium text-[#78350F] hover:bg-[#FEF3C7]"
              >
                <Megaphone className="size-3.5" aria-hidden="true" />
                <span>{t('auth.quickProfile.feature')} {org.name}</span>
              </button>
            ))}
            {activeLeaderOrgs.length === 0 && activePromoOrgs.length === 0 && (
              <p className="text-xs text-[#475B50]">
                {t('auth.quickProfile.noOrgsHint')}
              </p>
            )}
          </div>
        </div>

        {/* Social & Website Links */}
        <div className="space-y-3 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
            <Link2 className="size-3.5" aria-hidden="true" />
            <span>{t('auth.quickProfile.socialHeading')}</span>
          </span>
          <div className="grid gap-3 sm:grid-cols-2">
            {socialProviders.map((provider) => (
              <label key={provider} className="text-xs font-semibold text-[#0F1F18]">
                {provider === 'x'
                  ? 'X'
                  : provider === 'github'
                    ? 'GitHub'
                    : provider === 'linkedin'
                      ? 'LinkedIn'
                      : provider === 'instagram'
                        ? 'Instagram'
                        : t('auth.quickProfile.websiteLabel')}{' '}
                {t('auth.quickProfile.urlSuffix')}
                <input
                  type="url"
                  maxLength={1000}
                  value={doc.socialLinks[provider]}
                  onChange={(e) =>
                    update('socialLinks', {
                      ...doc.socialLinks,
                      [provider]: e.target.value,
                    })
                  }
                  placeholder={`https://${provider === 'website' ? 'example.com' : `${provider}.com/handle`}`}
                  className={fieldClass}
                />
              </label>
            ))}
          </div>
        </div>

        <label className="block text-sm font-semibold text-[#0F1F18]">
          {t('auth.quickProfile.shortBio')}
          <textarea
            rows={3}
            maxLength={2000}
            value={doc.bio}
            onChange={(e) => update('bio', e.target.value)}
            placeholder={t('auth.quickProfile.shortBioPlaceholder')}
            className={fieldClass}
          />
        </label>

        {statusMessage && (
          <p
            role="status"
            className="inline-flex w-full items-center gap-2 rounded-xl border border-emerald-200 bg-[#EEF5F0] p-3 text-sm font-medium text-[#064E3B]"
          >
            <Check className="size-4 shrink-0 text-[#047857]" aria-hidden="true" />
            <span>{statusMessage}</span>
          </p>
        )}
        {errorMessage && (
          <p
            role="alert"
            className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm font-medium text-[#BE123C]"
          >
            {errorMessage}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#DFE7E0]/80 pt-4">
          <div className="flex flex-wrap items-center gap-2.5">
            <Link
              href="/feed"
              className="inline-flex min-h-11 items-center gap-1.5 rounded-xl border border-[#DFE7E0] bg-white px-4 text-sm font-semibold text-[#0F1F18] hover:border-[#047857] hover:bg-[#F9FAF8]"
            >
              <ArrowLeft className="size-4" aria-hidden="true" />
              <span>{t('auth.quickProfile.back')}</span>
            </Link>
            {dirty && (
              <button
                type="button"
                onClick={() => {
                  setDoc(savedDoc);
                  setPreferredLocation(savedLocation);
                  setStatusMessage('');
                  setErrorMessage('');
                }}
                className="inline-flex min-h-11 cursor-pointer items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-4 text-sm font-semibold text-[#475B50] hover:text-[#0F1F18]"
              >
                {t('auth.quickProfile.reset')}
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={pending || uploadingAvatar}
            className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>{pending ? t('auth.quickProfile.saving') : t('auth.quickProfile.saveProfile')}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
