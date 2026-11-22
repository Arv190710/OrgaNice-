import { LEDGER_PROOF_TRANSACTIONS, type LedgerProofTransaction } from '../seed-fixtures';

export interface WorkspaceRailItem {
  id: string;
  label: string;
  href: string;
  badge?: string;
}

export interface RankingFactor {
  label: string;
  delta: string;
  detail: string;
}

export interface CopilotRankingProof {
  totalScore: number;
  percentileLabel: string;
  engagementsLabel: string;
  factors: RankingFactor[];
  formulaSummary: string;
  auditNote: string;
}

export interface GovernanceSigner {
  role: string;
  identity: string;
  timestamp: string;
  verified: boolean;
}

export interface GovernanceSignOff {
  campaignLabel: string;
  rlsPolicy: string;
  merkleRoot: string;
  signers: GovernanceSigner[];
}

export interface SpotlightBannerData {
  badge: string;
  score: string;
  title: string;
  subtitle: string;
  eventId: string;
  href: string;
  seatsLabel: string;
  grantLabel: string;
  ctaLabel: string;
}

export const WORKSPACE_RAIL_ITEMS: WorkspaceRailItem[] = [
  { id: 'stream', label: 'Campus Stream', href: '/feed' },
  { id: 'events', label: 'Events & Quests', href: '/events' },
  { id: 'orgs', label: 'Verified Orgs', href: '/organizations' },
  { id: 'ledger', label: 'Treasury Ledger', href: '/dashboard/finance' },
  { id: 'verification', label: 'Verification Center', href: '/verification' },
];

export function getSpotlightBanner(mode: 'demo' | 'live' = 'demo'): SpotlightBannerData {
  return {
    badge: '#1 HYPE SPOTLIGHT',
    score: '98.4 HYPE SCORE',
    title: 'Nusantara Climate & AI HackFest (82 Prototypes Shipped)',
    subtitle:
      mode === 'live'
        ? 'Live campus syndicate · Cryptographically audited milestone grants & open tracks.'
        : '482/500 Seats Filled · Rp 45,000,000 Grant Pool · Escrow Verified',
    eventId: 'evt-hackathon-2026',
    href: '/events/evt-hackathon-2026',
    seatsLabel: '482/500 Seats',
    grantLabel: 'Rp 45,000,000',
    ctaLabel: 'RSVP & Claim Seat',
  };
}

export function getCopilotRankingProof(): CopilotRankingProof {
  return {
    totalScore: 98.4,
    percentileLabel: 'TOP 1% CAMPUS',
    engagementsLabel: '1,420 Engagements',
    factors: [
      { label: 'Velocity', delta: '+44.2', detail: '142 RSVPs / 2h' },
      { label: 'Verified Org', delta: '+30.0', detail: 'KEMENDIKBUD #992' },
      { label: 'Skill Match', delta: '+24.2', detail: 'Climate · ML · IoT' },
    ],
    formulaSummary: '+44.2 Velocity + 30.0 Verified Org + 24.2 Skill Match = 98.4 Hype Score',
    auditNote: 'Deterministic rankFeed() score · Zero sponsored boost',
  };
}

export function getGovernanceSignOff(): GovernanceSignOff {
  return {
    campaignLabel: 'Campaign #402 · Dual-Track Quorum',
    rlsPolicy: 'ZERO DISCREPANCY · RLS VERIFIED',
    merkleRoot: 'SHA-256: 8f2a...c014',
    signers: [
      {
        role: 'Club Treasurer',
        identity: '0x8F...2B',
        timestamp: 'Signed 14m ago',
        verified: true,
      },
      {
        role: 'Faculty Advisor',
        identity: 'Prof. Hartono',
        timestamp: 'Countersigned 8m ago',
        verified: true,
      },
    ],
  };
}

export function getWorkspaceLedgerProofs(organizationId?: string): LedgerProofTransaction[] {
  if (!organizationId || organizationId === 'all') {
    return LEDGER_PROOF_TRANSACTIONS;
  }
  const filtered = LEDGER_PROOF_TRANSACTIONS.filter((tx) => tx.organizationId === organizationId);
  return filtered.length > 0 ? filtered : LEDGER_PROOF_TRANSACTIONS;
}
