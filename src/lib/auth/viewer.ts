import type { Role } from '../types';

// Only the presentation fields needed by the shell cross the server boundary.
// Memberships, private profile fields and session tokens stay on the server.
export type LiveViewer = {
  id: string;
  name: string;
  handle?: string;
  avatar: string | null;
  role: Role;
  isPromoter?: boolean;
  isPersonalVerified?: boolean;
  promotionOrgId?: string | null;
  interests?: string[];
};
