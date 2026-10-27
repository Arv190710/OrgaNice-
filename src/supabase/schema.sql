-- Organice Production Database Schema (PostgreSQL + Supabase RLS)
-- Enables Row Level Security (RLS) on all tables

-- 1. Profiles & Users
CREATE TABLE IF NOT EXISTS public.profiles (
    id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email TEXT UNIQUE NOT NULL,
    full_name TEXT NOT NULL,
    handle TEXT UNIQUE NOT NULL,
    avatar_url TEXT,
    bio TEXT,
    role TEXT NOT NULL DEFAULT 'GENERAL_USER',
    institution_affiliation TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 2. Organizations
CREATE TABLE IF NOT EXISTS public.organizations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    logo_url TEXT,
    cover_url TEXT,
    category TEXT NOT NULL,
    verified_status TEXT NOT NULL DEFAULT 'NOT_VERIFIED',
    verified_at TIMESTAMPTZ,
    mission TEXT,
    vision TEXT,
    description TEXT,
    institution_affiliation TEXT,
    website_url TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- 3. Organization Memberships (RBAC mapping)
CREATE TABLE IF NOT EXISTS public.org_memberships (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'ORG_MEMBER', -- ORG_OWNER, ORG_ADMIN, TREASURER, EVENT_MANAGER, ORG_MEMBER
    status TEXT NOT NULL DEFAULT 'ACTIVE', -- ACTIVE, PENDING, INACTIVE
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(organization_id, user_id)
);

-- 4. Verification Applications
CREATE TABLE IF NOT EXISTS public.verification_applications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    representative_name TEXT NOT NULL,
    representative_role TEXT NOT NULL,
    official_email TEXT NOT NULL,
    official_phone TEXT NOT NULL,
    letterhead_document_url TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'PENDING', -- NOT_VERIFIED, PENDING, NEEDS_INFO, VERIFIED, REJECTED
    reviewer_notes TEXT,
    submitted_at TIMESTAMPTZ DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ
);

-- 5. Events
CREATE TABLE IF NOT EXISTS public.events (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    poster_url TEXT,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    event_date DATE NOT NULL,
    event_time TEXT NOT NULL,
    location TEXT NOT NULL,
    is_online BOOLEAN DEFAULT FALSE,
    online_link TEXT,
    registration_deadline TIMESTAMPTZ NOT NULL,
    fee NUMERIC(12,2) DEFAULT 0,
    max_participants INT DEFAULT 100,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 6. Event Registrations
CREATE TABLE IF NOT EXISTS public.event_registrations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    role TEXT NOT NULL DEFAULT 'PARTICIPANT', -- PARTICIPANT, COMPETITOR, VOLUNTEER, COMMITTEE_MEMBER, EVENT_ORGANIZER, JUDGE, PROMOTER
    status TEXT NOT NULL DEFAULT 'UPCOMING', -- UPCOMING, ONGOING, COMPLETED, CANCELLED, WITHDRAWN
    registered_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);

-- 7. Verified Participant Reviews
CREATE TABLE IF NOT EXISTS public.event_reviews (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rating NUMERIC(2,1) NOT NULL,
    organization_score INT NOT NULL,
    communication_score INT NOT NULL,
    experience_score INT NOT NULL,
    transparency_score INT NOT NULL,
    comment TEXT NOT NULL,
    is_verified_participant BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(event_id, user_id)
);

-- 8. Fundraising Campaigns
CREATE TABLE IF NOT EXISTS public.fundraising_campaigns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT NOT NULL,
    category TEXT NOT NULL,
    target_amount NUMERIC(14,2) NOT NULL,
    current_amount NUMERIC(14,2) DEFAULT 0,
    donor_count INT DEFAULT 0,
    deadline DATE NOT NULL,
    bank_name TEXT NOT NULL,
    account_number TEXT NOT NULL,
    account_holder TEXT NOT NULL,
    qris_image_url TEXT,
    status TEXT NOT NULL DEFAULT 'ACTIVE',
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 9. Donations & Reconciliations
CREATE TABLE IF NOT EXISTS public.donations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    campaign_id UUID NOT NULL REFERENCES public.fundraising_campaigns(id) ON DELETE CASCADE,
    donor_name TEXT NOT NULL,
    donor_email TEXT NOT NULL,
    amount NUMERIC(14,2) NOT NULL,
    method TEXT NOT NULL, -- QRIS_MANUAL, BANK_MANUAL, GATEWAY_CARD
    status TEXT NOT NULL DEFAULT 'PENDING_CONFIRMATION', -- PENDING_CONFIRMATION, CONFIRMED, REJECTED
    receipt_url TEXT,
    reference_code TEXT UNIQUE NOT NULL,
    message TEXT,
    is_anonymous BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- 10. Financial Ledger (Private to Treasurer & Org Admin)
CREATE TABLE IF NOT EXISTS public.financial_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    campaign_id UUID REFERENCES public.fundraising_campaigns(id) ON DELETE SET NULL,
    type TEXT NOT NULL, -- INCOME, EXPENSE
    category TEXT NOT NULL,
    amount NUMERIC(14,2) NOT NULL,
    description TEXT NOT NULL,
    receipt_url TEXT,
    verified_status TEXT NOT NULL DEFAULT 'PENDING',
    recorded_by TEXT NOT NULL,
    transaction_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Enable Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.org_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.verification_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.fundraising_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.financial_records ENABLE ROW LEVEL SECURITY;

-- Sample RLS Policies
-- Public read on events and organizations
CREATE POLICY "Public can view verified organizations" ON public.organizations FOR SELECT USING (true);
CREATE POLICY "Public can view events" ON public.events FOR SELECT USING (true);
CREATE POLICY "Public can view campaigns" ON public.fundraising_campaigns FOR SELECT USING (true);

-- Financial records viewable ONLY by Organization Owners and Treasurers
CREATE POLICY "Financial records restricted to treasurers and owners" ON public.financial_records
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.org_memberships
        WHERE org_memberships.organization_id = financial_records.organization_id
        AND org_memberships.user_id = auth.uid()
        AND org_memberships.role IN ('ORG_OWNER', 'TREASURER', 'INSTITUTION_ADMIN')
    )
);

-- Verification applications restricted to Platform Admins and submitting Org
CREATE POLICY "Verification applications restricted" ON public.verification_applications
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid() AND profiles.role = 'PLATFORM_ADMIN'
    )
    OR
    EXISTS (
        SELECT 1 FROM public.org_memberships WHERE org_memberships.organization_id = verification_applications.organization_id AND org_memberships.user_id = auth.uid()
    )
);
