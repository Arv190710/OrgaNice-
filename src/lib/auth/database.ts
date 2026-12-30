import type { MembershipStatus, PersonaFieldVisibility, PersonaSocialLinks, Role, VerificationStatus } from '../types';
import type { VisibleEvent } from '../events';
import type { AttendanceRow, EventReviewPage, EventEditDocument } from '../event-management';
import type { JournalDocument, VisibleJournal } from '../journals';
import type { ProfileDocument, VisibleProfile } from '../profiles';
import type { OrganizationDocument, VisibleOrganization, OrganizationMember, MembershipAudit, OrganizationType, RolePermissionRow } from '../organizations';
import type { NetworkRelationship, NetworkPerson, NetworkOrganization, NetworkSummary } from '../network';
import type { ProfileParticipation } from '../profile-activity';
import type {CommunityPost,CommunityComment,CommunityHype,CommunityDocument} from '../community';
import type {
  PublicEventPartner,
  ManagedEventPartner,
  IncomingPartnerInvitation,
  PartnerOpportunity,
  DiscoverablePromotionOrg,
  DiscoverableCollaborationTarget,
  PromoterCollaborationRequest,
  OrganizationCollaborationRequest,
} from '../partners';
import type { OwnPersonalVerificationState, PlatformVerificationQueueItem } from '../personal-verification';
import type { ArchiveDocumentItem } from '../archives';
import type { MeetingMinutesRecord } from '../notula';
import type { PlatformAdminOverview } from '../platform-admin';

export type ProfileRow = {
  id: string;
  email: string;
  full_name: string;
  handle: string;
  avatar_url: string | null;
  cover_photo_url: string | null;
  bio: string | null;
  role: Role;
  institution_affiliation: string | null;
  academic_year: string | null;
  skills: string[] | null;
  social_links: PersonaSocialLinks | null;
  event_preferences: string[] | null;
  is_institution_verified: boolean | null;
  is_personal_verified: boolean;
  personal_verified_at: string | null;
  is_promoter: boolean;
  promotion_org_id: string | null;
  is_discoverable: boolean;
  field_visibility: Partial<PersonaFieldVisibility> | null;
  created_at: string | null;
  updated_at: string | null;
  role_title: string;
  email_notifications: boolean;
  profile_revision: number;
};

export type VisibleProfileRow = Omit<ProfileRow, 'created_at' | 'updated_at' | 'is_discoverable' | 'email' | 'role_title' | 'email_notifications' | 'profile_revision'> & { email: string | null };

export type MembershipRow = {
  id: string; organization_id: string; user_id: string; role: string;
  status: MembershipStatus; joined_at: string | null; revision: number;
};
export type OrganizationRow = {
  id: string; name: string; slug: string; category: string;
  verified_status: VerificationStatus; verified_at: string | null;
  created_by: string | null; is_public: boolean;
  org_type: OrganizationType;
  logo_url: string | null; cover_url: string | null; mission: string | null;
  vision: string | null; description: string | null; institution_affiliation: string | null;
  website_url: string | null; created_at: string | null; updated_at: string | null;
  open_recruitment: boolean; revision: number;
};

export type EventRow = {
  id:string;organization_id:string;title:string;slug:string;poster_url:string|null;category:string;description:string;
  event_date:string;event_time:string;location:string;is_online:boolean|null;online_link:string|null;
  registration_deadline:string;fee:number|null;max_participants:number|null;registration_roles:string[];
  journal_id:string|null;created_at:string|null;
  revision:number;cancelled_at:string|null;cancelled_by:string|null;cancellation_reason:string|null;
};
export type JournalRow = {
  id:string;event_id:string;organization_id:string;author_id:string|null;title:string;summary:string;content:string;
  cover_url:string|null;gallery_urls:string[]|null;metrics:unknown;milestones:unknown;sponsors:unknown;lessons_learned:string[]|null;
  status:string;published_at:string|null;updated_at:string;created_at:string;revision:number;ai_recap:unknown;
};

// The identity repository deliberately exposes a small typed surface. Domain
// tables will be added alongside their authorized repositories and mutations.
export interface Database {
  public: {
    Tables: {
      event_registrations: { Row:{id:string;event_id:string;user_id:string;role:string;status:string;registered_at:string;completed_at:string|null;completed_by:string|null};Insert:never;Update:never;Relationships:[] };
      event_journals: { Row:JournalRow;Insert:never;Update:never;Relationships:[] };
      events: { Row:EventRow;Insert:Omit<EventRow,'id'|'created_at'|'online_link'|'journal_id'|'revision'|'cancelled_at'|'cancelled_by'|'cancellation_reason'>;Update:never;Relationships:[] };
      fundraising_campaigns: { Row:{id:string;organization_id:string;title:string;target_amount:number;current_amount:number|null;status:string};Insert:never;Update:never;Relationships:[] };
      org_memberships: { Row: MembershipRow; Insert: never; Update: never; Relationships: [] };
      org_role_permissions: { Row: { organization_id: string; role: string; manage_members_and_roles: boolean; edit_organization: boolean; publish_events_and_posts: boolean; view_finance: boolean; updated_at: string }; Insert: never; Update: never; Relationships: [] };
      organizations: { Row: OrganizationRow; Insert: never; Update: never; Relationships: [] };
      profiles: {
        Row: ProfileRow;
        Insert: never;
        Update: Partial<Pick<ProfileRow, 'full_name' | 'handle' | 'avatar_url' | 'cover_photo_url' | 'bio' | 'institution_affiliation' | 'academic_year' | 'skills' | 'social_links' | 'event_preferences' | 'field_visibility' | 'is_discoverable'>>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      community_post:{Args:{post_key:string};Returns:CommunityPost|null};
      community_feed:{Args:{view_filter?:string;tag_filter?:string;before_score?:number;before_created?:string;before_id?:string;as_of?:string;page_size?:number};Returns:CommunityPost[]};
      community_hype:{Args:Record<string,never>;Returns:CommunityHype[]};
      save_community_post:{Args:{document:CommunityDocument;expected_revision:number;request_key:string;target_post?:string};Returns:CommunityPost};
      change_community_post:{Args:{target_post:string;post_action:string;make_enabled?:boolean;expected_revision?:number};Returns:CommunityPost|{id:string;deleted:true}};
      record_community_view:{Args:{target_kind:string;target_key:string};Returns:undefined};
      community_comments:{Args:{target_post:string;after_created?:string;after_id?:string;page_size?:number};Returns:CommunityComment[]};
      add_community_comment:{Args:{target_post:string;comment_content:string;request_key:string;parent_comment?:string};Returns:string};
      remove_community_comment:{Args:{target_post:string;target_comment:string};Returns:undefined};
      event_lifecycle: {Args:{event_ids:string[];include_details?:boolean};Returns:VisibleEvent[]};
      save_event_details: {Args:{target_event:string;document:EventEditDocument;expected_revision:number};Returns:EventRow};
      cancel_event: {Args:{target_event:string;reason:string;expected_revision:number};Returns:EventRow};
      visible_profile_participation: { Args:{profile_key:string;status_filter?:string;before_registered?:string;before_event?:string;page_size?:number;before_undated?:boolean};Returns:ProfileParticipation|null };
      network_relationship: { Args:{target_person:string};Returns:NetworkRelationship };
      change_network_connection: { Args:{target_person:string;connection_action:string;expected_connection?:string;expected_status?:string};Returns:NetworkRelationship };
      set_network_follow: { Args:{target_kind:string;target_id:string;make_following:boolean};Returns:boolean };
      network_summary: { Args:Record<string,never>;Returns:NetworkSummary };
      network_people: { Args:{view_filter?:string;search_text?:string;institution_filter?:string;after_id?:string;page_size?:number};Returns:NetworkPerson[] };
      network_organizations: { Args:{search_text?:string;following_only?:boolean;after_id?:string;page_size?:number};Returns:NetworkOrganization[] };
      network_organization_follow: { Args:{target_organization:string};Returns:boolean };
      save_organization_profile: { Args:{target_organization:string;document:OrganizationDocument;expected_revision:number};Returns:OrganizationRow };
      visible_organizations: { Args:{search_text?:string;category_filter?:string;verified_only?:boolean;recruiting_only?:boolean;after_name?:string;after_id?:string;page_size?:number;organization_key?:string};Returns:VisibleOrganization[] };
      visible_organization_categories: { Args:Record<string,never>;Returns:string[] };
      change_own_membership: { Args:{target_organization:string;membership_action:string};Returns:MembershipRow };
      review_organization_membership: { Args:{target_organization:string;membership:string;review_action:string;expected_revision:number;new_role?:string};Returns:MembershipRow };
      organization_members: { Args:{target_organization:string;status_filter?:string;after_id?:string;page_size?:number};Returns:OrganizationMember[] };
      organization_membership_history: { Args:{target_organization:string;before_id?:string;page_size?:number};Returns:MembershipAudit[] };
      visible_organization_events: { Args:{target_organization:string;after_date?:string;after_id?:string;page_size?:number};Returns:VisibleEvent[] };
      save_profile_settings: { Args:{document:ProfileDocument;expected_revision:number};Returns:ProfileRow };
      visible_profile: { Args:{profile_key:string};Returns:VisibleProfile|null };
      complete_event_participation: { Args:{target_event:string;registration:string};Returns:{id:string;status:string;completed_at:string|null;completed_by:string|null} };
      event_attendance: { Args:{target_event:string;after_id?:string;page_size?:number};Returns:AttendanceRow[] };
      submit_event_review: { Args:{target_event:string;review_data:Record<string,string|number>};Returns:{id:string;event_id:string;user_id:string;is_verified_participant:boolean} };
      event_reviews_page: { Args:{target_event:string;before_created?:string;before_id?:string;page_size?:number};Returns:EventReviewPage|null };
      save_event_journal: { Args:{target_event:string;document:JournalDocument;expected_revision:number;target_journal?:string};Returns:JournalRow };
      visible_journal: { Args:{journal_key:string};Returns:VisibleJournal|null };
      set_organization_visibility: { Args:{target_organization:string;make_public:boolean}; Returns:OrganizationRow };
      visible_events: {
        Args:{search_text?:string;category_filter?:string;format_filter?:string;fee_filter?:string;period_filter?:string;after_date?:string;after_id?:string;page_size?:number;event_key?:string};
        Returns:VisibleEvent[];
      };
      ensure_profile: { Args: Record<string, never>; Returns: undefined };
      visible_profiles: { Args: Record<string, never>; Returns: VisibleProfileRow[] };
      create_organization: {
        Args: { org_name: string; org_slug: string; org_category: string };
        Returns: { id: string; name: string; slug: string; verified_status: string; created_by: string };
      };
      register_for_event: {
        Args: { target_event: string; participation_role?: string };
        Returns: { id: string; event_id: string; user_id: string; role: string; status: string; registered_at: string };
      };
      withdraw_from_event: {
        Args: { target_event: string };
        Returns: { id: string; event_id: string; user_id: string; role: string; status: string; registered_at: string };
      };
      respond_to_partner: {
        Args: { invitation: string; response: string };
        Returns: { id: string; status: string; responded_at: string };
      };
      visible_partners: {
        Args: { target_event: string };
        Returns: PublicEventPartner[];
      };
      invite_event_partner: {
        Args: { target_event: string; target_organization?: string | null; partner_name?: string; partner_type?: string; partner_notes?: string | null; partner_contact?: string | null };
        Returns: ManagedEventPartner;
      };
      event_partner_invitations: {
        Args: { target_event: string };
        Returns: ManagedEventPartner[];
      };
      organization_partner_invitations: {
        Args: { target_organization: string };
        Returns: IncomingPartnerInvitation[];
      };
      visible_partner_opportunities: {
        Args: { search_text?: string; category_filter?: string; needs_committee?: boolean; page_size?: number };
        Returns: PartnerOpportunity[];
      };
      review_verification: {
        Args: { application: string; decision: string; notes: string };
        Returns: { id: string; status: string; reviewed_by: string; reviewed_at: string };
      };
      organization_role_permissions: {
        Args: { target_organization: string };
        Returns: RolePermissionRow[];
      };
      set_org_role_permission: {
        Args: { target_organization: string; target_role: string; can_manage_members: boolean; can_edit_org: boolean; can_publish: boolean; can_view_finance: boolean };
        Returns: RolePermissionRow[];
      };
      set_promoter_status: {
        Args: { enable: boolean };
        Returns: { isPromoter: boolean; promotionOrgId: string | null };
      };
      create_promotion_organization: {
        Args: { org_name: string; org_slug: string; org_category?: string };
        Returns: { id: string; name: string; slug: string; verified_status: string; org_type: OrganizationType };
      };
      set_active_promotion_organization: {
        Args: { target_organization?: string | null };
        Returns: { isPromoter: boolean; promotionOrgId: string | null; promotionOrgName: string | null };
      };
      discoverable_promotion_organizations: {
        Args: { search_text?: string; page_size?: number };
        Returns: DiscoverablePromotionOrg[];
      };
      discoverable_collaboration_targets: {
        Args: { search_text?: string; category_filter?: string; page_size?: number };
        Returns: DiscoverableCollaborationTarget[];
      };
      send_collaboration_request: {
        Args: { target_organization: string; target_member?: string | null; proposal_title: string; proposal_type: string; proposal_message: string };
        Returns: { id: string; status: string; revision: number };
      };
      withdraw_collaboration_request: {
        Args: { request_id: string; expected_revision: number };
        Returns: { id: string; status: string; revision: number };
      };
      review_collaboration_request: {
        Args: { request_id: string; decision: string; notes?: string; expected_revision: number };
        Returns: { id: string; status: string; revision: number };
      };
      promoter_collaboration_requests: {
        Args: Record<string, never>;
        Returns: PromoterCollaborationRequest[];
      };
      organization_collaboration_requests: {
        Args: { target_organization: string };
        Returns: OrganizationCollaborationRequest[];
      };
      submit_personal_verification: {
        Args: { legal_name: string; affiliation_label: string; affiliation_role: string; evidence_summary: string; documents: unknown };
        Returns: OwnPersonalVerificationState;
      };
      own_personal_verification: {
        Args: Record<string, never>;
        Returns: OwnPersonalVerificationState;
      };
      platform_personal_verification_queue: {
        Args: { status_filter?: string };
        Returns: PlatformVerificationQueueItem[];
      };
      personal_verification_document: {
        Args: { document_id: string };
        Returns: { id: string; fileName: string; mimeType: string; sizeBytes: number; contentBase64: string };
      };
      review_personal_verification: {
        Args: { application_id: string; decision: string; notes: string; expected_revision: number };
        Returns: { id: string; status: string; reviewedAt: string | null; revision: number };
      };
      create_or_find_tag: {
        Args: { tag_name: string; category_domain?: string | null };
        Returns: { id: string; slug: string; name: string; categoryDomain: string | null; usageCount: number; created: boolean };
      };
      set_event_tags: {
        Args: { target_event: string; raw_tags: string[] };
        Returns: { eventId: string; tags: string[]; tagDetails: { slug: string; name: string }[] };
      };
      set_organization_tags: {
        Args: { target_org: string; raw_tags: string[] };
        Returns: string[];
      };
      toggle_event_bookmark: {
        Args: { target_event: string; make_saved?: boolean | null };
        Returns: { eventId: string; saved: boolean };
      };
      save_discovery_preferences: {
        Args: { location_text?: string; priorities?: Record<string, 'PRIMARY' | 'SECONDARY'>; notify_tags?: boolean };
        Returns: { preferredLocation: string; interestPriorities: Record<string, 'PRIMARY' | 'SECONDARY'>; notifyFollowedTags: boolean };
      };
      event_discovery_meta: {
        Args: { event_ids: string[] };
        Returns: { id: string; tags: string[]; tagDetails: { slug: string; name: string }[]; bookmarked: boolean; bookmarkCount: number }[];
      };
      search_tags: {
        Args: { query_text?: string; page_size?: number };
        Returns: { id: string; slug: string; name: string; categoryDomain: string | null; description: string | null; eventCount: number; orgCount: number; postCount: number; activityScore: number }[];
      };
      trending_tags: {
        Args: { page_size?: number };
        Returns: { id: string; slug: string; name: string; categoryDomain: string | null; description: string | null; eventCount: number; orgCount: number; postCount: number; activityScore: number }[];
      };
      discover_tag_hub: {
        Args: { tag_slug: string };
        Returns: {
          slug: string;
          name: string;
          categoryDomain: string | null;
          description: string | null;
          exists: boolean;
          events: Record<string, unknown>[];
          organizations: Record<string, unknown>[];
          posts: Record<string, unknown>[];
          relatedTags: { slug: string; name: string; usageCount: number }[];
        };
      };
      merge_tags: {
        Args: { source_slug: string; target_slug: string };
        Returns: { mergedFrom: string; mergedInto: string; relocatedLinks: number };
      };
      upload_profile_avatar: {
        Args: { p_mime_type: string; p_content_base64: string; p_size_bytes: number };
        Returns: string;
      };
      get_profile_avatar: {
        Args: { avatar_id: string };
        Returns: { id: string; mimeType: string; contentBase64: string } | null;
      };
      get_event_checkin_session: {
        Args: { target_event: string };
        Returns: { eventId: string; checkinCode: string | null; isOpen: boolean; updatedAt: string | null };
      };
      rotate_event_checkin_code: {
        Args: { target_event: string; make_open?: boolean };
        Returns: { eventId: string; checkinCode: string; isOpen: boolean; updatedAt: string };
      };
      self_checkin_event: {
        Args: { target_event: string; supplied_code: string };
        Returns: { id: string; status: string; completedAt: string | null };
      };
      search_event_attendance: {
        Args: { target_event: string; search_text?: string; page_size?: number };
        Returns: AttendanceRow[];
      };
      upload_archive_document: {
        Args: {
          target_organization: string;
          doc_title: string;
          doc_description: string;
          doc_category: string;
          doc_visibility: string;
          p_file_name: string;
          p_mime_type: string;
          p_size_bytes: number;
          p_content_base64: string;
          p_sha256_hex: string;
          target_event?: string | null;
          target_post?: string | null;
        };
        Returns: Partial<ArchiveDocumentItem>;
      };
      visible_archive_documents: {
        Args: {
          org_filter?: string | null;
          category_filter?: string;
          search_text?: string;
          include_pending?: boolean;
          page_size?: number;
        };
        Returns: ArchiveDocumentItem[];
      };
      download_archive_document: {
        Args: { doc_id: string };
        Returns: { id: string; fileName: string; mimeType: string; sizeBytes: number; contentBase64: string };
      };
      review_archive_document: {
        Args: { doc_id: string; decision: string; notes: string; expected_revision?: number };
        Returns: { id: string; approvalStatus: string; reviewedAt: string | null; reviewerNotes: string | null; revision: number };
      };
      save_meeting_minutes: {
        Args: { target_organization: string; minutes_doc: Record<string, unknown>; expected_revision?: number; target_minutes?: string };
        Returns: MeetingMinutesRecord;
      };
      list_meeting_minutes: {
        Args: { org_filter?: string | null; event_filter?: string | null; page_size?: number };
        Returns: MeetingMinutesRecord[];
      };
      submit_org_verification: {
        Args: {
          target_organization: string;
          rep_name: string;
          rep_role: string;
          official_email: string;
          official_phone: string;
          doc_url: string;
          doc_file_name?: string;
        };
        Returns: { id: string; organizationId: string; status: string; submittedAt: string };
      };
      platform_admin_overview: {
        Args: Record<string, never>;
        Returns: PlatformAdminOverview;
      };
      platform_assign_user_roles: {
        Args: {
          target_user_id: string;
          make_promoter?: boolean | null;
          target_promotion_org_id?: string | null;
          target_org_id?: string | null;
          make_org_leader?: boolean | null;
          next_platform_role?: string | null;
        };
        Returns: { id: string; fullName: string; role: Role; isPromoter: boolean; promotionOrgId: string | null };
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
