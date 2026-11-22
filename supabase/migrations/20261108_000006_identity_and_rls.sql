-- Forward-only identity and authorization hardening. Existing records are retained.
-- The public projection below is the only public profile read surface.
ALTER TABLE public.org_memberships ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ACTIVE';
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id);
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS is_public BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE public.posts ADD COLUMN IF NOT EXISTS audience TEXT NOT NULL DEFAULT 'CAMPUS';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS is_discoverable BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE public.profiles ALTER COLUMN field_visibility SET DEFAULT
  '{"email":"PRIVATE","academicYear":"PUBLIC","institutionAffiliation":"PUBLIC","skills":"PUBLIC","socialLinks":"PUBLIC","eventPreferences":"PUBLIC","registeredEvents":"CONNECTIONS_ONLY"}'::jsonb;

CREATE OR REPLACE FUNCTION public.app_is_platform_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN');
$$;
CREATE OR REPLACE FUNCTION public.app_has_org_role(org_id uuid, allowed_roles text[]) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_memberships
    WHERE organization_id = org_id AND user_id = auth.uid() AND status = 'ACTIVE' AND role = ANY(allowed_roles));
$$;
CREATE OR REPLACE FUNCTION public.app_is_org_member(org_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.org_memberships
    WHERE organization_id = org_id AND user_id = auth.uid() AND status = 'ACTIVE');
$$;
CREATE OR REPLACE FUNCTION public.app_is_org_creator(org_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.organizations WHERE id = org_id AND created_by = auth.uid());
$$;
CREATE OR REPLACE FUNCTION public.app_are_connected(person_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_connections WHERE status = 'CONNECTED' AND
    ((user_id = auth.uid() AND target_user_id = person_id) OR (target_user_id = auth.uid() AND user_id = person_id)));
$$;
CREATE OR REPLACE FUNCTION public.app_profile_field_visible(person_id uuid, visibility text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT person_id = auth.uid() OR visibility = 'PUBLIC' OR
    (visibility = 'CONNECTIONS_ONLY' AND public.app_are_connected(person_id));
$$;
CREATE OR REPLACE FUNCTION public.app_can_view_post(author uuid, org_id uuid, audience text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT audience = 'CAMPUS' OR author = auth.uid() OR
    (audience = 'CONNECTIONS' AND public.app_are_connected(author)) OR
    (audience = 'MEMBERS' AND public.app_is_org_member(org_id));
$$;

-- The auth trigger ignores user-supplied role/verification metadata.
CREATE OR REPLACE FUNCTION public.app_create_profile() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NEW.email IS NOT NULL THEN
    INSERT INTO public.profiles(id, email, full_name, handle, role)
    VALUES (NEW.id, NEW.email,
      left(coalesce(nullif(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1)), 100),
      'user_' || replace(NEW.id::text, '-', ''), 'GENERAL_USER')
    ON CONFLICT (id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;
DROP TRIGGER IF EXISTS app_create_profile ON auth.users;
CREATE TRIGGER app_create_profile AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.app_create_profile();

-- Also provisions accounts that predate installation of the auth trigger.
CREATE OR REPLACE FUNCTION public.ensure_profile() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE account record;
BEGIN
  SELECT id, email, raw_user_meta_data INTO account FROM auth.users WHERE id = auth.uid();
  IF account.id IS NULL OR account.email IS NULL THEN RAISE EXCEPTION 'Authenticated email account required' USING ERRCODE = '42501'; END IF;
  INSERT INTO public.profiles(id, email, full_name, handle, role)
  VALUES (account.id, account.email, left(coalesce(nullif(account.raw_user_meta_data->>'full_name', ''), split_part(account.email, '@', 1)), 100),
    'user_' || replace(account.id::text, '-', ''), 'GENERAL_USER') ON CONFLICT (id) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.ensure_profile() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;

CREATE OR REPLACE FUNCTION public.app_guard_profile() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Profile identity cannot change' USING ERRCODE = '42501';
  END IF;
  IF (NEW.role IS DISTINCT FROM OLD.role OR NEW.is_institution_verified IS DISTINCT FROM OLD.is_institution_verified
      OR NEW.email IS DISTINCT FROM OLD.email) AND NOT public.app_is_platform_admin()
      AND current_user NOT IN ('postgres','supabase_admin','service_role') THEN
    RAISE EXCEPTION 'Protected profile fields cannot change' USING ERRCODE = '42501';
  END IF;
  IF NEW.role NOT IN ('PLATFORM_ADMIN','INSTITUTION_ADMIN','ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','GENERAL_USER') THEN
    RAISE EXCEPTION 'Invalid platform role' USING ERRCODE = '23514';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_profile BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.app_guard_profile();

-- Immutable row ownership prevents moving existing resources across accounts/organizations.
CREATE OR REPLACE FUNCTION public.app_immutable_fields() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
DECLARE field text;
BEGIN
  FOREACH field IN ARRAY TG_ARGV LOOP
    IF to_jsonb(NEW)->field IS DISTINCT FROM to_jsonb(OLD)->field THEN
      RAISE EXCEPTION 'Resource ownership cannot change' USING ERRCODE = '42501';
    END IF;
  END LOOP;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_post_identity BEFORE UPDATE ON public.posts FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id', 'author_id', 'organization_id', 'created_at');
CREATE TRIGGER app_comment_identity BEFORE UPDATE ON public.post_comments FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id', 'post_id', 'author_id', 'parent_id', 'created_at');
CREATE TRIGGER app_membership_identity BEFORE UPDATE ON public.org_memberships FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id', 'organization_id', 'user_id', 'joined_at');
CREATE TRIGGER app_org_identity BEFORE UPDATE ON public.organizations FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id', 'created_by', 'created_at');

CREATE OR REPLACE FUNCTION public.app_guard_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE org_id uuid; previous_owner boolean; next_owner boolean;
BEGIN
  org_id := CASE WHEN TG_OP = 'DELETE' THEN OLD.organization_id ELSE NEW.organization_id END;
  previous_owner := TG_OP <> 'INSERT' AND OLD.role = 'ORG_OWNER' AND OLD.status = 'ACTIVE';
  next_owner := TG_OP <> 'DELETE' AND NEW.role = 'ORG_OWNER' AND NEW.status = 'ACTIVE';
  -- Serialize ownership changes so concurrent departures cannot orphan an organization.
  PERFORM id FROM public.organizations WHERE id = org_id FOR UPDATE;
  IF TG_OP <> 'DELETE' AND (NEW.role NOT IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN')
    OR NEW.status NOT IN ('ACTIVE','PENDING','INACTIVE')) THEN
    RAISE EXCEPTION 'Invalid membership role or status' USING ERRCODE = '23514';
  END IF;
  IF ((TG_OP <> 'INSERT' AND OLD.role = 'ORG_OWNER') OR (TG_OP <> 'DELETE' AND NEW.role = 'ORG_OWNER'))
    AND NOT public.app_is_platform_admin()
    AND NOT public.app_has_org_role(org_id, ARRAY['ORG_OWNER'])
    AND NOT (TG_OP = 'INSERT' AND NEW.user_id = auth.uid() AND public.app_is_org_creator(org_id)
      AND NOT EXISTS (SELECT 1 FROM public.org_memberships WHERE organization_id = org_id)) THEN
    RAISE EXCEPTION 'Only an owner can change ownership roles' USING ERRCODE = '42501';
  END IF;
  IF previous_owner AND NOT next_owner AND NOT EXISTS (SELECT 1 FROM public.org_memberships
    WHERE organization_id = org_id AND id <> OLD.id AND role = 'ORG_OWNER' AND status = 'ACTIVE') THEN
    RAISE EXCEPTION 'Assign another active owner before leaving' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_membership BEFORE INSERT OR UPDATE OR DELETE ON public.org_memberships
FOR EACH ROW EXECUTE FUNCTION public.app_guard_membership();

CREATE OR REPLACE FUNCTION public.app_guard_org_verification() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF (NEW.verified_status IS DISTINCT FROM OLD.verified_status OR NEW.verified_at IS DISTINCT FROM OLD.verified_at)
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Only platform reviewers may change verification' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_org_verification BEFORE UPDATE ON public.organizations
FOR EACH ROW EXECUTE FUNCTION public.app_guard_org_verification();

-- Replace the known legacy permissive policies. This changes permissions, not data.
DO $$ DECLARE policy record;
BEGIN
  FOR policy IN SELECT schemaname, tablename, policyname FROM pg_policies
    WHERE schemaname = 'public' AND tablename IN ('profiles','organizations','org_memberships',
      'posts','post_comments','post_reactions','post_bookmarks','events','event_registrations',
      'event_reviews','event_journals','promoter_invitations','verification_applications','financial_records','donations')
  LOOP EXECUTE format('DROP POLICY %I ON %I.%I', policy.policyname, policy.schemaname, policy.tablename); END LOOP;
END $$;

CREATE POLICY profiles_own_read ON public.profiles FOR SELECT TO authenticated USING (id = auth.uid());
CREATE POLICY profiles_own_update ON public.profiles FOR UPDATE TO authenticated USING (id = auth.uid()) WITH CHECK (id = auth.uid());

CREATE POLICY organizations_visible ON public.organizations FOR SELECT USING
  (is_public OR verified_status = 'VERIFIED' OR created_by = auth.uid() OR public.app_is_org_member(id) OR public.app_is_platform_admin());
CREATE POLICY organizations_create ON public.organizations FOR INSERT TO authenticated WITH CHECK
  (created_by = auth.uid() AND verified_status = 'NOT_VERIFIED' AND verified_at IS NULL);
CREATE POLICY organizations_manage ON public.organizations FOR UPDATE TO authenticated
  USING (public.app_has_org_role(id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin())
  WITH CHECK (public.app_has_org_role(id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());

CREATE POLICY memberships_read ON public.org_memberships FOR SELECT USING
  (user_id = auth.uid() OR (status = 'ACTIVE' AND EXISTS(SELECT 1 FROM public.organizations WHERE id = organization_id))
   OR public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());
CREATE POLICY memberships_create ON public.org_memberships FOR INSERT TO authenticated WITH CHECK
  ((user_id = auth.uid() AND role = 'ORG_MEMBER' AND status = 'PENDING') OR
   (user_id = auth.uid() AND role = 'ORG_OWNER' AND status = 'ACTIVE' AND public.app_is_org_creator(organization_id)) OR
   public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());
CREATE POLICY memberships_update ON public.org_memberships FOR UPDATE TO authenticated
  USING (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin())
  WITH CHECK (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());
CREATE POLICY memberships_delete ON public.org_memberships FOR DELETE TO authenticated USING
  (user_id = auth.uid() OR public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());

CREATE POLICY posts_visible ON public.posts FOR SELECT USING (public.app_can_view_post(author_id, organization_id, audience));
CREATE POLICY posts_create ON public.posts FOR INSERT TO authenticated WITH CHECK
  (author_id = auth.uid() AND audience IN ('CAMPUS','CONNECTIONS','MEMBERS') AND
   ((author_type = 'PERSONAL' AND organization_id IS NULL AND audience <> 'MEMBERS') OR
    (author_type = 'ORGANIZATION' AND public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']))));
CREATE POLICY posts_update ON public.posts FOR UPDATE TO authenticated USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid() AND audience IN ('CAMPUS','CONNECTIONS','MEMBERS') AND
   ((author_type = 'PERSONAL' AND organization_id IS NULL AND audience <> 'MEMBERS') OR
    (author_type = 'ORGANIZATION' AND public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']))));
CREATE POLICY posts_delete ON public.posts FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.app_is_platform_admin());
CREATE POLICY comments_visible ON public.post_comments FOR SELECT USING (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id));
CREATE POLICY comments_create ON public.post_comments FOR INSERT TO authenticated WITH CHECK
  (author_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts WHERE id = post_id));
CREATE POLICY comments_delete ON public.post_comments FOR DELETE TO authenticated USING (author_id = auth.uid() OR public.app_is_platform_admin());
CREATE POLICY reactions_visible ON public.post_reactions FOR SELECT USING (EXISTS (SELECT 1 FROM public.posts WHERE id = post_id));
CREATE POLICY reactions_own ON public.post_reactions FOR ALL TO authenticated
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts WHERE id = post_id))
  WITH CHECK (user_id = auth.uid() AND reaction_type IN ('LIKE','CELEBRATE','SUPPORT','INSIGHTFUL','LOVE') AND EXISTS (SELECT 1 FROM public.posts WHERE id = post_id));
CREATE POLICY bookmarks_own ON public.post_bookmarks FOR ALL TO authenticated
  USING (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts WHERE id = post_id))
  WITH CHECK (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.posts WHERE id = post_id));

CREATE POLICY events_read ON public.events FOR SELECT USING (EXISTS (SELECT 1 FROM public.organizations WHERE id = organization_id));
CREATE POLICY events_manage ON public.events FOR ALL TO authenticated
  USING (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']))
  WITH CHECK (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
CREATE POLICY participation_read ON public.event_registrations FOR SELECT TO authenticated USING
  (user_id = auth.uid() OR public.app_has_org_role((SELECT organization_id FROM public.events WHERE id = event_id), ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
-- Registration writes use the transactional register_for_event function added separately.
CREATE POLICY reviews_read ON public.event_reviews FOR SELECT USING (EXISTS(SELECT 1 FROM public.events WHERE id = event_id));
CREATE POLICY reviews_create ON public.event_reviews FOR INSERT TO authenticated WITH CHECK
  (user_id = auth.uid() AND EXISTS (SELECT 1 FROM public.event_registrations WHERE event_id = event_reviews.event_id AND user_id = auth.uid() AND status = 'COMPLETED'));

CREATE POLICY journals_read ON public.event_journals FOR SELECT USING (status = 'PUBLISHED' OR
  public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
CREATE POLICY journals_manage ON public.event_journals FOR ALL TO authenticated
  USING (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']))
  WITH CHECK (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
CREATE POLICY partners_read ON public.promoter_invitations FOR SELECT USING (status = 'CONFIRMED' OR
  public.app_has_org_role((SELECT organization_id FROM public.events WHERE id = event_id), ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) OR
  public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN']));
CREATE POLICY partners_create ON public.promoter_invitations FOR INSERT TO authenticated WITH CHECK
  (status = 'UNCONFIRMED' AND public.app_has_org_role((SELECT organization_id FROM public.events WHERE id = event_id), ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
-- Partner responses use an explicit state transition function, not unrestricted UPDATE.
CREATE POLICY verification_read ON public.verification_applications FOR SELECT TO authenticated USING
  (public.app_is_platform_admin() OR public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','INSTITUTION_ADMIN']));
CREATE POLICY verification_submit ON public.verification_applications FOR INSERT TO authenticated WITH CHECK
  (status = 'PENDING' AND reviewed_at IS NULL AND reviewer_notes IS NULL AND
   public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','INSTITUTION_ADMIN']));
CREATE POLICY verification_review ON public.verification_applications FOR UPDATE TO authenticated
  USING (public.app_is_platform_admin()) WITH CHECK (public.app_is_platform_admin());
CREATE POLICY finance_private ON public.financial_records FOR ALL TO authenticated
  USING (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','TREASURER','INSTITUTION_ADMIN']))
  WITH CHECK (public.app_has_org_role(organization_id, ARRAY['ORG_OWNER','TREASURER','INSTITUTION_ADMIN']));
CREATE POLICY donations_finance_read ON public.donations FOR SELECT TO authenticated USING
  (public.app_has_org_role((SELECT organization_id FROM public.fundraising_campaigns WHERE id = campaign_id), ARRAY['ORG_OWNER','TREASURER','INSTITUTION_ADMIN']));
-- Donation writes remain denied until the audited transaction functions are installed.

CREATE OR REPLACE FUNCTION public.visible_profiles()
RETURNS TABLE(id uuid, full_name text, handle text, avatar_url text, cover_photo_url text, bio text, role text,
  email text, institution_affiliation text, academic_year text, skills text[], social_links jsonb,
  event_preferences text[], is_institution_verified boolean, field_visibility jsonb)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id, p.full_name, p.handle, p.avatar_url, p.cover_photo_url, p.bio, p.role,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'email','PRIVATE')) THEN p.email END,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'institutionAffiliation','PUBLIC')) THEN p.institution_affiliation END,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'academicYear','PUBLIC')) THEN p.academic_year END,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'skills','PUBLIC')) THEN p.skills ELSE '{}'::text[] END,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'socialLinks','PUBLIC')) THEN p.social_links ELSE '{}'::jsonb END,
    CASE WHEN public.app_profile_field_visible(p.id, coalesce(p.field_visibility->>'eventPreferences','PUBLIC')) THEN p.event_preferences ELSE '{}'::text[] END,
    p.is_institution_verified, p.field_visibility
  FROM public.profiles p WHERE p.is_discoverable OR p.id = auth.uid() OR public.app_are_connected(p.id);
$$;
REVOKE ALL ON FUNCTION public.visible_profiles() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visible_profiles() TO anon, authenticated;
REVOKE ALL ON FUNCTION public.app_create_profile(), public.app_guard_profile(), public.app_immutable_fields(),
  public.app_guard_membership(), public.app_guard_org_verification() FROM PUBLIC;
