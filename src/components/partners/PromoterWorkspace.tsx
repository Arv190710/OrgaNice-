'use client';

import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Briefcase, Building2, Calendar, CheckCircle2, Megaphone, Send, Users } from 'lucide-react';
import { MediaImage } from '@/components/ui/MediaImage';
import { TagChip } from '@/components/ui/TagChip';
import { AvatarBadge } from '@/components/ui/AvatarBadge';
import {
  COLLABORATION_PROPOSAL_TYPES,
  collaborationProposalTypeLabels,
  type CollaborationProposalType,
  type DiscoverableCollaborationTarget,
  type DiscoverablePromotionOrg,
  type PartnerOpportunity,
  type PromoterCollaborationRequest,
} from '@/lib/partners';
import type { AccountOrganization } from '@/lib/organizations';
import { OrganizationVerifiedBadge, PersonalVerifiedBadge, PromoterOrgTag } from '@/components/ui/IdentityBadges';

export function PromoterWorkspace({
  signedIn,
  isPromoter,
  activePromotionOrgId,
  promotionOrgs,
  accountPromotionOrgs,
  targets,
  outgoingRequests,
  opportunities = [],
}: {
  signedIn: boolean;
  isPromoter: boolean;
  activePromotionOrgId: string | null;
  promotionOrgs: DiscoverablePromotionOrg[];
  accountPromotionOrgs: AccountOrganization[];
  targets: DiscoverableCollaborationTarget[];
  outgoingRequests: PromoterCollaborationRequest[];
  opportunities?: PartnerOpportunity[];
}) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  // Create promotion org form
  const [orgName, setOrgName] = useState('');
  const [orgSlug, setOrgSlug] = useState('');
  const [orgCategory, setOrgCategory] = useState('Event Promotion & Media');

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
      if (!response.ok) throw new Error(result.error?.message || 'Could not update promoter status.');
      setMessage(enable ? 'Promoter workspace enabled on your account.' : 'Promoter workspace paused.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to update promoter status.');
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
      if (!response.ok) throw new Error(result.error?.message || 'Could not update active promotion organization.');
      setMessage('Your profile promotion organization tag has been updated.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to update promotion organization.');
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
        body: JSON.stringify({ name: orgName, slug: orgSlug, category: orgCategory }),
      });
      const result = await response.json();
      if (!response.ok || !result.organization?.id) {
        throw new Error(result.error?.message || 'Could not create promotion organization.');
      }
      setOrgName('');
      setOrgSlug('');
      setMessage(`Created promotion organization "${result.organization.name}" and linked it to your profile tag.`);
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to create promotion organization.');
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
        throw new Error(result.error?.message || 'Could not request membership.');
      }
      setMessage('Membership request sent to the promotion organization.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to join promotion organization.');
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
        throw new Error(result.error?.message || 'Could not send collaboration request.');
      }
      setProposalTitle('');
      setProposalMessage('');
      setTargetMemberId('');
      setMessage('Collaboration request sent to the organization leaders for review.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to send collaboration request.');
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
        throw new Error(result.error?.message || 'Could not withdraw request.');
      }
      setMessage('Collaboration request withdrawn.');
      startTransition(() => router.refresh());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Unable to withdraw request.');
    } finally {
      setBusy(false);
    }
  }

  if (!signedIn) {
    return (
      <section className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-6 space-y-3">
        <h2 className="text-lg font-bold text-[#0C1712]">Promoter Workspace</h2>
        <p className="text-sm text-[#4B5E54]">
          Sign in to enable your Promoter capability, create or join a promotion organization, and send collaboration requests to organization leaders.
        </p>
        <Link
          href="/login?next=%2Fpartners"
          className="btn-tactile inline-flex min-h-11 items-center rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B]"
        >
          Sign in to open Promoter workspace
        </Link>
      </section>
    );
  }

  const activeMemberships = accountPromotionOrgs.filter(
    (org) => org.orgType === 'PROMOTION' && org.membershipStatus === 'ACTIVE'
  );

  return (
    <section aria-labelledby="promoter-workspace-heading" className="space-y-6">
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
                    Promoter Identity &amp; Affiliation
                  </h2>
                  <PromoterOrgTag
                    isPromoter={isPromoter}
                    organizationName={activePromotionOrg?.name}
                    organizationSlug={activePromotionOrg?.slug}
                  />
                </div>
                <p className="text-sm text-[#475B50]">
                  Promoter capabilities stack with your General User baseline and any organization roles you hold.
                </p>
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
              {isPromoter ? 'Pause Promoter mode' : 'Enable Promoter workspace'}
            </button>
          </div>

          {activeMemberships.length > 0 && (
            <label className="flex flex-col gap-2 rounded-xl border border-[#DFE7E0] bg-[#FAFBF8] px-4 py-3 text-sm font-semibold text-[#0F1F18] sm:flex-row sm:items-center sm:justify-between">
              <span className="shrink-0">Active promotion organization profile tag</span>
              <select
                value={activePromotionOrg?.id || ''}
                disabled={busy || refreshing}
                onChange={(event) => void selectPromotionOrg(event.target.value || null)}
                className="min-h-10 w-full rounded-xl border border-[#DFE7E0] bg-white px-3 py-1.5 text-sm font-medium text-[#0F1F18] sm:max-w-xs"
              >
                <option value="">No promotion organization tag selected</option>
                {activeMemberships.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name} ({org.membershipRole.replaceAll('_', ' ')})
                  </option>
                ))}
              </select>
            </label>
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

      <div className="grid gap-6 lg:grid-cols-2">
        <form
          onSubmit={createPromotionOrg}
          aria-labelledby="create-promotion-org-heading"
          className="rounded-2xl border border-[#CFE0D4] bg-[#EEF5F0] p-5 shadow-[var(--shadow-card)] sm:p-6 space-y-4"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3 id="create-promotion-org-heading" className="flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                <Building2 className="size-4 text-[#064E3B]" aria-hidden="true" />
                <span>Create a Promotion Organization</span>
              </h3>
              <p className="text-sm text-[#475B50]">
                Start a promotion collective or media partner organization and display its name on your profile tag.
              </p>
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
              Promotion organization name
            </label>
            <input
              id="promo-org-name"
              required
              minLength={2}
              maxLength={100}
              value={orgName}
              onChange={(event) => setOrgName(event.target.value)}
              placeholder="Campus Stage Media"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
          </div>

          <div>
            <label htmlFor="promo-org-slug" className="block text-sm font-semibold text-[#0C1712]">
              Promotion organization address
            </label>
            <input
              id="promo-org-slug"
              required
              minLength={2}
              maxLength={100}
              pattern="[a-z0-9]+(-[a-z0-9]+)*"
              value={orgSlug}
              onChange={(event) => setOrgSlug(event.target.value)}
              placeholder="campus-stage-media"
              className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <p className="mt-1 text-xs text-[#4B5E54]">
              Lowercase letters, numbers, and single hyphens.
            </p>
          </div>

          <div>
            <label htmlFor="promo-org-category" className="block text-sm font-semibold text-[#0C1712]">
              Focus area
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

          <button
            type="submit"
            disabled={busy || refreshing}
            className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
          >
            {busy ? 'Creating...' : 'Create promotion organization'}
          </button>
        </form>

        <div className="editorial-surface rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1">
              <h3 className="flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                <Users className="size-4 text-[#064E3B]" aria-hidden="true" />
                <span>Join a Promotion Organization</span>
              </h3>
              <p className="text-sm text-[#475B50]">
                Request membership in an existing promotion organization. Approval is required before it appears on your profile tag.
              </p>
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
              No public promotion organizations exist yet. Create the first one on the left.
            </p>
          ) : (
            <ul className="space-y-3" aria-label="Discoverable promotion organizations">
              {promotionOrgs.map((org) => (
                <li
                  key={org.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-3.5"
                >
                  <div className="min-w-0">
                    <Link href={`/org/${org.slug}`} className="font-semibold text-[#0C1712] hover:underline break-words">
                      {org.name}
                    </Link>
                    <p className="text-xs text-[#4B5E54]">
                      {org.category} · {org.memberCount} {org.memberCount === 1 ? 'active member' : 'active members'}
                    </p>
                  </div>

                  {org.viewerStatus === 'ACTIVE' ? (
                    org.isActiveTag ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-900">
                        <CheckCircle2 className="size-3.5" aria-hidden="true" />
                        <span>Active tag</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={busy || refreshing}
                        onClick={() => void selectPromotionOrg(org.id)}
                        className="btn-tactile min-h-11 rounded-lg border border-[rgba(4,57,39,0.2)] bg-white px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                      >
                        Use as profile tag
                      </button>
                    )
                  ) : org.viewerStatus === 'PENDING' ? (
                    <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-950">
                      Request pending
                    </span>
                  ) : org.openRecruitment ? (
                    <button
                      type="button"
                      disabled={busy || refreshing}
                      onClick={() => void requestJoinPromotionOrg(org.id)}
                      className="btn-tactile min-h-11 rounded-lg border border-[rgba(4,57,39,0.24)] bg-white px-3 py-2 text-xs font-semibold text-[#043927] hover:bg-[#EBF0EC]"
                    >
                      Join promotion org
                    </button>
                  ) : (
                    <span className="text-xs text-[#4B5E54]">Recruitment closed</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {isPromoter && (
        <section aria-labelledby="promoter-opportunity-discovery-heading" className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h3 id="promoter-opportunity-discovery-heading" className="text-lg font-bold text-[#0F1F18]">
                Opportunity Discovery
              </h3>
              <p className="text-xs text-[#475B50]">
                Public organizations open to promotional partnerships and campaign collaborations. Select an organization to pre-fill your proposal.
              </p>
            </div>
            <Link href="#partner-opportunities-heading" className="text-xs font-semibold text-[#064E3B] hover:underline">
              Browse open events
            </Link>
          </div>

          {targets.length > 0 ? (
            <div className="grid gap-4 md:grid-cols-2">
              {targets.slice(0, 6).map((target) => {
                const existingRequest = outgoingRequests.find((r) => r.targetOrganizationId === target.id);
                const relatedEvent = opportunities.find((opp) => opp.organization_id === target.id);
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
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Link
                                href={`/org/${target.slug}`}
                                className="truncate text-sm font-bold text-[#0F1F18] hover:text-[#064E3B]"
                              >
                                {target.name}
                              </Link>
                              <OrganizationVerifiedBadge verified={target.verifiedStatus === 'VERIFIED'} compact />
                            </div>
                            <p className="text-xs text-[#047857]">{target.category}</p>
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
                          {existingRequest ? existingRequest.status : 'Open'}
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
                            Upcoming: {relatedEvent.event_title} ({relatedEvent.event_date})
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
                          window.document.getElementById('collab-title')?.focus();
                        }}
                        className="btn-tactile inline-flex min-h-10 cursor-pointer items-center rounded-lg bg-[#064E3B] px-3.5 text-xs font-semibold text-white hover:bg-[#043927]"
                      >
                        Request Collaboration
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          ) : (
            <p className="rounded-2xl border border-[#DFE7E0] bg-white p-4 text-sm text-[#475B50]">
              No public collaboration targets available yet.
            </p>
          )}
        </section>
      )}

      {isPromoter && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={sendCollaboration}
            aria-labelledby="send-collaboration-heading"
            className="rounded-2xl border border-[rgba(4,57,39,0.14)] bg-white p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 id="send-collaboration-heading" className="flex items-center gap-2 text-base font-bold text-[#0C1712]">
                <Send className="size-4 text-[#043927]" aria-hidden="true" />
                <span>Send Collaboration Request</span>
              </h3>
              <p className="text-sm text-[#4B5E54]">
                Send a proposal to a high-ranking member or leadership team of a public organization. Requests route to that organization&apos;s leaders for review.
              </p>
            </div>

            {targets.length === 0 ? (
              <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
                No public community organizations are available for collaboration requests yet.
              </p>
            ) : (
              <>
                <div>
                  <label htmlFor="collab-target-org" className="block text-sm font-semibold text-[#0C1712]">
                    Target organization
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
                      High-ranking recipient (optional)
                    </label>
                    <select
                      id="collab-target-leader"
                      value={targetMemberId}
                      onChange={(event) => setTargetMemberId(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="">All organization leaders &amp; administrators</option>
                      {selectedTarget.leaders.map((leader) => (
                        <option key={leader.userId} value={leader.userId}>
                          {leader.name} ({leader.role.replaceAll('_', ' ')})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="collab-type" className="block text-sm font-semibold text-[#0C1712]">
                      Proposal type
                    </label>
                    <select
                      id="collab-type"
                      value={proposalType}
                      onChange={(event) => setProposalType(event.target.value as CollaborationProposalType)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    >
                      {COLLABORATION_PROPOSAL_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {collaborationProposalTypeLabels[type]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="collab-title" className="block text-sm font-semibold text-[#0C1712]">
                      Proposal title
                    </label>
                    <input
                      id="collab-title"
                      required
                      minLength={3}
                      maxLength={140}
                      value={proposalTitle}
                      onChange={(event) => setProposalTitle(event.target.value)}
                      placeholder="Co-promote annual summit"
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="collab-message" className="block text-sm font-semibold text-[#0C1712]">
                    Collaboration scope &amp; deliverables
                  </label>
                  <textarea
                    id="collab-message"
                    required
                    minLength={10}
                    maxLength={2000}
                    rows={4}
                    value={proposalMessage}
                    onChange={(event) => setProposalMessage(event.target.value)}
                    placeholder="Describe how your promotion organization can support outreach, media coverage, or sponsorship."
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busy || refreshing}
                  className="btn-tactile min-h-11 rounded-xl bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B] disabled:opacity-50"
                >
                  {busy ? 'Sending...' : 'Send collaboration request'}
                </button>
              </>
            )}
          </form>

          <div className="rounded-2xl border border-[#DFE7E0] bg-white p-5 sm:p-6 space-y-4">
            <h3 className="text-base font-bold text-[#0C1712]">Sent Collaboration Requests</h3>
            {outgoingRequests.length === 0 ? (
              <p className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 text-sm text-[#4B5E54]">
                You have not sent any collaboration requests yet.
              </p>
            ) : (
              <ul className="space-y-3" aria-label="Sent collaboration requests">
                {outgoingRequests.map((req) => (
                  <li
                    key={req.id}
                    className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-4 space-y-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-bold text-[#0C1712] break-words">{req.title}</p>
                        <p className="text-xs text-[#4B5E54]">
                          To{' '}
                          <Link href={`/org/${req.targetOrganizationSlug}`} className="font-semibold text-[#043927] underline">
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
                        {req.status}
                      </span>
                    </div>
                    <p className="text-sm text-[#0C1712] whitespace-pre-wrap break-words">{req.message}</p>
                    {req.reviewNotes && (
                      <p className="rounded-lg border border-[rgba(4,57,39,0.1)] bg-white px-3 py-2 text-xs text-[#4B5E54]">
                        Leader response: {req.reviewNotes}
                      </p>
                    )}
                    {req.status === 'PENDING' && (
                      <button
                        type="button"
                        disabled={busy || refreshing}
                        onClick={() => void withdrawRequest(req)}
                        className="btn-tactile min-h-11 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-[#0C1712] hover:bg-slate-50"
                      >
                        Withdraw request
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {isPromoter && (
        <section aria-labelledby="promoter-my-campaigns-heading" className="rounded-2xl border border-[#DFE7E0] bg-white p-5 sm:p-6 shadow-[var(--shadow-card)] space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="promoter-my-campaigns-heading" className="inline-flex items-center gap-2 text-base font-bold text-[#0F1F18]">
                <Briefcase className="size-4 text-[#047857]" aria-hidden="true" />
                <span>My Campaigns</span>
              </h3>
              <p className="text-xs text-[#475B50]">
                Active accepted promotional collaborations between your account and host organizations.
              </p>
            </div>
          </div>

          {outgoingRequests.filter((r) => r.status === 'ACCEPTED').length === 0 ? (
            <p className="rounded-xl border border-[#DFE7E0] bg-[#F9FAF8] p-4 text-sm text-[#475B50]">
              No accepted collaborations yet. Once an organization accepts your collaboration request, the active campaign appears here.
            </p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {outgoingRequests
                .filter((req) => req.status === 'ACCEPTED')
                .map((campaign) => (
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
                          Partner: {campaign.targetOrganizationName}
                        </Link>
                      </div>
                      <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-900">
                        Active collaboration
                      </span>
                    </div>
                    <p className="line-clamp-2 text-xs leading-relaxed text-[#475B50]">{campaign.message}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#DFE7E0]/70 pt-2 text-[11px] text-[#475B50]">
                      <span>{collaborationProposalTypeLabels[campaign.proposalType]}</span>
                      <span>
                        Started {(campaign.respondedAt || campaign.createdAt).slice(0, 10)}
                      </span>
                    </div>
                  </article>
                ))}
            </div>
          )}
        </section>
      )}

      {selectedTarget && selectedTarget.leaders.some((l) => l.isPersonalVerified) && (
        <p className="sr-only">
          Verified leaders show a green check badge <PersonalVerifiedBadge verified />.
        </p>
      )}
    </section>
  );
}
