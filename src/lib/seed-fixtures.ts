import type {
  DonationRecord,
  EventJournal,
  PromoterInvitation,
} from './types';

export interface LedgerProofTransaction {
  id: string;
  txId: string;
  counterparty: string;
  purpose: string;
  track: 'TRACK_1_INFLOW' | 'TRACK_2_SETTLED';
  trackLabel: string;
  amount: number;
  proofHash: string;
  fullHash: string;
  status: 'VERIFIED' | 'SETTLED' | 'ESCROW LOCKED';
  timestamp: string;
  organizationId: string;
  campaignId?: string;
}

export interface PostLedgerProof {
  proofHash: string;
  fullHash: string;
  status: string;
  amountLabel: string;
  trackSummary: string;
}

export function computeDeterministicProofHash(seed: string): {
  fullHash: string;
  shortHash: string;
} {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < seed.length; i++) {
    const c = seed.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= c + (i << 5);
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const blocks: string[] = [];
  let a = h1 >>> 0;
  let b = h2 >>> 0;
  for (let i = 0; i < 8; i++) {
    a = Math.imul(a ^ (a >>> 15), 0x85ebca6b) >>> 0;
    b = Math.imul(b ^ (b >>> 13), 0xc2b2ae35) >>> 0;
    blocks.push(((a ^ b) >>> 0).toString(16).padStart(8, '0'));
  }
  const fullHash = blocks.join('');
  const shortHash = `${fullHash.slice(0, 4)}...${fullHash.slice(-4)}`;
  return { fullHash, shortHash };
}

export const INITIAL_JOURNALS: EventJournal[] = [
  {
    id: 'jnl-hackfest-2025',
    eventId: 'evt-hackathon-2026',
    organizationId: 'org-tech-innovators',
    title: 'Nusantara HackFest Retrospective: Engineering Scalable Solutions',
    summary:
      'A 36-hour sprint uniting 450+ student developers across 18 universities, shipping 82 open-source climate and AI solutions.',
    content:
      'Nusantara HackFest brought together the brightest minds in student engineering to tackle urgent real-world challenges. Over 36 intense hours, 82 teams conceptualized, coded, and demonstrated prototypes ranging from automated flood detection systems to community solar grid managers.\n\nOur post-event audit confirmed that 100% of prize funds were disbursed transparently within 7 business days, and two winning projects were accepted into regional university venture incubators.',
    coverUrl:
      'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?w=1200&h=600&fit=crop',
    galleryUrls: [
      'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?w=800&fit=crop',
      'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=800&fit=crop',
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=800&fit=crop',
    ],
    metrics: [
      { label: 'Participants', value: '482', change: '+28%', icon: 'Users' },
      { label: 'Projects Built', value: '82', change: '+15', icon: 'Cpu' },
      { label: 'Prize Pool Disbursed', value: 'Rp 75,000,000', icon: 'Award' },
      { label: 'Incubator Picks', value: '2 Teams', icon: 'Rocket' },
    ],
    milestones: [
      {
        title: 'Opening Keynote & Team Formation',
        description: '480+ hackers gathered; 82 teams formed.',
        achieved: true,
      },
      {
        title: 'Mentorship Rounds 1 & 2',
        description: '24 industry mentors from leading tech firms reviewed codebases.',
        achieved: true,
      },
      {
        title: 'Final Pitch Gala & Winner Announcement',
        description: 'Top 10 finalists presented live on stage.',
        achieved: true,
      },
    ],
    sponsors: [
      {
        name: 'Nusantara Cloud',
        tier: 'TITLE',
        logo: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120&fit=crop',
      },
      {
        name: 'TechVenture Capital',
        tier: 'PLATINUM',
        logo: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=120&fit=crop',
      },
    ],
    lessonsLearned: [
      'Expanding hardware lab access improved IoT project submission rate by 40%.',
      'Staggered catering queues significantly reduced lunchtime delays for participants.',
      'Mandating transparent prize disbursement timelines bolstered sponsor confidence.',
    ],
    aiRecap: {
      executiveSummary:
        'Nusantara HackFest demonstrated exceptional student innovation with an 88% project completion rate and zero compliance flags.',
      highlights: [
        '82 working prototypes submitted across Climate Tech and Generative AI.',
        'Zero logistical downtime across the 36-hour continuous hackathon period.',
        'High participant satisfaction (4.9/5 verified rating).',
      ],
      sentimentScore: 94,
      keyTakeaways: [
        'Strong industry-student alignment drives high project viability.',
        'Live financial tracking creates institutional trust.',
      ],
      generatedAt: '2025-12-05T10:00:00Z',
    },
    publishedAt: '2025-12-05',
    createdAt: '2025-12-02T14:00:00Z',
    updatedAt: '2025-12-05T10:00:00Z',
    status: 'PUBLISHED',
    author: {
      id: 'user-david',
      name: 'David Prasetyo',
      avatar:
        'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&h=200&fit=crop&crop=faces',
      role: 'President & Founder',
    },
  },
];

export const INITIAL_PROMOTER_INVITATIONS: PromoterInvitation[] = [
  {
    id: 'inv-01',
    eventId: 'evt-hackathon-2026',
    promoterName: 'IndoTech Media Daily',
    promoterLogo:
      'https://images.unsplash.com/photo-1585829365295-ab7cd400c167?w=100&h=100&fit=crop',
    promoterType: 'MEDIA_PARTNER',
    status: 'CONFIRMED',
    invitedAt: '2026-10-10T08:00:00Z',
    respondedAt: '2026-10-12T10:30:00Z',
    tier: 'Platinum Media Partner',
    contactEmail: 'press@indotechmedia.id',
  },
  {
    id: 'inv-02',
    eventId: 'evt-hackathon-2026',
    promoterName: 'Nusantara Developer Circle',
    promoterLogo:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=100&h=100&fit=crop',
    promoterType: 'COMMUNITY_PARTNER',
    status: 'CONFIRMED',
    invitedAt: '2026-10-11T09:00:00Z',
    respondedAt: '2026-10-13T14:15:00Z',
    tier: 'Community Outreach',
    contactEmail: 'partnerships@devcircle.or.id',
  },
  {
    id: 'inv-03',
    eventId: 'evt-hackathon-2026',
    promoterName: 'Apex Cloud Innovations',
    promoterLogo:
      'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=100&h=100&fit=crop',
    promoterType: 'SPONSOR',
    status: 'UNCONFIRMED',
    invitedAt: '2026-10-20T11:00:00Z',
    tier: 'Gold Sponsor',
    contactEmail: 'sponsorship@apexcloud.io',
  },
];

export const INITIAL_DONATIONS: DonationRecord[] = [
  {
    id: 'don-01',
    campaignId: 'camp-robotics-national',
    campaignTitle: 'Funding the Student Autonomous Rover for RoboCup 2026',
    donorName: 'Sarah Chen',
    donorEmail: 'sarah.chen@student.ac.id',
    amount: 150000,
    method: 'QRIS_MANUAL',
    status: 'CONFIRMED',
    referenceCode: 'QRIS-89218',
    createdAt: '2026-10-18T11:20:00Z',
    message: 'Go team RoboCup! Excited to see the autonomous rover run.',
  },
  {
    id: 'don-02',
    campaignId: 'camp-robotics-national',
    campaignTitle: 'Funding the Student Autonomous Rover for RoboCup 2026',
    donorName: 'Alumni Tech Collective',
    donorEmail: 'alumni@nusantara.ac.id',
    amount: 5000000,
    method: 'GATEWAY_CARD',
    status: 'CONFIRMED',
    referenceCode: 'GATEWAY-TX-9901',
    createdAt: '2026-10-15T09:12:00Z',
  },
  {
    id: 'don-03',
    campaignId: 'camp-mangrove-seedlings',
    campaignTitle: 'Sponsor 10,000 Rhizophora Seedlings for Coastal Barrier',
    donorName: 'Budi Darmawan',
    donorEmail: 'budi.d@gmail.com',
    amount: 250000,
    method: 'QRIS_MANUAL',
    status: 'PENDING_CONFIRMATION',
    receiptUrl:
      'https://images.unsplash.com/photo-1554224155-8d04cb21cd6c?w=600&fit=crop',
    referenceCode: 'QRIS-MANUAL-7712',
    createdAt: '2026-10-21T14:45:00Z',
    message: 'Plant 25 seedlings on my behalf!',
  },
];

export const DEFAULT_CUSTOM_TAGS: string[] = [
  'hackathon',
  'ai',
  'robotics',
  'sustainability',
  'design',
  'workshop',
  'open-source',
  'climate',
  'social-impact',
  'technology',
  'athletics',
  'entrepreneurship',
];

export const LEDGER_PROOF_TRANSACTIONS: LedgerProofTransaction[] = [
  {
    id: 'tx-proof-9941',
    txId: '#TX-9941',
    counterparty: 'PT. Paragon Technology Grant',
    purpose: 'Track 1 Donor Escrow Deposit · Campaign #402',
    track: 'TRACK_1_INFLOW',
    trackLabel: 'Track 1 · Inflow',
    amount: 25000000,
    proofHash: 'SHA-256: 4e19...9b02',
    fullHash: '4e19f7a81c0d942388a1c69e74b5211076b4c8d1f0a9238e5f1a9b02',
    status: 'VERIFIED',
    timestamp: '2026-10-24 09:14 WIB',
    organizationId: 'org-tech-innovators',
    campaignId: 'camp-robotics-national',
  },
  {
    id: 'tx-proof-9938',
    txId: '#TX-9938',
    counterparty: 'PT. Sinar Mas Solar Array Hardware',
    purpose: 'Track 2 Vendor Invoice #INV-2026-114 Settled',
    track: 'TRACK_2_SETTLED',
    trackLabel: 'Track 2 · Settled',
    amount: 14500000,
    proofHash: 'SHA-256: 9c44...1a8f',
    fullHash: '9c44e2b9104a8f10d5e67c90b4112289e7a13b9d0c812a1a8f',
    status: 'SETTLED',
    timestamp: '2026-10-23 16:40 WIB',
    organizationId: 'org-green-earth',
    campaignId: 'camp-mangrove-seedlings',
  },
  {
    id: 'tx-proof-9932',
    txId: '#TX-9932',
    counterparty: 'Alumni Syndicate Pool (Batch #12)',
    purpose: 'Track 1 Multi-Sig Matched Endowment',
    track: 'TRACK_1_INFLOW',
    trackLabel: 'Track 1 · Inflow',
    amount: 18200000,
    proofHash: 'SHA-256: 7b01...e310',
    fullHash: '7b018c2d91f44b890a22e14c8a71d0f9b3341c9d8e2be310',
    status: 'VERIFIED',
    timestamp: '2026-10-22 11:05 WIB',
    organizationId: 'org-tech-innovators',
    campaignId: 'camp-robotics-national',
  },
  {
    id: 'tx-proof-9927',
    txId: '#TX-9927',
    counterparty: 'Civil Works & Turbine Permit Escrow',
    purpose: 'Track 2 Field Audit Milestone #2 Disbursement',
    track: 'TRACK_2_SETTLED',
    trackLabel: 'Track 2 · Settled',
    amount: 8400000,
    proofHash: 'SHA-256: 2d88...5f04',
    fullHash: '2d887f11b20e3c918477d211a9c00e55d411c9e8b25f04',
    status: 'SETTLED',
    timestamp: '2026-10-20 14:22 WIB',
    organizationId: 'org-green-earth',
    campaignId: 'camp-mangrove-seedlings',
  },
  {
    id: 'tx-proof-9919',
    txId: '#TX-9919',
    counterparty: 'Ministry of Youth Innovation Match',
    purpose: 'Track 1 Escrowed Grant Tranche #3',
    track: 'TRACK_1_INFLOW',
    trackLabel: 'Track 1 · Inflow',
    amount: 15000000,
    proofHash: 'SHA-256: 6a12...c841',
    fullHash: '6a120d99e1a37b409c8811e0a5f2b311c8d44f00e1c841',
    status: 'ESCROW LOCKED',
    timestamp: '2026-10-18 10:00 WIB',
    organizationId: 'org-tech-innovators',
    campaignId: 'camp-robotics-national',
  },
];

export const POST_LEDGER_PROOFS: Record<string, PostLedgerProof> = {
  'org-tech-innovators': {
    proofHash: 'SHA-256: 8f2a...c014',
    fullHash: '8f2a9d104b77c2189f4e11b02a99c310d8e4b11f2299c014',
    status: 'Escrow Verified',
    amountLabel: 'Rp 45,000,000',
    trackSummary: 'Track 1 & 2 Synced · 0 Discrepancies',
  },
  'org-green-earth': {
    proofHash: 'SHA-256: 9c44...1a8f',
    fullHash: '9c44e2b9104a8f10d5e67c90b4112289e7a13b9d0c812a1a8f',
    status: 'Escrow Verified',
    amountLabel: 'Rp 22,900,000',
    trackSummary: 'Field Audit Receipt #INV-114 Matched',
  },
};
