import type { EventCategory } from './event-categories';

export type Role =
  | 'PLATFORM_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'ORG_OWNER'
  | 'ORG_ADMIN'
  | 'TREASURER'
  | 'EVENT_MANAGER'
  | 'ORG_MEMBER'
  | 'GENERAL_USER';

export type PrivacyVisibility = 'PUBLIC' | 'CONNECTIONS_ONLY' | 'PRIVATE';

export interface PersonaFieldVisibility {
  email: PrivacyVisibility;
  academicYear: PrivacyVisibility;
  institutionAffiliation: PrivacyVisibility;
  skills: PrivacyVisibility;
  socialLinks: PrivacyVisibility;
  eventPreferences: PrivacyVisibility;
  registeredEvents: PrivacyVisibility;
}

export interface PersonaSocialLinks {
  github?: string;
  linkedin?: string;
  x?: string;
  instagram?: string;
  website?: string;
}

export interface Persona {
  id: string;
  name: string;
  handle: string;
  role: Role;
  roleTitle: string;
  avatar: string;
  coverPhoto?: string;
  email: string;
  bio: string;
  organizationId?: string;
  organizationName?: string;
  institutionAffiliation?: string;
  isInstitutionVerified?: boolean;
  academicYear?: string;
  skills?: string[];
  socialLinks?: PersonaSocialLinks;
  eventPreferences?: string[];
  emailNotifications?: boolean;
  fieldVisibility?: Partial<PersonaFieldVisibility>;
}

export type MembershipStatus = 'ACTIVE' | 'PENDING' | 'INACTIVE';

export interface OrganizationMembership {
  id: string;
  organizationId: string;
  userId: string;
  role: string; // e.g. 'President', 'Treasurer', 'Administrator', 'Member', 'Officer'
  status: MembershipStatus;
  joinedAt: string;
}

export type EventParticipationRole =
  | 'Participant'
  | 'Competitor'
  | 'Volunteer'
  | 'Committee Member'
  | 'Event Organizer'
  | 'Judge'
  | 'Promoter';

export type EventParticipationStatus =
  | 'UPCOMING'
  | 'ONGOING'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'WITHDRAWN';

export interface EventParticipation {
  id: string;
  eventId: string;
  userId: string;
  role: EventParticipationRole;
  status: EventParticipationStatus;
  registeredAt: string;
}

export type VerificationStatus =
  | 'NOT_VERIFIED'
  | 'PENDING'
  | 'NEEDS_INFO'
  | 'VERIFIED'
  | 'REJECTED';

export interface Organization {
  id: string;
  name: string;
  slug: string;
  logo: string;
  coverImage: string;
  category: string;
  verifiedStatus: VerificationStatus;
  verifiedAt?: string;
  verificationBadgeLabel: string;
  mission: string;
  vision: string;
  description: string;
  institutionAffiliation?: string;
  website?: string;
  socialLinks?: {
    instagram?: string;
    linkedin?: string;
    x?: string;
  };
  memberCount: number;
  rating: number;
  reviewCount: number;
  openRecruitment?: boolean;
}

export type { EventCategory } from './event-categories';

export interface EventItem {
  id: string;
  title: string;
  slug: string;
  posterUrl: string;
  organizerId: string;
  organizerName: string;
  organizerLogo: string;
  isOrganizerVerified: boolean;
  category: EventCategory;
  description: string;
  date: string;
  time: string;
  location: string;
  isOnline: boolean;
  onlineLink?: string;
  registrationDeadline: string;
  registrationRoles?: Extract<EventParticipationRole, 'Participant' | 'Competitor' | 'Volunteer' | 'Committee Member'>[];
  fee: number; // 0 = free
  maxParticipants: number;
  registeredCount: number;
  registeredUserIds: string[];
  tags: string[];
  views?: number;
  journalId?: string;
  promoterInvitations?: PromoterInvitation[];
}

export interface ReviewItem {
  id: string;
  eventId: string;
  eventTitle: string;
  organizationId: string;
  userId: string;
  userName: string;
  userAvatar: string;
  isVerifiedParticipant: boolean;
  rating: number;
  categories: {
    organization: number;
    communication: number;
    experience: number;
    transparency: number;
  };
  comment: string;
  createdAt: string;
}

export interface BudgetItem {
  item: string;
  plannedAmount: number;
  spentAmount: number;
  notes: string;
}

export interface CampaignItem {
  id: string;
  organizationId: string;
  organizationName: string;
  organizationLogo: string;
  isOrganizerVerified: boolean;
  title: string;
  slug: string;
  description: string;
  category: string;
  targetAmount: number;
  currentAmount: number;
  donorCount: number;
  deadline: string;
  status: 'ACTIVE' | 'COMPLETED' | 'PAUSED';
  bankInfo: {
    bankName: string;
    accountNumber: string;
    accountHolder: string;
    qrisImageUrl: string;
  };
  budgetItems: BudgetItem[];
  updates: {
    date: string;
    title: string;
    content: string;
  }[];
}

export type DonationMethod = 'QRIS_MANUAL' | 'BANK_MANUAL' | 'GATEWAY_CARD';
export type DonationStatus = 'PENDING_CONFIRMATION' | 'CONFIRMED' | 'REJECTED';

export interface DonationRecord {
  id: string;
  campaignId: string;
  campaignTitle: string;
  donorName: string;
  donorEmail: string;
  amount: number;
  method: DonationMethod;
  status: DonationStatus;
  receiptUrl?: string;
  referenceCode: string;
  createdAt: string;
  reviewedBy?: string;
  reviewedAt?: string;
  isAnonymous?: boolean;
  message?: string;
}

export interface FinancialRecord {
  id: string;
  organizationId: string;
  campaignId?: string;
  type: 'INCOME' | 'EXPENSE';
  category: string;
  amount: number;
  description: string;
  date: string;
  receiptUrl?: string;
  verifiedStatus: 'CONFIRMED' | 'PENDING' | 'FLAGGED';
  recordedBy: string;
}

export interface VerificationApplication {
  id: string;
  organizationId: string;
  organizationName: string;
  category: string;
  representativeName: string;
  representativeRole: string;
  officialEmail: string;
  officialPhone: string;
  letterheadDocumentUrl: string;
  letterheadFileName: string;
  status: VerificationStatus;
  submittedAt: string;
  reviewedAt?: string;
  reviewerNotes?: string;
}

// ==========================================
// Event Journals & Retrospectives (R4)
// ==========================================

export type JournalStatus = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';

export interface JournalMetric {
  label: string;
  value: string | number;
  change?: string;
  icon?: string;
}

export interface JournalMilestone {
  title: string;
  description: string;
  date?: string;
  achieved: boolean;
}

export interface JournalSponsor {
  name: string;
  logo?: string;
  tier?: 'TITLE' | 'PLATINUM' | 'GOLD' | 'SILVER' | 'COMMUNITY' | 'MEDIA';
  websiteUrl?: string;
}

export interface JournalAiRecap {
  executiveSummary: string;
  highlights: string[];
  sentimentScore: number;
  keyTakeaways: string[];
  generatedAt: string;
}

export interface EventJournal {
  id: string;
  eventId: string;
  organizationId: string;
  title: string;
  summary: string;
  tags?: string[];
  content: string;
  coverUrl: string;
  galleryUrls: string[];
  metrics: Record<string, string | number> | JournalMetric[];
  milestones: JournalMilestone[];
  sponsors: JournalSponsor[];
  lessonsLearned: string[];
  aiRecap?: JournalAiRecap;
  publishedAt?: string;
  createdAt: string;
  updatedAt: string;
  status: JournalStatus;
  author?: {
    id: string;
    name: string;
    avatar: string;
    role: string;
  };
}

// ==========================================
// Promoter Trust & Confirmation Workflow (R6)
// ==========================================

export type PromoterType =
  | 'EVENT_PROMOTER'
  | 'MEDIA_PARTNER'
  | 'COMMUNITY_PARTNER'
  | 'SPONSOR'
  | 'VENUE_PARTNER'
  | 'ACADEMIC_PARTNER';

export type PromoterStatus = 'CONFIRMED' | 'UNCONFIRMED' | 'REJECTED';

export interface PromoterInvitation {
  id: string;
  eventId: string;
  organizationId?: string;
  promoterName: string;
  promoterLogo?: string;
  promoterType: PromoterType;
  status: PromoterStatus;
  invitedAt: string;
  respondedAt?: string;
  notes?: string;
  contactEmail?: string;
  tier?: string;
  websiteUrl?: string;
}

// ==========================================
// Hierarchical Categories & Standardized Tags (R5)
// ==========================================

export type CategoryDomain =
  | 'Technology'
  | 'Sports'
  | 'Arts & Creativity'
  | 'Academic'
  | 'Business'
  | 'Social Impact'
  | 'General';

export interface SubcategoryDefinition {
  id: string;
  name: string;
  slug: string;
  description?: string;
  icon?: string;
}

export interface CategoryDefinition {
  id: string;
  name: string;
  slug: string;
  domain: CategoryDomain;
  description: string;
  icon: string;
  subcategories: SubcategoryDefinition[];
}

export interface TagDefinition {
  id: string;
  name: string;
  slug: string;
  categoryDomain?: CategoryDomain;
  description?: string;
  usageCount: number;
  isVerified: boolean;
  createdAt: string;
}

// ==========================================
// Social Feed, Posts & Comments (R3)
// ==========================================

export type PostAuthorType = 'PERSONAL' | 'ORGANIZATION';

export type ReactionType =
  | 'LIKE'
  | 'CELEBRATE'
  | 'SUPPORT'
  | 'INSIGHTFUL'
  | 'LOVE';

export interface PostReaction {
  type: ReactionType;
  count: number;
  userReacted: boolean;
  userIds?: string[];
}

export interface PostComment {
  id: string;
  postId?: string;
  authorId?: string;
  authorName: string;
  authorAvatar: string;
  content: string;
  createdAt: string;
  parentId?: string;
}

export type PostType =
  | 'GENERAL'
  | 'ANNOUNCEMENT'
  | 'EVENT'
  | 'JOURNAL'
  | 'COMPETITION'
  | 'CAMPAIGN'
  | 'RECAP';

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  authorType?: PostAuthorType;
  organizationId?: string;
  isVerifiedOrg: boolean;
  content: string;
  audience?: 'CAMPUS' | 'CONNECTIONS' | 'MEMBERS';
  tags?: string[];
  mediaUrls?: string[];
  type: PostType;
  eventId?: string;
  journalId?: string;
  campaignId?: string;
  likes: number;
  isLiked: boolean;
  reactions?: Record<string, number> | PostReaction[];
  userReaction?: ReactionType | string;
  commentsCount: number;
  sharesCount: number;
  views?: number;
  isBookmarked?: boolean;
  createdAt: string;
  updatedAt?: string;
  comments?: PostComment[];
}

export interface MessageItem {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: string;
  recipientId: string;
  recipientName: string;
  content: string;
  timestamp: string;
  isCollaboration?: boolean;
}


export type ConnectionStatus = 'CONNECTED' | 'PENDING' | 'REJECTED';

export interface DirectMessage {
  id: string;
  senderId: string;
  recipientId: string;
  text: string;
  createdAt: string;
}

export interface UserConnection {
  id: string;
  userId: string;
  targetUserId: string;
  status: ConnectionStatus;
  createdAt: string;
}

export interface OrganizationFollow {
  id: string;
  userId: string;
  organizationId: string;
  createdAt: string;
}

export interface UserFollow {
  id: string;
  userId: string;
  targetUserId: string;
  createdAt: string;
}
