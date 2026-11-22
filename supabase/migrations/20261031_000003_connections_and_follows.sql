-- ==========================================
-- Migration: 20261031_000003_connections_and_follows.sql
-- Domain: User Connections & Organization Follows with Strict RLS
-- ==========================================

-- 1. User Connections (Mutual / Directed Connection State)
CREATE TABLE IF NOT EXISTS public.user_connections (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    target_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    status TEXT NOT NULL DEFAULT 'CONNECTED' CHECK (status IN ('PENDING', 'CONNECTED', 'REJECTED')),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT check_not_self_connection CHECK (user_id <> target_user_id),
    CONSTRAINT unique_user_connection UNIQUE (user_id, target_user_id)
);

CREATE INDEX IF NOT EXISTS idx_user_connections_user_id ON public.user_connections(user_id);
CREATE INDEX IF NOT EXISTS idx_user_connections_target_user_id ON public.user_connections(target_user_id);
CREATE INDEX IF NOT EXISTS idx_user_connections_status ON public.user_connections(status);

ALTER TABLE public.user_connections ENABLE ROW LEVEL SECURITY;

-- Users can view connections involving themselves or public connections
CREATE POLICY "Users can view relevant connections" ON public.user_connections
FOR SELECT USING (
    auth.uid() = user_id OR auth.uid() = target_user_id OR status = 'CONNECTED'
);

-- Users can initiate connection requests
CREATE POLICY "Users can insert own connections" ON public.user_connections
FOR INSERT WITH CHECK (
    auth.uid() = user_id
);

-- Involved users can update or accept connections
CREATE POLICY "Users can update own connections" ON public.user_connections
FOR UPDATE USING (
    auth.uid() = user_id OR auth.uid() = target_user_id
);

-- Involved users can delete/disconnect
CREATE POLICY "Users can delete own connections" ON public.user_connections
FOR DELETE USING (
    auth.uid() = user_id OR auth.uid() = target_user_id
);

-- 2. Organization Follows (Following updates from verified campus clubs)
CREATE TABLE IF NOT EXISTS public.organization_follows (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    CONSTRAINT unique_user_org_follow UNIQUE (user_id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_org_follows_user_id ON public.organization_follows(user_id);
CREATE INDEX IF NOT EXISTS idx_org_follows_org_id ON public.organization_follows(organization_id);

ALTER TABLE public.organization_follows ENABLE ROW LEVEL SECURITY;

-- Anyone authenticated can view followed organizations
CREATE POLICY "Organization follows are viewable" ON public.organization_follows
FOR SELECT USING (true);

-- Users can follow organizations
CREATE POLICY "Users can insert own follows" ON public.organization_follows
FOR INSERT WITH CHECK (
    auth.uid() = user_id
);

-- Users can unfollow organizations
CREATE POLICY "Users can delete own follows" ON public.organization_follows
FOR DELETE USING (
    auth.uid() = user_id
);
