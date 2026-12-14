export interface WorkspaceRailItem {
  id: string;
  label: string;
  href: string;
}

export interface RankingSignalDescriptor {
  label: string;
  role: string;
}

export const WORKSPACE_RAIL_ITEMS: WorkspaceRailItem[] = [
  { id: 'feed', label: 'Community Feed', href: '/feed' },
  { id: 'events', label: 'Events', href: '/events' },
  { id: 'partners', label: 'Partners & Promoters', href: '/partners' },
  { id: 'orgs', label: 'Organizations', href: '/organizations' },
];

export const RANKING_SIGNALS: RankingSignalDescriptor[] = [
  { label: 'Audience & Privacy Gate', role: 'Enforced before scoring' },
  { label: 'Connections & Follows', role: 'Prioritizes followed orgs and peers' },
  { label: 'Topic & Skill Match', role: 'Matches followed #tags and skills' },
  { label: 'Freshness & Diversity', role: 'Decays older posts and prevents repeats' },
];
