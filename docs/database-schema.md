# Organice — Database Schema & Migration Management

## 1. PostgreSQL & Supabase Overview
Organice's live schema targets PostgreSQL with Supabase and fine-grained Row Level Security (RLS). Community UI still uses the local demo while live repositories and forms are connected.

`NEXT_PUBLIC_DATA_MODE=demo` is explicit local state; keys alone never enable synchronization. Live mode currently supports configured account routes and authorized transaction endpoints. It fails closed on invalid configuration and prevents demo rehydration. See [authentication.md](authentication.md) for setup and remaining gates.

---

## 2. Table Schemas & Relationships

### `public.profiles`
- Primary key: `id UUID REFERENCES auth.users(id)`
- Fields: `email`, `full_name`, `handle`, `avatar_url`, `bio`, `role`, `institution_affiliation`
- Roles: `PLATFORM_ADMIN`, `INSTITUTION_ADMIN`, `ORG_OWNER`, `ORG_ADMIN`, `TREASURER`, `EVENT_MANAGER`, `ORG_MEMBER`, `GENERAL_USER`

### `public.organizations`
- Primary key: `id UUID`
- Fields: `name`, `slug`, `logo_url`, `cover_url`, `category`, `verified_status`, `verified_at`, `mission`, `vision`, `description`, `institution_affiliation`, `website_url`
- Verification Statuses: `NOT_VERIFIED`, `PENDING`, `NEEDS_INFO`, `VERIFIED`, `REJECTED`

### `public.org_memberships`
- Primary key: `id UUID`
- Foreign keys: `organization_id REFERENCES organizations(id)`, `user_id REFERENCES profiles(id)`
- Fields: `role` (ORG_OWNER, ORG_ADMIN, TREASURER, EVENT_MANAGER, ORG_MEMBER, INSTITUTION_ADMIN), `status` (ACTIVE, PENDING, INACTIVE)

### `public.verification_applications`
- Primary key: `id UUID`
- Foreign keys: `organization_id REFERENCES organizations(id)`
- Fields: `representative_name`, `representative_role`, `official_email`, `official_phone`, `letterhead_document_url`, `status`, `reviewer_notes`, `submitted_at`, `reviewed_at`

### `public.events`
- Primary key: `id UUID`
- Foreign keys: `organization_id REFERENCES organizations(id)`
- Fields: `title`, `slug`, `poster_url`, `category`, `description`, `event_date`, `event_time`, `location`, `is_online`, `online_link`, `registration_deadline`, `fee`, `max_participants`

### `public.fundraising_campaigns`
- Primary key: `id UUID`
- Foreign keys: `organization_id REFERENCES organizations(id)`
- Fields: `title`, `slug`, `description`, `category`, `target_amount`, `current_amount`, `donor_count`, `deadline`, `bank_name`, `account_number`, `account_holder`, `qris_image_url`, `status`

### `public.donations`
- Primary key: `id UUID`
- Foreign keys: `campaign_id REFERENCES fundraising_campaigns(id)`
- Fields: `donor_name`, `donor_email`, `amount`, `method`, `status` (PENDING_CONFIRMATION, CONFIRMED, REJECTED), `receipt_url`, `reference_code`, `message`, `is_anonymous`

### `public.financial_records` (Private Ledger)
- Primary key: `id UUID`
- Foreign keys: `organization_id REFERENCES organizations(id)`, `campaign_id REFERENCES fundraising_campaigns(id)`
- Fields: `type` (INCOME, EXPENSE), `category`, `amount`, `description`, `receipt_url`, `verified_status`, `recorded_by`, `transaction_date`

---

## 3. Row Level Security (RLS) Policies

Every application table has RLS enabled. Migrations, rather than policy snippets in this document, are authoritative.

- Raw profiles are owner-only. `visible_profiles()` returns discoverable profiles with field privacy applied in SQL; approved connections alone unlock connections-only fields. Existing explicit privacy choices are retained; the new email default is private.
- Organizations are visible when public/verified or to active members and platform reviewers. A creator who leaves has no residual private access. Event visibility follows the organization. Raw memberships are limited to the viewer's own rows, active owner/admin managers and platform reviewers; public organization reads return counts rather than roster identities.
- Posts enforce audiences and session authorship. Organization publishing requires active scoped owner/admin/event-manager membership. Ownership fields cannot be reassigned.
- Private finance and donations require active scoped owner/treasurer/institution-admin membership. Organization administration and platform review alone do not grant ledger access. Donation writes remain denied pending the financial transaction integration.
- Verification applications are visible to scoped representatives and platform reviewers. Direct review updates are denied; `review_verification()` records the decision, reviewer, badge and append-only audit together.
- Raw partner invitations retain private contacts/notes. `visible_partners(event_id)` exposes confirmed attribution only. An invitation can be answered only by the invited organization's owner/admin.

---

## 4. Migration & Version Control Rules

1. **Forward-Only Migrations**: Always create a new timestamped SQL file in `supabase/migrations/` (e.g. `YYYYMMDD_HHMMSS_<description>.sql`).
2. **Never Overwrite Historical Migrations**: Do not modify an already committed migration file that has been run in staging or production.
3. **Data Safety**: Never use `DROP TABLE` or destructive `CASCADE` drops in production without an approved migration script and explicit backup.
4. **Seed Execution**: Run `supabase/seed/seed.sql` for initial development setups.


### `public.user_connections`
- Primary key: `id UUID`
- Foreign keys: `user_id REFERENCES profiles(id)`, `target_user_id REFERENCES profiles(id)`
- Fields: `status` (PENDING, CONNECTED, REJECTED), `created_at`, `updated_at`
- Unique constraint: `(user_id, target_user_id)`
- Migration `20261108_000004_connection_consent.sql` changes new requests to `PENDING`. Only the recipient can accept/reject a pending request. Neither participant IDs nor the creation timestamp may change. A trigger serializes inserts for the same unordered pair and rejects reverse duplicates. Either participant can remove the relationship. Existing relationships are preserved.

### `public.organization_follows`
- Primary key: `id UUID`
- Foreign keys: `user_id REFERENCES profiles(id)`, `organization_id REFERENCES organizations(id)`
- Fields: `created_at`
- Unique constraint: `(user_id, organization_id)`

### `public.user_follows`
- Directional `user_id` → `target_user_id`, both profile foreign keys; no self-follow and one row per ordered pair.
- RLS permits inserts/deletes only as the session owner. Following does not establish a mutual connection or reveal connections-only fields.
- Created by `20261108_000004_connection_consent.sql`.

### Reproducing and testing the current schema

Apply files in `supabase/migrations/` in filename order. `src/supabase/schema.sql` is a concatenated bootstrap snapshot of these migrations, including the platform-upgrade tables; do not rerun it over an existing installation. No hosted database was changed by this local revamp work.

`20261108_000005_event_participation.sql` adds event registration role/status fields that had previously existed only in the snapshot. It preserves existing rows and uses the existing `PARTICIPANT` / `UPCOMING` defaults. Run `npm run db:snapshot` after adding a migration, or `npm run db:snapshot:check` to verify parity.

The connection, identity and transition runtime tests execute actual migrations in embedded PostgreSQL and switch database roles for allowed/denied operations. The auth identity hook is a test harness, not a hosted session. Hosted deployment, concurrent cloud transactions and remaining financial/storage policies are still open in [revamp-plan.md](revamp-plan.md).

Direct messages, notification read markers and manual review audit metadata still live in the demo store. Post audience policies now also exist in SQL, but live UI repositories remain incomplete. Local UI checks are not a server authorization boundary.

### Identity and transaction migrations

`20261108_000006_identity_and_rls.sql` provisions new auth accounts as `GENERAL_USER`, ignores role/verification metadata, guards protected profile fields and enforces scoped policies. Trusted database operators can maintain protected profile fields; browser roles cannot. An authorized operator must provision the initial platform reviewer in a new hosted environment. No operator role is exposed by an application client.

`20261108_000007_authorized_transitions.sql` adds `registration_roles`, `reviewed_by`, append-only `verification_decisions`, and atomic functions for organization creation/ownership, event registration/withdrawal, partner responses and verification review. Registrations lock the event row, respect exact timestamp deadlines and capacity, and are idempotent on retry. Public roles are bounded and must be offered by the event. Final owners must transfer ownership before leaving. Journal ownership/event consistency and review scores are validated. Live participation completion management and financial transaction functions remain to be implemented.

`20261108_000008_event_discovery.sql` adds indexed, bounded `visible_events()` discovery. It filters by organization visibility or active membership, supports full-text/facet/date/UUID cursor queries, and returns aggregate registration counts plus only the current viewer's participation. Internal online links and other attendee identities are excluded. Raw event SELECT remains manager-scoped, and published journals/reviews respect event visibility. UUID lookups cannot be shadowed by another event's slug.

The same migration validates capacities, fees and flat unique public registration roles. `set_organization_visibility()` locks the organization and requires an active owner/admin; verified representation remains publicly discoverable even with an older false visibility flag. Browser/API callers cannot grant themselves verification through this operation. Discovery, privacy, pagination and visibility tests execute its actual SQL; the current snapshot also includes the later lifecycle, profile and organization-workspace migrations.

`20261108_000009_attendance_and_journals.sql` adds manager/time attribution for attendance completion and journal revisions. `complete_event_participation()` requires an active scoped event-management role and an event that has started; cancelled/withdrawn registrations cannot be completed. The bounded roster uses the profile-privacy projection and omits contacts. Review submission derives identity/organization, requires completed participation, and is idempotent for identical retries. Public review pages expose aggregate scores and bounded feedback without attendee IDs.

Journal saves lock the parent event and selected journal, preserve its author/parent, validate bounded content/media/sections and compare the expected revision. Stale writes fail without overwriting. Publication updates the parent event link in the transaction; archive retains the row/history and removes public visibility. `visible_journal()` returns an explicit document projection without private author/contact/AI fields. Existing object-shaped metrics remain readable. The current snapshot contains all fourteen ordered migrations, including the profile and organization expansions below; no hosted database was changed.

The consent migration is intentionally forward-only. It preserves existing relationship/follow rows and performs no backfill or destructive reset. Do not restore the earlier self-approval policy as a rollback; correct a deployment issue with a new forward migration that retains recipient consent and existing records. Large-dataset locking/concurrency and hosted deployment acceptance have not been tested locally.

### `public.event_journals`
- Primary key: `id UUID`
- Foreign keys: `event_id REFERENCES events(id)`, `organization_id REFERENCES organizations(id)`
- Fields: `title`, `summary`, `content`, `cover_url`, `gallery_urls`, `metrics`, `milestones`, `lessons_learned`, `ai_recap`, `status`

### `public.promoter_invitations`
- Primary key: `id UUID`
- Foreign keys: `event_id REFERENCES events(id)`
- Fields: `promoter_name`, `promoter_type`, `status` (UNCONFIRMED, CONFIRMED, REJECTED), `invited_at`, `responded_at`

## Profile customization expansion — migration 000010

`20261109_000010_profile_customization.sql` adds `role_title` (display text only), `email_notifications` (stored delivery preference) and `profile_revision`, with defaults and no destructive backfill. The generated bootstrap now contains **14 ordered migrations**, including organization workspaces below. Existing migrations remain unchanged, and no hosted database was modified.

`save_profile_settings(document, expected_revision)` derives the owner from `auth.uid()`, rejects unknown/protected fields, validates bounded field/list/privacy types and locks that owner's row before comparing the revision. The existing identity trigger still protects permission role/email/verification. The settings trigger enforces content/media/social/privacy validation on direct updates too and owns revision increments. A transaction-scoped normalized-handle advisory lock plus collision check prevents case-insensitive handle claims through concurrent updates while retaining legacy rows. No new table-wide uniqueness index or cleanup of old records is imposed.

`visible_profile(uuid)` queries a single profile by its primary key and constructs an explicit JSON projection. It reuses field visibility/approved-connection policy without returning raw owner settings. Unlisted profiles are omitted for visitors and strangers. Email, institution, academic year, skills, social links and interests follow their individual visibility; owner delivery preferences, revision and permission metadata never enter the projection. No donation/financial/document records are joined.

The local runtime suite checks owner/cross-account writes, public/private/connection-only/unlisted projections, pending vs approved connections, protected fields, invalid types/URLs/lists, collisions and stale revisions using actual SQL. Hosted transaction contention and production-sized migration locking remain acceptance work. This expansion is forward-only; preserve profiles/visibility decisions and resolve deployment issues with a new migration rather than removing privacy guards or resetting data.

### Organization workspaces and recruitment

`20261109_000011_organization_workspaces.sql` adds organization/membership revisions, closed-by-default `open_recruitment`, bounded read/mutation functions and private append-only `membership_audit`. Existing records and identity choices are preserved. Profile updates validate ten editable fields and compare the expected revision under an organization row lock. Protected creator, slug, verification and publication fields remain outside that document.

`visible_organizations()` returns explicit public/member projections with filters applied before the bounded name-prefix/UUID cursor page. Custom category facets follow the same visibility. Only active managers receive revision/owner-count fields. Organization events are organization-filtered before pagination and reuse the safe event projection. No public roster identities, private event links or contact details are included.

Membership requests derive `auth.uid()` and require public/open recruitment. Withdrawals and departures retain rows/history; reapplication converts an inactive row to pending regular membership, including former owners after a valid handoff. Review transactions check row revisions and active scoped authority. Administrators manage regular memberships only; owners assign privileged roles. Raw writes retain the same guards, including last-owner protection. Scoped roles never grant platform permissions.

Manager rosters use UUID cursors; private history uses exact decimal bigint cursors, avoiding JavaScript integer rounding. Both are bounded and status/scope filtered. Profile discoverability controls displayed member/actor names. Audit writes occur in a trigger; clients cannot insert, update or delete history. The actual-SQL tests cover allowed/denied reads/writes, inactive creators, reapplication, collisions, stale edits, direct-write guards, privacy and independent pagination.

The migration adds ordinary indexes on organizations, memberships, organization event dates and audit history. It has not run on hosted data: production-sized index locking, contention and concurrent ownership transitions require hosted acceptance before rollout. Correct issues with a forward migration; do not reset membership or audit data.

### Live network and private relationship projections

`20261109_000012_live_network.sql` connects the existing consent/follow tables without rewriting existing relationships. Raw connections are participant-only; person and organization follow lists are owner-only. Direct authenticated inserts also validate target visibility, so knowing an unlisted profile/private organization UUID cannot bypass discovery. No new platform role, membership or financial access is introduced.

`change_network_connection()` derives the actor, serializes the unordered pair with the existing consent trigger's transaction lock, and requires an exact connection ID/status for decisions/removal. Reverse requests never auto-accept. Only recipients approve/decline pending requests; either participant can end an approved connection or dismiss a declined request. Stale controls cannot affect a replacement request. `set_network_follow()` is a separate idempotent transaction; hidden/deleted targets can still be unfollowed without revealing their content.

Legacy installations could contain both directions of the same relationship. Reads choose one deterministic record, preferring approved relationships, and counts deduplicate the pair. Disconnect removes the whole pair so another legacy row cannot retain shared-field access. Existing records are not rewritten or deleted during migration; removal happens only through an authorized user action. Actual-SQL tests seed historical reverse pairs and verify deduplicated reads/counts and immediate access revocation.

`network_people()` applies the safe profile projection before search/institution filters and bounded UUID pagination. Pending request cards may show the sender's name, handle and avatar, an explicit disclosure in the request confirmation. An unlisted profile and all its hidden fields stay unavailable until approval. Approved connections unlock only explicitly shared fields; disconnect revokes them immediately. Hidden followed people/organizations become private placeholders with an unfollow control, not stale public content.

Summary counts are account-derived; public profile HTML and metadata still use the existing privacy projection. No service-role client is used. Functions pin an empty search path and explicitly restrict execution to authenticated accounts, following the [Supabase function guidance](https://supabase.com/docs/guides/database/functions). Pair locking follows [PostgreSQL transaction-level advisory locks](https://www.postgresql.org/docs/17/explicit-locking.html). Local tests do not establish hosted contention/performance acceptance. Resolve deployment issues with a forward migration; preserve consent/follow data.

### Privacy-filtered profile participation

`20261110_000013_profile_participation.sql` adds a bounded read projection and an expression index for user/finite-registration-date/event-ID pages. It rewrites no profile or registration records. The function checks profile discoverability/approved connections and the existing `registeredEvents` field choice, treating a NULL authorization predicate as denial. Event visibility is independently applied before pagination. A public history preference never grants private organization access.

Owners can read all personal statuses; other readers receive only shared registered/in-progress/completed records. A departed owner retains a private-event reference without event names/dates/organization details. Actor/contact/internal-link fields never enter the projection. Missing or non-finite timestamps form an undated tail with an explicit cursor branch rather than invented epoch dates. The page is capped at 25; the UI renders 12 with a lookahead row. SQL tests cover privacy, consent/revocation, missing profiles, inactive statuses, private-event placeholders, ties, undated records, non-finite dates, malformed cursors and page bounds.

For a busy existing database, an authorized operator should run [the online index prebuild](../supabase/operations/20261110_profile_participation_index.sql) outside a transaction before applying migration 000013. Confirm `indisvalid=true` and the exact expression/column ordering from its inspection query; `IF NOT EXISTS` cannot repair a failed or differently defined index. The migration's ordinary `IF NOT EXISTS` index creation supports fresh bootstrap databases and skips a correctly prebuilt index. [PostgreSQL documents the concurrent-build transaction and invalid-index limits](https://www.postgresql.org/docs/17/sql-createindex.html). Neither the prebuild nor the migration has run on hosted data; production-sized contention and rollout acceptance remain open. Recover with a forward migration without resetting participation or privacy choices.


## Event edits and cancellation (migration 000014)

Migration 20261110_000014_event_changes.sql adds revision/cancellation metadata with constant defaults and nullable attribution fields; it does not cancel or rewrite existing participation. Manager SELECT/INSERT policies replace the previous all-write policy. Authenticated UPDATE/DELETE cannot bypass the new scoped save_event_details/cancel_event transactions or erase history. The public event_lifecycle batch is limited to 50 requested IDs and rechecks event access, returning no actor/internal link.

Editing, cancellation, registration, withdrawal and attendance use the event row as their serialization point. Capacity/fee/schedule guards and optimistic revisions protect existing participants. Cancellation marks only UPCOMING/ONGOING registrations as CANCELLED, preserving completed/withdrawn records, reviews and journals. Exact retries retain the original cancellation actor/time. See PostgreSQL's [row-lock behavior](https://www.postgresql.org/docs/17/explicit-locking.html#LOCKING-ROWS).

This is forward-only schema/function/policy work. Recovery uses a reviewed forward migration; do not drop cancellation metadata or restore broad direct-write policies. No hosted migration has been applied. ALTER TABLE and policy/trigger changes still require locks: test the migration on a production-sized copy and use an operator-controlled lock timeout/maintenance window. There is no new index build in 000014; the optional concurrent prebuild for 000013 remains separate. Hosted contention and migration-lock acceptance are not established by single-connection PGlite tests.

The final lifecycle projection includes both editable content and revision in the same SQL snapshot. The repository uses that complete projection, rather than pairing an earlier title/description with a later revision. Discovery summaries remain limited to 300 characters. This closes a stale-editor race between discovery and lifecycle reads. The read function is STABLE; see PostgreSQL's [function snapshot rules](https://www.postgresql.org/docs/17/xfunc-volatility.html).
