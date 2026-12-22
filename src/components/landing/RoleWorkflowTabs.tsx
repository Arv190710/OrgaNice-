'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Building2, CheckCircle2, Handshake, Users } from 'lucide-react';

interface RoleTab {
  id: 'organizations' | 'promoters' | 'committees';
  label: string;
  eyebrow: string;
  headline: string;
  description: string;
  capabilities: string[];
  verifiedBoundary: string;
  ctaLabel: string;
  ctaHref: string;
  icon: typeof Building2;
}

const ROLE_TABS: RoleTab[] = [
  {
    id: 'organizations',
    label: 'Organizations',
    eyebrow: 'For student, civic & tech organizations',
    headline: 'Publish events, manage rosters, and invite verified partners.',
    description:
      'Run public or member-only events from a single organization record, recruit volunteers and committee leads, and invite promoters or sponsors with consent-based approval.',
    capabilities: [
      'Publish public or member-scoped events with capacity and role controls',
      'Send scoped partner and sponsorship invitations from event management',
      'Keep retrospective event journals alongside public organization history',
    ],
    verifiedBoundary:
      'Organization verification confirms representative standing; it never audits finances or endorses event quality.',
    ctaLabel: 'Open organization workspace',
    ctaHref: '/dashboard/org',
    icon: Building2,
  },
  {
    id: 'promoters',
    label: 'Promoters & Sponsors',
    eyebrow: 'For media partners, sponsors & event promoters',
    headline: 'Confirm event partnerships on your own terms.',
    description:
      'Review incoming collaboration requests inside your organization workspace, discover public events seeking partners, and appear on event listings only after explicit confirmation.',
    capabilities: [
      'Accept or decline event partner invitations with traceable response timestamps',
      'Filter upcoming public events by category and open committee calls',
      'Show confirmed partner badges cleanly without auto-listing unconfirmed logos',
    ],
    verifiedBoundary:
      'Contact emails and collaboration terms shared during invitations stay scoped to authorized event and partner managers.',
    ctaLabel: 'Browse partner opportunities',
    ctaHref: '/partners',
    icon: Handshake,
  },
  {
    id: 'committees',
    label: 'Organizing Committees',
    eyebrow: 'For coordinators, volunteers & crew members',
    headline: 'Join event committees and build verifiable event history.',
    description:
      'Sign up directly for Committee Member, Volunteer, Participant, or Competitor roles when an organizer enables them, collaborate in community threads, and track completed participation.',
    capabilities: [
      'Register specifically as a Committee Member when an event opens crew spots',
      'Follow host organizations and partner media without noisy one-click feeds',
      'Submit post-event participant reviews only after recorded completion',
    ],
    verifiedBoundary:
      'Staff and judge privileges remain assigned by organization managers, never self-selected in public registration.',
    ctaLabel: 'Explore open events',
    ctaHref: '/events',
    icon: Users,
  },
];

export function RoleWorkflowTabs() {
  const [activeId, setActiveId] = useState<RoleTab['id']>('organizations');
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIndex = ROLE_TABS.findIndex((tab) => tab.id === activeId);
  const activeTab = ROLE_TABS[activeIndex] ?? ROLE_TABS[0];
  const ActiveIcon = activeTab.icon;

  function focusIndex(nextIndex: number) {
    const wrapped = (nextIndex + ROLE_TABS.length) % ROLE_TABS.length;
    setActiveId(ROLE_TABS[wrapped].id);
    tabRefs.current[wrapped]?.focus();
  }

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Organice platform roles"
        className="flex flex-wrap gap-2"
      >
        {ROLE_TABS.map((tab, index) => {
          const selected = tab.id === activeId;
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              id={`role-tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`role-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setActiveId(tab.id)}
              onKeyDown={(event) => {
                if (event.key === 'ArrowRight') {
                  event.preventDefault();
                  focusIndex(index + 1);
                } else if (event.key === 'ArrowLeft') {
                  event.preventDefault();
                  focusIndex(index - 1);
                } else if (event.key === 'Home') {
                  event.preventDefault();
                  focusIndex(0);
                } else if (event.key === 'End') {
                  event.preventDefault();
                  focusIndex(ROLE_TABS.length - 1);
                }
              }}
              className={`btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold ${
                selected
                  ? 'border-[#043927] bg-[#043927] text-white'
                  : 'border-[rgba(4,57,39,0.2)] bg-white text-[#0C1712] hover:bg-[#EBF0EC]'
              }`}
            >
              <Icon className="size-4 shrink-0" aria-hidden="true" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      <div
        id={`role-panel-${activeTab.id}`}
        role="tabpanel"
        aria-labelledby={`role-tab-${activeTab.id}`}
        className="rounded-3xl border border-[rgba(4,57,39,0.12)] bg-white p-6 sm:p-8"
      >
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:items-start">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#EBF0EC] px-3 py-1 text-xs font-semibold text-[#043927]">
              <ActiveIcon className="size-3.5" aria-hidden="true" />
              <span>{activeTab.eyebrow}</span>
            </div>
            <h3 className="text-xl font-bold text-[#0C1712] sm:text-2xl">
              {activeTab.headline}
            </h3>
            <p className="text-base leading-relaxed text-[#4B5E54]">
              {activeTab.description}
            </p>
            <div className="pt-2">
              <Link
                href={activeTab.ctaHref}
                className="btn-tactile inline-flex min-h-11 items-center gap-2 rounded-full bg-[#043927] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#064E3B]"
              >
                <span>{activeTab.ctaLabel}</span>
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            </div>
          </div>

          <div className="space-y-4 rounded-2xl border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] p-5">
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#043927]">
              What this role handles
            </h4>
            <ul className="space-y-3">
              {activeTab.capabilities.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-sm text-[#0C1712]">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#059669]" aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            <p className="border-t border-[rgba(4,57,39,0.12)] pt-3 text-xs leading-relaxed text-[#4B5E54]">
              {activeTab.verifiedBoundary}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
