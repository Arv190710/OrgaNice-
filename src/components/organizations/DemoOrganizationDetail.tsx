'use client';

import { MediaImage } from '@/components/ui/MediaImage';

import React, { useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useOrganiceStore } from '@/lib/store';
import { canViewPost } from '@/lib/ranking/rankFeed';
import { isOrganizationFollowedBy } from '@/lib/relationships';
import {
  Building2,
  ShieldCheck,
  Star,
  Users,
  Calendar,
  HeartHandshake,
  Award,
  Globe,
  Share2,
  MessageSquare,
  FileText,
  AlertCircle,
  ExternalLink,
  CheckCircle2,
  Info,
  ArrowRight,
  UserCheck,
  UserPlus,
  Send,
  X,
  Clock,
  Briefcase
} from 'lucide-react';

export default function OrganizationPublicProfilePage() {
  const params = useParams();
  const slug = params?.slug as string;
  const {
    organizations,
    events,
    campaigns,
    reviews,
    posts,
    financialRecords,
    verificationApplications,
    activePersona,
    personas,
    memberships,
    connections,
    follows,
    addOrganizationMembership,
    followOrganization,
    unfollowOrganization,
  } = useOrganiceStore();

  const org = organizations.find((o) => o.slug === slug || o.id === slug);

  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'EVENTS' | 'CAMPAIGNS' | 'ROSTER' | 'FINANCE' | 'REVIEWS'>('OVERVIEW');
  const [showApplyModal, setShowApplyModal] = useState(false);
  const [applyDivision, setApplyDivision] = useState('Technical Division');
  const [applyStatement, setApplyStatement] = useState('');
  const [applicationSuccess, setApplicationSuccess] = useState(false);

  const orgId = org?.id || '';

  // Filter items by this org
  const orgEvents = useMemo(() => events.filter((e) => e.organizerId === orgId), [events, orgId]);
  const orgCampaigns = useMemo(() => campaigns.filter((c) => c.organizationId === orgId), [campaigns, orgId]);
  const orgReviews = useMemo(() => reviews.filter((r) => r.organizationId === orgId), [reviews, orgId]);
  const orgPosts = useMemo(() => (posts || []).filter((p) => p.organizationId === orgId && canViewPost(p, { viewer: activePersona, connections, memberships })), [posts, orgId, activePersona, connections, memberships]);
  const orgFinances = useMemo(() => (financialRecords || []).filter((f) => f.organizationId === orgId), [financialRecords, orgId]);
  const orgVerifApp = useMemo(() => (verificationApplications || []).find((a) => a.organizationId === orgId), [verificationApplications, orgId]);

  // Determine user relationship with this organization (4-tier hierarchy)
  const isFollowed = orgId ? isOrganizationFollowedBy(follows, activePersona.id, orgId) : false;

  const userMembership = useMemo(() => {
    if (!orgId) return undefined;
    return (memberships || []).find(
      (m) => m.organizationId === orgId && m.userId === activePersona.id
    );
  }, [memberships, orgId, activePersona.id]);

  const isOfficerOrAdmin = useMemo(() => {
    if (!orgId) return false;
    if (activePersona.organizationId === orgId && (activePersona.role === 'ORG_OWNER' || activePersona.role === 'ORG_ADMIN')) {
      return true;
    }
    if (userMembership && userMembership.status === 'ACTIVE') {
      const lowerRole = userMembership.role.toLowerCase();
      if (lowerRole.includes('president') || lowerRole.includes('treasurer') || lowerRole.includes('lead') || lowerRole.includes('officer') || lowerRole.includes('admin')) {
        return true;
      }
    }
    return activePersona.role === 'PLATFORM_ADMIN';
  }, [activePersona, orgId, userMembership]);

  const isMember = Boolean(userMembership && userMembership.status === 'ACTIVE');
  const isPendingApplicant = Boolean(userMembership && userMembership.status === 'PENDING');

  // Members roster for this org
  const orgMembers = useMemo(() => {
    if (!orgId) return [];
    const list: Array<{ membershipId: string; user: any; role: string; status: string; joinedAt: string }> = [];
    (memberships || [])
      .filter((m) => m.organizationId === orgId)
      .forEach((m) => {
        const u = (personas || []).find((p) => p.id === m.userId);
        if (u) {
          list.push({
            membershipId: m.id,
            user: u,
            role: m.role,
            status: m.status,
            joinedAt: m.joinedAt,
          });
        }
      });
    return list;
  }, [memberships, orgId, personas]);

  if (!org) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
          <Building2 className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">
          Organization Not Found
        </h1>
        <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
          The requested student organization or club <code className="font-mono text-slate-700 bg-slate-100 px-1 py-0.5 rounded">&ldquo;{slug}&rdquo;</code> could not be found in the directory.
        </p>
        <div className="pt-2">
          <Link
            href="/organizations"
            className="inline-flex items-center space-x-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-semibold shadow-sm transition-colors"
          >
            <span>Explore All Organizations</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  const handleApplySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applyStatement.trim()) return;

    addOrganizationMembership({
      organizationId: org.id,
      userId: activePersona.id,
      role: `Applicant (${applyDivision})`,
      status: 'PENDING',
    });

    setApplicationSuccess(true);
    setTimeout(() => {
      setShowApplyModal(false);
      setApplicationSuccess(false);
      setApplyStatement('');
    }, 2000);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
      {/* Cover and Header */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-subtle">
        { }
        <MediaImage
          src={org.coverImage}
          alt={org.name}
          className="w-full h-44 sm:h-56 object-cover"
        />

        <div className="px-6 pb-6 pt-0 relative">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between -mt-14 mb-4 gap-4">
            <div className="flex items-end space-x-4">
              { }
              <MediaImage
                src={org.logo}
                alt={org.name}
                className="w-24 h-24 rounded-2xl object-cover border-4 border-white shadow-md bg-white shrink-0"
              />
              <div className="mb-1">
                <div className="flex items-center space-x-2 flex-wrap">
                  <h1 className="text-xl font-bold text-slate-900">{org.name}</h1>
                  {org.verifiedStatus === 'VERIFIED' && (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{org.verificationBadgeLabel}</span>
                    </span>
                  )}

                  {/* Dynamic User Relationship Badge */}
                  {isOfficerOrAdmin ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-800 border border-purple-200">
                      <Briefcase className="w-3 h-3 text-purple-600" />
                      <span>Executive Officer</span>
                    </span>
                  ) : isMember ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
                      <UserCheck className="w-3 h-3 text-emerald-600" />
                      <span>Active Member ({userMembership?.role})</span>
                    </span>
                  ) : isPendingApplicant ? (
                    <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      <Clock className="w-3 h-3 text-amber-600" />
                      <span>Application Pending</span>
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500 font-medium mt-0.5">{org.category} • {org.institutionAffiliation}</p>
              </div>
            </div>

            {/* Action Buttons: Follow, Request to join / Member, Message */}
            <div className="flex items-center space-x-2 self-start sm:self-end flex-wrap gap-y-2">
              <button
                type="button"
                onClick={() => {
                  if (isFollowed) unfollowOrganization(org.id);
                  else followOrganization(org.id);
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  isFollowed
                    ? 'bg-slate-100 text-slate-700 border border-slate-200 hover:bg-slate-200'
                    : 'border border-slate-300 bg-white hover:bg-slate-50 text-slate-800'
                }`}
              >
                {isFollowed ? 'Following' : 'Follow'}
              </button>

              {!isMember && !isOfficerOrAdmin && (
                <button
                  type="button"
                  onClick={() => setShowApplyModal(true)}
                  disabled={Boolean(isPendingApplicant)}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors flex items-center space-x-1.5 ${
                    isPendingApplicant
                      ? 'bg-amber-50 text-amber-800 border border-amber-200 cursor-not-allowed opacity-90'
                      : 'bg-[#064E3B] hover:bg-emerald-800 text-white shadow-subtle'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{isPendingApplicant ? 'Application Pending' : 'Request to join'}</span>
                </button>
              )}

              <Link
                href={`/messages?recipient=${org.id}`}
                className="px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 border border-slate-300 rounded-lg text-xs font-semibold flex items-center space-x-1.5 transition-colors"
              >
                <MessageSquare className="w-3.5 h-3.5 text-emerald-700" />
                <span>Message organization</span>
              </Link>
            </div>
          </div>

          <p className="text-xs text-slate-700 leading-relaxed max-w-3xl">
            {org.description}
          </p>

          {/* Social Links & Meta */}
          <div className="mt-4 flex flex-wrap items-center gap-6 text-xs text-slate-500 pt-3 border-t border-slate-100">
            {org.website && (
              <a
                href={org.website}
                target="_blank"
                rel="noreferrer"
                className="flex items-center space-x-1.5 text-emerald-700 hover:underline font-medium"
              >
                <Globe className="w-3.5 h-3.5" />
                <span>{org.website.replace('https://', '')}</span>
              </a>
            )}
            <div className="flex items-center space-x-1.5">
              <Users className="w-3.5 h-3.5 text-slate-400" />
              <span>{org.memberCount} active members</span>
            </div>
            {orgReviews.length > 0 && (
              <div className="flex items-center space-x-1.5 text-amber-600 font-semibold">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>{org.rating} / 5.0 ({orgReviews.length} verified reviews)</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recruitment Modal */}
      {showApplyModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Building2 className="w-5 h-5 text-emerald-600" />
                <h3 className="text-sm font-bold text-slate-900">
                  Join {org.name}
                </h3>
              </div>
              <button
                onClick={() => setShowApplyModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 rounded"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {applicationSuccess ? (
              <div className="py-6 text-center space-y-2">
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h4 className="text-xs font-bold text-slate-900">Application Submitted!</h4>
                <p className="text-[11px] text-slate-500 max-w-xs mx-auto">
                  The executive board has received your application. You will be notified when reviewed.
                </p>
              </div>
            ) : (
              <form onSubmit={handleApplySubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Select Preferred Division / Focus
                  </label>
                  <select
                    value={applyDivision}
                    onChange={(e) => setApplyDivision(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2 text-xs text-slate-800 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Technical Division">Technical & Engineering Division</option>
                    <option value="Event Operations">Event Management & Operations</option>
                    <option value="Marketing & Design">Media, Design & Communications</option>
                    <option value="Fundraising & Finance">Sponsorship & Finance Committee</option>
                    <option value="General Member">General Club Member</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Why do you want to join {org.name}?
                  </label>
                  <textarea
                    required
                    value={applyStatement}
                    onChange={(e) => setApplyStatement(e.target.value)}
                    rows={3}
                    placeholder="Briefly describe your interests, campus background, or what you hope to contribute..."
                    className="w-full bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs text-slate-800 focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>

                <div className="pt-2 flex items-center justify-end space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowApplyModal(false)}
                    className="px-3.5 py-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-lg text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center space-x-1.5 shadow-sm"
                  >
                    <span>Submit Application</span>
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* Tabs Bar */}
      <div className="flex border-b border-slate-200 space-x-6 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('OVERVIEW')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'OVERVIEW'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Building2 className="w-4 h-4" />
          <span>Overview</span>
        </button>

        <button
          onClick={() => setActiveTab('EVENTS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'EVENTS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Calendar className="w-4 h-4" />
          <span>Events & Competitions ({orgEvents.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('ROSTER')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'ROSTER'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Team & Roster ({orgMembers.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('CAMPAIGNS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'CAMPAIGNS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <HeartHandshake className="w-4 h-4" />
          <span>Fundraising ({orgCampaigns.length})</span>
        </button>

        <button
          onClick={() => setActiveTab('FINANCE')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'FINANCE'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <FileText className="w-4 h-4" />
          <span>Financial Transparency</span>
        </button>

        <button
          onClick={() => setActiveTab('REVIEWS')}
          className={`pb-3 transition-colors flex items-center space-x-2 whitespace-nowrap ${
            activeTab === 'REVIEWS'
              ? 'border-b-2 border-emerald-600 text-emerald-900'
              : 'text-slate-500 hover:text-slate-900'
          }`}
        >
          <Award className="w-4 h-4" />
          <span>Participant Reviews ({orgReviews.length})</span>
        </button>
      </div>

      {/* Tab 1: Overview */}
      {activeTab === 'OVERVIEW' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="md:col-span-2 space-y-5">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                Mission
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{org.mission}</p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-2">
                Vision
              </h3>
              <p className="text-xs text-slate-700 leading-relaxed">{org.vision}</p>
            </div>

            {/* Organization Updates & Announcements */}
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                  Organization Updates ({orgPosts.length})
                </h3>
                <Link
                  href="/feed"
                  className="text-xs font-semibold text-emerald-700 hover:underline"
                >
                  Open community feed
                </Link>
              </div>
              {orgPosts.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No updates posted by {org.name} yet.
                </p>
              ) : (
                <div className="space-y-3">
                  {orgPosts.map((post) => (
                    <div
                      key={post.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                    >
                      <div className="flex items-center justify-between text-[11px] text-slate-500">
                        <span className="font-bold text-slate-900">{post.authorName}</span>
                        <span>{post.createdAt}</span>
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                        {post.content}
                      </p>
                      {post.eventId && (
                        <div className="pt-1">
                          <Link
                            href={`/events/${post.eventId}`}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-800 hover:underline"
                          >
                            <span>View linked event</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Verification Disclaimer */}
            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-start space-x-3">
              <Info className="w-4 h-4 text-emerald-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">
                  Verification Disclosure:
                </span>{' '}
                {org.verifiedStatus === 'VERIFIED'
                  ? 'This organization holds an institutional verified badge based on authenticated letterhead documentation. The badge verifies organizational authenticity, not an independent audit guarantee of every claim or event.'
                  : org.verifiedStatus === 'PENDING'
                  ? 'This organization has submitted institutional letterhead documentation that is currently under administrative review.'
                  : 'This organization has not yet completed institutional verification.'}
              </div>
            </div>
          </div>

          {/* Leadership Roster Highlights */}
          <div className="space-y-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-subtle">
              <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider mb-3">
                Key Leadership
              </h3>
              {orgMembers.length > 0 ? (
                <div className="space-y-3">
                  {orgMembers.slice(0, 4).map((m) => (
                    <Link
                      key={m.membershipId}
                      href={`/profile/${m.user.id}`}
                      className="flex items-center space-x-3 group"
                    >
                      { }
                      <MediaImage
                        src={m.user.avatar}
                        alt={m.user.name}
                        className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-800 transition-colors truncate">
                          {m.user.name}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">{m.role}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              ) : orgVerifApp ? (
                <div className="space-y-2 text-xs text-slate-600">
                  <p className="font-bold text-slate-900">{orgVerifApp.representativeName}</p>
                  <p className="text-[11px] text-slate-500">{orgVerifApp.representativeRole}</p>
                </div>
              ) : (
                <p className="text-xs text-slate-500">
                  Leadership roster is managed by the organization administrator.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Tab 2: Events */}
      {activeTab === 'EVENTS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {orgEvents.length === 0 ? (
            <div className="md:col-span-2 bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-xs">
              No upcoming events organized by this club currently.
            </div>
          ) : (
            orgEvents.map((evt) => (
              <div
                key={evt.id}
                className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-subtle flex flex-col"
              >
                { }
                <MediaImage
                  src={evt.posterUrl}
                  alt={evt.title}
                  className="w-full h-36 object-cover"
                />
                <div className="p-4 flex-1 flex flex-col justify-between">
                  <div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                      {evt.category}
                    </span>
                    <h3 className="text-xs font-bold text-slate-900 mt-2 line-clamp-1">
                      {evt.title}
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-1 line-clamp-2">
                      {evt.description}
                    </p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="text-slate-500">{evt.date}</span>
                    <Link
                      href={`/events/${evt.id}`}
                      className="font-bold text-emerald-700 hover:underline"
                    >
                      Register &rarr;
                    </Link>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab: Team & Roster */}
      {activeTab === 'ROSTER' && (
        <div className="space-y-4">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-subtle">
            <h3 className="text-sm font-bold text-slate-900 mb-1">
              Registered Club Roster & Affiliated Members
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Students and campus leaders holding official positions or verified memberships in {org.name}.
            </p>

            {orgMembers.length === 0 ? (
              <p className="text-xs text-slate-400 py-4 text-center">
                Roster information is being initialized by the organization administrator.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {orgMembers.map((m) => (
                  <Link
                    key={m.membershipId}
                    href={`/profile/${m.user.id}`}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200 hover:border-emerald-300 transition-colors flex items-center space-x-3 group"
                  >
                    { }
                    <MediaImage
                      src={m.user.avatar}
                      alt={m.user.name}
                      className="w-10 h-10 rounded-full object-cover border border-slate-200 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-slate-900 group-hover:text-emerald-700 transition-colors truncate">
                        {m.user.name}
                      </p>
                      <p className="text-[10px] text-emerald-700 font-semibold truncate">
                        {m.role}
                      </p>
                      <span className={`text-[9px] uppercase font-bold tracking-wider px-1.5 py-0.2 rounded inline-block mt-0.5 ${
                        m.status === 'ACTIVE'
                          ? 'bg-emerald-100/70 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}>
                        {m.status}
                      </span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Campaigns */}
      {activeTab === 'CAMPAIGNS' && (
        <div className="space-y-4">
          {orgCampaigns.length === 0 ? (
            <div className="bg-white rounded-xl border border-slate-200 p-8 text-center text-slate-500 text-xs">
              No active fundraising campaigns currently published by this organization.
            </div>
          ) : (
            orgCampaigns.map((camp) => (
              <div
                key={camp.id}
                className="bg-white rounded-xl border border-slate-200 p-5 shadow-subtle space-y-4"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      {camp.category}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 mt-1">
                      {camp.title}
                    </h3>
                  </div>
                  <Link
                    href={`/fundraising/${camp.id}`}
                    className="px-4 py-2 bg-emerald-950 hover:bg-emerald-900 text-white font-semibold text-xs rounded-xl shadow-sm transition-colors self-start sm:self-auto"
                  >
                    View campaign
                  </Link>
                </div>

                <div className="space-y-1.5">
                  <div className="w-full bg-slate-100 rounded-full h-2 overflow-hidden">
                    <div
                      className="bg-emerald-600 h-2 rounded-full"
                      style={{
                        width: `${Math.min(100, (camp.currentAmount / camp.targetAmount) * 100)}%`,
                      }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>
                      Raised:{' '}
                      <strong className="text-slate-900">
                        Rp {camp.currentAmount.toLocaleString('id-ID')}
                      </strong>{' '}
                      of Rp {camp.targetAmount.toLocaleString('id-ID')}
                    </span>
                    <span>{camp.donorCount} Donors</span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Tab 4: Financial Transparency */}
      {activeTab === 'FINANCE' && (
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-subtle space-y-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">
              Public Financial Transparency Summary
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Published expenditures and itemized project budgets for active initiatives.
            </p>
          </div>

          {(() => {
            const totalInflow =
              orgFinances
                .filter((f) => f.type === 'INCOME' && f.verifiedStatus === 'CONFIRMED')
                .reduce((acc, f) => acc + f.amount, 0) ||
              orgCampaigns.reduce((acc, c) => acc + c.currentAmount, 0);
            const totalOutflow = orgFinances
              .filter((f) => f.type === 'EXPENSE' && f.verifiedStatus === 'CONFIRMED')
              .reduce((acc, f) => acc + f.amount, 0);
            return (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium">
                    Total Reconciled Inflow
                  </span>
                  <p className="text-lg font-bold text-emerald-700 mt-1">
                    Rp {totalInflow.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium">
                    Recorded Project Outflows
                  </span>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    Rp {totalOutflow.toLocaleString('id-ID')}
                  </p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <span className="text-[11px] text-slate-500 font-medium">
                    Ledger Records
                  </span>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {orgFinances.length} entries
                  </p>
                </div>
              </div>
            );
          })()}

          <div className="p-4 bg-amber-50/70 rounded-xl border border-amber-200/80 text-xs text-amber-900">
            <strong>Platform Disclosure:</strong> Financial figures shown are
            reconciled by the organization treasurer with attached receipts. The platform
            does not independently certify financial statements or guarantee non-fraudulence.
          </div>
        </div>
      )}

      {/* Tab 5: Reviews */}
      {activeTab === 'REVIEWS' && (
        <div className="space-y-4">
          {orgReviews.length > 0 ? (
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-subtle flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="text-2xl font-extrabold text-slate-900">
                  {org.rating}
                </div>
                <div>
                  <div className="flex items-center text-amber-400">
                    {'★'.repeat(Math.round(org.rating))}
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Based on {orgReviews.length} verified participant {orgReviews.length === 1 ? 'review' : 'reviews'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white p-8 rounded-xl border border-slate-200 shadow-subtle text-center text-xs text-slate-500">
              No participant reviews have been submitted for {org.name} yet.
            </div>
          )}

          <div className="space-y-3">
            {orgReviews.map((rev) => (
              <div
                key={rev.id}
                className="bg-white rounded-xl border border-slate-200 p-4 shadow-subtle space-y-2"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    { }
                    <MediaImage
                      src={rev.userAvatar}
                      alt={rev.userName}
                      className="w-6 h-6 rounded-full object-cover"
                    />
                    <span className="text-xs font-bold text-slate-900">
                      {rev.userName}
                    </span>
                    {rev.isVerifiedParticipant && (
                      <span className="text-[10px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-1.5 py-0.2 rounded flex items-center space-x-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                        <span>Verified Participant</span>
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-bold text-amber-500">
                    ★ {rev.rating} / 5.0
                  </span>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  "{rev.comment}"
                </p>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[10px] text-slate-400">
                  <span>Event: {rev.eventTitle}</span>
                  <span>{rev.createdAt}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
