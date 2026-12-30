-- Combined idempotent SQL setup for Supabase Dashboard -> SQL Editor
-- Applies Organice migrations 000018 through 000021 cleanly on an existing 000001-000017 database
-- and configures untukgame191702@gmail.com as Website Admin (PLATFORM_ADMIN), Org Leader (ORG_OWNER), and Promoter.

-- === supabase/migrations/20261224_000018_roles_promoters_personal_verification.sql ===
-- Forward-only additive schema for stacked capabilities, Discord-inspired
-- organization role permissions, promotion organizations & collaboration requests,
-- and independent personal identity verification with private evidence storage.

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_promoter BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS promotion_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS is_personal_verified BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS personal_verified_at TIMESTAMPTZ;

ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS org_type TEXT NOT NULL DEFAULT 'COMMUNITY';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'organizations_org_type_check' AND conrelid = 'public.organizations'::regclass
  ) THEN
    ALTER TABLE public.organizations
      ADD CONSTRAINT organizations_org_type_check CHECK (org_type IN ('COMMUNITY', 'PROMOTION'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS organizations_org_type_idx ON public.organizations(org_type, is_public, id);

-- Keep protected profile columns guarded at the database boundary while
-- permitting trusted SECURITY DEFINER functions (running as postgres/service_role)
-- to execute explicit validated state transitions.
CREATE OR REPLACE FUNCTION public.app_guard_profile() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Profile identity cannot change' USING ERRCODE = '42501';
  END IF;
  IF (
    NEW.role IS DISTINCT FROM OLD.role
    OR NEW.is_institution_verified IS DISTINCT FROM OLD.is_institution_verified
    OR NEW.is_personal_verified IS DISTINCT FROM OLD.is_personal_verified
    OR NEW.personal_verified_at IS DISTINCT FROM OLD.personal_verified_at
    OR NEW.is_promoter IS DISTINCT FROM OLD.is_promoter
    OR NEW.promotion_org_id IS DISTINCT FROM OLD.promotion_org_id
    OR NEW.email IS DISTINCT FROM OLD.email
  )
    AND NOT public.app_is_platform_admin()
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

-- =========================================================================
-- 1. Organization-scoped Discord-style role permission toggles
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.org_role_permissions (
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL,
  manage_members_and_roles BOOLEAN NOT NULL DEFAULT false,
  edit_organization BOOLEAN NOT NULL DEFAULT false,
  publish_events_and_posts BOOLEAN NOT NULL DEFAULT false,
  view_finance BOOLEAN NOT NULL DEFAULT false,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (organization_id, role),
  CHECK (role IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN'))
);

ALTER TABLE public.org_role_permissions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_role_permissions_read ON public.org_role_permissions;
CREATE POLICY org_role_permissions_read ON public.org_role_permissions FOR SELECT TO authenticated USING (
  public.app_is_org_member(organization_id) OR public.app_is_platform_admin()
);

CREATE OR REPLACE FUNCTION public.app_role_default_permission(role_name text, permission_key text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT CASE
    WHEN role_name = 'ORG_OWNER' THEN true
    WHEN role_name = 'ORG_ADMIN' THEN permission_key IN ('manage_members_and_roles', 'edit_organization', 'publish_events_and_posts')
    WHEN role_name = 'TREASURER' THEN permission_key = 'view_finance'
    WHEN role_name = 'EVENT_MANAGER' THEN permission_key = 'publish_events_and_posts'
    WHEN role_name = 'INSTITUTION_ADMIN' THEN permission_key = 'view_finance'
    ELSE false
  END;
$$;

CREATE OR REPLACE FUNCTION public.app_has_org_permission(org_id uuid, permission_key text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.org_memberships m
    LEFT JOIN public.org_role_permissions p
      ON p.organization_id = m.organization_id AND p.role = m.role
    WHERE m.organization_id = org_id
      AND m.user_id = auth.uid()
      AND m.status = 'ACTIVE'
      AND (
        m.role = 'ORG_OWNER'
        OR CASE permission_key
          WHEN 'manage_members_and_roles' THEN coalesce(p.manage_members_and_roles, public.app_role_default_permission(m.role, 'manage_members_and_roles'))
          WHEN 'edit_organization' THEN coalesce(p.edit_organization, public.app_role_default_permission(m.role, 'edit_organization'))
          WHEN 'publish_events_and_posts' THEN coalesce(p.publish_events_and_posts, public.app_role_default_permission(m.role, 'publish_events_and_posts'))
          WHEN 'view_finance' THEN coalesce(p.view_finance, public.app_role_default_permission(m.role, 'view_finance'))
          ELSE false
        END
      )
  );
$$;

CREATE OR REPLACE FUNCTION public.app_org_permissions_for_viewer(org_id uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'manageMembersAndRoles', public.app_has_org_permission(org_id, 'manage_members_and_roles'),
    'editOrganization', public.app_has_org_permission(org_id, 'edit_organization'),
    'publishEventsAndPosts', public.app_has_org_permission(org_id, 'publish_events_and_posts'),
    'viewFinance', public.app_has_org_permission(org_id, 'view_finance')
  );
$$;

CREATE OR REPLACE FUNCTION public.organization_role_permissions(target_organization uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE roles text[] := ARRAY['ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','INSTITUTION_ADMIN','ORG_MEMBER'];
  r text;
  row_perm public.org_role_permissions;
  items jsonb := '[]'::jsonb;
BEGIN
  IF auth.uid() IS NULL OR (NOT public.app_is_org_member(target_organization) AND NOT public.app_is_platform_admin()) THEN
    RAISE EXCEPTION 'Organization membership required' USING ERRCODE = '42501';
  END IF;
  FOREACH r IN ARRAY roles LOOP
    SELECT * INTO row_perm FROM public.org_role_permissions WHERE organization_id = target_organization AND role = r;
    items := items || jsonb_build_array(jsonb_build_object(
      'role', r,
      'locked', r = 'ORG_OWNER',
      'manageMembersAndRoles', CASE WHEN r = 'ORG_OWNER' THEN true ELSE coalesce(row_perm.manage_members_and_roles, public.app_role_default_permission(r, 'manage_members_and_roles')) END,
      'editOrganization', CASE WHEN r = 'ORG_OWNER' THEN true ELSE coalesce(row_perm.edit_organization, public.app_role_default_permission(r, 'edit_organization')) END,
      'publishEventsAndPosts', CASE WHEN r = 'ORG_OWNER' THEN true ELSE coalesce(row_perm.publish_events_and_posts, public.app_role_default_permission(r, 'publish_events_and_posts')) END,
      'viewFinance', CASE WHEN r = 'ORG_OWNER' THEN true ELSE coalesce(row_perm.view_finance, public.app_role_default_permission(r, 'view_finance')) END
    ));
  END LOOP;
  RETURN items;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_org_role_permission(
  target_organization uuid,
  target_role text,
  can_manage_members boolean,
  can_edit_org boolean,
  can_publish boolean,
  can_view_finance boolean
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  PERFORM id FROM public.organizations WHERE id = target_organization FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER']) THEN
    RAISE EXCEPTION 'Only an organization owner can configure role permissions' USING ERRCODE = '42501';
  END IF;
  IF target_role IS NULL OR target_role NOT IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN') THEN
    RAISE EXCEPTION 'Invalid organization role' USING ERRCODE = '22023';
  END IF;
  IF target_role = 'ORG_OWNER' THEN
    RAISE EXCEPTION 'Owner permissions cannot be modified' USING ERRCODE = '23514';
  END IF;
  IF can_manage_members IS NULL OR can_edit_org IS NULL OR can_publish IS NULL OR can_view_finance IS NULL THEN
    RAISE EXCEPTION 'All four permission toggles are required' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.org_role_permissions (
    organization_id, role, manage_members_and_roles, edit_organization, publish_events_and_posts, view_finance, updated_at
  )
  VALUES (
    target_organization, target_role, can_manage_members, can_edit_org, can_publish, can_view_finance, now()
  )
  ON CONFLICT (organization_id, role) DO UPDATE SET
    manage_members_and_roles = EXCLUDED.manage_members_and_roles,
    edit_organization = EXCLUDED.edit_organization,
    publish_events_and_posts = EXCLUDED.publish_events_and_posts,
    view_finance = EXCLUDED.view_finance,
    updated_at = now();
  RETURN public.organization_role_permissions(target_organization);
END;
$$;

-- Seed default permission rows for existing organizations (safe idempotent insert)
INSERT INTO public.org_role_permissions (organization_id, role, manage_members_and_roles, edit_organization, publish_events_and_posts, view_finance)
SELECT o.id, r.role,
  public.app_role_default_permission(r.role, 'manage_members_and_roles'),
  public.app_role_default_permission(r.role, 'edit_organization'),
  public.app_role_default_permission(r.role, 'publish_events_and_posts'),
  public.app_role_default_permission(r.role, 'view_finance')
FROM public.organizations o
CROSS JOIN (VALUES ('ORG_OWNER'), ('ORG_ADMIN'), ('TREASURER'), ('EVENT_MANAGER'), ('INSTITUTION_ADMIN'), ('ORG_MEMBER')) AS r(role)
ON CONFLICT (organization_id, role) DO NOTHING;

CREATE OR REPLACE FUNCTION public.app_seed_org_role_permissions(target_org uuid) RETURNS void
LANGUAGE sql SECURITY DEFINER SET search_path = '' AS $$
  INSERT INTO public.org_role_permissions (organization_id, role, manage_members_and_roles, edit_organization, publish_events_and_posts, view_finance)
  SELECT target_org, r.role,
    public.app_role_default_permission(r.role, 'manage_members_and_roles'),
    public.app_role_default_permission(r.role, 'edit_organization'),
    public.app_role_default_permission(r.role, 'publish_events_and_posts'),
    public.app_role_default_permission(r.role, 'view_finance')
  FROM (VALUES ('ORG_OWNER'), ('ORG_ADMIN'), ('TREASURER'), ('EVENT_MANAGER'), ('INSTITUTION_ADMIN'), ('ORG_MEMBER')) AS r(role)
  ON CONFLICT (organization_id, role) DO NOTHING;
$$;

CREATE OR REPLACE FUNCTION public.create_organization(org_name text, org_slug text, org_category text)
RETURNS public.organizations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.organizations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF length(trim(org_name)) NOT BETWEEN 2 AND 100 OR length(org_slug) NOT BETWEEN 2 AND 100
    OR org_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(trim(org_category)) NOT BETWEEN 2 AND 100
    OR org_name IS NULL OR org_slug IS NULL OR org_category IS NULL THEN
    RAISE EXCEPTION 'Invalid organization details' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.organizations(name,slug,category,created_by,org_type)
    VALUES(trim(org_name),org_slug,trim(org_category),auth.uid(),'COMMUNITY') RETURNING * INTO result;
  INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES(result.id,auth.uid(),'ORG_OWNER','ACTIVE');
  PERFORM public.app_seed_org_role_permissions(result.id);
  RETURN result;
END;
$$;

-- Enforce configurable permissions across RLS policies and RPCs while preserving
-- owner handoff, last-owner protection, and privileged role boundaries.

DROP POLICY IF EXISTS organizations_manage ON public.organizations;
CREATE POLICY organizations_manage ON public.organizations FOR UPDATE TO authenticated
  USING (public.app_has_org_permission(id, 'edit_organization') OR public.app_is_platform_admin())
  WITH CHECK (public.app_has_org_permission(id, 'edit_organization') OR public.app_is_platform_admin());

DROP POLICY IF EXISTS memberships_read ON public.org_memberships;
CREATE POLICY memberships_read ON public.org_memberships FOR SELECT USING
  (user_id=auth.uid() OR public.app_has_org_permission(organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin());

DROP POLICY IF EXISTS memberships_create ON public.org_memberships;
CREATE POLICY memberships_create ON public.org_memberships FOR INSERT TO authenticated WITH CHECK
  ((user_id = auth.uid() AND role = 'ORG_MEMBER' AND status = 'PENDING') OR
   (user_id = auth.uid() AND role = 'ORG_OWNER' AND status = 'ACTIVE' AND public.app_is_org_creator(organization_id)) OR
   public.app_has_org_permission(organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin());

DROP POLICY IF EXISTS memberships_update ON public.org_memberships;
CREATE POLICY memberships_update ON public.org_memberships FOR UPDATE TO authenticated
  USING (public.app_has_org_permission(organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin())
  WITH CHECK (public.app_has_org_permission(organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin());

DROP POLICY IF EXISTS memberships_delete ON public.org_memberships;
CREATE POLICY memberships_delete ON public.org_memberships FOR DELETE TO authenticated USING
  (user_id = auth.uid() OR public.app_has_org_permission(organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin());

DROP POLICY IF EXISTS membership_audit_private ON public.membership_audit;
CREATE POLICY membership_audit_private ON public.membership_audit FOR SELECT TO authenticated
  USING (public.app_has_org_permission(organization_id, 'manage_members_and_roles'));

CREATE OR REPLACE FUNCTION public.app_membership_settings_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean; self_departure boolean;
BEGIN
  manager := public.app_has_org_permission(NEW.organization_id, 'manage_members_and_roles') OR public.app_is_platform_admin();
  self_departure := TG_OP = 'UPDATE' AND OLD.user_id = auth.uid() AND NEW.status = 'INACTIVE' AND NEW.role = OLD.role;
  IF NOT manager AND NOT self_departure AND NEW.user_id = auth.uid() AND NEW.status = 'PENDING' THEN
    IF NEW.role <> 'ORG_MEMBER' OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id = NEW.organization_id
      AND open_recruitment AND (is_public OR verified_status = 'VERIFIED')) THEN
      RAISE EXCEPTION 'Membership requests are closed' USING ERRCODE = '23514';
    END IF;
  END IF;
  IF manager AND NOT public.app_has_org_role(NEW.organization_id, ARRAY['ORG_OWNER']) AND NOT public.app_is_platform_admin() AND NOT self_departure
    AND (NEW.role <> 'ORG_MEMBER' OR (TG_OP = 'UPDATE' AND OLD.role <> 'ORG_MEMBER')) THEN
    RAISE EXCEPTION 'Only organization owners can manage privileged roles' USING ERRCODE = '42501';
  END IF;
  IF TG_OP = 'UPDATE' THEN
    IF NEW.revision IS DISTINCT FROM OLD.revision THEN RAISE EXCEPTION 'Server managed revision' USING ERRCODE = '42501'; END IF;
    IF OLD.revision >= 2147483647 THEN RAISE EXCEPTION 'Revision limit reached' USING ERRCODE = '22023'; END IF;
    NEW.revision := OLD.revision + 1;
  ELSE NEW.revision := 1;
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_membership_delete_scope_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF OLD.user_id IS DISTINCT FROM auth.uid() AND OLD.role <> 'ORG_MEMBER'
    AND public.app_has_org_permission(OLD.organization_id, 'manage_members_and_roles')
    AND NOT public.app_has_org_role(OLD.organization_id, ARRAY['ORG_OWNER'])
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Only owners can remove privileged memberships' USING ERRCODE = '42501';
  END IF;
  RETURN OLD;
END;
$$;

DROP POLICY IF EXISTS finance_private ON public.financial_records;
CREATE POLICY finance_private ON public.financial_records FOR ALL TO authenticated
  USING (public.app_has_org_permission(organization_id, 'view_finance'))
  WITH CHECK (public.app_has_org_permission(organization_id, 'view_finance'));

DROP POLICY IF EXISTS donations_finance_read ON public.donations;
CREATE POLICY donations_finance_read ON public.donations FOR SELECT TO authenticated USING
  (public.app_has_org_permission((SELECT organization_id FROM public.fundraising_campaigns WHERE id = campaign_id), 'view_finance'));

DROP POLICY IF EXISTS events_manager_read ON public.events;
CREATE POLICY events_manager_read ON public.events FOR SELECT TO authenticated USING
  (public.app_has_org_permission(organization_id, 'publish_events_and_posts'));

DROP POLICY IF EXISTS events_manager_create ON public.events;
CREATE POLICY events_manager_create ON public.events FOR INSERT TO authenticated WITH CHECK
  (public.app_has_org_permission(organization_id, 'publish_events_and_posts'));

DROP POLICY IF EXISTS participation_read ON public.event_registrations;
CREATE POLICY participation_read ON public.event_registrations FOR SELECT TO authenticated USING
  (user_id = auth.uid() OR public.app_has_org_permission((SELECT organization_id FROM public.events WHERE id = event_id), 'publish_events_and_posts'));

DROP POLICY IF EXISTS journals_read ON public.event_journals;
CREATE POLICY journals_read ON public.event_journals FOR SELECT USING
  ((status = 'PUBLISHED' AND public.app_can_view_event(event_id)) OR
    public.app_has_org_permission(organization_id, 'publish_events_and_posts'));

DROP POLICY IF EXISTS journals_manage ON public.event_journals;
CREATE POLICY journals_manage ON public.event_journals FOR ALL TO authenticated
  USING (public.app_has_org_permission(organization_id, 'publish_events_and_posts'))
  WITH CHECK (public.app_has_org_permission(organization_id, 'publish_events_and_posts'));

DROP POLICY IF EXISTS posts_create ON public.posts;
CREATE POLICY posts_create ON public.posts FOR INSERT TO authenticated WITH CHECK
  (author_id = auth.uid() AND audience IN ('CAMPUS','CONNECTIONS','MEMBERS') AND
   ((author_type = 'PERSONAL' AND organization_id IS NULL AND audience <> 'MEMBERS') OR
    (author_type = 'ORGANIZATION' AND public.app_has_org_permission(organization_id, 'publish_events_and_posts'))));

DROP POLICY IF EXISTS posts_update ON public.posts;
CREATE POLICY posts_update ON public.posts FOR UPDATE TO authenticated USING (author_id = auth.uid())
  WITH CHECK (author_id = auth.uid() AND audience IN ('CAMPUS','CONNECTIONS','MEMBERS') AND
   ((author_type = 'PERSONAL' AND organization_id IS NULL AND audience <> 'MEMBERS') OR
    (author_type = 'ORGANIZATION' AND public.app_has_org_permission(organization_id, 'publish_events_and_posts'))));

DROP POLICY IF EXISTS partners_private_read ON public.promoter_invitations;
CREATE POLICY partners_private_read ON public.promoter_invitations FOR SELECT TO authenticated USING
  (public.app_has_org_permission((SELECT organization_id FROM public.events WHERE id = event_id), 'publish_events_and_posts') OR
   public.app_has_org_permission(organization_id, 'manage_members_and_roles'));

DROP POLICY IF EXISTS partners_create ON public.promoter_invitations;
CREATE POLICY partners_create ON public.promoter_invitations FOR INSERT TO authenticated WITH CHECK
  (status = 'UNCONFIRMED' AND public.app_has_org_permission((SELECT organization_id FROM public.events WHERE id = event_id), 'publish_events_and_posts'));

CREATE OR REPLACE FUNCTION public.save_organization_profile(target_organization uuid,document jsonb,expected_revision integer) RETURNS public.organizations
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.organizations; key_name text;
BEGIN
  SELECT * INTO result FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_permission(result.id, 'edit_organization') THEN RAISE EXCEPTION 'Organization edit permission required' USING ERRCODE='42501'; END IF;
  IF document IS NULL OR jsonb_typeof(document)<>'object' OR octet_length(document::text)>24576
    OR (SELECT count(*) FROM jsonb_object_keys(document))<>10 OR EXISTS(SELECT 1 FROM jsonb_object_keys(document) key WHERE key NOT IN
      ('name','category','mission','vision','description','institutionAffiliation','logoUrl','coverUrl','websiteUrl','openRecruitment')) THEN RAISE EXCEPTION 'Invalid organization document' USING ERRCODE='22023'; END IF;
  FOREACH key_name IN ARRAY ARRAY['name','category','mission','vision','description','institutionAffiliation','logoUrl','coverUrl','websiteUrl'] LOOP
    IF jsonb_typeof(document->key_name) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid organization text' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(document->'openRecruitment') IS DISTINCT FROM 'boolean' THEN RAISE EXCEPTION 'Invalid recruitment choice' USING ERRCODE='22023'; END IF;
  IF expected_revision IS NULL OR expected_revision<>result.revision THEN RAISE EXCEPTION 'Organization changed' USING ERRCODE='40001'; END IF;
  UPDATE public.organizations SET name=document->>'name',category=document->>'category',mission=document->>'mission',vision=document->>'vision',description=document->>'description',
    institution_affiliation=document->>'institutionAffiliation',logo_url=nullif(document->>'logoUrl',''),cover_url=nullif(document->>'coverUrl',''),website_url=nullif(document->>'websiteUrl',''),
    open_recruitment=(document->>'openRecruitment')::boolean WHERE id=target_organization RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_organization_visibility(target_organization uuid, make_public boolean)
RETURNS public.organizations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE organization public.organizations;
BEGIN
  SELECT * INTO organization FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_permission(target_organization, 'edit_organization') THEN
    RAISE EXCEPTION 'Only organization editors may change visibility' USING ERRCODE='42501';
  END IF;
  IF make_public IS NULL OR (NOT make_public AND organization.verified_status='VERIFIED') THEN
    RAISE EXCEPTION 'Verified institutional representation remains public' USING ERRCODE='23514';
  END IF;
  UPDATE public.organizations SET is_public=make_public WHERE id=target_organization RETURNING * INTO organization;
  RETURN organization;
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_organizations(search_text text DEFAULT '',category_filter text DEFAULT 'ALL',verified_only boolean DEFAULT false,recruiting_only boolean DEFAULT false,
  after_name text DEFAULT NULL,after_id uuid DEFAULT NULL,page_size integer DEFAULT 12,organization_key text DEFAULT NULL) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF search_text IS NULL OR length(search_text)>100 OR category_filter IS NULL OR length(category_filter)>100 OR (after_name IS NULL)<>(after_id IS NULL)
    OR length(coalesce(after_name,''))>100 OR length(coalesce(organization_key,''))>100 THEN RAISE EXCEPTION 'Invalid organization filters' USING ERRCODE='22023'; END IF;
  RETURN QUERY WITH candidates AS (
    SELECT o.* FROM public.organizations o WHERE (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id))
      AND (organization_key IS NULL OR CASE WHEN organization_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN o.id=organization_key::uuid ELSE o.slug=organization_key END)
      AND (btrim(search_text)='' OR strpos(lower(o.name||' '||o.category||' '||coalesce(o.mission,'')||' '||coalesce(o.description,'')||' '||coalesce(o.institution_affiliation,'')),lower(btrim(search_text)))>0)
      AND (category_filter='ALL' OR o.category=category_filter) AND (NOT verified_only OR o.verified_status='VERIFIED') AND (NOT recruiting_only OR (o.open_recruitment AND (o.is_public OR o.verified_status='VERIFIED')))
      AND (after_name IS NULL OR (lower(left(o.name,100)),o.id)>(lower(after_name),after_id))
    ORDER BY lower(left(o.name,100)),o.id LIMIT least(25,greatest(1,coalesce(page_size,12)))
  ) SELECT jsonb_build_object('id',o.id,'slug',o.slug,'name',o.name,'category',o.category,'orgType',o.org_type,'mission',coalesce(o.mission,''),'vision',coalesce(o.vision,''),'description',coalesce(o.description,''),
    'institutionAffiliation',coalesce(o.institution_affiliation,''),'logoUrl',coalesce(o.logo_url,''),'coverUrl',coalesce(o.cover_url,''),'websiteUrl',coalesce(o.website_url,''),
    'openRecruitment',o.open_recruitment,'verifiedStatus',o.verified_status,'isPublic',o.is_public OR o.verified_status='VERIFIED',
    'memberCount',(SELECT count(*) FROM public.org_memberships WHERE organization_id=o.id AND status='ACTIVE'),
    'viewerRole',own.role,'viewerStatus',own.status,'viewerMembershipId',own.id,'viewerMembershipRevision',own.revision,
    'viewerPermissions',public.app_org_permissions_for_viewer(o.id),
    'canManage',public.app_has_org_permission(o.id,'manage_members_and_roles') OR public.app_has_org_permission(o.id,'edit_organization'),
    'canManageRoles',public.app_has_org_role(o.id,ARRAY['ORG_OWNER']),
    'revision',CASE WHEN public.app_has_org_permission(o.id,'edit_organization') OR public.app_has_org_permission(o.id,'manage_members_and_roles') THEN o.revision END,
    'activeOwnerCount',CASE WHEN public.app_has_org_permission(o.id,'manage_members_and_roles') THEN (SELECT count(*) FROM public.org_memberships WHERE organization_id=o.id AND role='ORG_OWNER' AND status='ACTIVE') END)
  FROM candidates o LEFT JOIN public.org_memberships own ON own.organization_id=o.id AND own.user_id=auth.uid() ORDER BY lower(left(o.name,100)),o.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.change_own_membership(target_organization uuid,membership_action text) RETURNS public.org_memberships
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE organization public.organizations; result public.org_memberships;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO organization FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF organization.id IS NULL THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE='P0002'; END IF;
  SELECT * INTO result FROM public.org_memberships WHERE organization_id=target_organization AND user_id=auth.uid() FOR UPDATE;
  IF membership_action='REQUEST' THEN
    IF result.status IN ('ACTIVE','PENDING') THEN RETURN result; END IF;
    IF NOT (organization.is_public OR organization.verified_status='VERIFIED') OR NOT organization.open_recruitment THEN RAISE EXCEPTION 'Recruitment is closed' USING ERRCODE='23514'; END IF;
    IF result.id IS NULL THEN INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES(target_organization,auth.uid(),'ORG_MEMBER','PENDING') RETURNING * INTO result;
    ELSE UPDATE public.org_memberships SET role='ORG_MEMBER',status='PENDING' WHERE id=result.id RETURNING * INTO result; END IF;
  ELSIF membership_action IN ('WITHDRAW','LEAVE') THEN
    IF result.id IS NULL THEN RAISE EXCEPTION 'Membership not found' USING ERRCODE='P0002'; END IF;
    IF result.status='INACTIVE' THEN RETURN result; END IF;
    IF (membership_action='WITHDRAW' AND result.status<>'PENDING') OR (membership_action='LEAVE' AND result.status<>'ACTIVE') THEN RAISE EXCEPTION 'Membership state changed' USING ERRCODE='23514'; END IF;
    UPDATE public.org_memberships SET status='INACTIVE' WHERE id=result.id RETURNING * INTO result;
    IF membership_action='LEAVE' THEN
      UPDATE public.profiles SET promotion_org_id = NULL WHERE id = auth.uid() AND promotion_org_id = target_organization;
    END IF;
  ELSE RAISE EXCEPTION 'Invalid membership action' USING ERRCODE='22023'; END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_organization_membership(target_organization uuid,membership uuid,review_action text,expected_revision integer,new_role text DEFAULT NULL) RETURNS public.org_memberships
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.org_memberships; owner boolean;
BEGIN
  PERFORM id FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF NOT public.app_has_org_permission(target_organization, 'manage_members_and_roles') THEN RAISE EXCEPTION 'Organization member management permission required' USING ERRCODE='42501'; END IF;
  owner:=public.app_has_org_role(target_organization,ARRAY['ORG_OWNER']);
  SELECT * INTO result FROM public.org_memberships WHERE id=membership AND organization_id=target_organization FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Membership not found' USING ERRCODE='P0002'; END IF;
  IF NOT owner AND result.role<>'ORG_MEMBER' THEN RAISE EXCEPTION 'Owner required for privileged membership' USING ERRCODE='42501'; END IF;
  IF expected_revision IS NULL OR expected_revision<>result.revision THEN RAISE EXCEPTION 'Membership changed' USING ERRCODE='40001'; END IF;
  IF review_action<>'CHANGE_ROLE' AND new_role IS NOT NULL THEN RAISE EXCEPTION 'Unexpected role' USING ERRCODE='22023'; END IF;
  IF review_action IN ('APPROVE','DECLINE') AND result.status='PENDING' THEN
    UPDATE public.org_memberships SET status=CASE WHEN review_action='APPROVE' THEN 'ACTIVE' ELSE 'INACTIVE' END,role='ORG_MEMBER' WHERE id=result.id RETURNING * INTO result;
  ELSIF review_action='REMOVE' AND result.status='ACTIVE' THEN
    UPDATE public.org_memberships SET status='INACTIVE' WHERE id=result.id RETURNING * INTO result;
    UPDATE public.profiles SET promotion_org_id = NULL WHERE id = result.user_id AND promotion_org_id = target_organization;
  ELSIF review_action='CHANGE_ROLE' AND result.status='ACTIVE' THEN
    IF NOT owner THEN RAISE EXCEPTION 'Only owners can assign roles' USING ERRCODE='42501'; END IF;
    IF new_role IS NULL OR new_role NOT IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN') THEN RAISE EXCEPTION 'Invalid organization role' USING ERRCODE='22023'; END IF;
    UPDATE public.org_memberships SET role=new_role WHERE id=result.id RETURNING * INTO result;
  ELSE RAISE EXCEPTION 'Invalid membership transition' USING ERRCODE='23514'; END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.organization_members(target_organization uuid,status_filter text DEFAULT 'ALL',after_id uuid DEFAULT NULL,page_size integer DEFAULT 50) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.app_has_org_permission(target_organization, 'manage_members_and_roles') THEN RAISE EXCEPTION 'Organization member management permission required' USING ERRCODE='42501'; END IF;
  IF status_filter NOT IN ('ALL','ACTIVE','PENDING','INACTIVE') OR status_filter IS NULL THEN RAISE EXCEPTION 'Invalid membership filter' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT jsonb_build_object(
      'id',m.id,
      'name',coalesce(public.app_visible_member_name(m.user_id),'Private member'),
      'isPersonalVerified', CASE WHEN public.app_visible_member_name(m.user_id) IS NOT NULL THEN coalesce((SELECT p.is_personal_verified FROM public.profiles p WHERE p.id = m.user_id), false) ELSE false END,
      'role',m.role,'status',m.status,'revision',m.revision,'joinedAt',m.joined_at
    )
    FROM public.org_memberships m WHERE organization_id=target_organization AND (status_filter='ALL' OR m.status=status_filter) AND (after_id IS NULL OR m.id>after_id)
    ORDER BY m.id LIMIT least(100,greatest(1,coalesce(page_size,50)));
END;
$$;

CREATE OR REPLACE FUNCTION public.organization_membership_history(target_organization uuid,before_id bigint DEFAULT NULL,page_size integer DEFAULT 20) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.app_has_org_permission(target_organization, 'manage_members_and_roles') THEN RAISE EXCEPTION 'Organization member management permission required' USING ERRCODE='42501'; END IF;
  IF before_id IS NOT NULL AND before_id<1 THEN RAISE EXCEPTION 'Invalid history page' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT jsonb_build_object('id',a.id::text,'memberName',coalesce(public.app_visible_member_name(a.member_id),'Private member'),
    'actorName',coalesce(public.app_visible_member_name(a.actor_id),'Private account'),'action',a.action,'previousRole',a.previous_role,'previousStatus',a.previous_status,'role',a.role,'status',a.status,'occurredAt',a.occurred_at)
    FROM public.membership_audit a WHERE organization_id=target_organization AND (before_id IS NULL OR a.id<before_id) ORDER BY a.id DESC LIMIT least(100,greatest(1,coalesce(page_size,20)));
END;
$$;

CREATE OR REPLACE FUNCTION public.save_community_post(document jsonb,expected_revision integer,request_key uuid,target_post uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.posts;result public.posts;org_id uuid;linked_event uuid;field text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF request_key IS NULL OR expected_revision IS NULL OR expected_revision<0 OR document IS NULL OR jsonb_typeof(document)<>'object' THEN RAISE EXCEPTION 'Invalid post' USING ERRCODE='22023'; END IF;
  IF octet_length(document::text)>16384 OR (SELECT count(*) FROM jsonb_object_keys(document))<>7 OR EXISTS(SELECT 1 FROM jsonb_object_keys(document) k WHERE
    k NOT IN ('content','audience','type','organizationId','eventId','tags','mediaUrls')) THEN
    RAISE EXCEPTION 'Invalid post document' USING ERRCODE='22023';
  END IF;
  FOREACH field IN ARRAY ARRAY['content','audience','type'] LOOP
    IF jsonb_typeof(document->field) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid post text' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(document->'tags') IS DISTINCT FROM 'array' OR jsonb_typeof(document->'mediaUrls') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid post media/tags' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(document->'tags')>12 OR jsonb_array_length(document->'mediaUrls')>4 OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(document->'tags') t WHERE jsonb_typeof(t)<>'string' OR length(t#>>'{}')>100) OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(document->'mediaUrls') t WHERE jsonb_typeof(t)<>'string') OR
    (document->>'type') NOT IN ('GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP') THEN RAISE EXCEPTION 'Invalid post fields' USING ERRCODE='22023'; END IF;
  BEGIN org_id:=(document->>'organizationId')::uuid;linked_event:=(document->>'eventId')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Invalid organization or event' USING ERRCODE='22023'; END;
  IF org_id IS NOT NULL AND NOT public.app_has_org_permission(org_id, 'publish_events_and_posts') THEN RAISE EXCEPTION 'Scoped publishing permission required' USING ERRCODE='42501'; END IF;
  IF linked_event IS NOT NULL AND NOT public.app_can_view_event(linked_event) THEN RAISE EXCEPTION 'Event unavailable' USING ERRCODE='42501'; END IF;
  IF target_post IS NOT NULL THEN
    SELECT * INTO previous FROM public.posts WHERE id=target_post FOR UPDATE;
    IF NOT FOUND OR previous.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
    IF previous.author_id<>auth.uid() OR previous.organization_id IS DISTINCT FROM org_id THEN RAISE EXCEPTION 'Post identity cannot change' USING ERRCODE='42501'; END IF;
    IF previous.revision<>expected_revision THEN RAISE EXCEPTION 'Post changed' USING ERRCODE='40001'; END IF;
    UPDATE public.posts SET content=document->>'content',audience=document->>'audience',type=document->>'type',event_id=linked_event,
      tags=ARRAY(SELECT jsonb_array_elements_text(document->'tags')),media_urls=ARRAY(SELECT jsonb_array_elements_text(document->'mediaUrls')) WHERE id=target_post RETURNING * INTO result;
  ELSE
    PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||request_key::text,0));
    SELECT * INTO previous FROM public.posts WHERE author_id=auth.uid() AND request_id=request_key;
    IF FOUND THEN
      IF previous.deleted_at IS NOT NULL OR previous.request_document IS DISTINCT FROM document OR previous.revision<>1 THEN RAISE EXCEPTION 'Publication request already used' USING ERRCODE='23505'; END IF;
      RETURN public.community_post(previous.id);
    END IF;
    IF expected_revision<>0 THEN RAISE EXCEPTION 'New posts start at revision zero' USING ERRCODE='22023'; END IF;
    INSERT INTO public.posts(author_id,organization_id,author_type,content,audience,type,event_id,tags,media_urls,request_id,request_document)
      VALUES(auth.uid(),org_id,CASE WHEN org_id IS NULL THEN 'PERSONAL' ELSE 'ORGANIZATION' END,document->>'content',document->>'audience',document->>'type',linked_event,
        ARRAY(SELECT jsonb_array_elements_text(document->'tags')),ARRAY(SELECT jsonb_array_elements_text(document->'mediaUrls')),request_key,document) RETURNING * INTO result;
  END IF;
  RETURN public.community_post(result.id);
END;
$$;

CREATE OR REPLACE FUNCTION public.change_community_post(target_post uuid,post_action text,make_enabled boolean DEFAULT NULL,expected_revision integer DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.posts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO occasion FROM public.posts WHERE id=target_post FOR UPDATE;
  IF NOT FOUND OR NOT public.app_visible_community_post(target_post) THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
  IF post_action IN ('LIKE','SAVE') AND make_enabled IS NULL THEN RAISE EXCEPTION 'Choose the new state' USING ERRCODE='22023'; END IF;
  CASE post_action
    WHEN 'LIKE' THEN IF make_enabled THEN INSERT INTO public.post_reactions(post_id,user_id,reaction_type) VALUES(target_post,auth.uid(),'LIKE') ON CONFLICT(post_id,user_id) DO NOTHING;
      ELSE DELETE FROM public.post_reactions WHERE post_id=target_post AND user_id=auth.uid(); END IF;
    WHEN 'SAVE' THEN IF make_enabled THEN INSERT INTO public.post_bookmarks(post_id,user_id) VALUES(target_post,auth.uid()) ON CONFLICT(post_id,user_id) DO NOTHING;
      ELSE DELETE FROM public.post_bookmarks WHERE post_id=target_post AND user_id=auth.uid(); END IF;
    WHEN 'SHARE' THEN INSERT INTO public.community_shares(user_id,post_id) VALUES(auth.uid(),target_post) ON CONFLICT DO NOTHING;
    WHEN 'DELETE' THEN
      IF occasion.author_id<>auth.uid() OR (occasion.organization_id IS NOT NULL AND NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts')) THEN RAISE EXCEPTION 'Author permission required' USING ERRCODE='42501'; END IF;
      IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN RAISE EXCEPTION 'Post changed' USING ERRCODE='40001'; END IF;
      UPDATE public.posts SET deleted_at=now() WHERE id=target_post;RETURN jsonb_build_object('id',target_post,'deleted',true);
    ELSE RAISE EXCEPTION 'Invalid post action' USING ERRCODE='22023';
  END CASE;
  RETURN public.community_post(target_post);
END;
$$;

CREATE OR REPLACE FUNCTION public.community_post(post_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('id',p.id,'content',p.content,'audience',p.audience,'type',p.type,'tags',public.app_community_tags(p.content,p.tags),
    'mediaUrls',coalesce(p.media_urls,'{}'),'createdAt',p.created_at,'updatedAt',p.updated_at,'revision',p.revision,
    'authorName',CASE WHEN p.author_type='ORGANIZATION' THEN o.name ELSE a.full_name END,
    'authorAvatar',CASE WHEN p.author_type='ORGANIZATION' THEN o.logo_url ELSE a.avatar_url END,
    'authorHref',CASE WHEN p.author_type='PERSONAL' AND public.visible_profile(a.id) IS NOT NULL THEN '/profile/'||a.id::text END,
    'authorPersonalVerified',CASE WHEN p.author_type='PERSONAL' THEN coalesce(a.is_personal_verified,false) ELSE false END,
    'authorPromoterOrgName',CASE WHEN p.author_type='PERSONAL' AND a.is_promoter AND po.id IS NOT NULL AND (po.is_public OR po.verified_status='VERIFIED' OR public.app_is_org_member(po.id)) THEN po.name END,
    'organizationId',p.organization_id,'organizationName',o.name,'organizationHref',CASE WHEN o.id IS NOT NULL THEN '/org/'||o.slug END,
    'verified',coalesce(o.verified_status='VERIFIED',false),
    'canEdit',coalesce(p.author_id=auth.uid() AND p.type IN ('GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP') AND
      (p.author_type='PERSONAL' OR public.app_has_org_permission(p.organization_id,'publish_events_and_posts')),false),
    'hasEvent',p.event_id IS NOT NULL,'event',(SELECT jsonb_build_object('id',e.id,'title',e.title,'date',e.event_date,'cancelled',e.cancelled_at IS NOT NULL)
      FROM public.events e WHERE e.id=p.event_id AND public.app_can_view_event(e.id)),
    'likes',(SELECT count(*) FROM public.post_reactions r WHERE r.post_id=p.id),
    'comments',(SELECT count(*) FROM public.post_comments c WHERE c.post_id=p.id AND c.deleted_at IS NULL),
    'shares',(SELECT count(*) FROM public.community_shares s WHERE s.post_id=p.id),
    'views',(SELECT count(*) FROM public.community_views v WHERE v.kind='POST' AND v.target_id=p.id),
    'liked',EXISTS(SELECT 1 FROM public.post_reactions r WHERE r.post_id=p.id AND r.user_id=auth.uid()),
    'saved',EXISTS(SELECT 1 FROM public.post_bookmarks b WHERE b.post_id=p.id AND b.user_id=auth.uid()),'score',0,'reason','Latest community activity')
  FROM public.posts p
  JOIN public.profiles a ON a.id=p.author_id
  LEFT JOIN public.organizations o ON o.id=p.organization_id
  LEFT JOIN public.organizations po ON po.id=a.promotion_org_id
  WHERE p.id=post_key AND public.app_visible_community_post(p.id);
$$;

CREATE OR REPLACE FUNCTION public.visible_events(
  search_text text DEFAULT '', category_filter text DEFAULT 'ALL', format_filter text DEFAULT 'ALL',
  fee_filter text DEFAULT 'ALL', period_filter text DEFAULT 'UPCOMING',
  after_date date DEFAULT NULL, after_id uuid DEFAULT NULL, page_size integer DEFAULT 12,
  event_key text DEFAULT NULL
)
RETURNS TABLE (
  id uuid, organization_id uuid, organization_name text, organization_slug text, organizer_verified boolean, is_public boolean,
  title text, slug text, poster_url text, category text, description text, event_date date,
  event_time text, location text, is_online boolean, registration_deadline timestamptz,
  fee numeric, max_participants integer, registered_count bigint, registration_roles text[],
  viewer_role text, viewer_status text, can_manage boolean, journal_id uuid
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE query tsquery;
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR length(coalesce(search_text,'')) > 100
    OR category_filter IS NULL OR length(category_filter) > 60
    OR format_filter IS NULL OR format_filter NOT IN ('ALL','ONLINE','OFFLINE')
    OR fee_filter IS NULL OR fee_filter NOT IN ('ALL','FREE','PAID')
    OR period_filter IS NULL OR period_filter NOT IN ('ALL','UPCOMING','PAST')
    OR (after_date IS NULL) <> (after_id IS NULL) OR length(event_key) > 150 THEN
    RAISE EXCEPTION 'Invalid discovery filters or cursor' USING ERRCODE = '22023';
  END IF;
  IF trim(coalesce(search_text,'')) <> '' THEN query := websearch_to_tsquery('simple',search_text); END IF;
  RETURN QUERY
  SELECT e.id,e.organization_id,o.name,o.slug,o.verified_status = 'VERIFIED',(o.is_public OR o.verified_status='VERIFIED'),
    e.title,e.slug,e.poster_url,e.category,
    CASE WHEN event_key IS NULL THEN left(e.description,300) ELSE e.description END,
    e.event_date,e.event_time,e.location,coalesce(e.is_online,false),e.registration_deadline,
    e.fee,e.max_participants,
    (SELECT count(*) FROM public.event_registrations r WHERE r.event_id = e.id AND r.status NOT IN ('WITHDRAWN','CANCELLED')),
    e.registration_roles,
    (SELECT r.role FROM public.event_registrations r WHERE r.event_id = e.id AND r.user_id = auth.uid()),
    (SELECT r.status FROM public.event_registrations r WHERE r.event_id = e.id AND r.user_id = auth.uid()),
    public.app_has_org_permission(e.organization_id, 'publish_events_and_posts'),
    CASE WHEN EXISTS(SELECT 1 FROM public.event_journals j WHERE j.id=e.journal_id AND j.event_id=e.id
      AND j.organization_id=e.organization_id AND j.status='PUBLISHED') THEN e.journal_id ELSE NULL END
  FROM public.events e JOIN public.organizations o ON o.id = e.organization_id
  WHERE (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
    AND (event_key IS NULL OR CASE
      WHEN event_key ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' THEN e.id::text=lower(event_key)
      ELSE e.slug=event_key END)
    AND (category_filter = 'ALL' OR e.category = category_filter)
    AND (format_filter = 'ALL' OR (format_filter = 'ONLINE' AND e.is_online) OR (format_filter = 'OFFLINE' AND NOT coalesce(e.is_online,false)))
    AND (fee_filter = 'ALL' OR (fee_filter = 'FREE' AND e.fee = 0) OR (fee_filter = 'PAID' AND e.fee > 0))
    AND (period_filter = 'ALL' OR (period_filter = 'UPCOMING' AND e.event_date >= (now() AT TIME ZONE 'Asia/Jakarta')::date)
      OR (period_filter = 'PAST' AND e.event_date < (now() AT TIME ZONE 'Asia/Jakarta')::date))
    AND (query IS NULL OR to_tsvector('simple',e.title || ' ' || e.description || ' ' || e.location) @@ query
      OR to_tsvector('simple',o.name) @@ query)
    AND (after_date IS NULL OR
      (period_filter = 'PAST' AND (e.event_date < after_date OR (e.event_date = after_date AND e.id > after_id))) OR
      (period_filter <> 'PAST' AND (e.event_date,e.id) > (after_date,after_id)))
  ORDER BY CASE WHEN period_filter = 'PAST' THEN e.event_date END DESC,
    CASE WHEN period_filter <> 'PAST' THEN e.event_date END ASC,e.id ASC
  LIMIT page_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_event_details(target_event uuid,document jsonb,expected_revision integer)
RETURNS public.events LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; active_count bigint; starts_at timestamptz; previous_start timestamptz; field text;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE='42501';
  END IF;
  IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN
    RAISE EXCEPTION 'Event changed since this editor was opened' USING ERRCODE='40001';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Cancelled events are read only' USING ERRCODE='23514'; END IF;
  IF document IS NULL OR jsonb_typeof(document)<>'object' THEN RAISE EXCEPTION 'Invalid event document' USING ERRCODE='22023'; END IF;
  IF octet_length(document::text)>16384 OR (SELECT count(*) FROM jsonb_object_keys(document))<>12 OR
    EXISTS(SELECT 1 FROM jsonb_object_keys(document) k WHERE k NOT IN
      ('title','description','category','date','time','location','isOnline','registrationDeadline','fee','maxParticipants','registrationRoles','posterUrl')) THEN
    RAISE EXCEPTION 'Invalid event document' USING ERRCODE='22023';
  END IF;
  FOREACH field IN ARRAY ARRAY['title','description','category','date','time','location','registrationDeadline','posterUrl'] LOOP
    IF jsonb_typeof(document->field) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid event text' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(document->'isOnline') IS DISTINCT FROM 'boolean' OR
    jsonb_typeof(document->'fee') IS DISTINCT FROM 'number' OR (document->>'fee')!~'^[0-9]{1,10}$' OR
    jsonb_typeof(document->'maxParticipants') IS DISTINCT FROM 'number' OR (document->>'maxParticipants')!~'^[0-9]{1,6}$' OR
    jsonb_typeof(document->'registrationRoles') IS DISTINCT FROM 'array' OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(document->'registrationRoles') r WHERE jsonb_typeof(r)<>'string') OR
    length(trim(document->>'description')) NOT BETWEEN 1 AND 6000 OR
    (document->>'date')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}$' OR
    (document->>'time')!~'^([01][0-9]|2[0-3]):[0-5][0-9]$' OR
    (document->>'registrationDeadline')!~'^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?(Z|[+-][0-9]{2}:[0-9]{2})$' OR
    (document->>'category') NOT IN ('COMPETITION','CONCERT','ACADEMIC','SPORTS','VOLUNTEER','WORKSHOP','COMMUNITY','RECRUITMENT') OR
    length(document->>'posterUrl')>1000 OR ((document->>'posterUrl')<>'' AND (document->>'posterUrl')!~*'^https?://[^[:space:]]+$') THEN
    RAISE EXCEPTION 'Invalid event details' USING ERRCODE='22023';
  END IF;
  starts_at:=((document->>'date')||' '||(document->>'time'))::timestamp AT TIME ZONE 'Asia/Jakarta';
  previous_start:=CASE WHEN occasion.event_time~'^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
    THEN (occasion.event_date::text||' '||occasion.event_time)::timestamp AT TIME ZONE 'Asia/Jakarta'
    ELSE (occasion.event_date+1)::timestamp AT TIME ZONE 'Asia/Jakarta' END;
  IF NOT isfinite((document->>'registrationDeadline')::timestamptz) OR (document->>'registrationDeadline')::timestamptz>starts_at THEN
    RAISE EXCEPTION 'Registration deadline must not follow the event start' USING ERRCODE='23514';
  END IF;
  SELECT count(*) INTO active_count FROM public.event_registrations r WHERE r.event_id=target_event AND r.status NOT IN ('WITHDRAWN','CANCELLED');
  IF (document->>'maxParticipants')::integer<active_count THEN RAISE EXCEPTION 'Capacity cannot be below existing registrations' USING ERRCODE='23514'; END IF;
  IF active_count>0 AND (document->>'fee')::numeric IS DISTINCT FROM occasion.fee THEN
    RAISE EXCEPTION 'Fee cannot change with active registrations' USING ERRCODE='23514';
  END IF;
  IF ((document->>'date')::date IS DISTINCT FROM occasion.event_date OR (document->>'time') IS DISTINCT FROM left(occasion.event_time,5)) AND
    (starts_at<=now() OR previous_start<=now() OR
      EXISTS(SELECT 1 FROM public.event_registrations r WHERE r.event_id=target_event AND r.status IN ('ONGOING','COMPLETED'))) THEN
    RAISE EXCEPTION 'Started or completed participation cannot be rescheduled' USING ERRCODE='23514';
  END IF;
  UPDATE public.events SET title=trim(document->>'title'),description=trim(document->>'description'),category=document->>'category',
    event_date=(document->>'date')::date,event_time=document->>'time',location=trim(document->>'location'),is_online=(document->>'isOnline')::boolean,
    registration_deadline=(document->>'registrationDeadline')::timestamptz,fee=(document->>'fee')::numeric,
    max_participants=(document->>'maxParticipants')::integer,registration_roles=ARRAY(SELECT jsonb_array_elements_text(document->'registrationRoles')),
    poster_url=nullif(document->>'posterUrl','') WHERE events.id=target_event RETURNING * INTO occasion;
  RETURN occasion;
EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
  RAISE EXCEPTION 'Invalid event date or deadline' USING ERRCODE='22023';
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_event(target_event uuid,reason text,expected_revision integer)
RETURNS public.events LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE='42501';
  END IF;
  IF reason IS NULL OR length(trim(reason)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'A public cancellation reason is required' USING ERRCODE='22023'; END IF;
  IF occasion.cancelled_at IS NOT NULL AND occasion.cancellation_reason=trim(reason) THEN RETURN occasion; END IF;
  IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN RAISE EXCEPTION 'Event changed' USING ERRCODE='40001'; END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Event already cancelled' USING ERRCODE='23514'; END IF;
  UPDATE public.events SET cancelled_at=now(),cancelled_by=auth.uid(),cancellation_reason=trim(reason)
    WHERE id=target_event RETURNING * INTO occasion;
  UPDATE public.event_registrations SET status='CANCELLED' WHERE event_id=target_event AND status IN ('UPCOMING','ONGOING');
  RETURN occasion;
END;
$$;

CREATE OR REPLACE FUNCTION public.complete_event_participation(target_event uuid, registration uuid)
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; result public.event_registrations; starts_at timestamptz;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE='42501';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Event cancelled' USING ERRCODE='23514'; END IF;
  starts_at := CASE WHEN occasion.event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
    THEN (occasion.event_date::text || ' ' || occasion.event_time)::timestamp AT TIME ZONE 'Asia/Jakarta'
    ELSE (occasion.event_date+1)::timestamp AT TIME ZONE 'Asia/Jakarta' END;
  IF now() < starts_at THEN RAISE EXCEPTION 'Attendance cannot be completed before the event starts' USING ERRCODE='23514'; END IF;
  SELECT * INTO result FROM public.event_registrations WHERE id=registration AND event_id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Registration not found' USING ERRCODE='P0002'; END IF;
  IF result.status='COMPLETED' THEN RETURN result; END IF;
  IF result.status NOT IN ('UPCOMING','ONGOING') THEN
    RAISE EXCEPTION 'Withdrawn or cancelled registrations cannot be completed' USING ERRCODE='23514';
  END IF;
  UPDATE public.event_registrations SET status='COMPLETED',completed_at=now(),completed_by=auth.uid()
    WHERE id=result.id RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.event_attendance(target_event uuid, after_id uuid DEFAULT NULL, page_size integer DEFAULT 50)
RETURNS TABLE(id uuid,participant_name text,role text,status text,registered_at timestamptz,completed_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events e WHERE e.id=target_event AND
    public.app_has_org_permission(e.organization_id, 'publish_events_and_posts')) THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE='42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page size' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT r.id,coalesce(p.full_name,'Private participant'),r.role,r.status,r.registered_at,r.completed_at
    FROM public.event_registrations r LEFT JOIN public.visible_profiles() p ON p.id=r.user_id
    WHERE r.event_id=target_event AND (after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT page_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.save_event_journal(target_event uuid, document jsonb, expected_revision integer, target_journal uuid DEFAULT NULL)
RETURNS public.event_journals LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; result public.event_journals;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE='42501';
  END IF;
  IF document IS NULL OR jsonb_typeof(document)<>'object' OR octet_length(document::text)>65536
    OR EXISTS(SELECT 1 FROM jsonb_object_keys(document) key WHERE key NOT IN ('title','summary','content','coverUrl','galleryUrls','metrics','milestones','sponsors','lessonsLearned','status'))
    OR jsonb_typeof(document->'title') IS DISTINCT FROM 'string' OR jsonb_typeof(document->'summary') IS DISTINCT FROM 'string'
    OR jsonb_typeof(document->'content') IS DISTINCT FROM 'string' OR jsonb_typeof(document->'status') IS DISTINCT FROM 'string'
    OR jsonb_typeof(document->'galleryUrls') IS DISTINCT FROM 'array' OR jsonb_typeof(document->'lessonsLearned') IS DISTINCT FROM 'array'
    OR jsonb_typeof(document->'metrics') IS DISTINCT FROM 'array' OR jsonb_typeof(document->'milestones') IS DISTINCT FROM 'array'
    OR jsonb_typeof(document->'sponsors') IS DISTINCT FROM 'array' OR expected_revision IS NULL OR expected_revision<0 THEN
    RAISE EXCEPTION 'Invalid journal document or revision' USING ERRCODE='22023';
  END IF;
  IF target_journal IS NULL THEN
    IF expected_revision<>0 OR EXISTS(SELECT 1 FROM public.event_journals WHERE event_id=target_event) THEN
      RAISE EXCEPTION 'This event already has a journal; reload before editing' USING ERRCODE='23505';
    END IF;
    INSERT INTO public.event_journals(event_id,organization_id,title,summary,content)
      VALUES(target_event,occasion.organization_id,document->>'title',document->>'summary',document->>'content') RETURNING * INTO result;
  ELSE
    SELECT * INTO result FROM public.event_journals WHERE id=target_journal AND event_id=target_event FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Journal not found' USING ERRCODE='P0002'; END IF;
    IF result.revision<>expected_revision THEN RAISE EXCEPTION 'This journal changed; reload before saving' USING ERRCODE='40001'; END IF;
  END IF;
  UPDATE public.event_journals SET title=document->>'title',summary=document->>'summary',content=document->>'content',
    cover_url=nullif(document->>'coverUrl',''),gallery_urls=ARRAY(SELECT jsonb_array_elements_text(document->'galleryUrls')),
    metrics=document->'metrics',milestones=document->'milestones',sponsors=document->'sponsors',
    lessons_learned=ARRAY(SELECT jsonb_array_elements_text(document->'lessonsLearned')),status=document->>'status'
    WHERE id=result.id RETURNING * INTO result;
  IF result.status='PUBLISHED' THEN UPDATE public.events SET journal_id=result.id WHERE id=target_event; END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_journal(journal_key uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('id',j.id,'eventId',j.event_id,'eventTitle',e.title,'organizationId',j.organization_id,
    'organizationName',o.name,'isPublic',o.is_public OR o.verified_status='VERIFIED','organizerVerified',o.verified_status='VERIFIED',
    'title',j.title,'summary',j.summary,'content',j.content,'coverUrl',j.cover_url,'galleryUrls',coalesce(j.gallery_urls,'{}'),
    'metrics',coalesce(j.metrics,'{}'),'milestones',coalesce(j.milestones,'[]'),'sponsors',coalesce(j.sponsors,'[]'),
    'lessonsLearned',coalesce(j.lessons_learned,'{}'),'status',j.status,'publishedAt',j.published_at,'updatedAt',j.updated_at,
    'revision',j.revision,'canManage',public.app_has_org_permission(j.organization_id, 'publish_events_and_posts'))
  FROM public.event_journals j JOIN public.events e ON e.id=j.event_id JOIN public.organizations o ON o.id=j.organization_id
  WHERE j.id=journal_key AND ((j.status='PUBLISHED' AND public.app_can_view_event(e.id)) OR
    public.app_has_org_permission(j.organization_id, 'publish_events_and_posts'));
$$;

CREATE OR REPLACE FUNCTION public.invite_event_partner(
  target_event uuid,
  target_organization uuid DEFAULT NULL,
  partner_name text DEFAULT '',
  partner_type text DEFAULT 'EVENT_PROMOTER',
  partner_notes text DEFAULT NULL,
  partner_contact text DEFAULT NULL
)
RETURNS public.promoter_invitations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  partner_org public.organizations;
  resolved_name text;
  resolved_logo text;
  result public.promoter_invitations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL THEN RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event publishing permission required' USING ERRCODE = '42501';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Cancelled events cannot invite partners' USING ERRCODE = '23514'; END IF;
  IF partner_type IS NULL OR partner_type NOT IN ('EVENT_PROMOTER','MEDIA_PARTNER','COMMUNITY_PARTNER','SPONSOR','VENUE_PARTNER','ACADEMIC_PARTNER') THEN
    RAISE EXCEPTION 'Unsupported partner type' USING ERRCODE = '22023';
  END IF;
  IF partner_notes IS NOT NULL AND length(trim(partner_notes)) > 1000 THEN
    RAISE EXCEPTION 'Partner notes must be 1000 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF partner_contact IS NOT NULL AND length(trim(partner_contact)) > 160 THEN
    RAISE EXCEPTION 'Contact email must be 160 characters or fewer' USING ERRCODE = '22023';
  END IF;

  IF target_organization IS NOT NULL THEN
    IF target_organization = occasion.organization_id THEN
      RAISE EXCEPTION 'An organization cannot invite itself as an external partner' USING ERRCODE = '23514';
    END IF;
    SELECT * INTO partner_org FROM public.organizations o
      WHERE o.id = target_organization AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id));
    IF partner_org.id IS NULL THEN
      RAISE EXCEPTION 'Partner organization not found' USING ERRCODE = 'P0002';
    END IF;
    resolved_name := partner_org.name;
    resolved_logo := partner_org.logo_url;
    IF EXISTS (
      SELECT 1 FROM public.promoter_invitations p
      WHERE p.event_id = target_event AND p.organization_id = target_organization AND p.status IN ('UNCONFIRMED','CONFIRMED')
    ) THEN
      RAISE EXCEPTION 'This organization already has an active partner invitation for this event' USING ERRCODE = '23505';
    END IF;
  ELSE
    resolved_name := trim(coalesce(partner_name, ''));
    resolved_logo := NULL;
    IF length(resolved_name) NOT BETWEEN 2 AND 150 THEN
      RAISE EXCEPTION 'Partner name must be between 2 and 150 characters' USING ERRCODE = '22023';
    END IF;
    IF EXISTS (
      SELECT 1 FROM public.promoter_invitations p
      WHERE p.event_id = target_event AND p.organization_id IS NULL AND lower(p.promoter_name) = lower(resolved_name) AND p.status IN ('UNCONFIRMED','CONFIRMED')
    ) THEN
      RAISE EXCEPTION 'This partner already has an active invitation for this event' USING ERRCODE = '23505';
    END IF;
  END IF;

  INSERT INTO public.promoter_invitations(
    event_id, organization_id, promoter_name, promoter_logo, promoter_type, status, notes, contact_email
  )
  VALUES (
    target_event, target_organization, resolved_name, resolved_logo, partner_type, 'UNCONFIRMED',
    nullif(trim(coalesce(partner_notes, '')), ''), nullif(trim(coalesce(partner_contact, '')), '')
  )
  RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.event_partner_invitations(target_event uuid)
RETURNS TABLE(
  id uuid, event_id uuid, organization_id uuid, promoter_name text, promoter_logo text,
  promoter_type text, status text, invited_at timestamptz, responded_at timestamptz,
  notes text, contact_email text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE host_org uuid;
BEGIN
  SELECT e.organization_id INTO host_org FROM public.events e WHERE e.id = target_event;
  IF host_org IS NULL OR auth.uid() IS NULL OR NOT public.app_has_org_permission(host_org, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event publishing permission required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, p.event_id, p.organization_id, p.promoter_name, p.promoter_logo,
    p.promoter_type, p.status, p.invited_at, p.responded_at, p.notes, p.contact_email
  FROM public.promoter_invitations p
  WHERE p.event_id = target_event
  ORDER BY p.invited_at DESC, p.id DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.organization_partner_invitations(target_organization uuid)
RETURNS TABLE(
  id uuid, event_id uuid, event_title text, event_date date, event_location text,
  host_organization_id uuid, host_organization_name text, host_organization_slug text,
  promoter_type text, status text, invited_at timestamptz, responded_at timestamptz, notes text
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_has_org_permission(target_organization, 'manage_members_and_roles') THEN
    RAISE EXCEPTION 'Organization member management permission required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT p.id, p.event_id, e.title, e.event_date, e.location,
    o.id, o.name, o.slug,
    p.promoter_type, p.status, p.invited_at, p.responded_at, p.notes
  FROM public.promoter_invitations p
  JOIN public.events e ON e.id = p.event_id
  JOIN public.organizations o ON o.id = e.organization_id
  WHERE p.organization_id = target_organization
  ORDER BY p.invited_at DESC, p.id DESC;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_partner(invitation uuid, response text)
RETURNS public.promoter_invitations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.promoter_invitations;
BEGIN
  SELECT * INTO result FROM public.promoter_invitations WHERE id = invitation FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_permission(result.organization_id, 'manage_members_and_roles') THEN
    RAISE EXCEPTION 'Only the invited organization leaders may respond' USING ERRCODE = '42501';
  END IF;
  IF response IS NULL OR response NOT IN ('CONFIRMED','REJECTED') THEN RAISE EXCEPTION 'Invalid response' USING ERRCODE = '22023'; END IF;
  IF result.status = response THEN RETURN result; END IF;
  IF result.status <> 'UNCONFIRMED' THEN RAISE EXCEPTION 'Invitation has already been answered' USING ERRCODE = '23514'; END IF;
  UPDATE public.promoter_invitations SET status = response, responded_at = now() WHERE id = invitation RETURNING * INTO result;
  RETURN result;
END;
$$;

-- =========================================================================
-- 2. Promoter capability, promotion organizations, and collaboration requests
-- =========================================================================

CREATE OR REPLACE FUNCTION public.set_promoter_status(enable boolean) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE row_profile public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF enable IS NULL THEN RAISE EXCEPTION 'Choose whether promoter workspace is enabled' USING ERRCODE = '22023'; END IF;
  UPDATE public.profiles
  SET is_promoter = enable,
      promotion_org_id = CASE WHEN enable THEN promotion_org_id ELSE NULL END
  WHERE id = auth.uid()
  RETURNING * INTO row_profile;
  IF row_profile.id IS NULL THEN RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002'; END IF;
  RETURN jsonb_build_object('isPromoter', row_profile.is_promoter, 'promotionOrgId', row_profile.promotion_org_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.create_promotion_organization(org_name text, org_slug text, org_category text DEFAULT 'Event Promotion & Media')
RETURNS public.organizations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.organizations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF length(trim(org_name)) NOT BETWEEN 2 AND 100 OR length(org_slug) NOT BETWEEN 2 AND 100
    OR org_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(trim(org_category)) NOT BETWEEN 2 AND 100
    OR org_name IS NULL OR org_slug IS NULL OR org_category IS NULL THEN
    RAISE EXCEPTION 'Invalid promotion organization details' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.organizations(name, slug, category, created_by, org_type, is_public, open_recruitment)
    VALUES(trim(org_name), org_slug, trim(org_category), auth.uid(), 'PROMOTION', true, true)
    RETURNING * INTO result;
  INSERT INTO public.org_memberships(organization_id, user_id, role, status)
    VALUES(result.id, auth.uid(), 'ORG_OWNER', 'ACTIVE');
  PERFORM public.app_seed_org_role_permissions(result.id);
  UPDATE public.profiles
    SET is_promoter = true, promotion_org_id = result.id
    WHERE id = auth.uid();
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_active_promotion_organization(target_organization uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE row_org public.organizations; row_profile public.profiles;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF target_organization IS NULL THEN
    UPDATE public.profiles SET promotion_org_id = NULL WHERE id = auth.uid() RETURNING * INTO row_profile;
    RETURN jsonb_build_object('isPromoter', row_profile.is_promoter, 'promotionOrgId', null, 'promotionOrgName', null);
  END IF;
  SELECT * INTO row_org FROM public.organizations WHERE id = target_organization;
  IF row_org.id IS NULL OR row_org.org_type <> 'PROMOTION' THEN
    RAISE EXCEPTION 'Promotion organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.org_memberships
    WHERE organization_id = target_organization AND user_id = auth.uid() AND status = 'ACTIVE'
  ) THEN
    RAISE EXCEPTION 'Active membership in this promotion organization is required' USING ERRCODE = '42501';
  END IF;
  UPDATE public.profiles SET is_promoter = true, promotion_org_id = target_organization WHERE id = auth.uid() RETURNING * INTO row_profile;
  RETURN jsonb_build_object('isPromoter', row_profile.is_promoter, 'promotionOrgId', row_org.id, 'promotionOrgName', row_org.name);
END;
$$;

CREATE OR REPLACE FUNCTION public.discoverable_promotion_organizations(search_text text DEFAULT '', page_size integer DEFAULT 20)
RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR length(coalesce(search_text,'')) > 100 THEN
    RAISE EXCEPTION 'Invalid promotion organization filters' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', o.id,
    'slug', o.slug,
    'name', o.name,
    'category', o.category,
    'mission', coalesce(o.mission, ''),
    'openRecruitment', o.open_recruitment,
    'isPublic', o.is_public OR o.verified_status = 'VERIFIED',
    'verifiedStatus', o.verified_status,
    'memberCount', (SELECT count(*) FROM public.org_memberships m WHERE m.organization_id = o.id AND m.status = 'ACTIVE'),
    'viewerStatus', own.status,
    'viewerRole', own.role,
    'isActiveTag', EXISTS(SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.promotion_org_id = o.id)
  )
  FROM public.organizations o
  LEFT JOIN public.org_memberships own ON own.organization_id = o.id AND own.user_id = auth.uid()
  WHERE o.org_type = 'PROMOTION'
    AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
    AND (btrim(coalesce(search_text,'')) = '' OR strpos(lower(o.name || ' ' || o.category || ' ' || coalesce(o.mission,'')), lower(btrim(search_text))) > 0)
  ORDER BY lower(o.name), o.id
  LIMIT page_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.discoverable_collaboration_targets(
  search_text text DEFAULT '',
  category_filter text DEFAULT 'ALL',
  page_size integer DEFAULT 20
) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR length(coalesce(search_text,'')) > 100 OR length(coalesce(category_filter,'')) > 100 THEN
    RAISE EXCEPTION 'Invalid collaboration target filters' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', o.id,
    'slug', o.slug,
    'name', o.name,
    'category', o.category,
    'mission', coalesce(o.mission, ''),
    'verifiedStatus', o.verified_status,
    'leaders', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'userId', p.id,
        'name', p.full_name,
        'role', m.role,
        'isPersonalVerified', coalesce(p.is_personal_verified, false)
      ) ORDER BY CASE m.role WHEN 'ORG_OWNER' THEN 1 WHEN 'ORG_ADMIN' THEN 2 ELSE 3 END, p.full_name)
      FROM public.org_memberships m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.organization_id = o.id
        AND m.status = 'ACTIVE'
        AND m.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
        AND p.is_discoverable = true
    ), '[]'::jsonb)
  )
  FROM public.organizations o
  WHERE o.org_type = 'COMMUNITY'
    AND (o.is_public OR o.verified_status = 'VERIFIED')
    AND (category_filter = 'ALL' OR o.category = category_filter)
    AND (btrim(coalesce(search_text,'')) = '' OR strpos(lower(o.name || ' ' || o.category || ' ' || coalesce(o.mission,'')), lower(btrim(search_text))) > 0)
  ORDER BY lower(o.name), o.id
  LIMIT page_size;
END;
$$;

CREATE TABLE IF NOT EXISTS public.collaboration_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  promoter_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  promoter_org_id UUID REFERENCES public.organizations(id) ON DELETE SET NULL,
  target_organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  target_member_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  title TEXT NOT NULL,
  proposal_type TEXT NOT NULL DEFAULT 'EVENT_PROMOTION',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING',
  reviewer_user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  responded_at TIMESTAMPTZ,
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (status IN ('PENDING', 'ACCEPTED', 'DECLINED', 'WITHDRAWN')),
  CHECK (proposal_type IN ('EVENT_PROMOTION', 'SPONSORSHIP', 'MEDIA_PARTNERSHIP', 'CO_HOSTING', 'COMMUNITY_PARTNERSHIP'))
);

CREATE INDEX IF NOT EXISTS collaboration_requests_promoter_idx ON public.collaboration_requests(promoter_user_id, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS collaboration_requests_target_org_idx ON public.collaboration_requests(target_organization_id, status, created_at DESC, id DESC);

ALTER TABLE public.collaboration_requests ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS collaboration_requests_read ON public.collaboration_requests;
CREATE POLICY collaboration_requests_read ON public.collaboration_requests FOR SELECT TO authenticated USING (
  promoter_user_id = auth.uid()
  OR public.app_has_org_permission(target_organization_id, 'manage_members_and_roles')
);

CREATE OR REPLACE FUNCTION public.send_collaboration_request(
  target_organization uuid,
  target_member uuid DEFAULT NULL,
  proposal_title text DEFAULT '',
  proposal_type text DEFAULT 'EVENT_PROMOTION',
  proposal_message text DEFAULT ''
) RETURNS public.collaboration_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE caller public.profiles; target_org public.organizations; result public.collaboration_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO caller FROM public.profiles WHERE id = auth.uid();
  IF caller.id IS NULL OR NOT caller.is_promoter THEN
    RAISE EXCEPTION 'Enable your Promoter workspace before sending collaboration requests' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO target_org FROM public.organizations WHERE id = target_organization;
  IF target_org.id IS NULL OR NOT (target_org.is_public OR target_org.verified_status = 'VERIFIED') THEN
    RAISE EXCEPTION 'Target organization is unavailable for public collaboration requests' USING ERRCODE = 'P0002';
  END IF;
  IF caller.promotion_org_id IS NOT NULL AND caller.promotion_org_id = target_organization THEN
    RAISE EXCEPTION 'Choose an external organization for collaboration requests' USING ERRCODE = '23514';
  END IF;
  IF target_member IS NOT NULL THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.org_memberships m
      JOIN public.profiles p ON p.id = m.user_id
      WHERE m.organization_id = target_organization
        AND m.user_id = target_member
        AND m.status = 'ACTIVE'
        AND m.role IN ('ORG_OWNER', 'ORG_ADMIN', 'EVENT_MANAGER')
        AND p.is_discoverable = true
    ) THEN
      RAISE EXCEPTION 'Selected recipient is not an active discoverable leader of this organization' USING ERRCODE = '22023';
    END IF;
  END IF;
  IF proposal_title IS NULL OR length(trim(proposal_title)) NOT BETWEEN 3 AND 140 THEN
    RAISE EXCEPTION 'Proposal title must be between 3 and 140 characters' USING ERRCODE = '22023';
  END IF;
  IF proposal_type IS NULL OR proposal_type NOT IN ('EVENT_PROMOTION', 'SPONSORSHIP', 'MEDIA_PARTNERSHIP', 'CO_HOSTING', 'COMMUNITY_PARTNERSHIP') THEN
    RAISE EXCEPTION 'Unsupported collaboration proposal type' USING ERRCODE = '22023';
  END IF;
  IF proposal_message IS NULL OR length(trim(proposal_message)) NOT BETWEEN 10 AND 2000 THEN
    RAISE EXCEPTION 'Proposal message must be between 10 and 2000 characters' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.collaboration_requests r
    WHERE r.promoter_user_id = auth.uid()
      AND r.target_organization_id = target_organization
      AND r.status = 'PENDING'
  ) THEN
    RAISE EXCEPTION 'You already have a pending collaboration request with this organization' USING ERRCODE = '23505';
  END IF;

  INSERT INTO public.collaboration_requests (
    promoter_user_id, promoter_org_id, target_organization_id, target_member_user_id,
    title, proposal_type, message, status
  )
  VALUES (
    auth.uid(),
    CASE WHEN caller.promotion_org_id IS NOT NULL AND public.app_is_org_member(caller.promotion_org_id) THEN caller.promotion_org_id ELSE NULL END,
    target_organization,
    target_member,
    trim(proposal_title),
    proposal_type,
    trim(proposal_message),
    'PENDING'
  )
  RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_collaboration_request(request_id uuid, expected_revision integer)
RETURNS public.collaboration_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.collaboration_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO result FROM public.collaboration_requests WHERE id = request_id FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Collaboration request not found' USING ERRCODE = 'P0002'; END IF;
  IF result.promoter_user_id <> auth.uid() THEN
    RAISE EXCEPTION 'Only the requesting promoter can withdraw this request' USING ERRCODE = '42501';
  END IF;
  IF result.status = 'WITHDRAWN' THEN RETURN result; END IF;
  IF result.revision <> expected_revision THEN RAISE EXCEPTION 'Collaboration request changed' USING ERRCODE = '40001'; END IF;
  IF result.status <> 'PENDING' THEN RAISE EXCEPTION 'Only pending requests can be withdrawn' USING ERRCODE = '23514'; END IF;
  UPDATE public.collaboration_requests
    SET status = 'WITHDRAWN', responded_at = now(), updated_at = now(), revision = revision + 1
    WHERE id = request_id RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.review_collaboration_request(
  request_id uuid,
  decision text,
  notes text DEFAULT '',
  expected_revision integer DEFAULT 1
) RETURNS public.collaboration_requests
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.collaboration_requests;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO result FROM public.collaboration_requests WHERE id = request_id FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Collaboration request not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_permission(result.target_organization_id, 'manage_members_and_roles') THEN
    RAISE EXCEPTION 'Organization leader permission required to review collaboration requests' USING ERRCODE = '42501';
  END IF;
  IF decision IS NULL OR decision NOT IN ('ACCEPTED', 'DECLINED') THEN
    RAISE EXCEPTION 'Invalid collaboration decision' USING ERRCODE = '22023';
  END IF;
  IF notes IS NOT NULL AND length(trim(notes)) > 1000 THEN
    RAISE EXCEPTION 'Review note must be 1000 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF result.status = decision THEN RETURN result; END IF;
  IF result.revision <> expected_revision THEN RAISE EXCEPTION 'Collaboration request changed' USING ERRCODE = '40001'; END IF;
  IF result.status <> 'PENDING' THEN RAISE EXCEPTION 'This collaboration request has already been answered' USING ERRCODE = '23514'; END IF;
  UPDATE public.collaboration_requests
    SET status = decision,
        reviewer_user_id = auth.uid(),
        review_notes = nullif(trim(coalesce(notes, '')), ''),
        responded_at = now(),
        updated_at = now(),
        revision = revision + 1
    WHERE id = request_id RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.promoter_collaboration_requests() RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'proposalType', r.proposal_type,
    'message', r.message,
    'status', r.status,
    'reviewNotes', r.review_notes,
    'revision', r.revision,
    'createdAt', r.created_at,
    'respondedAt', r.responded_at,
    'promoterOrgName', po.name,
    'targetOrganizationId', o.id,
    'targetOrganizationName', o.name,
    'targetOrganizationSlug', o.slug,
    'targetMemberName', CASE WHEN tm.id IS NOT NULL AND tm.is_discoverable THEN tm.full_name ELSE NULL END
  )
  FROM public.collaboration_requests r
  JOIN public.organizations o ON o.id = r.target_organization_id
  LEFT JOIN public.organizations po ON po.id = r.promoter_org_id
  LEFT JOIN public.profiles tm ON tm.id = r.target_member_user_id
  WHERE r.promoter_user_id = auth.uid()
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.organization_collaboration_requests(target_organization uuid) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_has_org_permission(target_organization, 'manage_members_and_roles') THEN
    RAISE EXCEPTION 'Organization leader permission required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', r.id,
    'title', r.title,
    'proposalType', r.proposal_type,
    'message', r.message,
    'status', r.status,
    'reviewNotes', r.review_notes,
    'revision', r.revision,
    'createdAt', r.created_at,
    'respondedAt', r.responded_at,
    'promoterName', coalesce(public.app_visible_member_name(r.promoter_user_id), 'Private promoter'),
    'promoterPersonalVerified', coalesce(pp.is_personal_verified, false),
    'promoterOrgName', CASE WHEN po.id IS NOT NULL AND (po.is_public OR po.verified_status = 'VERIFIED' OR public.app_is_org_member(po.id)) THEN po.name ELSE NULL END,
    'promoterOrgSlug', CASE WHEN po.id IS NOT NULL AND (po.is_public OR po.verified_status = 'VERIFIED' OR public.app_is_org_member(po.id)) THEN po.slug ELSE NULL END,
    'targetMemberName', CASE WHEN tm.id IS NOT NULL THEN coalesce(public.app_visible_member_name(tm.id), 'Organization leader') ELSE NULL END
  )
  FROM public.collaboration_requests r
  JOIN public.profiles pp ON pp.id = r.promoter_user_id
  LEFT JOIN public.organizations po ON po.id = r.promoter_org_id
  LEFT JOIN public.profiles tm ON tm.id = r.target_member_user_id
  WHERE r.target_organization_id = target_organization
  ORDER BY r.created_at DESC, r.id DESC
  LIMIT 50;
END;
$$;

-- =========================================================================
-- 3. Personal identity verification workflow (independent from org verification)
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.personal_verification_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  legal_name TEXT NOT NULL,
  affiliation_label TEXT NOT NULL,
  affiliation_role TEXT NOT NULL,
  evidence_summary TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'PENDING',
  reviewer_notes TEXT,
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (status IN ('PENDING', 'NEEDS_INFO', 'VERIFIED', 'REJECTED'))
);

CREATE TABLE IF NOT EXISTS public.personal_verification_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.personal_verification_applications(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content_base64 TEXT NOT NULL,
  sha256_hex TEXT NOT NULL,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (mime_type IN ('application/pdf', 'image/png', 'image/jpeg', 'image/webp')),
  CHECK (size_bytes BETWEEN 1 AND 2097152)
);

CREATE TABLE IF NOT EXISTS public.personal_verification_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.personal_verification_applications(id) ON DELETE CASCADE,
  reviewer_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  previous_status TEXT NOT NULL,
  status TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS personal_verif_status_idx ON public.personal_verification_applications(status, submitted_at DESC);
CREATE INDEX IF NOT EXISTS personal_verif_docs_app_idx ON public.personal_verification_documents(application_id, uploaded_at DESC);
CREATE INDEX IF NOT EXISTS personal_verif_decisions_app_idx ON public.personal_verification_decisions(application_id, created_at DESC);

ALTER TABLE public.personal_verification_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_verification_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_verification_decisions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS personal_verif_app_read ON public.personal_verification_applications;
CREATE POLICY personal_verif_app_read ON public.personal_verification_applications FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR public.app_is_platform_admin()
);

DROP POLICY IF EXISTS personal_verif_docs_read ON public.personal_verification_documents;
CREATE POLICY personal_verif_docs_read ON public.personal_verification_documents FOR SELECT TO authenticated USING (
  user_id = auth.uid() OR public.app_is_platform_admin()
);

DROP POLICY IF EXISTS personal_verif_decisions_read ON public.personal_verification_decisions;
CREATE POLICY personal_verif_decisions_read ON public.personal_verification_decisions FOR SELECT TO authenticated USING (
  public.app_is_platform_admin()
  OR EXISTS (
    SELECT 1 FROM public.personal_verification_applications a
    WHERE a.id = application_id AND a.user_id = auth.uid()
  )
);

CREATE OR REPLACE FUNCTION public.app_personal_verif_decisions_immutable() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  RAISE EXCEPTION 'Personal verification decision history is append only' USING ERRCODE = '42501';
END;
$$;
DROP TRIGGER IF EXISTS app_personal_verif_decisions_immutable ON public.personal_verification_decisions;
CREATE TRIGGER app_personal_verif_decisions_immutable
  BEFORE UPDATE OR DELETE ON public.personal_verification_decisions
  FOR EACH ROW EXECUTE FUNCTION public.app_personal_verif_decisions_immutable();

CREATE OR REPLACE FUNCTION public.submit_personal_verification(
  legal_name text,
  affiliation_label text,
  affiliation_role text,
  evidence_summary text,
  documents jsonb
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE existing public.personal_verification_applications;
  app_id uuid;
  prev_status text := 'NOT_VERIFIED';
  doc jsonb;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF legal_name IS NULL OR length(trim(legal_name)) NOT BETWEEN 2 AND 120
    OR affiliation_label IS NULL OR length(trim(affiliation_label)) NOT BETWEEN 2 AND 150
    OR affiliation_role IS NULL OR length(trim(affiliation_role)) NOT BETWEEN 2 AND 100
    OR length(coalesce(trim(evidence_summary),'')) > 1500 THEN
    RAISE EXCEPTION 'Provide valid identity and affiliation details' USING ERRCODE = '22023';
  END IF;
  IF documents IS NULL OR jsonb_typeof(documents) <> 'array' OR jsonb_array_length(documents) NOT BETWEEN 1 AND 3 THEN
    RAISE EXCEPTION 'Upload between 1 and 3 private evidence documents' USING ERRCODE = '22023';
  END IF;
  FOR doc IN SELECT * FROM jsonb_array_elements(documents) LOOP
    IF jsonb_typeof(doc) <> 'object'
      OR length(coalesce(doc->>'fileName','')) NOT BETWEEN 1 AND 180
      OR (doc->>'mimeType') NOT IN ('application/pdf','image/png','image/jpeg','image/webp')
      OR (doc->>'sizeBytes') !~ '^[0-9]{1,7}$'
      OR (doc->>'sizeBytes')::integer NOT BETWEEN 1 AND 2097152
      OR length(coalesce(doc->>'contentBase64','')) NOT BETWEEN 4 AND 3000000
      OR (doc->>'sha256Hex') !~ '^[a-f0-9]{64}$' THEN
      RAISE EXCEPTION 'Invalid private verification document metadata or size' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  SELECT * INTO existing FROM public.personal_verification_applications WHERE user_id = auth.uid() FOR UPDATE;
  IF existing.id IS NOT NULL THEN
    IF existing.status = 'VERIFIED' THEN
      RAISE EXCEPTION 'Your personal identity is already verified' USING ERRCODE = '23514';
    END IF;
    IF existing.status = 'PENDING' THEN
      RAISE EXCEPTION 'A personal verification submission is already pending review' USING ERRCODE = '23514';
    END IF;
    prev_status := existing.status;
    UPDATE public.personal_verification_applications
      SET legal_name = trim(submit_personal_verification.legal_name),
          affiliation_label = trim(submit_personal_verification.affiliation_label),
          affiliation_role = trim(submit_personal_verification.affiliation_role),
          evidence_summary = trim(coalesce(submit_personal_verification.evidence_summary, '')),
          status = 'PENDING',
          reviewer_notes = NULL,
          reviewed_by = NULL,
          reviewed_at = NULL,
          submitted_at = now(),
          updated_at = now(),
          revision = revision + 1
      WHERE id = existing.id
      RETURNING id INTO app_id;
    DELETE FROM public.personal_verification_documents WHERE application_id = app_id;
  ELSE
    INSERT INTO public.personal_verification_applications (
      user_id, legal_name, affiliation_label, affiliation_role, evidence_summary, status
    ) VALUES (
      auth.uid(), trim(legal_name), trim(affiliation_label), trim(affiliation_role),
      trim(coalesce(evidence_summary, '')), 'PENDING'
    )
    RETURNING id INTO app_id;
  END IF;

  FOR doc IN SELECT * FROM jsonb_array_elements(documents) LOOP
    INSERT INTO public.personal_verification_documents (
      application_id, user_id, file_name, mime_type, size_bytes, content_base64, sha256_hex
    ) VALUES (
      app_id, auth.uid(), trim(doc->>'fileName'), doc->>'mimeType',
      (doc->>'sizeBytes')::integer, doc->>'contentBase64', doc->>'sha256Hex'
    );
  END LOOP;

  INSERT INTO public.personal_verification_decisions (
    application_id, reviewer_id, previous_status, status, notes
  ) VALUES (
    app_id, NULL, prev_status, 'PENDING', 'Applicant submitted private identity and affiliation evidence.'
  );

  RETURN public.own_personal_verification();
END;
$$;

CREATE OR REPLACE FUNCTION public.own_personal_verification() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE app public.personal_verification_applications;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO app FROM public.personal_verification_applications WHERE user_id = auth.uid();
  IF app.id IS NULL THEN
    RETURN jsonb_build_object(
      'application', null,
      'isPersonalVerified', coalesce((SELECT p.is_personal_verified FROM public.profiles p WHERE p.id = auth.uid()), false),
      'documents', '[]'::jsonb,
      'history', '[]'::jsonb
    );
  END IF;
  RETURN jsonb_build_object(
    'isPersonalVerified', coalesce((SELECT p.is_personal_verified FROM public.profiles p WHERE p.id = auth.uid()), false),
    'application', jsonb_build_object(
      'id', app.id,
      'legalName', app.legal_name,
      'affiliationLabel', app.affiliation_label,
      'affiliationRole', app.affiliation_role,
      'evidenceSummary', app.evidence_summary,
      'status', app.status,
      'reviewerNotes', app.reviewer_notes,
      'submittedAt', app.submitted_at,
      'reviewedAt', app.reviewed_at,
      'revision', app.revision
    ),
    'documents', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'fileName', d.file_name,
        'mimeType', d.mime_type,
        'sizeBytes', d.size_bytes,
        'uploadedAt', d.uploaded_at
      ) ORDER BY d.uploaded_at DESC)
      FROM public.personal_verification_documents d WHERE d.application_id = app.id
    ), '[]'::jsonb),
    'history', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', h.id,
        'previousStatus', h.previous_status,
        'status', h.status,
        'notes', h.notes,
        'createdAt', h.created_at,
        'reviewerLabel', CASE WHEN h.reviewer_id IS NULL THEN 'Applicant submission' ELSE 'Platform administrator' END
      ) ORDER BY h.created_at DESC, h.id DESC)
      FROM public.personal_verification_decisions h WHERE h.application_id = app.id
    ), '[]'::jsonb)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_personal_verification_queue(status_filter text DEFAULT 'ALL') RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;
  IF status_filter IS NULL OR status_filter NOT IN ('ALL', 'PENDING', 'NEEDS_INFO', 'VERIFIED', 'REJECTED') THEN
    RAISE EXCEPTION 'Invalid verification queue filter' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', a.id,
    'userId', a.user_id,
    'accountName', p.full_name,
    'accountHandle', p.handle,
    'legalName', a.legal_name,
    'affiliationLabel', a.affiliation_label,
    'affiliationRole', a.affiliation_role,
    'evidenceSummary', a.evidence_summary,
    'status', a.status,
    'reviewerNotes', a.reviewer_notes,
    'submittedAt', a.submitted_at,
    'reviewedAt', a.reviewed_at,
    'revision', a.revision,
    'documents', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', d.id,
        'fileName', d.file_name,
        'mimeType', d.mime_type,
        'sizeBytes', d.size_bytes,
        'uploadedAt', d.uploaded_at
      ) ORDER BY d.uploaded_at DESC)
      FROM public.personal_verification_documents d WHERE d.application_id = a.id
    ), '[]'::jsonb),
    'history', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', h.id,
        'previousStatus', h.previous_status,
        'status', h.status,
        'notes', h.notes,
        'createdAt', h.created_at,
        'reviewerLabel', CASE WHEN h.reviewer_id IS NULL THEN 'Applicant submission' ELSE coalesce(rp.full_name, 'Platform administrator') END
      ) ORDER BY h.created_at DESC, h.id DESC)
      FROM public.personal_verification_decisions h
      LEFT JOIN public.profiles rp ON rp.id = h.reviewer_id
      WHERE h.application_id = a.id
    ), '[]'::jsonb)
  )
  FROM public.personal_verification_applications a
  JOIN public.profiles p ON p.id = a.user_id
  WHERE status_filter = 'ALL' OR a.status = status_filter
  ORDER BY CASE a.status WHEN 'PENDING' THEN 1 WHEN 'NEEDS_INFO' THEN 2 ELSE 3 END, a.submitted_at ASC
  LIMIT 50;
END;
$$;

CREATE OR REPLACE FUNCTION public.personal_verification_document(document_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE doc public.personal_verification_documents;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO doc FROM public.personal_verification_documents WHERE id = document_id;
  IF doc.id IS NULL THEN RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002'; END IF;
  IF doc.user_id <> auth.uid() AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Only the applicant or an assigned platform administrator can view this evidence' USING ERRCODE = '42501';
  END IF;
  RETURN jsonb_build_object(
    'id', doc.id,
    'fileName', doc.file_name,
    'mimeType', doc.mime_type,
    'sizeBytes', doc.size_bytes,
    'contentBase64', doc.content_base64
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.review_personal_verification(
  application_id uuid,
  decision text,
  notes text,
  expected_revision integer DEFAULT 1
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE app public.personal_verification_applications;
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;
  IF decision IS NULL OR decision NOT IN ('VERIFIED', 'NEEDS_INFO', 'REJECTED')
    OR notes IS NULL OR length(trim(notes)) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'Provide a valid decision and review note' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO app FROM public.personal_verification_applications WHERE id = application_id FOR UPDATE;
  IF app.id IS NULL THEN RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002'; END IF;
  IF app.status = decision AND app.reviewer_notes = trim(notes) THEN
    RETURN jsonb_build_object('id', app.id, 'status', app.status, 'reviewedAt', app.reviewed_at, 'revision', app.revision);
  END IF;
  IF app.revision <> expected_revision THEN
    RAISE EXCEPTION 'Application changed since opened' USING ERRCODE = '40001';
  END IF;
  IF app.status NOT IN ('PENDING', 'NEEDS_INFO') THEN
    RAISE EXCEPTION 'This application has already been finalized' USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.personal_verification_decisions (
    application_id, reviewer_id, previous_status, status, notes
  ) VALUES (
    app.id, auth.uid(), app.status, decision, trim(notes)
  );

  UPDATE public.personal_verification_applications
    SET status = decision,
        reviewer_notes = trim(notes),
        reviewed_by = auth.uid(),
        reviewed_at = now(),
        updated_at = now(),
        revision = revision + 1
    WHERE id = app.id
    RETURNING * INTO app;

  UPDATE public.profiles
    SET is_personal_verified = (decision = 'VERIFIED'),
        personal_verified_at = CASE WHEN decision = 'VERIFIED' THEN now() ELSE NULL END
    WHERE id = app.user_id;

  RETURN jsonb_build_object('id', app.id, 'status', app.status, 'reviewedAt', app.reviewed_at, 'revision', app.revision);
END;
$$;

-- Update public profile projection to include personal verification and
-- promotion organization tag without leaking private fields or documents.
CREATE OR REPLACE FUNCTION public.visible_profile(profile_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', p.id,
    'fullName', p.full_name,
    'handle', p.handle,
    'headline', p.role_title,
    'bio', coalesce(p.bio,''),
    'avatarUrl', p.avatar_url,
    'coverPhotoUrl', p.cover_photo_url,
    'isInstitutionVerified', coalesce(p.is_institution_verified,false),
    'isPersonalVerified', coalesce(p.is_personal_verified,false),
    'isPromoter', coalesce(p.is_promoter,false),
    'promotionOrganization', CASE
      WHEN p.is_promoter AND po.id IS NOT NULL
        AND (po.is_public OR po.verified_status = 'VERIFIED' OR public.app_is_org_member(po.id))
        AND EXISTS (
          SELECT 1 FROM public.org_memberships m
          WHERE m.organization_id = po.id AND m.user_id = p.id AND m.status = 'ACTIVE'
        )
      THEN jsonb_build_object('id', po.id, 'name', po.name, 'slug', po.slug)
      ELSE NULL
    END,
    'institutionAffiliation', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'institutionAffiliation','PUBLIC')) THEN p.institution_affiliation END,
    'academicYear', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'academicYear','PUBLIC')) THEN p.academic_year END,
    'email', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'email','PRIVATE')) THEN p.email END,
    'skills', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'skills','PUBLIC')) THEN coalesce(p.skills,'{}'::text[]) ELSE '{}'::text[] END,
    'eventPreferences', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'eventPreferences','PUBLIC')) THEN coalesce(p.event_preferences,'{}'::text[]) ELSE '{}'::text[] END,
    'socialLinks', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'socialLinks','PUBLIC')) THEN coalesce(p.social_links,'{}'::jsonb) ELSE '{}'::jsonb END,
    'canEdit', coalesce(p.id=auth.uid(),false),
    'isPublic', p.is_discoverable
  )
  FROM public.profiles p
  LEFT JOIN public.organizations po ON po.id = p.promotion_org_id
  WHERE p.id = profile_key AND (p.is_discoverable OR p.id = auth.uid() OR public.app_are_connected(p.id));
$$;

-- Tighten privileges on new tables & functions
REVOKE ALL ON TABLE
  public.org_role_permissions,
  public.collaboration_requests,
  public.personal_verification_applications,
  public.personal_verification_documents,
  public.personal_verification_decisions
FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE
  public.org_role_permissions,
  public.collaboration_requests,
  public.personal_verification_applications,
  public.personal_verification_documents,
  public.personal_verification_decisions
TO authenticated;

REVOKE ALL ON FUNCTION
  public.app_role_default_permission(text,text),
  public.app_has_org_permission(uuid,text),
  public.app_org_permissions_for_viewer(uuid),
  public.app_seed_org_role_permissions(uuid),
  public.app_personal_verif_decisions_immutable(),
  public.organization_role_permissions(uuid),
  public.set_org_role_permission(uuid,text,boolean,boolean,boolean,boolean),
  public.set_promoter_status(boolean),
  public.create_promotion_organization(text,text,text),
  public.set_active_promotion_organization(uuid),
  public.discoverable_promotion_organizations(text,integer),
  public.discoverable_collaboration_targets(text,text,integer),
  public.send_collaboration_request(uuid,uuid,text,text,text),
  public.withdraw_collaboration_request(uuid,integer),
  public.review_collaboration_request(uuid,text,text,integer),
  public.promoter_collaboration_requests(),
  public.organization_collaboration_requests(uuid),
  public.submit_personal_verification(text,text,text,text,jsonb),
  public.own_personal_verification(),
  public.platform_personal_verification_queue(text),
  public.personal_verification_document(uuid),
  public.review_personal_verification(uuid,text,text,integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.organization_role_permissions(uuid),
  public.set_org_role_permission(uuid,text,boolean,boolean,boolean,boolean),
  public.set_promoter_status(boolean),
  public.create_promotion_organization(text,text,text),
  public.set_active_promotion_organization(uuid),
  public.discoverable_collaboration_targets(text,text,integer),
  public.send_collaboration_request(uuid,uuid,text,text,text),
  public.withdraw_collaboration_request(uuid,integer),
  public.review_collaboration_request(uuid,text,text,integer),
  public.promoter_collaboration_requests(),
  public.organization_collaboration_requests(uuid),
  public.submit_personal_verification(text,text,text,text,jsonb),
  public.own_personal_verification(),
  public.platform_personal_verification_queue(text),
  public.personal_verification_document(uuid),
  public.review_personal_verification(uuid,text,text,integer)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.app_role_default_permission(text,text),
  public.app_has_org_permission(uuid,text),
  public.app_org_permissions_for_viewer(uuid),
  public.discoverable_promotion_organizations(text,integer)
TO anon, authenticated;

-- === supabase/migrations/20261225_000019_tags_interests_discovery.sql ===
-- Migration 000019: Unified Tag Ecosystem, Event Bookmarks, Discovery Preferences & Tag Hub
-- Preserves existing strict RPC contracts (save_profile_settings, save_event_details, visible_events)
-- while adding canonical normalized tags, related tag graphs, bookmarks, and discovery preferences.

ALTER TABLE public.tag_definitions
  ADD COLUMN IF NOT EXISTS created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS public.tag_aliases (
  alias_slug TEXT PRIMARY KEY,
  canonical_slug TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (alias_slug <> canonical_slug)
);

CREATE TABLE IF NOT EXISTS public.tag_relations (
  tag_slug TEXT NOT NULL,
  related_slug TEXT NOT NULL,
  weight NUMERIC(4,2) NOT NULL DEFAULT 1.0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (tag_slug, related_slug),
  CHECK (tag_slug <> related_slug)
);

CREATE INDEX IF NOT EXISTS entity_tags_entity_idx ON public.entity_tags (entity_type, entity_id);
CREATE INDEX IF NOT EXISTS tag_definitions_usage_idx ON public.tag_definitions (usage_count DESC, slug ASC);

CREATE TABLE IF NOT EXISTS public.event_bookmarks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id UUID NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (event_id, user_id)
);

CREATE INDEX IF NOT EXISTS event_bookmarks_user_idx ON public.event_bookmarks (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.user_discovery_preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_location TEXT NOT NULL DEFAULT '',
  interest_priorities JSONB NOT NULL DEFAULT '{}'::jsonb,
  notify_followed_tags BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.tag_aliases ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tag_relations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_discovery_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read tag aliases" ON public.tag_aliases;
CREATE POLICY "Public can read tag aliases" ON public.tag_aliases FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public can read tag relations" ON public.tag_relations;
CREATE POLICY "Public can read tag relations" ON public.tag_relations FOR SELECT USING (true);

DROP POLICY IF EXISTS event_bookmarks_select ON public.event_bookmarks;
CREATE POLICY event_bookmarks_select ON public.event_bookmarks FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS event_bookmarks_insert ON public.event_bookmarks;
CREATE POLICY event_bookmarks_insert ON public.event_bookmarks FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS event_bookmarks_delete ON public.event_bookmarks;
CREATE POLICY event_bookmarks_delete ON public.event_bookmarks FOR DELETE TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS user_discovery_prefs_select ON public.user_discovery_preferences;
CREATE POLICY user_discovery_prefs_select ON public.user_discovery_preferences FOR SELECT TO authenticated
  USING (user_id = auth.uid());

DROP POLICY IF EXISTS user_discovery_prefs_insert ON public.user_discovery_preferences;
CREATE POLICY user_discovery_prefs_insert ON public.user_discovery_preferences FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());

DROP POLICY IF EXISTS user_discovery_prefs_update ON public.user_discovery_preferences;
CREATE POLICY user_discovery_prefs_update ON public.user_discovery_preferences FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

REVOKE ALL ON TABLE public.event_bookmarks, public.user_discovery_preferences FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT, DELETE ON TABLE public.event_bookmarks TO authenticated;
GRANT SELECT, INSERT, UPDATE ON TABLE public.user_discovery_preferences TO authenticated;

-- Canonical tag normalization & alias resolution
CREATE OR REPLACE FUNCTION public.app_normalize_tag_slug(raw text) RETURNS text
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE cleaned text; aliased text;
BEGIN
  IF raw IS NULL THEN RETURN ''; END IF;
  cleaned := left(trim(both '-' FROM regexp_replace(lower(regexp_replace(btrim(raw), '^#+', '')), '[^a-z0-9]+', '-', 'g')), 64);
  IF cleaned = '' THEN RETURN ''; END IF;
  SELECT canonical_slug INTO aliased FROM public.tag_aliases WHERE alias_slug = cleaned LIMIT 1;
  RETURN coalesce(aliased, cleaned);
END;
$$;

CREATE OR REPLACE FUNCTION public.app_format_tag_display(raw text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT left(regexp_replace(regexp_replace(btrim(coalesce(raw, '')), '^#+', ''), '\s+', ' ', 'g'), 60);
$$;

CREATE OR REPLACE FUNCTION public.app_recompute_tag_usage(target_slug text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE norm text; tid uuid; total_count integer;
BEGIN
  norm := public.app_normalize_tag_slug(target_slug);
  IF norm = '' THEN RETURN; END IF;
  SELECT id INTO tid FROM public.tag_definitions WHERE slug = norm;
  IF tid IS NULL THEN RETURN; END IF;
  SELECT count(*)::integer INTO total_count FROM public.entity_tags WHERE tag_id = tid;
  UPDATE public.tag_definitions SET usage_count = coalesce(total_count, 0) WHERE id = tid;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_upsert_canonical_tags(raw_tags text[], category_hint text DEFAULT NULL) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  item text;
  norm text;
  display_text text;
  result text[] := '{}'::text[];
BEGIN
  IF raw_tags IS NULL THEN RETURN result; END IF;
  FOREACH item IN ARRAY raw_tags LOOP
    EXIT WHEN cardinality(result) >= 12;
    norm := public.app_normalize_tag_slug(item);
    IF norm <> '' AND NOT (norm = ANY(result)) THEN
      display_text := public.app_format_tag_display(item);
      IF display_text = '' THEN display_text := norm; END IF;
      IF display_text = lower(display_text) THEN display_text := initcap(replace(norm, '-', ' ')); END IF;
      INSERT INTO public.tag_definitions (name, slug, category_domain, created_by)
      VALUES (display_text, norm, nullif(btrim(coalesce(category_hint, '')), ''), auth.uid())
      ON CONFLICT (slug) DO NOTHING;
      result := array_append(result, norm);
    END IF;
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_or_find_tag(tag_name text, category_domain text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE norm text; display_text text; row_rec public.tag_definitions; was_created boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  display_text := public.app_format_tag_display(tag_name);
  norm := public.app_normalize_tag_slug(display_text);
  IF length(display_text) < 2 OR norm = '' THEN
    RAISE EXCEPTION 'Enter a tag name with at least 2 alphanumeric characters' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO row_rec FROM public.tag_definitions WHERE slug = norm LIMIT 1;
  IF row_rec.id IS NULL THEN
    IF display_text = lower(display_text) THEN display_text := initcap(replace(norm, '-', ' ')); END IF;
    INSERT INTO public.tag_definitions (name, slug, category_domain, created_by)
    VALUES (display_text, norm, nullif(btrim(coalesce(category_domain, '')), ''), auth.uid())
    ON CONFLICT (slug) DO NOTHING
    RETURNING * INTO row_rec;
    IF row_rec.id IS NOT NULL THEN
      was_created := true;
    ELSE
      SELECT * INTO row_rec FROM public.tag_definitions WHERE slug = norm LIMIT 1;
    END IF;
  END IF;
  RETURN jsonb_build_object(
    'id', row_rec.id,
    'slug', row_rec.slug,
    'name', row_rec.name,
    'categoryDomain', row_rec.category_domain,
    'usageCount', coalesce(row_rec.usage_count, 0),
    'created', was_created
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_event_tags(target_event uuid, raw_tags text[]) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  canonical text[];
  old_slugs text[];
  slug_item text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts') THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  IF coalesce(array_ndims(raw_tags), 1) > 1 OR cardinality(raw_tags) > 20 THEN
    RAISE EXCEPTION 'Choose up to 12 tags in a flat list' USING ERRCODE = '22023';
  END IF;

  SELECT coalesce(array_agg(td.slug), '{}'::text[]) INTO old_slugs
  FROM public.entity_tags et
  JOIN public.tag_definitions td ON td.id = et.tag_id
  WHERE et.entity_type = 'EVENT' AND et.entity_id = target_event;

  canonical := public.app_upsert_canonical_tags(raw_tags, occasion.category);

  DELETE FROM public.entity_tags
  WHERE entity_type = 'EVENT' AND entity_id = target_event;

  INSERT INTO public.entity_tags (tag_id, entity_id, entity_type)
  SELECT td.id, target_event, 'EVENT'
  FROM public.tag_definitions td
  WHERE td.slug = ANY(canonical)
  ON CONFLICT (tag_id, entity_id, entity_type) DO NOTHING;

  FOREACH slug_item IN ARRAY (coalesce(old_slugs, '{}'::text[]) || coalesce(canonical, '{}'::text[])) LOOP
    PERFORM public.app_recompute_tag_usage(slug_item);
  END LOOP;

  RETURN (
    SELECT jsonb_build_object(
      'eventId', target_event,
      'tags', coalesce(array_agg(td.slug ORDER BY td.name), '{}'::text[]),
      'tagDetails', coalesce(jsonb_agg(jsonb_build_object('slug', td.slug, 'name', td.name) ORDER BY td.name), '[]'::jsonb)
    )
    FROM public.entity_tags et
    JOIN public.tag_definitions td ON td.id = et.tag_id
    WHERE et.entity_type = 'EVENT' AND et.entity_id = target_event
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.set_organization_tags(target_org uuid, raw_tags text[]) RETURNS text[]
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org_rec public.organizations;
  canonical text[];
  old_slugs text[];
  slug_item text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO org_rec FROM public.organizations WHERE id = target_org;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_permission(target_org, 'edit_organization') THEN
    RAISE EXCEPTION 'Edit organization permission required' USING ERRCODE = '42501';
  END IF;

  SELECT coalesce(array_agg(td.slug), '{}'::text[]) INTO old_slugs
  FROM public.entity_tags et
  JOIN public.tag_definitions td ON td.id = et.tag_id
  WHERE et.entity_type = 'ORGANIZATION' AND et.entity_id = target_org;

  canonical := public.app_upsert_canonical_tags(raw_tags, org_rec.category);

  DELETE FROM public.entity_tags
  WHERE entity_type = 'ORGANIZATION' AND entity_id = target_org;

  INSERT INTO public.entity_tags (tag_id, entity_id, entity_type)
  SELECT td.id, target_org, 'ORGANIZATION'
  FROM public.tag_definitions td
  WHERE td.slug = ANY(canonical)
  ON CONFLICT (tag_id, entity_id, entity_type) DO NOTHING;

  FOREACH slug_item IN ARRAY (coalesce(old_slugs, '{}'::text[]) || coalesce(canonical, '{}'::text[])) LOOP
    PERFORM public.app_recompute_tag_usage(slug_item);
  END LOOP;

  RETURN canonical;
END;
$$;

-- Sync posts.tags cleanly into unified tag_definitions + entity_tags
CREATE OR REPLACE FUNCTION public.app_sync_post_entity_tags() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE canonical text[]; affected_slugs text[] := '{}'::text[]; slug_item text;
BEGIN
  IF TG_OP = 'DELETE' THEN
    SELECT coalesce(array_agg(td.slug), '{}'::text[]) INTO affected_slugs
    FROM public.entity_tags et JOIN public.tag_definitions td ON td.id = et.tag_id
    WHERE et.entity_type = 'POST' AND et.entity_id = OLD.id;
    DELETE FROM public.entity_tags WHERE entity_type = 'POST' AND entity_id = OLD.id;
    FOREACH slug_item IN ARRAY affected_slugs LOOP PERFORM public.app_recompute_tag_usage(slug_item); END LOOP;
    RETURN OLD;
  END IF;

  SELECT coalesce(array_agg(td.slug), '{}'::text[]) INTO affected_slugs
  FROM public.entity_tags et JOIN public.tag_definitions td ON td.id = et.tag_id
  WHERE et.entity_type = 'POST' AND et.entity_id = NEW.id;

  DELETE FROM public.entity_tags WHERE entity_type = 'POST' AND entity_id = NEW.id;
  IF NEW.deleted_at IS NULL THEN
    canonical := public.app_upsert_canonical_tags(coalesce(NEW.tags, '{}'::text[]), NULL);
    INSERT INTO public.entity_tags (tag_id, entity_id, entity_type)
    SELECT td.id, NEW.id, 'POST'
    FROM public.tag_definitions td
    WHERE td.slug = ANY(canonical)
    ON CONFLICT (tag_id, entity_id, entity_type) DO NOTHING;
  ELSE
    canonical := '{}'::text[];
  END IF;

  FOREACH slug_item IN ARRAY (coalesce(affected_slugs, '{}'::text[]) || coalesce(canonical, '{}'::text[])) LOOP
    PERFORM public.app_recompute_tag_usage(slug_item);
  END LOOP;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS app_sync_post_entity_tags ON public.posts;
CREATE TRIGGER app_sync_post_entity_tags
  AFTER INSERT OR UPDATE OF tags, deleted_at OR DELETE ON public.posts
  FOR EACH ROW EXECUTE FUNCTION public.app_sync_post_entity_tags();

-- Bookmark an event
CREATE OR REPLACE FUNCTION public.toggle_event_bookmark(target_event uuid, make_saved boolean DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE is_saved boolean; desired boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.events e
    JOIN public.organizations o ON o.id = e.organization_id
    WHERE e.id = target_event
      AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
  ) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT EXISTS (SELECT 1 FROM public.event_bookmarks WHERE event_id = target_event AND user_id = auth.uid()) INTO is_saved;
  desired := coalesce(make_saved, NOT is_saved);
  IF desired THEN
    INSERT INTO public.event_bookmarks (event_id, user_id) VALUES (target_event, auth.uid())
    ON CONFLICT (event_id, user_id) DO NOTHING;
  ELSE
    DELETE FROM public.event_bookmarks WHERE event_id = target_event AND user_id = auth.uid();
  END IF;
  RETURN jsonb_build_object('eventId', target_event, 'saved', desired);
END;
$$;

-- Discovery preferences (location, primary/secondary interest priority, notification toggle)
CREATE OR REPLACE FUNCTION public.save_discovery_preferences(
  location_text text DEFAULT '',
  priorities jsonb DEFAULT '{}'::jsonb,
  notify_tags boolean DEFAULT true
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  clean_loc text;
  entry record;
  clean_priorities jsonb := '{}'::jsonb;
  norm_key text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  clean_loc := btrim(coalesce(location_text, ''));
  IF length(clean_loc) > 120 THEN
    RAISE EXCEPTION 'Preferred location must be 120 characters or fewer' USING ERRCODE = '22023';
  END IF;
  IF priorities IS NULL OR jsonb_typeof(priorities) <> 'object' OR octet_length(priorities::text) > 8192 THEN
    RAISE EXCEPTION 'Invalid interest priority map' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(priorities)) > 40 THEN
    RAISE EXCEPTION 'Too many interest priorities' USING ERRCODE = '22023';
  END IF;
  FOR entry IN SELECT key, value FROM jsonb_each(priorities) LOOP
    norm_key := public.app_normalize_tag_slug(entry.key);
    IF norm_key = '' OR jsonb_typeof(entry.value) <> 'string' OR (entry.value #>> '{}') NOT IN ('PRIMARY', 'SECONDARY') THEN
      RAISE EXCEPTION 'Invalid interest priority value' USING ERRCODE = '22023';
    END IF;
    clean_priorities := clean_priorities || jsonb_build_object(norm_key, entry.value #>> '{}');
  END LOOP;

  INSERT INTO public.user_discovery_preferences (user_id, preferred_location, interest_priorities, notify_followed_tags, updated_at)
  VALUES (auth.uid(), clean_loc, clean_priorities, coalesce(notify_tags, true), now())
  ON CONFLICT (user_id) DO UPDATE SET
    preferred_location = EXCLUDED.preferred_location,
    interest_priorities = EXCLUDED.interest_priorities,
    notify_followed_tags = EXCLUDED.notify_followed_tags,
    updated_at = now();

  RETURN jsonb_build_object(
    'preferredLocation', clean_loc,
    'interestPriorities', clean_priorities,
    'notifyFollowedTags', coalesce(notify_tags, true)
  );
END;
$$;

-- Batch enrich visible events with canonical tags and viewer bookmark state
CREATE OR REPLACE FUNCTION public.event_discovery_meta(event_ids uuid[]) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF event_ids IS NULL OR cardinality(event_ids) > 50 OR array_ndims(event_ids) > 1 THEN
    RAISE EXCEPTION 'Invalid event discovery batch' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', e.id,
    'tags', coalesce((
      SELECT array_agg(td.slug ORDER BY td.name)
      FROM public.entity_tags et
      JOIN public.tag_definitions td ON td.id = et.tag_id
      WHERE et.entity_type = 'EVENT' AND et.entity_id = e.id
    ), '{}'::text[]),
    'tagDetails', coalesce((
      SELECT jsonb_agg(jsonb_build_object('slug', td.slug, 'name', td.name) ORDER BY td.name)
      FROM public.entity_tags et
      JOIN public.tag_definitions td ON td.id = et.tag_id
      WHERE et.entity_type = 'EVENT' AND et.entity_id = e.id
    ), '[]'::jsonb),
    'bookmarked', CASE WHEN auth.uid() IS NULL THEN false ELSE EXISTS (
      SELECT 1 FROM public.event_bookmarks b WHERE b.event_id = e.id AND b.user_id = auth.uid()
    ) END,
    'bookmarkCount', (SELECT count(*)::integer FROM public.event_bookmarks b WHERE b.event_id = e.id)
  )
  FROM public.events e
  JOIN public.organizations o ON o.id = e.organization_id
  WHERE e.id = ANY(event_ids)
    AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id));
END;
$$;

-- Real activity search & trending tags (counts only public visible activity)
CREATE OR REPLACE FUNCTION public.search_tags(query_text text DEFAULT '', page_size integer DEFAULT 24) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE clean_q text; lim integer;
BEGIN
  clean_q := left(btrim(coalesce(query_text, '')), 60);
  lim := least(greatest(coalesce(page_size, 24), 1), 60);
  RETURN QUERY
  WITH public_counts AS (
    SELECT td.id, td.slug, td.name, td.category_domain, td.description,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.events e ON e.id = et.entity_id
        JOIN public.organizations o ON o.id = e.organization_id
        WHERE et.tag_id = td.id AND et.entity_type = 'EVENT'
          AND e.cancelled_at IS NULL AND (o.is_public OR o.verified_status = 'VERIFIED')) AS event_count,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.organizations o ON o.id = et.entity_id
        WHERE et.tag_id = td.id AND et.entity_type = 'ORGANIZATION'
          AND (o.is_public OR o.verified_status = 'VERIFIED')) AS org_count,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.posts p ON p.id = et.entity_id
        WHERE et.tag_id = td.id AND et.entity_type = 'POST'
          AND p.deleted_at IS NULL AND p.audience = 'CAMPUS') AS post_count
    FROM public.tag_definitions td
    WHERE clean_q = ''
      OR td.name ILIKE '%' || clean_q || '%'
      OR td.slug ILIKE '%' || public.app_normalize_tag_slug(clean_q) || '%'
      OR coalesce(td.category_domain, '') ILIKE '%' || clean_q || '%'
  )
  SELECT jsonb_build_object(
    'id', pc.id,
    'slug', pc.slug,
    'name', pc.name,
    'categoryDomain', pc.category_domain,
    'description', pc.description,
    'eventCount', pc.event_count,
    'orgCount', pc.org_count,
    'postCount', pc.post_count,
    'activityScore', pc.event_count * 3 + pc.org_count * 2 + pc.post_count
  )
  FROM public_counts pc
  ORDER BY (pc.event_count * 3 + pc.org_count * 2 + pc.post_count) DESC, pc.name ASC
  LIMIT lim;
END;
$$;

CREATE OR REPLACE FUNCTION public.trending_tags(page_size integer DEFAULT 12) RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  WITH public_counts AS (
    SELECT td.id, td.slug, td.name, td.category_domain, td.description,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.events e ON e.id = et.entity_id
        JOIN public.organizations o ON o.id = e.organization_id
        WHERE et.tag_id = td.id AND et.entity_type = 'EVENT'
          AND e.cancelled_at IS NULL AND (o.is_public OR o.verified_status = 'VERIFIED')) AS event_count,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.organizations o ON o.id = et.entity_id
        WHERE et.tag_id = td.id AND et.entity_type = 'ORGANIZATION'
          AND (o.is_public OR o.verified_status = 'VERIFIED')) AS org_count,
      (SELECT count(*)::integer FROM public.entity_tags et
        JOIN public.posts p ON p.id = et.entity_id
        WHERE et.tag_id = td.id AND et.entity_type = 'POST'
          AND p.deleted_at IS NULL AND p.audience = 'CAMPUS') AS post_count,
      (SELECT count(*)::integer FROM public.events e
        JOIN public.organizations o ON o.id = e.organization_id
        WHERE e.cancelled_at IS NULL AND (o.is_public OR o.verified_status = 'VERIFIED')
          AND public.app_normalize_tag_slug(e.category) = td.slug) AS category_event_count
    FROM public.tag_definitions td
  )
  SELECT jsonb_build_object(
    'id', pc.id,
    'slug', pc.slug,
    'name', pc.name,
    'categoryDomain', pc.category_domain,
    'description', pc.description,
    'eventCount', greatest(pc.event_count, pc.category_event_count),
    'orgCount', pc.org_count,
    'postCount', pc.post_count,
    'activityScore', greatest(pc.event_count, pc.category_event_count) * 3 + pc.org_count * 2 + pc.post_count
  )
  FROM public_counts pc
  WHERE greatest(pc.event_count, pc.category_event_count) > 0 OR pc.org_count > 0 OR pc.post_count > 0
  ORDER BY (greatest(pc.event_count, pc.category_event_count) * 3 + pc.org_count * 2 + pc.post_count) DESC, pc.name ASC
  LIMIT least(greatest(coalesce(page_size, 12), 1), 30);
$$;

-- Tag Hub Discovery: returns events (prioritized), organizations, posts, related tags
CREATE OR REPLACE FUNCTION public.discover_tag_hub(tag_slug text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  norm text;
  tag_rec public.tag_definitions;
  events_json jsonb;
  orgs_json jsonb;
  posts_json jsonb;
  related_json jsonb;
BEGIN
  norm := public.app_normalize_tag_slug(tag_slug);
  IF norm = '' THEN RAISE EXCEPTION 'Invalid tag slug' USING ERRCODE = '22023'; END IF;
  SELECT * INTO tag_rec FROM public.tag_definitions WHERE slug = norm LIMIT 1;

  WITH matched_events AS (
    SELECT e.id, e.organization_id, o.name AS organization_name, o.slug AS organization_slug,
      (o.verified_status = 'VERIFIED') AS organizer_verified,
      (o.is_public OR o.verified_status = 'VERIFIED') AS is_public,
      e.title, e.slug, e.poster_url, e.category, left(e.description, 300) AS description,
      e.event_date, e.event_time, e.location, coalesce(e.is_online, false) AS is_online,
      e.registration_deadline, e.fee, e.max_participants,
      (SELECT count(*) FROM public.event_registrations r WHERE r.event_id = e.id AND r.status NOT IN ('WITHDRAWN','CANCELLED')) AS registered_count,
      e.registration_roles,
      (SELECT r.role FROM public.event_registrations r WHERE r.event_id = e.id AND r.user_id = auth.uid()) AS viewer_role,
      (SELECT r.status FROM public.event_registrations r WHERE r.event_id = e.id AND r.user_id = auth.uid()) AS viewer_status,
      public.app_has_org_permission(e.organization_id, 'publish_events_and_posts') AS can_manage,
      CASE WHEN EXISTS (SELECT 1 FROM public.event_journals j WHERE j.id = e.journal_id AND j.event_id = e.id AND j.organization_id = e.organization_id AND j.status = 'PUBLISHED') THEN e.journal_id ELSE NULL END AS journal_id,
      e.cancelled_at
    FROM public.events e
    JOIN public.organizations o ON o.id = e.organization_id
    WHERE (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
      AND e.cancelled_at IS NULL
      AND (
        EXISTS (
          SELECT 1 FROM public.entity_tags et
          JOIN public.tag_definitions td ON td.id = et.tag_id
          WHERE et.entity_type = 'EVENT' AND et.entity_id = e.id AND td.slug = norm
        )
        OR public.app_normalize_tag_slug(e.category) = norm
      )
    ORDER BY (e.event_date >= (now() AT TIME ZONE 'Asia/Jakarta')::date) DESC, e.event_date ASC, e.id ASC
    LIMIT 24
  )
  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', me.id,
    'organizationId', me.organization_id,
    'organizationName', me.organization_name,
    'organizationSlug', me.organization_slug,
    'organizerVerified', me.organizer_verified,
    'isPublic', me.is_public,
    'title', me.title,
    'slug', me.slug,
    'posterUrl', me.poster_url,
    'category', me.category,
    'description', me.description,
    'eventDate', me.event_date,
    'eventTime', me.event_time,
    'location', me.location,
    'isOnline', me.is_online,
    'registrationDeadline', me.registration_deadline,
    'fee', me.fee,
    'maxParticipants', me.max_participants,
    'registeredCount', me.registered_count,
    'registrationRoles', me.registration_roles,
    'viewerRole', me.viewer_role,
    'viewerStatus', me.viewer_status,
    'canManage', me.can_manage,
    'journalId', me.journal_id,
    'tags', coalesce((
      SELECT array_agg(td.slug ORDER BY td.name)
      FROM public.entity_tags et JOIN public.tag_definitions td ON td.id = et.tag_id
      WHERE et.entity_type = 'EVENT' AND et.entity_id = me.id
    ), '{}'::text[]),
    'bookmarked', CASE WHEN auth.uid() IS NULL THEN false ELSE EXISTS (
      SELECT 1 FROM public.event_bookmarks b WHERE b.event_id = me.id AND b.user_id = auth.uid()
    ) END
  ) ORDER BY (me.event_date >= (now() AT TIME ZONE 'Asia/Jakarta')::date) DESC, me.event_date ASC, me.id ASC), '[]'::jsonb) INTO events_json FROM matched_events me;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'id', o.id,
    'name', o.name,
    'slug', o.slug,
    'logoUrl', o.logo_url,
    'category', o.category,
    'description', coalesce(o.mission, o.description, ''),
    'verifiedStatus', o.verified_status,
    'isRecruiting', coalesce(o.open_recruitment, false),
    'memberCount', (SELECT count(*)::integer FROM public.org_memberships m WHERE m.organization_id = o.id AND m.status = 'ACTIVE')
  ) ORDER BY (o.verified_status = 'VERIFIED') DESC, o.name ASC), '[]'::jsonb)
  INTO orgs_json
  FROM public.organizations o
  WHERE (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
    AND (
      EXISTS (
        SELECT 1 FROM public.entity_tags et JOIN public.tag_definitions td ON td.id = et.tag_id
        WHERE et.entity_type = 'ORGANIZATION' AND et.entity_id = o.id AND td.slug = norm
      )
      OR public.app_normalize_tag_slug(o.category) = norm
      OR EXISTS (
        SELECT 1 FROM public.events e
        JOIN public.entity_tags et ON et.entity_type = 'EVENT' AND et.entity_id = e.id
        JOIN public.tag_definitions td ON td.id = et.tag_id
        WHERE e.organization_id = o.id AND e.cancelled_at IS NULL AND td.slug = norm
      )
    )
  LIMIT 12;

  SELECT coalesce(jsonb_agg(public.community_post(p.id) ORDER BY p.created_at DESC, p.id DESC), '[]'::jsonb)
  INTO posts_json
  FROM (
    SELECT p.id, p.created_at
    FROM public.posts p
    WHERE p.deleted_at IS NULL
      AND public.app_visible_community_post(p.id)
      AND norm = ANY(public.app_community_tags(p.content, p.tags))
    ORDER BY p.created_at DESC, p.id DESC
    LIMIT 10
  ) p;

  SELECT coalesce(jsonb_agg(jsonb_build_object(
    'slug', rel.rel_slug,
    'name', coalesce(td.name, initcap(replace(rel.rel_slug, '-', ' '))),
    'usageCount', coalesce(td.usage_count, 0)
  ) ORDER BY coalesce(td.usage_count, 0) DESC, rel.rel_slug ASC), '[]'::jsonb)
  INTO related_json
  FROM (
    SELECT DISTINCT CASE WHEN r.tag_slug = norm THEN r.related_slug ELSE r.tag_slug END AS rel_slug
    FROM public.tag_relations r
    WHERE r.tag_slug = norm OR r.related_slug = norm
  ) rel
  LEFT JOIN public.tag_definitions td ON td.slug = rel.rel_slug;

  RETURN jsonb_build_object(
    'slug', norm,
    'name', coalesce(tag_rec.name, initcap(replace(norm, '-', ' '))),
    'categoryDomain', tag_rec.category_domain,
    'description', tag_rec.description,
    'exists', tag_rec.id IS NOT NULL,
    'events', events_json,
    'organizations', orgs_json,
    'posts', posts_json,
    'relatedTags', related_json
  );
END;
$$;

-- Admin-only tag merge preserving event, organization, post, and interest history
CREATE OR REPLACE FUNCTION public.merge_tags(source_slug text, target_slug text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  src_norm text;
  dst_norm text;
  src_rec public.tag_definitions;
  dst_rec public.tag_definitions;
  relocated integer := 0;
  p_rec record;
  updated_tags text[];
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'PLATFORM_ADMIN'
  ) THEN
    RAISE EXCEPTION 'Platform admin approval required to merge tags' USING ERRCODE = '42501';
  END IF;

  src_norm := public.app_normalize_tag_slug(source_slug);
  dst_norm := public.app_normalize_tag_slug(target_slug);
  IF src_norm = '' OR dst_norm = '' OR src_norm = dst_norm THEN
    RAISE EXCEPTION 'Choose two distinct tags to merge' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO src_rec FROM public.tag_definitions WHERE slug = src_norm LIMIT 1;
  SELECT * INTO dst_rec FROM public.tag_definitions WHERE slug = dst_norm LIMIT 1;
  IF src_rec.id IS NULL OR dst_rec.id IS NULL THEN
    RAISE EXCEPTION 'Both source and target tags must exist' USING ERRCODE = 'P0002';
  END IF;

  SELECT count(*)::integer INTO relocated FROM public.entity_tags WHERE tag_id = src_rec.id;

  INSERT INTO public.entity_tags (tag_id, entity_id, entity_type)
  SELECT dst_rec.id, et.entity_id, et.entity_type
  FROM public.entity_tags et
  WHERE et.tag_id = src_rec.id
  ON CONFLICT (tag_id, entity_id, entity_type) DO NOTHING;

  DELETE FROM public.entity_tags WHERE tag_id = src_rec.id;

  FOR p_rec IN SELECT id, tags FROM public.posts WHERE src_norm = ANY(tags) LOOP
    SELECT coalesce(array_agg(DISTINCT CASE WHEN t = src_norm THEN dst_norm ELSE t END), '{}'::text[])
    INTO updated_tags
    FROM unnest(p_rec.tags) t;
    UPDATE public.posts SET tags = updated_tags WHERE id = p_rec.id;
  END LOOP;

  FOR p_rec IN
    SELECT id, event_preferences FROM public.profiles
    WHERE EXISTS (SELECT 1 FROM unnest(event_preferences) t WHERE public.app_normalize_tag_slug(t) = src_norm)
  LOOP
    WITH replaced AS (
      SELECT DISTINCT ON (lower(val)) val
      FROM (
        SELECT CASE WHEN public.app_normalize_tag_slug(t) = src_norm THEN dst_rec.name ELSE t END AS val
        FROM unnest(p_rec.event_preferences) t
      ) mapped
      ORDER BY lower(val), val
    )
    SELECT coalesce(array_agg(val), '{}'::text[]) INTO updated_tags FROM replaced;
    UPDATE public.profiles SET event_preferences = updated_tags WHERE id = p_rec.id;
  END LOOP;

  UPDATE public.user_discovery_preferences
  SET interest_priorities = (interest_priorities - src_norm) || jsonb_build_object(
    dst_norm,
    CASE WHEN (interest_priorities->>src_norm) = 'PRIMARY' OR (interest_priorities->>dst_norm) = 'PRIMARY'
      THEN 'PRIMARY' ELSE 'SECONDARY' END
  ),
  updated_at = now()
  WHERE interest_priorities ? src_norm;

  INSERT INTO public.tag_aliases (alias_slug, canonical_slug)
  VALUES (src_norm, dst_norm)
  ON CONFLICT (alias_slug) DO UPDATE SET canonical_slug = EXCLUDED.canonical_slug;

  UPDATE public.tag_aliases SET canonical_slug = dst_norm WHERE canonical_slug = src_norm AND alias_slug <> dst_norm;

  INSERT INTO public.tag_relations (tag_slug, related_slug, weight)
  SELECT dst_norm, related_slug, weight FROM public.tag_relations
  WHERE tag_slug = src_norm AND related_slug <> dst_norm
  ON CONFLICT (tag_slug, related_slug) DO NOTHING;

  INSERT INTO public.tag_relations (tag_slug, related_slug, weight)
  SELECT tag_slug, dst_norm, weight FROM public.tag_relations
  WHERE related_slug = src_norm AND tag_slug <> dst_norm
  ON CONFLICT (tag_slug, related_slug) DO NOTHING;

  DELETE FROM public.tag_relations WHERE tag_slug = src_norm OR related_slug = src_norm;
  DELETE FROM public.tag_definitions WHERE id = src_rec.id;
  PERFORM public.app_recompute_tag_usage(dst_norm);

  RETURN jsonb_build_object('mergedFrom', src_norm, 'mergedInto', dst_norm, 'relocatedLinks', relocated);
END;
$$;

-- Update visible_profile safely to include preferredLocation, interestPriorities, notifyFollowedTags
CREATE OR REPLACE FUNCTION public.visible_profile(profile_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object(
    'id', p.id,
    'fullName', p.full_name,
    'handle', p.handle,
    'headline', p.role_title,
    'bio', coalesce(p.bio,''),
    'avatarUrl', p.avatar_url,
    'coverPhotoUrl', p.cover_photo_url,
    'isInstitutionVerified', coalesce(p.is_institution_verified,false),
    'isPersonalVerified', coalesce(p.is_personal_verified,false),
    'isPromoter', coalesce(p.is_promoter,false),
    'promotionOrganization', CASE
      WHEN p.is_promoter AND po.id IS NOT NULL
        AND (po.is_public OR po.verified_status = 'VERIFIED' OR public.app_is_org_member(po.id))
        AND EXISTS (
          SELECT 1 FROM public.org_memberships m
          WHERE m.organization_id = po.id AND m.user_id = p.id AND m.status = 'ACTIVE'
        )
      THEN jsonb_build_object('id', po.id, 'name', po.name, 'slug', po.slug)
      ELSE NULL
    END,
    'institutionAffiliation', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'institutionAffiliation','PUBLIC')) THEN p.institution_affiliation END,
    'preferredLocation', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'institutionAffiliation','PUBLIC')) THEN coalesce(dp.preferred_location,'') ELSE '' END,
    'academicYear', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'academicYear','PUBLIC')) THEN p.academic_year END,
    'email', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'email','PRIVATE')) THEN p.email END,
    'skills', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'skills','PUBLIC')) THEN coalesce(p.skills,'{}'::text[]) ELSE '{}'::text[] END,
    'eventPreferences', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'eventPreferences','PUBLIC')) THEN coalesce(p.event_preferences,'{}'::text[]) ELSE '{}'::text[] END,
    'interestPriorities', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'eventPreferences','PUBLIC')) THEN coalesce(dp.interest_priorities,'{}'::jsonb) ELSE '{}'::jsonb END,
    'notifyFollowedTags', CASE WHEN p.id = auth.uid() THEN coalesce(dp.notify_followed_tags, true) ELSE NULL END,
    'socialLinks', CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'socialLinks','PUBLIC')) THEN coalesce(p.social_links,'{}'::jsonb) ELSE '{}'::jsonb END,
    'canEdit', coalesce(p.id=auth.uid(),false),
    'isPublic', p.is_discoverable
  )
  FROM public.profiles p
  LEFT JOIN public.organizations po ON po.id = p.promotion_org_id
  LEFT JOIN public.user_discovery_preferences dp ON dp.user_id = p.id
  WHERE p.id = profile_key AND (p.is_discoverable OR p.id = auth.uid() OR public.app_are_connected(p.id));
$$;

-- Seed canonical interest categories and domain sub-tags
INSERT INTO public.tag_definitions (name, slug, category_domain) VALUES
  ('Environment', 'environment', 'Environment'),
  ('Sustainability', 'sustainability', 'Environment'),
  ('Climate Action', 'climate-action', 'Environment'),
  ('Recycling', 'recycling', 'Environment'),
  ('Urban Gardening', 'urban-gardening', 'Environment'),
  ('Conservation', 'conservation', 'Environment'),
  ('Education', 'education', 'Education'),
  ('Literacy', 'literacy', 'Education'),
  ('Mentoring', 'mentoring', 'Education'),
  ('Technology', 'technology', 'Technology'),
  ('AI', 'ai', 'Technology'),
  ('Programming', 'programming', 'Technology'),
  ('Robotics', 'robotics', 'Technology'),
  ('Innovation', 'innovation', 'Technology'),
  ('Startups', 'startups', 'Technology'),
  ('Sports', 'sports', 'Sports'),
  ('Running', 'running', 'Sports'),
  ('Social Impact', 'social-impact', 'Social Impact'),
  ('Arts & Culture', 'arts-culture', 'Arts & Culture'),
  ('Volunteering', 'volunteering', 'Volunteering'),
  ('Entrepreneurship', 'entrepreneurship', 'Entrepreneurship'),
  ('Health & Wellness', 'health-wellness', 'Health & Wellness'),
  ('Animal Welfare', 'animal-welfare', 'Animal Welfare'),
  ('Community Development', 'community-development', 'Community Development'),
  ('Community', 'community', 'Community Development'),
  ('Science', 'science', 'Science'),
  ('Music', 'music', 'Music'),
  ('Gaming', 'gaming', 'Gaming'),
  ('Workshops', 'workshops', 'Education')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.tag_relations (tag_slug, related_slug, weight) VALUES
  ('environment', 'sustainability', 1.0),
  ('environment', 'climate-action', 1.0),
  ('environment', 'recycling', 0.9),
  ('environment', 'urban-gardening', 0.9),
  ('environment', 'conservation', 0.9),
  ('sustainability', 'climate-action', 0.9),
  ('sustainability', 'recycling', 0.8),
  ('technology', 'ai', 1.0),
  ('technology', 'programming', 1.0),
  ('technology', 'robotics', 1.0),
  ('technology', 'innovation', 0.9),
  ('technology', 'startups', 0.9),
  ('entrepreneurship', 'startups', 1.0),
  ('entrepreneurship', 'innovation', 0.9),
  ('education', 'literacy', 1.0),
  ('education', 'mentoring', 0.9),
  ('education', 'workshops', 0.9),
  ('volunteering', 'social-impact', 1.0),
  ('volunteering', 'community-development', 0.9),
  ('volunteering', 'mentoring', 0.8),
  ('sports', 'running', 1.0),
  ('sports', 'health-wellness', 0.9),
  ('arts-culture', 'music', 1.0),
  ('science', 'robotics', 0.8),
  ('science', 'climate-action', 0.8),
  ('community-development', 'community', 1.0),
  ('animal-welfare', 'conservation', 0.9)
ON CONFLICT (tag_slug, related_slug) DO NOTHING;

-- Tighten privileges cleanly
REVOKE ALL ON FUNCTION
  public.app_normalize_tag_slug(text),
  public.app_format_tag_display(text),
  public.app_recompute_tag_usage(text),
  public.app_upsert_canonical_tags(text[], text),
  public.app_sync_post_entity_tags(),
  public.create_or_find_tag(text, text),
  public.set_event_tags(uuid, text[]),
  public.set_organization_tags(uuid, text[]),
  public.toggle_event_bookmark(uuid, boolean),
  public.save_discovery_preferences(text, jsonb, boolean),
  public.event_discovery_meta(uuid[]),
  public.search_tags(text, integer),
  public.trending_tags(integer),
  public.discover_tag_hub(text),
  public.merge_tags(text, text)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION
  public.create_or_find_tag(text, text),
  public.set_event_tags(uuid, text[]),
  public.set_organization_tags(uuid, text[]),
  public.toggle_event_bookmark(uuid, boolean),
  public.save_discovery_preferences(text, jsonb, boolean),
  public.merge_tags(text, text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.app_normalize_tag_slug(text),
  public.event_discovery_meta(uuid[]),
  public.search_tags(text, integer),
  public.trending_tags(integer),
  public.discover_tag_hub(text)
TO anon, authenticated;

-- === supabase/migrations/20261225_000020_profile_avatars.sql ===
-- Profile photo binary store & RPCs supporting authenticated image upload.
CREATE TABLE IF NOT EXISTS public.profile_avatars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  content_base64 TEXT NOT NULL CHECK (length(content_base64) BETWEEN 4 AND 3000000),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 2097152),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profile_avatars_user_created_idx
  ON public.profile_avatars(user_id, created_at DESC);

ALTER TABLE public.profile_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_avatars FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_avatars_deny_direct ON public.profile_avatars;
CREATE POLICY profile_avatars_deny_direct ON public.profile_avatars
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.upload_profile_avatar(
  p_mime_type TEXT,
  p_content_base64 TEXT,
  p_size_bytes INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;

  IF p_mime_type NOT IN ('image/png', 'image/jpeg', 'image/webp') THEN
    RAISE EXCEPTION 'Unsupported image format' USING ERRCODE = '22023';
  END IF;

  IF p_size_bytes IS NULL OR p_size_bytes < 1 OR p_size_bytes > 2097152 THEN
    RAISE EXCEPTION 'Profile image exceeds 2 MB limit' USING ERRCODE = '22023';
  END IF;

  IF p_content_base64 IS NULL OR length(p_content_base64) < 4 OR length(p_content_base64) > 3000000 THEN
    RAISE EXCEPTION 'Invalid image payload' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.profile_avatars
  WHERE user_id = v_uid
    AND id NOT IN (
      SELECT id FROM public.profile_avatars
      WHERE user_id = v_uid
      ORDER BY created_at DESC
      LIMIT 2
    );

  INSERT INTO public.profile_avatars (user_id, mime_type, content_base64, size_bytes)
  VALUES (v_uid, p_mime_type, p_content_base64, p_size_bytes)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_profile_avatar(avatar_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', a.id,
    'mimeType', a.mime_type,
    'contentBase64', a.content_base64
  )
  FROM public.profile_avatars a
  WHERE a.id = avatar_id;
$$;

REVOKE ALL ON FUNCTION public.upload_profile_avatar(TEXT, TEXT, INTEGER), public.get_profile_avatar(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upload_profile_avatar(TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_avatar(UUID) TO anon, authenticated;

-- === supabase/migrations/20261229_000021_agenda_checkin_archives_notula_admin.sql ===
-- Migration 000021: Online Attendance Check-In Codes, Announcement & Document Archives,
-- AI Meeting Minutes (Notula), Organization Verification Submissions, and Platform Admin Role Console.

-- =========================================================================
-- 1. Presensi Daring: Event Check-In Codes & Participant Self-Check-In
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.event_checkin_sessions (
  event_id UUID PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
  checkin_code TEXT NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT true,
  opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (checkin_code ~ '^[A-Z0-9]{6}$')
);

ALTER TABLE public.event_checkin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checkin_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_checkin_sessions_deny_direct ON public.event_checkin_sessions;
CREATE POLICY event_checkin_sessions_deny_direct ON public.event_checkin_sessions
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.app_generate_checkin_code() RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw_hex text := md5(gen_random_uuid()::text || clock_timestamp()::text);
  result text := '';
  idx integer;
BEGIN
  FOR idx IN 1..6 LOOP
    result := result || substr(alphabet, (get_byte(decode(substr(raw_hex, (idx - 1) * 2 + 1, 2), 'hex'), 0) % length(alphabet)) + 1, 1);
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_event_checkin_session(target_event uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id = target_event;
  IF occasion.id IS NULL THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts')
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO sess FROM public.event_checkin_sessions WHERE event_id = target_event;
  IF sess.event_id IS NULL THEN
    RETURN jsonb_build_object(
      'eventId', target_event,
      'checkinCode', null,
      'isOpen', false,
      'updatedAt', null
    );
  END IF;
  RETURN jsonb_build_object(
    'eventId', sess.event_id,
    'checkinCode', sess.checkin_code,
    'isOpen', sess.is_open,
    'updatedAt', sess.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_event_checkin_code(target_event uuid, make_open boolean DEFAULT true) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
  next_code text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts')
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Event cancelled' USING ERRCODE = '23514';
  END IF;

  next_code := public.app_generate_checkin_code();
  INSERT INTO public.event_checkin_sessions (event_id, checkin_code, is_open, opened_by, updated_at)
  VALUES (target_event, next_code, coalesce(make_open, true), auth.uid(), now())
  ON CONFLICT (event_id) DO UPDATE
    SET checkin_code = CASE WHEN coalesce(make_open, true) THEN EXCLUDED.checkin_code ELSE public.event_checkin_sessions.checkin_code END,
        is_open = coalesce(make_open, true),
        opened_by = auth.uid(),
        updated_at = now()
  RETURNING * INTO sess;

  RETURN jsonb_build_object(
    'eventId', sess.event_id,
    'checkinCode', sess.checkin_code,
    'isOpen', sess.is_open,
    'updatedAt', sess.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.self_checkin_event(target_event uuid, supplied_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
  reg public.event_registrations;
  starts_at timestamptz;
  clean_code text := upper(btrim(coalesce(supplied_code, '')));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL OR NOT public.app_can_view_event(target_event) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Event cancelled' USING ERRCODE = '23514';
  END IF;

  starts_at := CASE WHEN occasion.event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
    THEN (occasion.event_date::text || ' ' || occasion.event_time)::timestamp AT TIME ZONE 'Asia/Jakarta'
    ELSE (occasion.event_date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta' END;
  IF now() < starts_at THEN
    RAISE EXCEPTION 'Check-in opens after the event starts' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO reg FROM public.event_registrations
  WHERE event_id = target_event AND user_id = auth.uid() FOR UPDATE;
  IF reg.id IS NULL OR reg.status IN ('WITHDRAWN', 'CANCELLED') THEN
    RAISE EXCEPTION 'Active registration required before check-in' USING ERRCODE = '42501';
  END IF;
  IF reg.status = 'COMPLETED' THEN
    RETURN jsonb_build_object('id', reg.id, 'status', reg.status, 'completedAt', reg.completed_at);
  END IF;

  SELECT * INTO sess FROM public.event_checkin_sessions WHERE event_id = target_event;
  IF sess.event_id IS NULL OR NOT sess.is_open OR clean_code !~ '^[A-Z0-9]{6}$' OR sess.checkin_code <> clean_code THEN
    RAISE EXCEPTION 'Invalid or closed check-in code' USING ERRCODE = '22023';
  END IF;

  UPDATE public.event_registrations
    SET status = 'COMPLETED',
        completed_at = now(),
        completed_by = auth.uid()
    WHERE id = reg.id
    RETURNING * INTO reg;

  RETURN jsonb_build_object('id', reg.id, 'status', reg.status, 'completedAt', reg.completed_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.search_event_attendance(target_event uuid, search_text text DEFAULT '', page_size integer DEFAULT 50)
RETURNS TABLE(id uuid, participant_name text, role text, status text, registered_at timestamptz, completed_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  clean_search text := btrim(coalesce(search_text, ''));
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = target_event
      AND (public.app_has_org_permission(e.organization_id, 'publish_events_and_posts') OR public.app_is_platform_admin())
  ) THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT r.id, coalesce(p.full_name, 'Private participant'), r.role, r.status, r.registered_at, r.completed_at
  FROM public.event_registrations r
  LEFT JOIN public.visible_profiles() p ON p.id = r.user_id
  WHERE r.event_id = target_event
    AND (
      clean_search = ''
      OR r.id::text ILIKE '%' || clean_search || '%'
      OR (p.full_name IS NOT NULL AND p.full_name ILIKE '%' || clean_search || '%')
    )
  ORDER BY r.registered_at DESC, r.id
  LIMIT page_size;
END;
$$;

-- =========================================================================
-- 2. Pengumuman dan Arsip: Organization & Event Document Archive + Approval
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.archive_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  doc_category TEXT NOT NULL DEFAULT 'OFFICIAL',
  visibility TEXT NOT NULL DEFAULT 'ORG_MEMBERS',
  approval_status TEXT NOT NULL DEFAULT 'PENDING',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content_base64 TEXT NOT NULL,
  sha256_hex TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (length(btrim(title)) BETWEEN 2 AND 150),
  CHECK (length(description) <= 1000),
  CHECK (doc_category IN ('ANNOUNCEMENT', 'MINUTES', 'PROPOSAL', 'REPORT', 'GUIDE', 'OFFICIAL')),
  CHECK (visibility IN ('PUBLIC', 'ORG_MEMBERS')),
  CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  CHECK (mime_type IN (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  )),
  CHECK (size_bytes BETWEEN 1 AND 3145728),
  CHECK (length(content_base64) BETWEEN 4 AND 4400000)
);

CREATE INDEX IF NOT EXISTS archive_documents_org_idx ON public.archive_documents(organization_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS archive_documents_status_idx ON public.archive_documents(approval_status, created_at DESC);

ALTER TABLE public.archive_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.archive_documents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS archive_documents_deny_direct ON public.archive_documents;
CREATE POLICY archive_documents_deny_direct ON public.archive_documents
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.upload_archive_document(
  target_organization uuid,
  doc_title text,
  doc_description text,
  doc_category text,
  doc_visibility text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_content_base64 text,
  p_sha256_hex text,
  target_event uuid DEFAULT NULL,
  target_post uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  row_rec public.archive_documents;
  is_admin boolean := public.app_is_platform_admin();
  initial_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT is_admin
    AND NOT public.app_has_org_permission(target_organization, 'publish_events_and_posts')
    AND NOT public.app_has_org_permission(target_organization, 'edit_organization')
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Organization publishing permission required' USING ERRCODE = '42501';
  END IF;

  IF target_event IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = target_event AND e.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Event does not belong to this organization' USING ERRCODE = '22023';
  END IF;
  IF target_post IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.posts p WHERE p.id = target_post AND p.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Post does not belong to this organization' USING ERRCODE = '22023';
  END IF;

  initial_status := CASE WHEN is_admin THEN 'APPROVED' ELSE 'PENDING' END;

  INSERT INTO public.archive_documents (
    organization_id, event_id, post_id, uploaded_by, title, description, doc_category, visibility,
    approval_status, reviewed_by, reviewed_at, reviewer_notes,
    file_name, mime_type, size_bytes, content_base64, sha256_hex
  ) VALUES (
    target_organization,
    target_event,
    target_post,
    auth.uid(),
    btrim(coalesce(doc_title, '')),
    btrim(coalesce(doc_description, '')),
    coalesce(doc_category, 'OFFICIAL'),
    coalesce(doc_visibility, 'ORG_MEMBERS'),
    initial_status,
    CASE WHEN is_admin THEN auth.uid() ELSE NULL END,
    CASE WHEN is_admin THEN now() ELSE NULL END,
    CASE WHEN is_admin THEN 'Approved on upload by platform administrator' ELSE NULL END,
    left(btrim(coalesce(p_file_name, 'document')), 150),
    p_mime_type,
    p_size_bytes,
    p_content_base64,
    p_sha256_hex
  )
  RETURNING * INTO row_rec;

  RETURN jsonb_build_object(
    'id', row_rec.id,
    'organizationId', row_rec.organization_id,
    'organizationName', org.name,
    'title', row_rec.title,
    'docCategory', row_rec.doc_category,
    'visibility', row_rec.visibility,
    'approvalStatus', row_rec.approval_status,
    'fileName', row_rec.file_name,
    'mimeType', row_rec.mime_type,
    'sizeBytes', row_rec.size_bytes,
    'createdAt', row_rec.created_at,
    'revision', row_rec.revision
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_archive_documents(
  org_filter uuid DEFAULT NULL,
  category_filter text DEFAULT 'ALL',
  search_text text DEFAULT '',
  include_pending boolean DEFAULT false,
  page_size integer DEFAULT 30
) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  clean_search text := btrim(coalesce(search_text, ''));
  is_admin boolean := public.app_is_platform_admin();
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', d.id,
    'organizationId', d.organization_id,
    'organizationName', o.name,
    'organizationSlug', o.slug,
    'eventId', d.event_id,
    'eventTitle', e.title,
    'postId', d.post_id,
    'uploadedByName', coalesce(up.full_name, 'Organization member'),
    'title', d.title,
    'description', d.description,
    'docCategory', d.doc_category,
    'visibility', d.visibility,
    'approvalStatus', d.approval_status,
    'reviewerNotes', CASE
      WHEN is_admin OR d.uploaded_by = auth.uid() OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN'])
      THEN d.reviewer_notes
      ELSE NULL
    END,
    'reviewedAt', d.reviewed_at,
    'fileName', d.file_name,
    'mimeType', d.mime_type,
    'sizeBytes', d.size_bytes,
    'createdAt', d.created_at,
    'updatedAt', d.updated_at,
    'revision', d.revision,
    'canReview', (
      is_admin
      OR (d.visibility = 'ORG_MEMBERS' AND public.app_has_org_role(o.id, ARRAY['ORG_OWNER']) AND d.uploaded_by <> auth.uid())
    )
  )
  FROM public.archive_documents d
  JOIN public.organizations o ON o.id = d.organization_id
  LEFT JOIN public.events e ON e.id = d.event_id
  LEFT JOIN public.profiles up ON up.id = d.uploaded_by
  WHERE (org_filter IS NULL OR d.organization_id = org_filter)
    AND (category_filter IS NULL OR category_filter = 'ALL' OR d.doc_category = category_filter)
    AND (
      clean_search = ''
      OR d.title ILIKE '%' || clean_search || '%'
      OR d.description ILIKE '%' || clean_search || '%'
      OR d.file_name ILIKE '%' || clean_search || '%'
      OR o.name ILIKE '%' || clean_search || '%'
    )
    AND (
      (
        d.approval_status = 'APPROVED'
        AND (
          (d.visibility = 'PUBLIC' AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id) OR is_admin))
          OR (d.visibility = 'ORG_MEMBERS' AND (public.app_is_org_member(o.id) OR is_admin))
        )
      )
      OR (
        include_pending
        AND d.approval_status IN ('PENDING', 'REJECTED')
        AND (
          is_admin
          OR d.uploaded_by = auth.uid()
          OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN'])
        )
      )
    )
  ORDER BY CASE d.approval_status WHEN 'PENDING' THEN 1 WHEN 'APPROVED' THEN 2 ELSE 3 END, d.created_at DESC, d.id DESC
  LIMIT page_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.download_archive_document(doc_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d public.archive_documents;
  o public.organizations;
  is_admin boolean := public.app_is_platform_admin();
  allowed boolean := false;
BEGIN
  SELECT * INTO d FROM public.archive_documents WHERE id = doc_id;
  IF d.id IS NULL THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO o FROM public.organizations WHERE id = d.organization_id;
  IF is_admin THEN
    allowed := true;
  ELSIF d.approval_status = 'APPROVED' THEN
    IF d.visibility = 'PUBLIC' AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id)) THEN
      allowed := true;
    ELSIF d.visibility = 'ORG_MEMBERS' AND public.app_is_org_member(o.id) THEN
      allowed := true;
    END IF;
  ELSIF d.uploaded_by = auth.uid() OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    allowed := true;
  END IF;

  IF NOT allowed THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'id', d.id,
    'fileName', d.file_name,
    'mimeType', d.mime_type,
    'sizeBytes', d.size_bytes,
    'contentBase64', d.content_base64
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.review_archive_document(
  doc_id uuid,
  decision text,
  notes text,
  expected_revision integer DEFAULT 1
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d public.archive_documents;
  is_admin boolean := public.app_is_platform_admin();
  can_org_approve boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF decision IS NULL OR decision NOT IN ('APPROVED', 'REJECTED') OR notes IS NULL OR length(btrim(notes)) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Provide a valid decision and review note' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO d FROM public.archive_documents WHERE id = doc_id FOR UPDATE;
  IF d.id IS NULL THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;

  can_org_approve := d.visibility = 'ORG_MEMBERS'
    AND public.app_has_org_role(d.organization_id, ARRAY['ORG_OWNER'])
    AND d.uploaded_by <> auth.uid();
  IF NOT is_admin AND NOT can_org_approve THEN
    RAISE EXCEPTION 'Platform administrator or organization approval permission required' USING ERRCODE = '42501';
  END IF;

  IF d.revision <> expected_revision THEN
    RAISE EXCEPTION 'Document changed since opened' USING ERRCODE = '40001';
  END IF;

  UPDATE public.archive_documents
    SET approval_status = decision,
        reviewed_by = auth.uid(),
        reviewer_notes = btrim(notes),
        reviewed_at = now(),
        updated_at = now(),
        revision = revision + 1
    WHERE id = d.id
    RETURNING * INTO d;

  RETURN jsonb_build_object(
    'id', d.id,
    'approvalStatus', d.approval_status,
    'reviewedAt', d.reviewed_at,
    'reviewerNotes', d.reviewer_notes,
    'revision', d.revision
  );
END;
$$;

-- =========================================================================
-- 3. Ringkasan Notula: Persistent AI / Structured Meeting Minutes
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.meeting_minutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  meeting_date DATE NOT NULL DEFAULT current_date,
  raw_notes TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_by TEXT NOT NULL DEFAULT 'MANUAL',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (length(btrim(title)) BETWEEN 2 AND 150),
  CHECK (length(raw_notes) <= 25000),
  CHECK (length(btrim(summary)) BETWEEN 1 AND 6000),
  CHECK (jsonb_typeof(decisions) = 'array'),
  CHECK (jsonb_typeof(action_items) = 'array'),
  CHECK (generated_by IN ('GEMINI_AI', 'TEMPLATE', 'MANUAL')),
  CHECK (status IN ('DRAFT', 'FINAL'))
);

CREATE INDEX IF NOT EXISTS meeting_minutes_org_idx ON public.meeting_minutes(organization_id, meeting_date DESC, created_at DESC);

ALTER TABLE public.meeting_minutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_minutes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meeting_minutes_deny_direct ON public.meeting_minutes;
CREATE POLICY meeting_minutes_deny_direct ON public.meeting_minutes
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.save_meeting_minutes(
  target_organization uuid,
  minutes_doc jsonb,
  expected_revision integer DEFAULT 0,
  target_minutes uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  row_rec public.meeting_minutes;
  ev_id uuid := NULLIF(btrim(coalesce(minutes_doc->>'eventId', '')), '')::uuid;
  m_date date;
  gen_mode text := coalesce(minutes_doc->>'generatedBy', 'MANUAL');
  m_status text := coalesce(minutes_doc->>'status', 'DRAFT');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_is_platform_admin()
    AND NOT public.app_has_org_permission(target_organization, 'publish_events_and_posts')
    AND NOT public.app_has_org_permission(target_organization, 'edit_organization')
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Organization permission required' USING ERRCODE = '42501';
  END IF;

  IF ev_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = ev_id AND e.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Event does not belong to this organization' USING ERRCODE = '22023';
  END IF;

  IF minutes_doc IS NULL OR jsonb_typeof(minutes_doc) <> 'object' OR octet_length(minutes_doc::text) > 40960 THEN
    RAISE EXCEPTION 'Invalid meeting minutes payload' USING ERRCODE = '22023';
  END IF;
  m_date := coalesce(NULLIF(btrim(minutes_doc->>'meetingDate'), '')::date, current_date);

  IF target_minutes IS NULL THEN
    INSERT INTO public.meeting_minutes (
      organization_id, event_id, created_by, title, meeting_date, raw_notes, summary,
      decisions, action_items, generated_by, status
    ) VALUES (
      target_organization,
      ev_id,
      auth.uid(),
      btrim(coalesce(minutes_doc->>'title', '')),
      m_date,
      coalesce(minutes_doc->>'rawNotes', ''),
      btrim(coalesce(minutes_doc->>'summary', '')),
      coalesce(minutes_doc->'decisions', '[]'::jsonb),
      coalesce(minutes_doc->'actionItems', '[]'::jsonb),
      gen_mode,
      m_status
    )
    RETURNING * INTO row_rec;
  ELSE
    SELECT * INTO row_rec FROM public.meeting_minutes WHERE id = target_minutes FOR UPDATE;
    IF row_rec.id IS NULL OR row_rec.organization_id <> target_organization THEN
      RAISE EXCEPTION 'Meeting minutes not found' USING ERRCODE = 'P0002';
    END IF;
    IF row_rec.revision <> expected_revision THEN
      RAISE EXCEPTION 'Meeting minutes changed since opened' USING ERRCODE = '40001';
    END IF;
    UPDATE public.meeting_minutes
      SET event_id = ev_id,
          title = btrim(coalesce(minutes_doc->>'title', '')),
          meeting_date = m_date,
          raw_notes = coalesce(minutes_doc->>'rawNotes', ''),
          summary = btrim(coalesce(minutes_doc->>'summary', '')),
          decisions = coalesce(minutes_doc->'decisions', '[]'::jsonb),
          action_items = coalesce(minutes_doc->'actionItems', '[]'::jsonb),
          generated_by = gen_mode,
          status = m_status,
          updated_at = now(),
          revision = revision + 1
      WHERE id = row_rec.id
      RETURNING * INTO row_rec;
  END IF;

  RETURN jsonb_build_object(
    'id', row_rec.id,
    'organizationId', row_rec.organization_id,
    'organizationName', org.name,
    'eventId', row_rec.event_id,
    'title', row_rec.title,
    'meetingDate', row_rec.meeting_date,
    'rawNotes', row_rec.raw_notes,
    'summary', row_rec.summary,
    'decisions', row_rec.decisions,
    'actionItems', row_rec.action_items,
    'generatedBy', row_rec.generated_by,
    'status', row_rec.status,
    'createdAt', row_rec.created_at,
    'updatedAt', row_rec.updated_at,
    'revision', row_rec.revision
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_meeting_minutes(
  org_filter uuid DEFAULT NULL,
  event_filter uuid DEFAULT NULL,
  page_size integer DEFAULT 30
) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  is_admin boolean := public.app_is_platform_admin();
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', m.id,
    'organizationId', m.organization_id,
    'organizationName', o.name,
    'eventId', m.event_id,
    'eventTitle', e.title,
    'createdByName', coalesce(p.full_name, 'Organization member'),
    'title', m.title,
    'meetingDate', m.meeting_date,
    'rawNotes', m.raw_notes,
    'summary', m.summary,
    'decisions', m.decisions,
    'actionItems', m.action_items,
    'generatedBy', m.generated_by,
    'status', m.status,
    'createdAt', m.created_at,
    'updatedAt', m.updated_at,
    'revision', m.revision
  )
  FROM public.meeting_minutes m
  JOIN public.organizations o ON o.id = m.organization_id
  LEFT JOIN public.events e ON e.id = m.event_id
  LEFT JOIN public.profiles p ON p.id = m.created_by
  WHERE (org_filter IS NULL OR m.organization_id = org_filter)
    AND (event_filter IS NULL OR m.event_id = event_filter)
    AND (is_admin OR public.app_is_org_member(m.organization_id))
  ORDER BY m.meeting_date DESC, m.updated_at DESC, m.id DESC
  LIMIT page_size;
END;
$$;

-- =========================================================================
-- 4. Organization Verification Submission + Platform Admin Role Console
-- =========================================================================

ALTER TABLE public.verification_applications
  ADD COLUMN IF NOT EXISTS letterhead_file_name TEXT;

CREATE OR REPLACE FUNCTION public.submit_org_verification(
  target_organization uuid,
  rep_name text,
  rep_role text,
  official_email text,
  official_phone text,
  doc_url text,
  doc_file_name text DEFAULT 'letterhead.pdf'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  app public.verification_applications;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization FOR UPDATE;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_is_platform_admin()
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN', 'INSTITUTION_ADMIN']) THEN
    RAISE EXCEPTION 'Organization representation permission required' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(coalesce(rep_name, ''))) NOT BETWEEN 2 AND 120
    OR length(btrim(coalesce(rep_role, ''))) NOT BETWEEN 2 AND 100
    OR length(btrim(coalesce(official_email, ''))) NOT BETWEEN 5 AND 180
    OR length(btrim(coalesce(official_phone, ''))) NOT BETWEEN 5 AND 40
    OR NOT public.app_profile_http_url(doc_url)
    OR length(btrim(coalesce(doc_url, ''))) < 8 THEN
    RAISE EXCEPTION 'Provide valid representative details and a document URL' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.verification_applications (
    organization_id, representative_name, representative_role,
    official_email, official_phone, letterhead_document_url, letterhead_file_name, status
  ) VALUES (
    org.id,
    btrim(rep_name),
    btrim(rep_role),
    btrim(official_email),
    btrim(official_phone),
    btrim(doc_url),
    left(btrim(coalesce(doc_file_name, 'letterhead.pdf')), 150),
    'PENDING'
  )
  RETURNING * INTO app;

  RETURN jsonb_build_object(
    'id', app.id,
    'organizationId', app.organization_id,
    'status', app.status,
    'submittedAt', app.submitted_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_admin_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'users', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'email', p.email,
        'fullName', p.full_name,
        'handle', p.handle,
        'role', p.role,
        'isPromoter', coalesce(p.is_promoter, false),
        'promotionOrgId', p.promotion_org_id,
        'promotionOrgName', po.name,
        'isPersonalVerified', coalesce(p.is_personal_verified, false),
        'memberships', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'organizationId', m.organization_id,
            'organizationName', o.name,
            'orgType', o.org_type,
            'role', m.role,
            'status', m.status
          ) ORDER BY o.name)
          FROM public.org_memberships m
          JOIN public.organizations o ON o.id = m.organization_id
          WHERE m.user_id = p.id AND m.status = 'ACTIVE'
        ), '[]'::jsonb)
      ) ORDER BY CASE p.role WHEN 'PLATFORM_ADMIN' THEN 1 ELSE 2 END, p.full_name, p.id)
      FROM (SELECT * FROM public.profiles ORDER BY created_at DESC NULLS LAST, id LIMIT 100) p
      LEFT JOIN public.organizations po ON po.id = p.promotion_org_id
    ), '[]'::jsonb),
    'organizations', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'slug', o.slug,
        'category', o.category,
        'orgType', o.org_type,
        'isPublic', o.is_public,
        'verifiedStatus', o.verified_status,
        'memberCount', (SELECT count(*) FROM public.org_memberships m WHERE m.organization_id = o.id AND m.status = 'ACTIVE')
      ) ORDER BY o.name)
      FROM (SELECT * FROM public.organizations ORDER BY name LIMIT 100) o
    ), '[]'::jsonb),
    'orgVerifications', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', v.id,
        'organizationId', v.organization_id,
        'organizationName', vo.name,
        'category', vo.category,
        'representativeName', v.representative_name,
        'representativeRole', v.representative_role,
        'officialEmail', v.official_email,
        'officialPhone', v.official_phone,
        'letterheadDocumentUrl', v.letterhead_document_url,
        'letterheadFileName', coalesce(v.letterhead_file_name, 'letterhead.pdf'),
        'status', v.status,
        'submittedAt', v.submitted_at,
        'reviewedAt', v.reviewed_at,
        'reviewerNotes', v.reviewer_notes
      ) ORDER BY CASE v.status WHEN 'PENDING' THEN 1 WHEN 'NEEDS_INFO' THEN 2 ELSE 3 END, v.submitted_at DESC)
      FROM (SELECT * FROM public.verification_applications ORDER BY submitted_at DESC LIMIT 50) v
      JOIN public.organizations vo ON vo.id = v.organization_id
    ), '[]'::jsonb),
    'pendingArchivesCount', (SELECT count(*) FROM public.archive_documents WHERE approval_status = 'PENDING'),
    'pendingPersonalVerificationsCount', (SELECT count(*) FROM public.personal_verification_applications WHERE status IN ('PENDING', 'NEEDS_INFO')),
    'pendingOrgVerificationsCount', (SELECT count(*) FROM public.verification_applications WHERE status IN ('PENDING', 'NEEDS_INFO'))
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_assign_user_roles(
  target_user_id uuid,
  make_promoter boolean DEFAULT NULL,
  target_promotion_org_id uuid DEFAULT NULL,
  target_org_id uuid DEFAULT NULL,
  make_org_leader boolean DEFAULT NULL,
  next_platform_role text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target_prof public.profiles;
  admin_count integer;
  existing_membership public.org_memberships;
  promo_org public.organizations;
  leader_org public.organizations;
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO target_prof FROM public.profiles WHERE id = target_user_id FOR UPDATE;
  IF target_prof.id IS NULL THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF next_platform_role IS NOT NULL THEN
    IF next_platform_role NOT IN ('PLATFORM_ADMIN', 'GENERAL_USER') THEN
      RAISE EXCEPTION 'Invalid platform role selection' USING ERRCODE = '22023';
    END IF;
    IF target_prof.role = 'PLATFORM_ADMIN' AND next_platform_role <> 'PLATFORM_ADMIN' THEN
      SELECT count(*)::integer INTO admin_count FROM public.profiles WHERE role = 'PLATFORM_ADMIN';
      IF admin_count <= 1 THEN
        RAISE EXCEPTION 'At least one platform administrator must remain' USING ERRCODE = '23514';
      END IF;
    END IF;
    UPDATE public.profiles SET role = next_platform_role WHERE id = target_user_id;
  END IF;

  IF target_promotion_org_id IS NOT NULL THEN
    SELECT * INTO promo_org FROM public.organizations WHERE id = target_promotion_org_id;
    IF promo_org.id IS NULL THEN
      RAISE EXCEPTION 'Promotion organization not found' USING ERRCODE = 'P0002';
    END IF;
    INSERT INTO public.org_memberships (organization_id, user_id, role, status)
    VALUES (promo_org.id, target_user_id, 'ORG_OWNER', 'ACTIVE')
    ON CONFLICT (organization_id, user_id) DO UPDATE
      SET status = 'ACTIVE',
          role = CASE WHEN public.org_memberships.role = 'ORG_MEMBER' THEN 'ORG_OWNER' ELSE public.org_memberships.role END;
  END IF;

  IF make_promoter IS NOT NULL OR target_promotion_org_id IS NOT NULL THEN
    UPDATE public.profiles
      SET is_promoter = coalesce(make_promoter, CASE WHEN target_promotion_org_id IS NOT NULL THEN true ELSE is_promoter END),
          promotion_org_id = CASE
            WHEN make_promoter = false THEN NULL
            WHEN target_promotion_org_id IS NOT NULL THEN target_promotion_org_id
            ELSE promotion_org_id
          END
      WHERE id = target_user_id;
  END IF;

  IF target_org_id IS NOT NULL AND make_org_leader IS NOT NULL THEN
    SELECT * INTO leader_org FROM public.organizations WHERE id = target_org_id;
    IF leader_org.id IS NULL THEN
      RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
    END IF;
    SELECT * INTO existing_membership
    FROM public.org_memberships
    WHERE organization_id = target_org_id AND user_id = target_user_id FOR UPDATE;

    IF make_org_leader THEN
      IF existing_membership.id IS NULL THEN
        INSERT INTO public.org_memberships (organization_id, user_id, role, status)
        VALUES (target_org_id, target_user_id, 'ORG_OWNER', 'ACTIVE');
      ELSE
        UPDATE public.org_memberships
          SET role = 'ORG_OWNER', status = 'ACTIVE'
          WHERE id = existing_membership.id;
      END IF;
    ELSE
      IF existing_membership.id IS NOT NULL AND existing_membership.role = 'ORG_OWNER' AND existing_membership.status = 'ACTIVE' THEN
        UPDATE public.org_memberships
          SET role = 'ORG_MEMBER'
          WHERE id = existing_membership.id;
      END IF;
    END IF;
  END IF;

  SELECT * INTO target_prof FROM public.profiles WHERE id = target_user_id;
  RETURN jsonb_build_object(
    'id', target_prof.id,
    'fullName', target_prof.full_name,
    'role', target_prof.role,
    'isPromoter', target_prof.is_promoter,
    'promotionOrgId', target_prof.promotion_org_id
  );
END;
$$;

REVOKE ALL ON FUNCTION
  public.app_generate_checkin_code(),
  public.get_event_checkin_session(uuid),
  public.rotate_event_checkin_code(uuid, boolean),
  public.self_checkin_event(uuid, text),
  public.search_event_attendance(uuid, text, integer),
  public.upload_archive_document(uuid, text, text, text, text, text, text, integer, text, text, uuid, uuid),
  public.visible_archive_documents(uuid, text, text, boolean, integer),
  public.download_archive_document(uuid),
  public.review_archive_document(uuid, text, text, integer),
  public.save_meeting_minutes(uuid, jsonb, integer, uuid),
  public.list_meeting_minutes(uuid, uuid, integer),
  public.submit_org_verification(uuid, text, text, text, text, text, text),
  public.platform_admin_overview(),
  public.platform_assign_user_roles(uuid, boolean, uuid, uuid, boolean, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.get_event_checkin_session(uuid),
  public.rotate_event_checkin_code(uuid, boolean),
  public.self_checkin_event(uuid, text),
  public.search_event_attendance(uuid, text, integer),
  public.upload_archive_document(uuid, text, text, text, text, text, text, integer, text, text, uuid, uuid),
  public.download_archive_document(uuid),
  public.review_archive_document(uuid, text, text, integer),
  public.save_meeting_minutes(uuid, jsonb, integer, uuid),
  public.list_meeting_minutes(uuid, uuid, integer),
  public.submit_org_verification(uuid, text, text, text, text, text, text),
  public.platform_admin_overview(),
  public.platform_assign_user_roles(uuid, boolean, uuid, uuid, boolean, text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.visible_archive_documents(uuid, text, text, boolean, integer),
  public.download_archive_document(uuid)
TO anon, authenticated;

-- === supabase/setup_untukgame191702_admin.sql ===
-- Idempotent Supabase SQL setup for Website Admin, Org Leader, and Promoter capabilities
-- Run in Supabase Dashboard -> SQL Editor AFTER applying migrations 000001 through 000021.

DO $$
DECLARE
  target_email CONSTANT text := 'untukgame191702@gmail.com';
  v_user_id uuid;
  v_promo_org_id uuid;
  v_org_rec record;
BEGIN
  -- 0. Ensure migrations 000018-000021 (promoter columns + admin RPCs) are installed
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_promoter'
  ) OR to_regprocedure('public.platform_assign_user_roles(uuid,boolean,uuid,uuid,boolean,text)') IS NULL THEN
    RAISE EXCEPTION 'Database migrations 000018 through 000021 are not applied yet. Run supabase/apply_migrations_18_to_21_and_setup_admin.sql in Supabase SQL Editor first (it applies 000018-000021 and configures %).', target_email;
  END IF;

  -- 1. Locate user from auth.users
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(target_email)
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User % does not exist in auth.users yet. Create or register the account first.', target_email;
  END IF;

  -- 2. Ensure public.profiles row exists
  INSERT INTO public.profiles (id, email, full_name, handle, role, is_promoter, is_personal_verified, personal_verified_at)
  VALUES (
    v_user_id,
    target_email,
    'OrgaNice Admin',
    'organice-admin-' || substr(replace(v_user_id::text, '-', ''), 1, 6),
    'PLATFORM_ADMIN',
    true,
    true,
    now()
  )
  ON CONFLICT (id) DO UPDATE
    SET role = 'PLATFORM_ADMIN',
        is_promoter = true,
        is_personal_verified = true,
        personal_verified_at = coalesce(public.profiles.personal_verified_at, now());

  -- Establish the promoted user's claim inside this transaction so app_guard_membership()
  -- recognizes the session as PLATFORM_ADMIN when run from Supabase SQL Editor.
  PERFORM set_config('request.jwt.claim.sub', v_user_id::text, true);

  -- 3. Ensure a Promotion Organization exists and attach as Promoter + Org Leader
  SELECT id INTO v_promo_org_id
  FROM public.organizations
  WHERE slug = 'organice-official-promo'
  LIMIT 1;

  IF v_promo_org_id IS NULL THEN
    INSERT INTO public.organizations (
      name, slug, category, org_type, is_public, open_recruitment, verified_status, verified_at, created_by, mission, description
    ) VALUES (
      'OrgaNice Official Promotion',
      'organice-official-promo',
      'Event Promotion & Media',
      'PROMOTION',
      true,
      true,
      'VERIFIED',
      now(),
      v_user_id,
      'Official promotion and event partnership hub managed by platform leadership.',
      'Coordinates campus and community event promotions across OrgaNice.'
    )
    RETURNING id INTO v_promo_org_id;
  END IF;

  PERFORM public.app_seed_org_role_permissions(v_promo_org_id);

  UPDATE public.profiles
  SET promotion_org_id = v_promo_org_id,
      is_promoter = true,
      role = 'PLATFORM_ADMIN'
  WHERE id = v_user_id;

  INSERT INTO public.org_memberships (organization_id, user_id, role, status)
  VALUES (v_promo_org_id, v_user_id, 'ORG_OWNER', 'ACTIVE')
  ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = 'ORG_OWNER', status = 'ACTIVE';

  -- 4. Also grant ORG_OWNER (Organization Leader) on existing organizations if desired so admin can lead directly
  FOR v_org_rec IN SELECT id FROM public.organizations LOOP
    INSERT INTO public.org_memberships (organization_id, user_id, role, status)
    VALUES (v_org_rec.id, v_user_id, 'ORG_OWNER', 'ACTIVE')
    ON CONFLICT (organization_id, user_id) DO UPDATE
      SET role = 'ORG_OWNER', status = 'ACTIVE';
  END LOOP;
END $$;
