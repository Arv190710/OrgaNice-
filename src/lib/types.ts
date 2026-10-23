export type Role =
  | 'PLATFORM_ADMIN'
  | 'INSTITUTION_ADMIN'
  | 'ORG_OWNER'
  | 'ORG_ADMIN'
  | 'TREASURER'
  | 'EVENT_MANAGER'
  | 'ORG_MEMBER'
  | 'GENERAL_USER';

export interface Persona {
  id: string;
  name: string;
  handle: string;
  role: Role;
  roleTitle: string;
  avatar: string;
  email: string;
  bio: string;
  organizationId?: string;
  organizationName?: string;
  institutionAffiliation?: string;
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

export type EventCategory =
  | 'COMPETITION'
  | 'CONCERT'
  | 'ACADEMIC'
  | 'SPORTS'
  | 'VOLUNTEER'
  | 'WORKSHOP'
  | 'COMMUNITY'
  | 'RECRUITMENT';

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
  fee: number; // 0 = free
  maxParticipants: number;
  registeredCount: number;
  registeredUserIds: string[];
  tags: string[];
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

export interface PostItem {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorRole: string;
  isVerifiedOrg: boolean;
  content: string;
  mediaUrls?: string[];
  type: 'ANNOUNCEMENT' | 'EVENT' | 'CAMPAIGN' | 'RECAP';
  eventId?: string;
  campaignId?: string;
  likes: number;
  isLiked: boolean;
  commentsCount: number;
  sharesCount: number;
  createdAt: string;
  comments?: {
    id: string;
    authorName: string;
    authorAvatar: string;
    content: string;
    createdAt: string;
  }[];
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
