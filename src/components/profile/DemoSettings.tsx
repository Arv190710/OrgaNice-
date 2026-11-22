'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import { Persona, PrivacyVisibility } from '@/lib/types';
import { MediaImage } from '@/components/ui/MediaImage';
import { FileUpload } from '@/components/ui/FileUpload';
import { TagChip } from '@/components/ui/TagChip';
import { normalizeTag } from '@/lib/tags';
import { profileLink } from '@/lib/profile-links';
import {
  Settings,
  User,
  Bell,
  Lock,
  CheckCircle2,
  Sparkles,
  Tag,
  Globe,
  Image as ImageIcon,
  Plus,
  ExternalLink,
} from 'lucide-react';

const COVER_PRESETS = [
  {
    label: 'Campus Quad',
    url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Innovation Lab',
    url: 'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Green Canopy',
    url: 'https://images.unsplash.com/photo-1536147116438-62679a5e01f2?w=1200&auto=format&fit=crop&q=80',
  },
  {
    label: 'Robotics & Hardware',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80',
  },
];

const RECOMMENDED_TOPICS = [
  'Hackathon',
  'Artificial Intelligence',
  'Robotics',
  'Data Science',
  'Open Source',
  'Volunteering',
  'Ecology',
  'Music Festival',
  'Entrepreneurship',
  'UI/UX Design',
];

export default function SettingsPage() {
  const { activePersona, _hasHydrated, updateProfile } = useOrganiceStore();
  if (!_hasHydrated) return <p className="p-8 text-sm text-slate-600" role="status">Loading settings…</p>;
  return (
    <SettingsForm
      key={activePersona.id}
      activePersona={activePersona}
      updateProfile={updateProfile}
    />
  );
}

function SettingsForm({
  activePersona,
  updateProfile,
}: {
  activePersona: Persona;
  updateProfile: (personaId: string, updates: Partial<Persona>) => void;
}) {
  const [name, setName] = useState(activePersona.name);
  const [handle, setHandle] = useState(activePersona.handle || '');
  const [roleTitle, setRoleTitle] = useState(activePersona.roleTitle || '');
  const [bio, setBio] = useState(activePersona.bio);
  const [institution, setInstitution] = useState(activePersona.institutionAffiliation || '');
  const [academicYear, setAcademicYear] = useState(activePersona.academicYear || '');
  const [avatar, setAvatar] = useState(activePersona.avatar);
  const [coverPhoto, setCoverPhoto] = useState(
    activePersona.coverPhoto ||
      'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=1200&auto=format&fit=crop&q=80'
  );
  const [showAvatarUploader, setShowAvatarUploader] = useState(false);
  const [showCoverUploader, setShowCoverUploader] = useState(false);

  // Skills & Event Preferences (Connected across Onboarding, Feed Ranker, Profile & Search)
  const [skills, setSkills] = useState<string[]>(activePersona.skills || []);
  const [skillInput, setSkillInput] = useState('');
  const [eventPreferences, setEventPreferences] = useState<string[]>(
    activePersona.eventPreferences || []
  );
  const [prefInput, setPrefInput] = useState('');

  // Social Links
  const [github, setGithub] = useState(profileLink('github', activePersona.socialLinks?.github) || '');
  const [linkedin, setLinkedin] = useState(profileLink('linkedin', activePersona.socialLinks?.linkedin) || '');
  const [instagram, setInstagram] = useState(activePersona.socialLinks?.instagram || '');
  const [website, setWebsite] = useState(profileLink('website', activePersona.socialLinks?.website) || '');

  // Notifications & Granular Privacy Visibility
  const [emailNotifs, setEmailNotifs] = useState(activePersona.emailNotifications ?? true);
  const [emailVisibility, setEmailVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.email || 'PRIVATE'
  );
  const [instVisibility, setInstVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.institutionAffiliation || 'PUBLIC'
  );
  const [yearVisibility, setYearVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.academicYear || 'PUBLIC'
  );
  const [skillsVisibility, setSkillsVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.skills || 'PUBLIC'
  );
  const [socialVisibility, setSocialVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.socialLinks || 'PUBLIC'
  );
  const [prefsVisibility, setPrefsVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.eventPreferences || 'PUBLIC'
  );
  const [eventsVisibility, setEventsVisibility] = useState<PrivacyVisibility>(
    activePersona.fieldVisibility?.registeredEvents || 'PUBLIC'
  );
  const [savedSuccess, setSavedSuccess] = useState(false);

  const handleAddSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (!skills.some((s) => normalizeTag(s) === normalizeTag(trimmed))) {
      setSkills([...skills, trimmed]);
    }
    setSkillInput('');
  };

  const handleToggleTopic = (topic: string) => {
    const norm = normalizeTag(topic);
    const exists = eventPreferences.some((p) => normalizeTag(p) === norm);
    if (exists) {
      setEventPreferences(eventPreferences.filter((p) => normalizeTag(p) !== norm));
    } else {
      setEventPreferences([...eventPreferences, topic]);
    }
  };

  const handleAddCustomPreference = () => {
    const trimmed = prefInput.trim();
    if (!trimmed) return;
    if (!eventPreferences.some((p) => normalizeTag(p) === normalizeTag(trimmed))) {
      setEventPreferences([...eventPreferences, trimmed]);
    }
    setPrefInput('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedHandle = handle.trim()
      ? handle.trim().startsWith('@')
        ? handle.trim()
        : `@${handle.trim()}`
      : activePersona.handle;

    updateProfile(activePersona.id, {
      name: name.trim() || activePersona.name,
      handle: formattedHandle,
      roleTitle: roleTitle.trim() || activePersona.roleTitle,
      bio,
      institutionAffiliation: institution,
      academicYear: academicYear.trim() || undefined,
      avatar,
      coverPhoto,
      skills,
      eventPreferences,
      emailNotifications: emailNotifs,
      socialLinks: {
        github: github.trim() || undefined,
        linkedin: linkedin.trim() || undefined,
        instagram: instagram.trim() || undefined,
        website: website.trim() || undefined,
      },
      fieldVisibility: {
        ...activePersona.fieldVisibility,
        email: emailVisibility,
        institutionAffiliation: instVisibility,
        academicYear: yearVisibility,
        skills: skillsVisibility,
        socialLinks: socialVisibility,
        eventPreferences: prefsVisibility,
        registeredEvents: eventsVisibility,
      },
    });
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-slate-900 text-white flex items-center justify-center">
            <Settings className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">Account &amp; Customization Studio</h1>
            <p className="text-xs text-slate-500">
              Synchronize your profile, cover banner, skills, feed topic preferences, and privacy across OrgaNice.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            href={`/profile/${activePersona.id}`}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition-colors"
          >
            <span>View Public Profile</span>
            <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
          </Link>
          <Link
            href="/onboarding"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-xs font-semibold text-emerald-900 border border-emerald-200 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-emerald-700" />
            <span>Guided Setup</span>
          </Link>
        </div>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Visual Identity: Cover Banner & Avatar */}
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
          <div className="relative h-36 sm:h-44 w-full bg-slate-900">
            <MediaImage
              src={coverPhoto}
              alt="Profile cover preview"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/60 via-transparent to-transparent" />
          </div>
            <div className="relative flex flex-wrap items-center gap-2 border-b border-slate-200 bg-slate-50 p-3">
              {COVER_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setCoverPhoto(preset.url)}
                    className={`min-h-11 px-3 py-2 rounded-lg text-xs font-semibold transition-colors ${
                    coverPhoto === preset.url
                      ? 'bg-emerald-500 text-slate-950 font-bold'
                      : 'bg-slate-900/75 text-white hover:bg-slate-900'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowCoverUploader(!showCoverUploader)}
                className="min-h-11 px-3 py-2 rounded-lg text-xs font-semibold border border-slate-300 bg-white text-slate-900 hover:bg-emerald-50 inline-flex items-center gap-1"
              >
                <ImageIcon className="w-3 h-3 text-emerald-700" />
                <span>Upload Cover</span>
              </button>
            </div>

          <div className="px-6 pb-5 pt-0 relative">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between mt-4 gap-4">
              <div className="flex items-end gap-4">
                <div className="relative group">
                  <MediaImage
                    src={avatar}
                    alt={name}
                    className="w-20 h-20 rounded-2xl object-cover border-4 border-white shadow-md bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAvatarUploader(!showAvatarUploader)}
                    className="mt-1.5 text-[11px] font-semibold text-emerald-800 hover:underline block"
                  >
                    {showAvatarUploader ? 'Close avatar uploader' : 'Change avatar'}
                  </button>
                </div>
                <div className="pb-1">
                  <p className="text-sm font-bold text-slate-900">{name || activePersona.name}</p>
                  <p className="text-xs text-slate-500">{handle || activePersona.handle} • {roleTitle || activePersona.roleTitle}</p>
                </div>
              </div>
            </div>

            {showAvatarUploader && (
              <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <FileUpload
                  label="Upload Custom Profile Avatar"
                  accept="image/jpeg,image/png,image/webp"
                  maxSizeMB={5}
                  value={avatar}
                  onFileSelect={(dataUrl) => setAvatar(dataUrl)}
                  onRemove={() => setAvatar(activePersona.avatar)}
                />
              </div>
            )}

            {showCoverUploader && (
              <div className="mt-4 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <FileUpload
                  label="Upload Custom Cover Banner"
                  accept="image/jpeg,image/png,image/webp"
                  maxSizeMB={5}
                  value={coverPhoto}
                  onFileSelect={(dataUrl) => setCoverPhoto(dataUrl)}
                  onRemove={() => setCoverPhoto(COVER_PRESETS[0].url)}
                />
              </div>
            )}
          </div>
        </div>

        {/* Profile Details */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <User className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Profile Information</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-name" className="block text-xs font-semibold text-slate-700 mb-1">
                Full Display Name
              </label>
              <input
                id="settings-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-handle" className="block text-xs font-semibold text-slate-700 mb-1">
                Username Handle
              </label>
              <input
                id="settings-handle"
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="@username"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-role" className="block text-xs font-semibold text-slate-700 mb-1">
                Role / Headline
              </label>
              <input
                id="settings-role"
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g. Computer Science Student"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-year" className="block text-xs font-semibold text-slate-700 mb-1">
                Academic Year / Standing
              </label>
              <input
                id="settings-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                placeholder="e.g. Year 3 (Junior)"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="settings-institution" className="block text-xs font-semibold text-slate-700 mb-1">
                Institution Affiliation
              </label>
              <input
                id="settings-institution"
                type="text"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="settings-bio" className="block text-xs font-semibold text-slate-700 mb-1">
                Bio &amp; Interests
              </label>
              <textarea
                id="settings-bio"
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                rows={3}
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Connected Skills & Feed Topic Preferences */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <div className="flex items-center space-x-2">
              <Tag className="w-4 h-4 text-emerald-600" />
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Connected Skills &amp; Feed Topic Preferences
                </h2>
                <p className="text-[11px] text-slate-500">
                  Your skills and followed topics directly personalize your Home Feed ranking, Tag Hubs, and Search profile.
                </p>
              </div>
            </div>
          </div>

          {/* Skills Builder */}
          <div className="space-y-2">
            <label htmlFor="settings-skill-input" className="block text-xs font-semibold text-slate-700">
              Skills &amp; Competencies
            </label>
            <div className="flex flex-wrap gap-1.5">
              {skills.map((skill) => (
                <TagChip
                  key={skill}
                  tag={skill}
                  size="xs"
                  showHash={false}
                  onRemove={() => setSkills(skills.filter((s) => s !== skill))}
                />
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              <input
                id="settings-skill-input"
                type="text"
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkill();
                  }
                }}
                placeholder="Add a skill (e.g. TypeScript, Public Speaking, Figma)..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddSkill}
                className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Skill</span>
              </button>
            </div>
          </div>

          {/* Followed Topic Tags / Event Preferences */}
          <div className="space-y-2 pt-2 border-t border-slate-100">
            <label htmlFor="settings-topic-input" className="block text-xs font-semibold text-slate-700">
              Followed Topics &amp; Event Preferences
            </label>
            <div className="flex flex-wrap gap-1.5">
              {RECOMMENDED_TOPICS.map((topic) => {
                const isSelected = eventPreferences.some(
                  (p) => normalizeTag(p) === normalizeTag(topic)
                );
                return (
                  <button
                    key={topic}
                    type="button"
                    onClick={() => handleToggleTopic(topic)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold transition-all ${
                      isSelected
                        ? 'bg-emerald-950 text-white shadow-2xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {isSelected ? `✓ #${normalizeTag(topic)}` : `+ #${normalizeTag(topic)}`}
                  </button>
                );
              })}
            </div>

            {eventPreferences.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-slate-500 mr-1">Active topics:</span>
                {eventPreferences.map((pref) => (
                  <TagChip
                    key={pref}
                    tag={pref}
                    size="xs"
                    onRemove={() =>
                      setEventPreferences(
                        eventPreferences.filter((p) => normalizeTag(p) !== normalizeTag(pref))
                      )
                    }
                  />
                ))}
              </div>
            )}

            <div className="flex gap-2 pt-1">
              <input
                id="settings-topic-input"
                type="text"
                value={prefInput}
                onChange={(e) => setPrefInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddCustomPreference();
                  }
                }}
                placeholder="Add custom #topic tag to follow..."
                className="flex-1 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="button"
                onClick={handleAddCustomPreference}
                className="px-3.5 py-2 bg-emerald-950 hover:bg-emerald-900 text-white rounded-lg text-xs font-semibold inline-flex items-center gap-1"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Topic</span>
              </button>
            </div>
          </div>
        </div>

        {/* Social & Portfolio Links */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Globe className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Social &amp; Portfolio Links</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-github" className="block text-xs font-semibold text-slate-700 mb-1">
                GitHub URL
              </label>
              <input
                id="settings-github"
                type="url"
                value={github}
                onChange={(e) => setGithub(e.target.value)}
                placeholder="https://github.com/username"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-linkedin" className="block text-xs font-semibold text-slate-700 mb-1">
                LinkedIn URL
              </label>
              <input
                id="settings-linkedin"
                type="url"
                value={linkedin}
                onChange={(e) => setLinkedin(e.target.value)}
                placeholder="https://linkedin.com/in/username"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-instagram" className="block text-xs font-semibold text-slate-700 mb-1">
                Instagram Handle or URL
              </label>
              <input
                id="settings-instagram"
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                placeholder="@username"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>

            <div>
              <label htmlFor="settings-website" className="block text-xs font-semibold text-slate-700 mb-1">
                Personal Website / Portfolio
              </label>
              <input
                id="settings-website"
                type="url"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://yourportfolio.dev"
                className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>
        </div>

        {/* Notifications & Granular Privacy */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-subtle space-y-4">
          <div className="flex items-center space-x-2 pb-3 border-b border-slate-100">
            <Bell className="w-4 h-4 text-emerald-600" />
            <h2 className="text-sm font-bold text-slate-900">Notifications &amp; Field Privacy</h2>
          </div>

          <div className="space-y-3 text-xs">
            <label className="flex items-center justify-between p-3 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-bold text-slate-800">Email Updates &amp; Event Reminders</p>
                <p className="text-slate-500 text-[11px]">
                  Receive confirmation passes, deadline reminders, and club announcements.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailNotifs}
                onChange={(e) => setEmailNotifs(e.target.checked)}
                className="w-4 h-4 accent-emerald-600 rounded"
              />
            </label>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <div className="flex items-center gap-1.5 text-slate-800 font-bold">
                <Lock className="w-3.5 h-3.5 text-emerald-700" />
                <span>Granular Profile Field Visibility</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="settings-email-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Email Address
                  </label>
                  <select
                    id="settings-email-visibility"
                    value={emailVisibility}
                    onChange={(e) => setEmailVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-inst-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Institution Affiliation
                  </label>
                  <select
                    id="settings-inst-visibility"
                    value={instVisibility}
                    onChange={(e) => setInstVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-year-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Academic Year
                  </label>
                  <select
                    id="settings-year-visibility"
                    value={yearVisibility}
                    onChange={(e) => setYearVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-skills-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Skills &amp; Competencies
                  </label>
                  <select
                    id="settings-skills-visibility"
                    value={skillsVisibility}
                    onChange={(e) => setSkillsVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-social-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Social &amp; Portfolio Links
                  </label>
                  <select
                    id="settings-social-visibility"
                    value={socialVisibility}
                    onChange={(e) => setSocialVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="settings-events-visibility" className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Registered Events
                  </label>
                  <select
                    id="settings-events-visibility"
                    value={eventsVisibility}
                    onChange={(e) => setEventsVisibility(e.target.value as PrivacyVisibility)}
                    className="w-full bg-white border border-slate-200 rounded-lg p-2 text-xs text-slate-800"
                  >
                    <option value="PUBLIC">Public</option>
                    <option value="CONNECTIONS_ONLY">Connections Only</option>
                    <option value="PRIVATE">Only Me</option>
                  </select>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between">
          {savedSuccess ? (
            <span className="inline-flex items-center space-x-1.5 text-xs font-semibold text-emerald-600">
              <CheckCircle2 className="w-4 h-4" />
              <span>Preferences &amp; customizations saved across OrgaNice!</span>
            </span>
          ) : (
            <span />
          )}
          <button
            type="submit"
            className="px-5 py-2.5 bg-[#064E3B] hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold shadow-subtle transition-colors"
          >
            Save Preferences
          </button>
        </div>
      </form>
    </div>
  );
}
