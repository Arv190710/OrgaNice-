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
