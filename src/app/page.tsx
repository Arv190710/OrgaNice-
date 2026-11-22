'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Command,
  Compass,
  Lock,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';

type HeroStageTab = 'STREAM' | 'EVENTS' | 'TREASURY';
type TopicKey = 'climate-tech' | 'robotics' | 'bounties';
type EventRole = 'Participant' | 'Competitor' | 'Volunteer';
type ClubRoleKey = 'PRESIDENT' | 'TREASURER' | 'EVENT_MANAGER' | 'MEMBER';
type LedgerTab = 'TRACK_1' | 'TRACK_2' | 'MULTISIG';
type CapabilityKey = 'SEARCH' | 'HYPE' | 'COPILOT' | 'STUDIO';

const HERO_STAGES: Record<
  HeroStageTab,
  {
    label: string;
    windowTitle: string;
    mobileTag: string;
    metricLabel: string;
    metricValue: string;
    headline: string;
    detail: string;
    badge: string;
  }
> = {
  STREAM: {
    label: 'Campus Stream',
    windowTitle: 'OrgaNice Workspace · #campus-stream',
    mobileTag: 'LIVE STREAM',
    metricLabel: 'Hype Rank',
    metricValue: '98.4',
    headline: 'Nusantara Climate & AI HackFest',
    detail: 'Topic-ranked feed surfaces verified opportunities without paid boosts.',
    badge: 'KEMENDIKBUD #992',
  },
  EVENTS: {
    label: 'Hackathon Stage',
    windowTitle: 'OrgaNice Events · Role & Seat Manager',
    mobileTag: 'PASS #482',
    metricLabel: 'Seats Filled',
    metricValue: '482 / 500',
    headline: 'Role-Gated Capacity & Retrospectives',
    detail: 'Assign Participant, Competitor, or Volunteer roles with instant journal recaps.',
    badge: 'ZERO OVERBOOKING',
  },
  TREASURY: {
    label: 'Treasury Vault',
    windowTitle: 'OrgaNice Treasury · Dual-Track Escrow',
    mobileTag: 'SHA-256',
    metricLabel: 'Escrow Audited',
    metricValue: 'Rp 58.2M',
    headline: 'Track 1 Inflow ↔ Track 2 Invoices',
    detail: 'Every incoming grant and outgoing receipt carries a deterministic SHA-256 proof.',
    badge: 'RLS VERIFIED',
  },
};

const TOPIC_EXAMPLES: Record<
  TopicKey,
  {
    org: string;
    handle: string;
    post: string;
    proof: string;
    amount: string;
  }
> = {
  'climate-tech': {
    org: 'Green Earth Initiative',
    handle: '@greenearth_campus',
    post: 'Solar micro-grid telemetry kits arrived at Lab 3B! Looking for 2 IoT firmware students for weekend field testing.',
    proof: 'SHA-256: 9c44...1a8f',
    amount: 'Rp 14,500,000 Escrow',
  },
  robotics: {
    org: 'Tech Innovators Club',
    handle: '@tech_innovators',
    post: 'RoboCup 2026 autonomous rover chassis milled ahead of schedule. Open mentor review tonight at 19:00 WIB.',
    proof: 'SHA-256: 8f2a...c014',
    amount: 'Rp 45,000,000 Audited',
  },
  bounties: {
    org: 'Student Venture Syndicate',
    handle: '@venture_guild',
    post: 'Bounty #14 open: Build an accessible Bahasa Indonesia captioner for campus townhalls. Milestone grant paid via Track 2.',
    proof: 'SHA-256: 4e19...9b02',
    amount: 'Rp 8,500,000 Prize Pool',
  },
};

const ROLE_PASS_DETAILS: Record<
  EventRole,
  { badge: string; perks: string; quota: string }
> = {
  Participant: {
    badge: 'General Builder Pass',
    perks: 'Access workshops, keynote floor, and peer demo voting.',
    quota: '312 / 340 seats',
  },
  Competitor: {
    badge: 'Ranked Sprint Team',
    perks: 'Eligible for Rp 45M Track 2 milestone prizes & incubator review.',
    quota: '138 / 140 seats',
  },
  Volunteer: {
    badge: 'Operations Steward',
    perks: 'Verified institutional service certificate & backstage access.',
    quota: '32 / 40 seats',
  },
};

const CLUB_ROLES: Record<
  ClubRoleKey,
  {
    title: string;
    short: string;
    clearance: string;
    capabilities: string[];
  }
> = {
  PRESIDENT: {
    title: 'Org Lead / President',
    short: '👑 President',
    clearance: 'Full Chapter Governance',
    capabilities: [
      'Publish verified institutional announcements',
      'Approve role promotions & co-organizer invites',
      'Co-sign annual chapter retrospective journals',
    ],
  },
  TREASURER: {
    title: 'Club Treasurer',
    short: '💼 Treasurer',
    clearance: 'Track 1 & Track 2 Signer',
    capabilities: [
      'Reconcile Manual QRIS & Bank transfers to ledger',
      'Attach vendor invoices for Track 2 disbursement',
      'Sign Multi-Sig Quorum alongside Faculty Advisor',
    ],
  },
  EVENT_MANAGER: {
    title: 'Event Manager',
    short: '⚡ Events Lead',
    clearance: 'Stage & Seat Controller',
    capabilities: [
      'Publish capacity-capped events & custom roles',
      'Mark attendance completion to unlock verified reviews',
      'Invite media partners & sponsor tiers',
    ],
  },
  MEMBER: {
    title: 'Verified Member',
    short: '🌱 Member',
    clearance: 'Members-Only Feed & Voting',
    capabilities: [
      'Read private internal organization broadcasts',
      'Inspect club financial ledger summaries openly',
      'Receive verified campus affiliation badges',
    ],
  },
};

const BUILDER_ROSTER = [
  {
    id: 'maya',
    name: 'Maya Kusuma',
    role: 'Club Treasurer · Renewable IoT',
    handle: '@maya_k',
    status: 'Auditing Campaign #402',
    skills: ['Treasury Ops', 'Micro-Grid', 'Next.js'],
  },
  {
    id: 'david',
    name: 'David Prasetyo',
    role: 'Tech Innovators Lead · ML Systems',
    handle: '@david_p',
    status: 'In Nusantara HackFest Prep',
    skills: ['PyTorch', 'Distributed Edge', 'Product'],
  },
  {
    id: 'sarah',
    name: 'Sarah Chen',
    role: 'Climate Hardware Builder',
    handle: '@sarah_c',
    status: 'Looking for Hackathon Team',
    skills: ['CAD', 'Embedded C++', 'Solar Telemetry'],
  },
];

const LEDGER_VIEWS: Record<
  LedgerTab,
  {
    title: string;
    subtitle: string;
    amount: string;
    status: string;
    hash: string;
    rows: { id: string; item: string; value: string; badge: string }[];
  }
> = {
  TRACK_1: {
    title: 'Track 1: Verified Donor & Sponsor Inflows',
    subtitle: 'Incoming QRIS, bank transfers & matched institutional grants',
    amount: 'Rp 58,200,000',
    status: 'CRYPTOGRAPHICALLY SIGNED',
    hash: 'SHA-256: 4e19...9b02',
    rows: [
      { id: '#TX-9941', item: 'PT. Paragon Technology Grant', value: '+ Rp 25,000,000', badge: 'VERIFIED' },
      { id: '#TX-9932', item: 'Alumni Syndicate Pool (Batch #12)', value: '+ Rp 18,200,000', badge: 'VERIFIED' },
      { id: '#TX-9919', item: 'Ministry of Youth Innovation Match', value: '+ Rp 15,000,000', badge: 'ESCROW LOCKED' },
    ],
  },
  TRACK_2: {
    title: 'Track 2: Settled Vendor Receipts & Prizes',
    subtitle: 'Every disbursement requires an uploaded invoice & track allocation',
    amount: 'Rp 43,200,000',
    status: '0 UNRECONCILED ITEMS',
    hash: 'SHA-256: 9c44...1a8f',
    rows: [
      { id: '#TX-9938', item: 'PT. Sinar Mas Solar Array Hardware', value: '- Rp 14,500,000', badge: 'SETTLED' },
      { id: '#TX-9927', item: 'Civil Works & Turbine Permit Escrow', value: '- Rp 8,400,000', badge: 'SETTLED' },
      { id: '#TX-9914', item: 'Finalist Prototype Stipends (8 Teams)', value: '- Rp 20,300,000', badge: 'SETTLED' },
    ],
  },
  MULTISIG: {
    title: '2-of-2 Multi-Sig Governance Quorum',
    subtitle: 'Dual attestation before escrowed milestone funds release',
    amount: 'Rp 15,000,000 Escrow',
    status: 'ZERO DISCREPANCY',
    hash: 'Merkle Root: 0x9f8c...3e14',
    rows: [
      { id: 'Signer #1', item: 'Club Treasurer (0x8F...2B)', value: 'Signed 14m ago', badge: 'ATTESTED' },
      { id: 'Signer #2', item: 'Faculty Advisor (Prof. Hartono)', value: 'Countersigned 8m ago', badge: 'ATTESTED' },
      { id: 'RLS Guard', item: 'Row-Level Policy Audit', value: 'Public Read · Scoped Write', badge: 'ACTIVE' },
    ],
  },
};

const CAPABILITY_TILES: Record<
  CapabilityKey,
  {
    title: string;
    label: string;
    description: string;
    snippet: string;
  }
> = {
  SEARCH: {
    title: '⌘K Omni-Entity Command Search',
    label: '⌘K Search',
    description:
      'Press Command/Ctrl + K anywhere inside the workspace to jump across events, verified clubs, people, topic hubs, and ledger receipts in one keystroke.',
    snippet: '> Search "climate" -> 3 Events · 2 Verified Orgs · 1 Grant Campaign',
  },
  HYPE: {
    title: 'Deterministic Hype Score Formula',
    label: '98.4 Hype',
    description:
      'No hidden pay-to-boost feeds. Every top spotlight shows the exact Velocity (+44.2), Verified Org (+30.0), and Skill Match (+24.2) math.',
    snippet: '+44.2 Velocity + 30.0 Verified Org + 24.2 Skill Match = 98.4',
  },
  COPILOT: {
    title: 'Contextual OrgaNice Copilot',
    label: 'AI Copilot',
    description:
      'Ask the right-rail inspector to summarize retrospective journals, draft event briefs, or cross-check ledger totals locally.',
    snippet: '✦ Copilot: 0 unresolved receipts · 18-university Hackathon ready',
  },
  STUDIO: {
    title: 'Insta Launch Studio & Demo Switcher',
    label: 'Demo Studio',
    description:
      'Test any workflow safely in your browser before connecting live Supabase RLS—switch seamlessly between Student, Lead, Treasurer, and Admin roles.',
    snippet: 'Mode: Interactive Preview · Zero mutation risk to live DB',
  },
};

export default function LandingPage() {
  const [heroTab, setHeroTab] = useState<HeroStageTab>('STREAM');
  const [selectedTopic, setSelectedTopic] = useState<TopicKey>('climate-tech');
  const [reactions, setReactions] = useState({ fire: 42, leaf: 28, rocket: 19 });
  const [eventRole, setEventRole] = useState<EventRole>('Competitor');
  const [rsvped, setRsvped] = useState(false);
  const [clubRole, setClubRole] = useState<ClubRoleKey>('TREASURER');
  const [selectedBuilder, setSelectedBuilder] = useState('maya');
  const [followedIds, setFollowedIds] = useState<string[]>(['david']);
  const [connectedIds, setConnectedIds] = useState<string[]>(['maya']);
  const [ledgerTab, setLedgerTab] = useState<LedgerTab>('TRACK_1');
  const [verifiedHashPulse, setVerifiedHashPulse] = useState(false);
  const [activeCapability, setActiveCapability] = useState<CapabilityKey>('SEARCH');

  const stage = HERO_STAGES[heroTab];
  const topicPost = TOPIC_EXAMPLES[selectedTopic];
  const roleDetail = ROLE_PASS_DETAILS[eventRole];
  const activeClubRole = CLUB_ROLES[clubRole];
  const builderProfile =
    BUILDER_ROSTER.find((b) => b.id === selectedBuilder) || BUILDER_ROSTER[0];
  const ledgerData = LEDGER_VIEWS[ledgerTab];
  const capability = CAPABILITY_TILES[activeCapability];

  const toggleFollow = (id: string) => {
    setFollowedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const toggleConnect = (id: string) => {
    setConnectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  return (
    <div className="min-h-screen flex flex-col font-sans text-white bg-[#04120C] relative overflow-x-hidden selection:bg-[#10B981]/30 selection:text-white">
      {/* Ambient Botanical-Night Radial Glows matching Discord depth composition */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden"
      >
        <div className="absolute -top-40 left-1/4 h-[520px] w-[520px] rounded-full bg-[#059669]/20 blur-[140px]" />
        <div className="absolute top-[30%] -right-32 h-[540px] w-[540px] rounded-full bg-[#10B981]/15 blur-[160px]" />
        <div className="absolute bottom-[18%] -left-32 h-[560px] w-[560px] rounded-full bg-[#043927]/70 blur-[150px]" />
      </div>

      {/* Top Navigation Bar */}
      <header className="relative z-40 border-b border-white/10 bg-[#04120C]/75 backdrop-blur-xl sticky top-0">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="w-8 h-8 rounded-xl bg-white text-[#043927] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <svg
                className="w-4 h-4"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z" />
                <path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12" />
              </svg>
            </div>
            <span className="text-lg font-extrabold tracking-tight text-white">
              OrgaNice
            </span>
          </Link>

          <nav
            aria-label="Product sections"
            className="hidden lg:flex items-center gap-6 text-xs font-semibold text-emerald-100/80"
          >
            <a href="#feature-stream" className="hover:text-white transition-colors">
              Campus Stream
            </a>
            <a href="#feature-events" className="hover:text-white transition-colors">
              Events &amp; Quests
            </a>
            <a href="#feature-clubs" className="hover:text-white transition-colors">
              Verified Clubs
            </a>
            <a href="#feature-network" className="hover:text-white transition-colors">
              Connections
            </a>
            <a href="#feature-treasury" className="hover:text-white transition-colors">
              Dual-Track Treasury
            </a>
            <a href="#feature-intelligence" className="hover:text-white transition-colors">
              Copilot &amp; Hype
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <Link
              href="/login"
              className="hidden sm:inline-flex text-xs font-semibold text-emerald-100/90 hover:text-white px-3 py-1.5 transition-colors"
            >
              Register or sign in
            </Link>
            <Link
              href="/feed"
              className="btn-tactile px-4 py-2 rounded-full bg-white text-[#043927] hover:bg-[#EBF0EC] text-xs font-bold shadow-sm inline-flex items-center gap-1.5"
            >
              <span>Open OrgaNice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* HERO SECTION — Discord Split + Interactive Tilted Product Stage + Dual Pill CTAs */}
      <section className="relative z-10 max-w-7xl mx-auto w-full px-5 sm:px-8 pt-12 sm:pt-16 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left 5 Cols: Bold Display Product Pitch */}
          <div className="lg:col-span-5 space-y-5 text-center lg:text-left">
            <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300/25 bg-emerald-400/10 px-3.5 py-1 text-[11px] font-semibold text-emerald-200">
              <ShieldCheck className="w-3.5 h-3.5 text-[#34D399]" />
              <span>Live Workspace Preview · Sample Campus Data</span>
            </div>

            <h1 className="text-4xl sm:text-5xl xl:text-[3.4rem] font-black uppercase tracking-tight leading-[1.03] text-white">
              CAMPUS LIFE THAT&apos;S ALL IMPACT &amp; ACTION.
            </h1>

            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed max-w-xl mx-auto lg:mx-0">
              OrgaNice explains campus collaboration simply: accredited student organizations, topic-ranked event discovery, privacy-first networking, and cryptographically audited club treasuries—built into one fast workspace.
            </p>
          </div>

          {/* Right 7 Cols: Interactive Desktop Monitor + Companion Phone Stage */}
          <div className="lg:col-span-7 space-y-3">
            {/* Interactive Stage Tabs */}
            <div className="flex flex-wrap items-center justify-center lg:justify-end gap-2">
              {(['STREAM', 'EVENTS', 'TREASURY'] as HeroStageTab[]).map((tabKey) => {
                const active = heroTab === tabKey;
                return (
                  <button
                    key={tabKey}
                    type="button"
                    onClick={() => setHeroTab(tabKey)}
                    className={`btn-tactile rounded-full px-3.5 py-1.5 text-xs font-bold border ${
                      active
                        ? 'bg-white text-[#043927] border-white shadow-sm'
                        : 'bg-white/10 text-emerald-100 border-white/15 hover:bg-white/15'
                    }`}
                  >
                    {HERO_STAGES[tabKey].label}
                  </button>
                );
              })}
            </div>

            {/* Layered Desktop + Mobile Product Diagram */}
            <div className="relative rounded-3xl border border-white/15 bg-gradient-to-br from-white/10 via-emerald-950/70 to-[#03140D]/95 p-4 sm:p-6 shadow-2xl">
              {/* Desktop Mockup Window */}
              <div className="rounded-2xl border border-white/15 bg-[#061A12] overflow-hidden shadow-xl">
                {/* Browser / App Chrome */}
                <div className="flex items-center justify-between px-4 py-2.5 border-b border-white/10 bg-black/25">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                  </div>
                  <span className="font-mono text-[11px] text-emerald-200/80 truncate">
                    {stage.windowTitle}
                  </span>
                  <span className="rounded-full bg-[#059669]/20 border border-[#34D399]/30 px-2 py-0.5 font-mono text-[10px] font-bold text-[#6EE7B7]">
                    {stage.badge}
                  </span>
                </div>

                {/* Inner 3-Pane Explainer Preview */}
                <div className="grid grid-cols-1 sm:grid-cols-12 min-h-[250px]">
                  <div className="sm:col-span-4 border-b sm:border-b-0 sm:border-r border-white/10 bg-black/20 p-3.5 space-y-2">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/70">
                      Workspace Rail
                    </p>
                    {(['STREAM', 'EVENTS', 'TREASURY'] as HeroStageTab[]).map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setHeroTab(item)}
                        className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between transition-colors ${
                          heroTab === item
                            ? 'bg-[#059669]/25 text-white border border-emerald-400/30'
                            : 'text-emerald-100/70 hover:bg-white/5'
                        }`}
                      >
                        <span>{HERO_STAGES[item].label}</span>
                        {heroTab === item && (
                          <span className="w-1.5 h-1.5 rounded-full bg-[#34D399]" />
                        )}
                      </button>
                    ))}
                  </div>

                  <div className="sm:col-span-8 p-5 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EBF0EC] text-[#043927] px-2.5 py-0.5 font-mono text-[10px] font-bold">
                        <Sparkles className="w-3 h-3 text-[#059669]" />
                        HOW IT WORKS
                      </span>
                      <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                        {stage.headline}
                      </h2>
                      <p className="text-xs sm:text-sm text-emerald-100/80 leading-relaxed">
                        {stage.detail}
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <p className="font-mono text-[10px] uppercase text-emerald-200/70">
                          {stage.metricLabel}
                        </p>
                        <p className="font-mono text-lg font-bold tabular-nums text-[#6EE7B7] mt-0.5">
                          {stage.metricValue}
                        </p>
                      </div>
                      <div className="rounded-xl border border-white/10 bg-white/5 p-3">
                        <p className="font-mono text-[10px] uppercase text-emerald-200/70">
                          Architecture
                        </p>
                        <p className="font-mono text-xs font-bold text-white mt-1.5">
                          RLS + Offline Demo
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Floating Companion Mobile Card (Bottom Right Overlap matching Discord mockup) */}
              <div className="hidden sm:block sm:w-56 ml-auto -mt-12 mr-3 relative z-10 rounded-2xl border border-emerald-300/30 bg-[#0B2E20] p-3.5 shadow-2xl">
                <div className="flex items-center justify-between text-[10px] font-mono text-emerald-200">
                  <span>{stage.mobileTag}</span>
                  <span className="h-2 w-2 rounded-full bg-[#34D399]" />
                </div>
                <p className="mt-1.5 text-xs font-bold text-white truncate">
                  {stage.headline}
                </p>
                <p className="mt-0.5 font-mono text-[11px] tabular-nums text-[#6EE7B7]">
                  {stage.metricValue} · Instant Sync
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Centered Dual Pill CTAs directly below Hero (exact Discord layout) */}
        <div className="mt-10 flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/feed"
            className="btn-tactile px-7 py-3.5 rounded-full bg-white text-[#043927] hover:bg-[#EBF0EC] text-sm font-bold shadow-lg inline-flex items-center gap-2"
          >
            <Compass className="w-4 h-4" />
            <span>Discover opportunities</span>
          </Link>
          <Link
            href="/launch?demo=true"
            className="btn-tactile px-7 py-3.5 rounded-full bg-[#059669] hover:bg-[#047857] text-white border border-emerald-300/30 text-sm font-bold shadow-lg inline-flex items-center gap-2"
          >
            <Sparkles className="w-4 h-4" />
            <span>Open OrgaNice in your browser</span>
          </Link>
        </div>
      </section>

      {/* FEATURE CARDS 1–3: Alternating Frosted Glass Containers */}
      <section className="relative z-10 max-w-6xl mx-auto w-full px-5 sm:px-8 space-y-12 pb-14">
        {/* CARD 1: Interactive Widget Left · Explanation Copy Right */}
        <div
          id="feature-stream"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-gradient-to-br from-[#059669]/30 to-[#043927]/80 border border-white/15 p-4 sm:p-6">
              {/* Interactive Topic & Reaction Playground */}
              <div className="rounded-2xl bg-[#FAFBF8] text-[#0C1712] p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#043927]">
                    Click a topic to preview stream routing
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {(['climate-tech', 'robotics', 'bounties'] as TopicKey[]).map((key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSelectedTopic(key)}
                        className={`btn-tactile rounded-full px-2.5 py-1 font-mono text-[11px] font-bold border ${
                          selectedTopic === key
                            ? 'bg-[#043927] text-white border-[#043927]'
                            : 'bg-[#EBF0EC] text-[#043927] border-[rgba(4,57,39,0.12)] hover:bg-[#dce5de]'
                        }`}
                      >
                        #{key}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[#043927] text-white font-bold text-xs flex items-center justify-center shrink-0">
                        {topicPost.org.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#0C1712] flex items-center gap-1 truncate">
                          <span>{topicPost.org}</span>
                          <BadgeCheck className="w-3.5 h-3.5 text-[#059669] shrink-0" />
                        </p>
                        <p className="font-mono text-[10px] text-[#4B5E54]">
                          {topicPost.handle} · Campus Public
                        </p>
                      </div>
                    </div>
                    <span className="rounded-full bg-[#EBF0EC] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#043927]">
                      #{selectedTopic}
                    </span>
                  </div>

                  <p className="text-xs sm:text-sm text-[#0C1712] leading-relaxed">
                    {topicPost.post}
                  </p>

                  <div className="rounded-lg bg-[#FAFBF8] border border-[rgba(4,57,39,0.12)] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] tabular-nums">
                    <span className="text-[#043927] font-bold flex items-center gap-1">
                      <Lock className="w-3 h-3 text-[#059669]" />
                      {topicPost.proof}
                    </span>
                    <span className="text-[#059669] font-semibold">
                      {topicPost.amount}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setReactions((r) => ({ ...r, fire: r.fire + 1 }))}
                      className="btn-tactile rounded-full border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] hover:bg-[#EBF0EC] px-3 py-1 font-mono text-xs font-bold tabular-nums text-[#0C1712]"
                    >
                      🔥 {reactions.fire}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReactions((r) => ({ ...r, leaf: r.leaf + 1 }))}
                      className="btn-tactile rounded-full border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] hover:bg-[#EBF0EC] px-3 py-1 font-mono text-xs font-bold tabular-nums text-[#0C1712]"
                    >
                      🌱 {reactions.leaf}
                    </button>
                    <button
                      type="button"
                      onClick={() => setReactions((r) => ({ ...r, rocket: r.rocket + 1 }))}
                      className="btn-tactile rounded-full border border-[rgba(4,57,39,0.12)] bg-[#FAFBF8] hover:bg-[#EBF0EC] px-3 py-1 font-mono text-xs font-bold tabular-nums text-[#0C1712]"
                    >
                      🚀 {reactions.rocket}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              01 · Topic-Driven Stream
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              MAKE YOUR CAMPUS STREAM MORE ALIVE
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Posts aren&apos;t buried by ad auctions. Follow #topics like climate-tech or bounties, scope updates strictly to Campus, Connections, or Club Members, and inspect cryptographic funding proofs right inside verified announcements.
            </p>
          </div>
        </div>

        {/* CARD 2: Explanation Copy Left · Interactive Widget Right */}
        <div
          id="feature-events"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-5 space-y-4 order-2 lg:order-1">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              02 · Events, Roles &amp; Retrospectives
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              RUN EVENTS LIKE YOU&apos;RE IN THE SAME ARENA
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Every hackathon, workshop, or summit enforces live capacity limits, custom registration roles, and instant participation passes. When events wrap, completed attendees unlock verified reviews and published Retrospective Journals.
            </p>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-3xl bg-gradient-to-br from-emerald-500/25 via-[#064E3B]/70 to-[#04120C] border border-white/15 p-4 sm:p-6">
              <div className="rounded-2xl bg-[#071D14] border border-white/15 p-5 space-y-4 shadow-xl">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/80">
                      Interactive Pass Simulator
                    </p>
                    <h3 className="text-base font-bold text-white">
                      Select Participation Role
                    </h3>
                  </div>
                  <span className="font-mono text-xs font-bold tabular-nums rounded-full bg-white/10 px-3 py-1 text-[#6EE7B7]">
                    {rsvped ? '483 / 500 Seats' : '482 / 500 Seats'}
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {(['Participant', 'Competitor', 'Volunteer'] as EventRole[]).map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => {
                        setEventRole(role);
                        setRsvped(false);
                      }}
                      className={`btn-tactile rounded-xl px-3 py-2 text-xs font-bold border ${
                        eventRole === role
                          ? 'bg-white text-[#043927] border-white'
                          : 'bg-white/5 text-emerald-100 border-white/10 hover:bg-white/10'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-white/15 bg-black/30 p-4 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-[#6EE7B7]">{roleDetail.badge}</span>
                    <span className="font-mono text-[11px] tabular-nums text-emerald-200/80">
                      {roleDetail.quota}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-100/80 leading-relaxed">
                    {roleDetail.perks}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-200/80">
                    <BookOpen className="w-3.5 h-3.5 text-[#34D399]" />
                    Unlocks Post-Event Journal &amp; Review
                  </span>
                  <button
                    type="button"
                    onClick={() => setRsvped((prev) => !prev)}
                    className={`btn-tactile rounded-full px-4 py-2 text-xs font-bold inline-flex items-center gap-1.5 ${
                      rsvped
                        ? 'bg-[#059669] text-white'
                        : 'bg-white text-[#043927] hover:bg-[#EBF0EC]'
                    }`}
                  >
                    {rsvped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Sample Pass Issued ({eventRole})</span>
                      </>
                    ) : (
                      <>
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Simulate {eventRole} RSVP</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 3: Interactive Widget Left · Explanation Copy Right */}
        <div
          id="feature-clubs"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-gradient-to-br from-[#064E3B]/80 to-[#04120C] border border-white/15 p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl bg-[#071D14] border border-white/15 p-4 shadow-xl">
                {/* Role Switcher Rail */}
                <div className="sm:col-span-5 space-y-1.5">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/75 px-1 pb-1">
                    Inspect Club Roles
                  </p>
                  {(['PRESIDENT', 'TREASURER', 'EVENT_MANAGER', 'MEMBER'] as ClubRoleKey[]).map(
                    (key) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setClubRole(key)}
                        className={`btn-tactile w-full text-left rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between ${
                          clubRole === key
                            ? 'bg-white text-[#043927]'
                            : 'bg-white/5 text-emerald-100/80 hover:bg-white/10'
                        }`}
                      >
                        <span>{CLUB_ROLES[key].short}</span>
                        <ArrowRight className="w-3 h-3 opacity-60" />
                      </button>
                    )
                  )}
                </div>

                {/* Role Permissions Preview */}
                <div className="sm:col-span-7 rounded-xl bg-white/5 border border-white/10 p-4 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#059669]/25 border border-[#34D399]/30 px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#6EE7B7]">
                      <Building2 className="w-3 h-3" />
                      {activeClubRole.clearance}
                    </span>
                    <h3 className="text-sm font-bold text-white mt-2">
                      {activeClubRole.title}
                    </h3>
                  </div>
                  <ul className="space-y-2 text-xs text-emerald-100/85">
                    {activeClubRole.capabilities.map((cap) => (
                      <li key={cap} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-[#34D399] shrink-0 mt-0.5" />
                        <span>{cap}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              03 · Accredited Chapters &amp; RBAC
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              HOP IN WHEN YOU LEAD, ZERO CHAOS
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Organizations submit official institutional letterhead for Verification Center audit. Inside each chapter, role-based access cleanly separates Org Leads, Treasurers, Event Managers, and Members—no shared passwords required.
            </p>
          </div>
        </div>
      </section>

      {/* HORIZONTAL KINETIC TICKER BAR (Exact Discord mid-page divider) */}
      <div className="relative z-10 border-y border-white/15 bg-gradient-to-r from-[#043927] via-[#059669] to-[#043927] py-4 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-wrap items-center justify-center sm:justify-between gap-4 text-sm sm:text-lg font-black uppercase tracking-[0.18em] text-white">
          <span>✦ ORGANIZE</span>
          <span>✦ DISCOVER</span>
          <span>✦ VERIFY</span>
          <span>✦ COLLABORATE</span>
          <span className="hidden md:inline">✦ AUDIT</span>
          <span className="hidden lg:inline">✦ LAUNCH</span>
        </div>
      </div>

      {/* FEATURE CARDS 4–6 */}
      <section className="relative z-10 max-w-6xl mx-auto w-full px-5 sm:px-8 space-y-12 pt-14 pb-16">
        {/* CARD 4: Copy Left · Interactive Connections Roster Right */}
        <div
          id="feature-network"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-5 space-y-4 order-2 lg:order-1">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              04 · Connections &amp; Privacy Control
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              SEE WHO&apos;S AROUND TO BUILD WITH
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              OrgaNice explicitly separates lightweight 1-way following from mutual peer connections, while respecting per-field profile visibility for registered events, institutions, and contact details.
            </p>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-3xl bg-gradient-to-br from-[#059669]/25 to-[#04120C] border border-white/15 p-4 sm:p-6">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 rounded-2xl bg-[#071D14] border border-white/15 p-4 shadow-xl">
                <div className="sm:col-span-6 space-y-2">
                  <p className="font-mono text-[10px] uppercase tracking-wider text-emerald-300/75 px-1">
                    Campus Builders Online
                  </p>
                  {BUILDER_ROSTER.map((person) => (
                    <button
                      key={person.id}
                      type="button"
                      onClick={() => setSelectedBuilder(person.id)}
                      className={`btn-tactile w-full text-left rounded-xl p-2.5 flex items-center gap-2.5 border ${
                        selectedBuilder === person.id
                          ? 'bg-white/15 border-emerald-400/50 text-white'
                          : 'bg-white/5 border-white/10 text-emerald-100/80 hover:bg-white/10'
                      }`}
                    >
                      <span className="w-8 h-8 rounded-full bg-[#059669] text-white text-xs font-bold flex items-center justify-center shrink-0">
                        {person.name.slice(0, 2).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{person.name}</p>
                        <p className="text-[10px] text-emerald-200/75 truncate">
                          {person.status}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>

                <div className="sm:col-span-6 rounded-xl bg-[#FAFBF8] text-[#0C1712] p-4 flex flex-col justify-between space-y-3">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[10px] font-bold text-[#059669]">
                        {builderProfile.handle}
                      </span>
                      <span className="text-[10px] font-semibold bg-[#EBF0EC] text-[#043927] px-2 py-0.5 rounded-full">
                        Field Privacy Active
                      </span>
                    </div>
                    <h3 className="text-sm font-bold">{builderProfile.name}</h3>
                    <p className="text-[11px] text-[#4B5E54]">{builderProfile.role}</p>
                    <div className="flex flex-wrap gap-1 pt-1">
                      {builderProfile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="rounded-md bg-[#EBF0EC] px-2 py-0.5 font-mono text-[10px] font-semibold text-[#043927]"
                        >
                          {skill}
                        </span>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => toggleFollow(builderProfile.id)}
                      className={`btn-tactile rounded-lg py-1.5 px-2 text-xs font-bold border inline-flex items-center justify-center gap-1 ${
                        followedIds.includes(builderProfile.id)
                          ? 'bg-[#EBF0EC] text-[#043927] border-[#043927]/20'
                          : 'bg-white text-[#0C1712] border-[rgba(4,57,39,0.16)]'
                      }`}
                    >
                      <Users className="w-3 h-3" />
                      <span>
                        {followedIds.includes(builderProfile.id) ? 'Following' : 'Follow'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleConnect(builderProfile.id)}
                      className={`btn-tactile rounded-lg py-1.5 px-2 text-xs font-bold inline-flex items-center justify-center gap-1 ${
                        connectedIds.includes(builderProfile.id)
                          ? 'bg-[#059669] text-white'
                          : 'bg-[#043927] text-white'
                      }`}
                    >
                      {connectedIds.includes(builderProfile.id) ? (
                        <>
                          <UserCheck className="w-3 h-3" />
                          <span>Connected</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3 h-3" />
                          <span>Connect</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* CARD 5: Interactive Dual-Track Treasury Widget Left · Copy Right */}
        <div
          id="feature-treasury"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7">
            <div className="rounded-3xl bg-gradient-to-br from-[#064E3B] to-[#04120C] border border-white/15 p-4 sm:p-6">
              <div className="rounded-2xl bg-[#FAFBF8] text-[#0C1712] p-5 shadow-xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ['TRACK_1', 'Track 1 · Inflow'],
                        ['TRACK_2', 'Track 2 · Settled'],
                        ['MULTISIG', 'Multi-Sig Quorum'],
                      ] as [LedgerTab, string][]
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setLedgerTab(key);
                          setVerifiedHashPulse(false);
                        }}
                        className={`btn-tactile rounded-full px-3 py-1 text-xs font-bold border ${
                          ledgerTab === key
                            ? 'bg-[#043927] text-white border-[#043927]'
                            : 'bg-[#EBF0EC] text-[#043927] border-[rgba(4,57,39,0.12)]'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-2.5 py-0.5 rounded-full border border-[#059669]/25">
                    {ledgerData.status}
                  </span>
                </div>

                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[rgba(4,57,39,0.12)] pb-3">
                  <div>
                    <h3 className="text-sm font-bold text-[#0C1712]">{ledgerData.title}</h3>
                    <p className="text-[11px] text-[#4B5E54]">{ledgerData.subtitle}</p>
                  </div>
                  <span className="font-mono text-xl font-bold tabular-nums text-[#043927]">
                    {ledgerData.amount}
                  </span>
                </div>

                <div className="space-y-2">
                  {ledgerData.rows.map((row) => (
                    <div
                      key={row.id}
                      className="rounded-xl border border-[rgba(4,57,39,0.12)] bg-white px-3 py-2 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <span className="font-mono font-bold text-[#043927] mr-2">
                          {row.id}
                        </span>
                        <span className="font-semibold text-[#0C1712] truncate">
                          {row.item}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-mono font-bold tabular-nums text-[#0C1712]">
                          {row.value}
                        </span>
                        <span className="font-mono text-[10px] font-bold text-[#059669] bg-[#ECFDF5] px-1.5 py-0.5 rounded">
                          {row.badge}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[11px] tabular-nums text-[#4B5E54]">
                    {ledgerData.hash}
                  </span>
                  <button
                    type="button"
                    onClick={() => setVerifiedHashPulse(true)}
                    className="btn-tactile rounded-full bg-[#043927] hover:bg-[#064E3B] text-white px-3.5 py-1.5 text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Wallet className="w-3.5 h-3.5" />
                    <span>
                      {verifiedHashPulse ? '✓ SHA-256 Digest Matched' : 'Verify Proof Digest'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-4">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              05 · Dual-Track Treasury &amp; Fundraising
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              ALWAYS HAVE VERIFIABLE FUNDING TOGETHER
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Campus fundraising shouldn&apos;t live in opaque spreadsheets. OrgaNice pairs Track 1 donor inflows against Track 2 settled vendor receipts with deterministic SHA-256 proof hashes, 1-click CSV audit exports, and 2-of-2 Club Treasurer + Faculty Advisor sign-offs.
            </p>
          </div>
        </div>

        {/* CARD 6: Explanation Copy Left · Interactive Capability Selector Right */}
        <div
          id="feature-intelligence"
          className="rounded-[2.25rem] border border-white/15 bg-white/[0.06] backdrop-blur-xl p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-5 space-y-4 order-2 lg:order-1">
            <span className="font-mono text-[11px] font-bold uppercase tracking-widest text-[#6EE7B7]">
              06 · Omni-Search, Hype Math &amp; Copilot
            </span>
            <h2 className="text-3xl sm:text-4xl font-black uppercase tracking-tight leading-[1.08]">
              WHEREVER YOU LEAD, CLARITY COMES BUILT IN
            </h2>
            <p className="text-sm sm:text-base text-emerald-100/80 leading-relaxed">
              Switch between browser sandbox previews and live Supabase RLS without changing your mental model. Click the engine tiles on the right to see how search, transparent ranking, and Copilot work under the hood.
            </p>
          </div>

          <div className="lg:col-span-7 order-1 lg:order-2">
            <div className="rounded-3xl bg-gradient-to-br from-[#059669]/30 to-[#043927]/90 border border-white/15 p-4 sm:p-6">
              <div className="rounded-2xl bg-[#071D14] border border-white/15 p-5 space-y-4 shadow-xl">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                  {(
                    [
                      ['SEARCH', Command],
                      ['HYPE', TrendingUp],
                      ['COPILOT', Sparkles],
                      ['STUDIO', ShieldCheck],
                    ] as [CapabilityKey, React.ComponentType<{ className?: string }>][]
                  ).map(([key, Icon]) => {
                    const active = activeCapability === key;
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setActiveCapability(key)}
                        className={`btn-tactile rounded-2xl p-3 flex flex-col items-center justify-center gap-1.5 border ${
                          active
                            ? 'bg-white text-[#043927] border-white shadow-md'
                            : 'bg-white/10 text-emerald-100 border-white/10 hover:bg-white/15'
                        }`}
                      >
                        <Icon className="w-5 h-5" />
                        <span className="text-[11px] font-bold">
                          {CAPABILITY_TILES[key].label}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="rounded-xl bg-black/35 border border-white/15 p-4 space-y-2">
                  <h3 className="text-sm font-bold text-white">{capability.title}</h3>
                  <p className="text-xs text-emerald-100/80 leading-relaxed">
                    {capability.description}
                  </p>
                  <div className="rounded-lg bg-[#043927] border border-emerald-400/25 px-3 py-2 font-mono text-[11px] tabular-nums text-[#6EE7B7]">
                    {capability.snippet}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CLOSING CTA SECTION (Exact Discord "You can't scroll anymore" rhythm) */}
      <section className="relative z-10 max-w-5xl mx-auto w-full px-5 sm:px-8 pt-6 pb-16 text-center space-y-6">
        <h2 className="text-3xl sm:text-5xl font-black uppercase tracking-tight leading-[1.06] text-white">
          YOU CAN&apos;T SCROLL ANYMORE.
          <br />
          BETTER GO BUILD.
        </h2>

        <div className="flex flex-wrap items-center justify-center gap-4">
          <Link
            href="/feed"
            className="btn-tactile px-7 py-3.5 rounded-full bg-white text-[#043927] hover:bg-[#EBF0EC] text-sm font-bold shadow-lg inline-flex items-center gap-2"
          >
            <span>Discover opportunities</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/login"
            className="btn-tactile px-7 py-3.5 rounded-full bg-white/10 hover:bg-white/15 text-white border border-white/20 text-sm font-bold inline-flex items-center gap-2"
          >
            <span>Register or sign in</span>
          </Link>
        </div>

        {/* Stylized Botanical Character / Role Lineup Strip */}
        <div className="pt-8 grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-3xl mx-auto">
          {[
            { icon: '🌱', role: 'Student Builders', note: 'Find quests & teams' },
            { icon: '🏛️', role: 'Club Leaders', note: 'Publish verified events' },
            { icon: '🔐', role: 'Treasurers', note: 'Sign SHA-256 receipts' },
            { icon: '🎓', role: 'Advisors & Sponsors', note: 'Audit in real time' },
          ].map((item) => (
            <div
              key={item.role}
              className="rounded-2xl border border-white/15 bg-white/[0.06] p-4 space-y-1 text-center"
            >
              <span className="text-2xl block" aria-hidden="true">
                {item.icon}
              </span>
              <p className="text-xs font-bold text-white">{item.role}</p>
              <p className="text-[11px] text-emerald-100/70">{item.note}</p>
            </div>
          ))}
        </div>
      </section>

      {/* MONUMENTAL FOOTER WITH 4 COLUMNS + GIANT WORDMARK */}
      <footer className="relative z-10 border-t border-white/15 bg-[#030D09] pt-14 pb-4 overflow-hidden mt-auto">
        <div className="max-w-7xl mx-auto px-5 sm:px-8 grid grid-cols-2 md:grid-cols-5 gap-8 text-xs pb-14">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-white text-[#043927] flex items-center justify-center font-bold">
                O
              </div>
              <span className="text-base font-extrabold tracking-tight text-white">
                OrgaNice
              </span>
            </div>
            <p className="text-emerald-100/70 leading-relaxed">
              Campus organization OS, transparent event discovery, and dual-track treasury verification.
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              Platform
            </p>
            <ul className="space-y-2 text-emerald-100/80">
              <li><Link href="/feed" className="hover:text-white">Campus Stream</Link></li>
              <li><Link href="/events" className="hover:text-white">Events &amp; Quests</Link></li>
              <li><Link href="/organizations" className="hover:text-white">Verified Orgs</Link></li>
              <li><Link href="/search" className="hover:text-white">⌘K Search</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              Governance
            </p>
            <ul className="space-y-2 text-emerald-100/80">
              <li><Link href="/dashboard/finance" className="hover:text-white">Treasury Ledger</Link></li>
              <li><Link href="/fundraising" className="hover:text-white">Fundraising</Link></li>
              <li><Link href="/verification" className="hover:text-white">Verification Center</Link></li>
              <li><Link href="/dashboard/org" className="hover:text-white">Club Dashboard</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              Community
            </p>
            <ul className="space-y-2 text-emerald-100/80">
              <li><Link href="/connections" className="hover:text-white">Connections</Link></li>
              <li><Link href="/messages" className="hover:text-white">Direct Messages</Link></li>
              <li><Link href="/journals/jnl-hackfest-2025" className="hover:text-white">Retrospective Journals</Link></li>
              <li><Link href="/notifications" className="hover:text-white">Notifications</Link></li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-300/80">
              Access
            </p>
            <ul className="space-y-2 text-emerald-100/80">
              <li><Link href="/launch?demo=true" className="hover:text-white">Insta Launch Studio</Link></li>
              <li><Link href="/login" className="hover:text-white">Register or sign in</Link></li>
              <li><Link href="/settings" className="hover:text-white">Privacy Settings</Link></li>
              <li><Link href="/account" className="hover:text-white">Account</Link></li>
            </ul>
          </div>
        </div>

        {/* Monumental Full-Width Brand Wordmark (Discord footer signature) */}
        <div
          aria-hidden="true"
          className="max-w-7xl mx-auto px-4 select-none pointer-events-none text-center"
        >
          <p className="text-[17vw] sm:text-[13vw] xl:text-[11rem] font-black tracking-tighter leading-[0.82] text-white/10">
            OrgaNice
          </p>
        </div>
      </footer>
    </div>
  );
}
