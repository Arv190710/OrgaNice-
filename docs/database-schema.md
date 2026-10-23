# Organice — Database Schema & Migration Management

## 1. PostgreSQL & Supabase Overview
Organice uses PostgreSQL with Supabase for persistent cloud data storage and fine-grained Row Level Security (RLS).

When live Supabase environment variables (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`) are present, the application synchronizes with Supabase. When omitted, Organice runs seamlessly in its interactive demonstrative mode using `src/lib/data.ts`.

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
- Fields: `role` (ORG_OWNER, ORG_ADMIN, TREASURER, EVENT_MANAGER, ORG_MEMBER)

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

Every table has RLS enabled by default:
- **Public Visibility**: Organizations, events, and fundraising campaigns can be read publicly.
- **Financial Ledger Privacy**: `financial_records` are strictly restricted to Organization Owners, Treasurers, and Institution Admins:
  ```sql
  CREATE POLICY "Financial records restricted to treasurers and owners" ON public.financial_records
  FOR ALL USING (
      EXISTS (
          SELECT 1 FROM public.org_memberships
          WHERE org_memberships.organization_id = financial_records.organization_id
          AND org_memberships.user_id = auth.uid()
          AND org_memberships.role IN ('ORG_OWNER', 'TREASURER', 'INSTITUTION_ADMIN')
      )
  );
  ```
- **Verification Applications**: Restricted to Platform Admins and members of the submitting organization.

---

## 4. Migration & Version Control Rules

1. **Forward-Only Migrations**: Always create a new timestamped SQL file in `supabase/migrations/` (e.g. `YYYYMMDD_HHMMSS_<description>.sql`).
2. **Never Overwrite Historical Migrations**: Do not modify an already committed migration file that has been run in staging or production.
3. **Data Safety**: Never use `DROP TABLE` or destructive `CASCADE` drops in production without an approved migration script and explicit backup.
4. **Seed Execution**: Run `supabase/seed/seed.sql` for initial development setups.
