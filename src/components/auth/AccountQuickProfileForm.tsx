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

const AVATAR_PRESETS = [
  { label: 'Community Photo', path: '/images/ui/event-thumb-community.jpg' },
  { label: 'Campus Photo', path: '/images/landing/hero-campus.jpg' },
  { label: 'Organizer Photo', path: '/images/landing/mindmap-organizer.jpg' },
  { label: 'Students Photo', path: '/images/landing/mindmap-students.jpg' },
] as const;

const COVER_PRESETS = [
  { label: 'Botanical Cove', path: '/images/ui/org-cover-botanical.jpg' },
  { label: 'Campus Street', path: '/images/landing/campus-street.jpg' },
  { label: 'Partners', path: '/images/landing/mindmap-partners.jpg' },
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
      setErrorMessage('Profile image must be 2 MB or smaller.');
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
        throw new Error(result?.error?.message || 'Unable to upload this image file.');
      }
      const fullUrl =
        typeof window !== 'undefined' && String(result.url).startsWith('/')
          ? `${window.location.origin}${result.url}`
          : String(result.url);
      setDoc((prev) => ({ ...prev, avatarUrl: fullUrl }));
      setStatusMessage('Photo uploaded from device. Click Save profile to apply it.');
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to upload image.');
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
        throw new Error(result.error?.message || 'Unable to save profile changes.');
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
      setStatusMessage('Profile photo, identity, and affiliation changes saved.');
      router.refresh();
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to save profile.');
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
                  name={doc.fullName || 'User'}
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
                General User
              </span>
              <span className="rounded-full border border-[#DFE7E0] bg-[#F9FAF8] px-3 py-1 text-xs font-semibold text-[#475B50]">
                {platformRole.replaceAll('_', ' ')}
              </span>
              {organizations.some(
                (org) =>
                  org.membershipStatus === 'ACTIVE' &&
                  ['ORG_OWNER', 'ORG_ADMIN'].includes(org.membershipRole)
              ) && (
                <span className="rounded-full border border-[#DFE7E0] bg-[#EEF5F0] px-3 py-1 text-xs font-semibold text-[#064E3B]">
                  Organization Leader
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
              Customize your profile identity
            </h2>
            <p className="mt-1 text-xs text-[#475B50]">
              Upload a photo from your device, update your name, high school or university, social links, and organization roles.
            </p>
          </div>
          <Link
            href={`/profile/${userId}`}
            className="inline-flex min-h-10 items-center rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] px-3.5 text-xs font-semibold text-[#064E3B] hover:border-[#047857] hover:bg-[#EEF5F0]"
          >
            Preview public page
          </Link>
        </div>

        {/* Profile Picture Customizer (Device File Upload + Presets + Custom URL) */}
        <div className="space-y-3 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              <ImageIcon className="size-3.5" aria-hidden="true" />
              <span>Profile Picture</span>
            </span>
            {doc.avatarUrl && (
              <button
                type="button"
                onClick={() => update('avatarUrl', '')}
                className="text-xs font-semibold text-[#475B50] hover:text-[#BE123C]"
              >
                Use initials instead
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-start gap-3.5">
            <AvatarBadge
              src={isProfileHttpUrl(doc.avatarUrl) ? doc.avatarUrl : null}
              name={doc.fullName || 'User'}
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
                  <span>{uploadingAvatar ? 'Uploading photo...' : 'Choose image file'}</span>
                </label>
                <span className="text-[11px] text-[#475B50]">PNG, JPEG, or WebP (max 2 MB)</span>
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
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>

              <label className="block text-xs font-semibold text-[#475B50]">
                Custom image URL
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
              <span className="text-xs font-semibold text-[#475B50]">Cover banner theme</span>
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
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-xs font-semibold text-[#475B50]">
              Custom cover image URL (optional)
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
            Display name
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
            Username handle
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
              School, university, or institution
            </label>
            <input
              id="quick-institution-input"
              aria-describedby="quick-institution-help"
              maxLength={150}
              value={doc.institutionAffiliation}
              onChange={(e) => update('institutionAffiliation', e.target.value)}
              placeholder="e.g. SMA Negeri 8 Jakarta, Universitas Indonesia"
              className={fieldClass}
            />
            <p id="quick-institution-help" className="mt-1 text-xs font-normal text-[#475B50]">
              High school students, university students, and professionals can enter their current school or workplace.
            </p>
          </div>

          <label className="text-sm font-semibold text-[#0F1F18]">
            Grade, cohort, or class (optional)
            <input
              maxLength={60}
              value={doc.academicYear}
              onChange={(e) => update('academicYear', e.target.value)}
              placeholder="e.g. Grade 11, Class of 2027"
              className={fieldClass}
            />
          </label>

          <label className="text-sm font-semibold text-[#0F1F18]">
            City or discovery area
            <input
              maxLength={120}
              value={preferredLocation}
              onChange={(e) => {
                setPreferredLocation(e.target.value);
                setStatusMessage('');
              }}
              placeholder="e.g. Jakarta, Bandung, or Online"
              className={fieldClass}
            />
          </label>

          <label className="text-sm font-semibold text-[#0F1F18]">
            Public role or headline
            <input
              maxLength={100}
              value={doc.headline}
              onChange={(e) => update('headline', e.target.value)}
              placeholder="e.g. Student Volunteer · GreenFuture Community"
              className={fieldClass}
            />
          </label>
        </div>

        {/* Organization & Promotion Organization quick feature links */}
        <div className="space-y-2.5 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
              <Building2 className="size-3.5" aria-hidden="true" />
              <span>Organizations &amp; Promotion Affiliation</span>
            </span>
            <div className="flex flex-wrap gap-2 text-xs font-semibold">
              <Link href="/organizations" className="text-[#064E3B] hover:underline">
                Browse organizations
              </Link>
              <span aria-hidden="true">·</span>
              <Link href="/partners" className="text-[#064E3B] hover:underline">
                Promoter workspace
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
                        ? 'Leader'
                        : 'Member'
                    } at ${org.name}`.slice(0, 100)
                  )
                }
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#DFE7E0] bg-white px-3 text-xs font-medium text-[#0F1F18] hover:border-[#047857] hover:bg-[#EEF5F0]"
              >
                <Building2 className="size-3.5 text-[#047857]" aria-hidden="true" />
                <span>Feature {org.name}</span>
              </button>
            ))}
            {activePromoOrgs.map((org) => (
              <button
                key={org.id}
                type="button"
                onClick={() => update('headline', `Promoter · ${org.name}`.slice(0, 100))}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-[#E5D3A3] bg-[#FFFBEB] px-3 text-xs font-medium text-[#78350F] hover:bg-[#FEF3C7]"
              >
                <Megaphone className="size-3.5" aria-hidden="true" />
                <span>Feature {org.name}</span>
              </button>
            ))}
            {activeLeaderOrgs.length === 0 && activePromoOrgs.length === 0 && (
              <p className="text-xs text-[#475B50]">
                Create or join a community organization below, or set up a Promotion Organization in the Promoter workspace to display your affiliation.
              </p>
            )}
          </div>
        </div>

        {/* Social & Website Links */}
        <div className="space-y-3 rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[#064E3B]">
            <Link2 className="size-3.5" aria-hidden="true" />
            <span>Connected social &amp; website links</span>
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
                        : 'Website'}{' '}
                URL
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
          Short bio
          <textarea
            rows={3}
            maxLength={2000}
            value={doc.bio}
            onChange={(e) => update('bio', e.target.value)}
            placeholder="Share your interests, activities, or community goals..."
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
              <span>Back</span>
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
                Reset
              </button>
            )}
          </div>

          <button
            type="submit"
            disabled={pending || uploadingAvatar}
            className="btn-tactile inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl bg-[#064E3B] px-5 text-sm font-semibold text-white hover:bg-[#043927] disabled:opacity-60"
          >
            <Save className="size-4" aria-hidden="true" />
            <span>{pending ? 'Saving...' : 'Save profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
