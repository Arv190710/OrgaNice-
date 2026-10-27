-- Migration: 20261023_000002_platform_upgrade_schema.sql
-- Description: Platform Upgrade schema additions for Organice
-- Tables added: posts, post_comments, post_reactions, post_bookmarks, event_journals,
--               promoter_invitations, category_definitions, subcategory_definitions,
--               tag_definitions, entity_tags.
-- Columns added: profiles (cover_photo_url, academic_year, skills, social_links,
--                          event_preferences, is_institution_verified, field_visibility)
--                events (journal_id)

-- 1. Upgrade Profiles Table
ALTER TABLE public.profiles
ADD COLUMN IF NOT EXISTS cover_photo_url TEXT,
ADD COLUMN IF NOT EXISTS academic_year TEXT,
ADD COLUMN IF NOT EXISTS skills TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS social_links JSONB DEFAULT '{}'::jsonb,
ADD COLUMN IF NOT EXISTS event_preferences TEXT[] DEFAULT '{}',
ADD COLUMN IF NOT EXISTS is_institution_verified BOOLEAN DEFAULT FALSE,
ADD COLUMN IF NOT EXISTS field_visibility JSONB DEFAULT '{"email":"PUBLIC","academicYear":"PUBLIC","institutionAffiliation":"PUBLIC","skills":"PUBLIC","socialLinks":"PUBLIC","eventPreferences":"PUBLIC","registeredEvents":"PUBLIC"}'::jsonb;

-- 2. Event Journals (R4)
CREATE TABLE IF NOT EXISTS public.event_journals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    author_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    summary TEXT NOT NULL,
    content TEXT NOT NULL,
    cover_url TEXT,
    gallery_urls TEXT[] DEFAULT '{}',
    metrics JSONB DEFAULT '{}'::jsonb,
    milestones JSONB DEFAULT '[]'::jsonb,
    sponsors JSONB DEFAULT '[]'::jsonb,
    lessons_learned TEXT[] DEFAULT '{}',
    ai_recap JSONB,
    status TEXT NOT NULL DEFAULT 'DRAFT', -- DRAFT, PUBLISHED, ARCHIVED
    published_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bidirectional link from events to event_journals
ALTER TABLE public.events
ADD COLUMN IF NOT EXISTS journal_id UUID REFERENCES public.event_journals(id) ON DELETE SET NULL;

-- 3. Promoter Partner Invitations & Trust (R6)
CREATE TABLE IF NOT EXISTS public.promoter_invitations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    promoter_name TEXT NOT NULL,
    promoter_logo TEXT,
    promoter_type TEXT NOT NULL, -- EVENT_PROMOTER, MEDIA_PARTNER, COMMUNITY_PARTNER, SPONSOR, VENUE_PARTNER, ACADEMIC_PARTNER
    status TEXT NOT NULL DEFAULT 'UNCONFIRMED', -- CONFIRMED, UNCONFIRMED, REJECTED
    invited_at TIMESTAMPTZ DEFAULT NOW(),
    responded_at TIMESTAMPTZ,
    notes TEXT,
    contact_email TEXT
);

-- 4. Hierarchical Category Taxonomy & Tag Hubs (R5)
CREATE TABLE IF NOT EXISTS public.category_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    domain TEXT NOT NULL, -- Technology, Sports, Arts & Creativity, Academic, Business, Social Impact, General
    description TEXT,
    icon TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.subcategory_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID NOT NULL REFERENCES public.category_definitions(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    description TEXT,
    icon TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.tag_definitions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    slug TEXT UNIQUE NOT NULL,
    category_domain TEXT,
    description TEXT,
    usage_count INT DEFAULT 0,
    is_verified BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.entity_tags (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    tag_id UUID NOT NULL REFERENCES public.tag_definitions(id) ON DELETE CASCADE,
    entity_id UUID NOT NULL,
    entity_type TEXT NOT NULL, -- EVENT, ORGANIZATION, POST, JOURNAL
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(tag_id, entity_id, entity_type)
);

-- 5. Social Feed, Posts & Comments (R3)
CREATE TABLE IF NOT EXISTS public.posts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    organization_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
    author_type TEXT NOT NULL DEFAULT 'PERSONAL', -- PERSONAL, ORGANIZATION
    content TEXT NOT NULL,
    media_urls TEXT[] DEFAULT '{}',
    type TEXT NOT NULL DEFAULT 'GENERAL', -- GENERAL, ANNOUNCEMENT, EVENT, JOURNAL, COMPETITION, CAMPAIGN, RECAP
    event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
    campaign_id UUID REFERENCES public.fundraising_campaigns(id) ON DELETE SET NULL,
    likes_count INT DEFAULT 0,
    comments_count INT DEFAULT 0,
    shares_count INT DEFAULT 0,
    reactions JSONB DEFAULT '{"LIKE":0,"CELEBRATE":0,"SUPPORT":0,"INSIGHTFUL":0,"LOVE":0}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.post_comments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    author_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    parent_id UUID REFERENCES public.post_comments(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    reactions JSONB DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.post_reactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    reaction_type TEXT NOT NULL DEFAULT 'LIKE', -- LIKE, CELEBRATE, SUPPORT, INSIGHTFUL, LOVE
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(post_id, user_id)
);

CREATE TABLE IF NOT EXISTS public.post_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    post_id UUID NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    UNIQUE(post_id, user_id)
);

-- 6. Enable Row Level Security (RLS)
ALTER TABLE public.event_journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promoter_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.category_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subcategory_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tag_definitions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.entity_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_reactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.post_bookmarks ENABLE ROW LEVEL SECURITY;

-- 7. RLS Policies

-- Event Journals: Public read for published; organization leaders can view/edit drafts
CREATE POLICY "Public can view published journals" ON public.event_journals
FOR SELECT USING (status = 'PUBLISHED');

CREATE POLICY "Org leaders can manage journals" ON public.event_journals
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.org_memberships
        WHERE org_memberships.organization_id = event_journals.organization_id
        AND org_memberships.user_id = auth.uid()
        AND org_memberships.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
    )
);

-- Promoter Invitations: Public read for confirmed; organizers manage; invitees respond
CREATE POLICY "Public can view confirmed promoter invitations" ON public.promoter_invitations
FOR SELECT USING (status = 'CONFIRMED');

CREATE POLICY "Event organizers can manage promoter invitations" ON public.promoter_invitations
FOR ALL USING (
    EXISTS (
        SELECT 1 FROM public.events
        JOIN public.org_memberships ON events.organization_id = org_memberships.organization_id
        WHERE events.id = promoter_invitations.event_id
        AND org_memberships.user_id = auth.uid()
        AND org_memberships.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
    )
);

-- Categories & Tags: Public read; admin/verified orgs insert
CREATE POLICY "Public can read categories" ON public.category_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read subcategories" ON public.subcategory_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read tags" ON public.tag_definitions FOR SELECT USING (true);
CREATE POLICY "Public can read entity tags" ON public.entity_tags FOR SELECT USING (true);

-- Posts & Comments: Public read; author management
CREATE POLICY "Public can view posts" ON public.posts FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create posts" ON public.posts FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Authors can update or delete their posts" ON public.posts
FOR ALL USING (author_id = auth.uid());

CREATE POLICY "Public can view post comments" ON public.post_comments FOR SELECT USING (true);
CREATE POLICY "Authenticated users can create comments" ON public.post_comments FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Authors can delete their comments" ON public.post_comments
FOR DELETE USING (author_id = auth.uid());

-- Bookmarks & Reactions: User private management
CREATE POLICY "Users can manage own reactions" ON public.post_reactions
FOR ALL USING (user_id = auth.uid());

CREATE POLICY "Users can manage own bookmarks" ON public.post_bookmarks
FOR ALL USING (user_id = auth.uid());

-- 8. Seed Standardized 7 Category Domains
INSERT INTO public.category_definitions (name, slug, domain, description, icon) VALUES
('Technology & Engineering', 'technology', 'Technology', 'Software, AI, robotics, hardware, and engineering clubs.', 'Cpu'),
('Sports & Athletics', 'sports', 'Sports', 'Competitive athletics, e-sports, martial arts, and recreation.', 'Trophy'),
('Arts & Creativity', 'arts-creativity', 'Arts & Creativity', 'Music, performing arts, graphic design, film, and creative media.', 'Palette'),
('Academic & Research', 'academic', 'Academic', 'Subject study societies, scientific research, and academic symposiums.', 'GraduationCap'),
('Business & Entrepreneurship', 'business', 'Business', 'Startups, consulting, finance, marketing, and leadership incubators.', 'Briefcase'),
('Social Impact & Environment', 'social-impact', 'Social Impact', 'Community outreach, sustainability, volunteering, and charity.', 'HeartHandshake'),
('General & Campus Life', 'general', 'General', 'Campus festivals, student unions, culture clubs, and general interest.', 'Sparkles')
ON CONFLICT (slug) DO NOTHING;
