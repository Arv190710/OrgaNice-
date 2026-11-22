-- Forward-only organization discovery/settings/recruitment expansion; retains existing records.
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS open_recruitment boolean NOT NULL DEFAULT false;
ALTER TABLE public.organizations ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
ALTER TABLE public.org_memberships ADD COLUMN IF NOT EXISTS revision integer NOT NULL DEFAULT 1;
CREATE INDEX IF NOT EXISTS organizations_name_page_idx ON public.organizations(lower(left(name,100)),id);
CREATE INDEX IF NOT EXISTS org_memberships_roster_idx ON public.org_memberships(organization_id,status,id);
CREATE INDEX IF NOT EXISTS events_organization_page_idx ON public.events(organization_id,event_date,id);

-- Public directories expose aggregate counts, not raw member identities. Former
-- creators do not retain private visibility after leaving their organization.
DROP POLICY organizations_visible ON public.organizations;
CREATE POLICY organizations_visible ON public.organizations FOR SELECT USING
  (is_public OR verified_status='VERIFIED' OR public.app_is_org_member(id) OR public.app_is_platform_admin());
DROP POLICY memberships_read ON public.org_memberships;
CREATE POLICY memberships_read ON public.org_memberships FOR SELECT USING
  (user_id=auth.uid() OR public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin());

-- Preserve ownership protections while allowing a former owner to reapply as a
-- pending regular member. This never restores their previous privileges.
CREATE OR REPLACE FUNCTION public.app_guard_membership() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE org_id uuid; previous_owner boolean; next_owner boolean; reapplying boolean;
BEGIN
  org_id:=CASE WHEN TG_OP='DELETE' THEN OLD.organization_id ELSE NEW.organization_id END;
  previous_owner:=TG_OP<>'INSERT' AND OLD.role='ORG_OWNER' AND OLD.status='ACTIVE';
  next_owner:=TG_OP<>'DELETE' AND NEW.role='ORG_OWNER' AND NEW.status='ACTIVE';
  reapplying:=TG_OP='UPDATE' AND OLD.user_id=auth.uid() AND NEW.user_id=OLD.user_id AND NEW.organization_id=OLD.organization_id
    AND OLD.status='INACTIVE' AND NEW.role='ORG_MEMBER' AND NEW.status='PENDING';
  PERFORM id FROM public.organizations WHERE id=org_id FOR UPDATE;
  IF TG_OP<>'DELETE' AND (NEW.role NOT IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN') OR NEW.status NOT IN ('ACTIVE','PENDING','INACTIVE')) THEN
    RAISE EXCEPTION 'Invalid membership role or status' USING ERRCODE='23514';
  END IF;
  IF ((TG_OP<>'INSERT' AND OLD.role='ORG_OWNER') OR (TG_OP<>'DELETE' AND NEW.role='ORG_OWNER')) AND NOT reapplying
    AND NOT public.app_is_platform_admin() AND NOT public.app_has_org_role(org_id,ARRAY['ORG_OWNER'])
    AND NOT (TG_OP='INSERT' AND NEW.user_id=auth.uid() AND public.app_is_org_creator(org_id) AND NOT EXISTS(SELECT 1 FROM public.org_memberships WHERE organization_id=org_id)) THEN
    RAISE EXCEPTION 'Only an owner can change ownership roles' USING ERRCODE='42501';
  END IF;
  IF previous_owner AND NOT next_owner AND NOT EXISTS(SELECT 1 FROM public.org_memberships WHERE organization_id=org_id AND id<>OLD.id AND role='ORG_OWNER' AND status='ACTIVE') THEN
    RAISE EXCEPTION 'Assign another active owner before leaving' USING ERRCODE='23514';
  END IF;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_guard_org_settings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF TG_OP='UPDATE' AND NEW.revision IS DISTINCT FROM OLD.revision THEN RAISE EXCEPTION 'Server managed revision' USING ERRCODE='42501'; END IF;
  IF TG_OP='INSERT' OR ROW(NEW.name,NEW.category,NEW.mission,NEW.vision,NEW.description,NEW.institution_affiliation,NEW.logo_url,NEW.cover_url,NEW.website_url)
    IS DISTINCT FROM ROW(OLD.name,OLD.category,OLD.mission,OLD.vision,OLD.description,OLD.institution_affiliation,OLD.logo_url,OLD.cover_url,OLD.website_url) THEN
    NEW.name:=btrim(NEW.name); NEW.category:=btrim(NEW.category);
    IF length(NEW.name) NOT BETWEEN 2 AND 100 OR length(NEW.category) NOT BETWEEN 2 AND 100
      OR length(coalesce(NEW.mission,''))>2000 OR length(coalesce(NEW.vision,''))>2000 OR length(coalesce(NEW.description,''))>6000
      OR length(coalesce(NEW.institution_affiliation,''))>150 OR NOT public.app_profile_http_url(NEW.logo_url)
      OR NOT public.app_profile_http_url(NEW.cover_url) OR NOT public.app_profile_http_url(NEW.website_url) THEN
      RAISE EXCEPTION 'Invalid organization profile' USING ERRCODE='22023';
    END IF;
  END IF;
  IF TG_OP='UPDATE' THEN
    IF OLD.revision>=2147483647 THEN RAISE EXCEPTION 'Revision limit reached' USING ERRCODE='22023'; END IF;
    NEW.revision:=OLD.revision+1;
  ELSE NEW.revision:=1; END IF;
  NEW.updated_at:=now(); RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_org_settings BEFORE INSERT OR UPDATE ON public.organizations FOR EACH ROW EXECUTE FUNCTION public.app_guard_org_settings();

CREATE TABLE public.membership_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, organization_id uuid NOT NULL REFERENCES public.organizations(id),
  membership_id uuid NOT NULL, member_id uuid NOT NULL, actor_id uuid,
  action text NOT NULL, previous_role text, previous_status text, role text, status text, occurred_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX membership_audit_org_page_idx ON public.membership_audit(organization_id,id DESC);
ALTER TABLE public.membership_audit ENABLE ROW LEVEL SECURITY;
CREATE POLICY membership_audit_private ON public.membership_audit FOR SELECT TO authenticated USING (public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN']));

CREATE OR REPLACE FUNCTION public.app_membership_settings_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE manager boolean; self_departure boolean;
BEGIN
  manager:=public.app_has_org_role(NEW.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN']) OR public.app_is_platform_admin();
  self_departure:=TG_OP='UPDATE' AND OLD.user_id=auth.uid() AND NEW.status='INACTIVE' AND NEW.role=OLD.role;
  IF NOT manager AND NOT self_departure AND NEW.user_id=auth.uid() AND NEW.status='PENDING' THEN
    IF NEW.role<>'ORG_MEMBER' OR NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.organization_id
      AND open_recruitment AND (is_public OR verified_status='VERIFIED')) THEN
      RAISE EXCEPTION 'Membership requests are closed' USING ERRCODE='23514';
    END IF;
  END IF;
  IF manager AND NOT public.app_has_org_role(NEW.organization_id,ARRAY['ORG_OWNER']) AND NOT public.app_is_platform_admin() AND NOT self_departure
    AND (NEW.role<>'ORG_MEMBER' OR (TG_OP='UPDATE' AND OLD.role<>'ORG_MEMBER')) THEN
    RAISE EXCEPTION 'Only organization owners can manage privileged roles' USING ERRCODE='42501';
  END IF;
  IF TG_OP='UPDATE' THEN
    IF NEW.revision IS DISTINCT FROM OLD.revision THEN RAISE EXCEPTION 'Server managed revision' USING ERRCODE='42501'; END IF;
    IF OLD.revision>=2147483647 THEN RAISE EXCEPTION 'Revision limit reached' USING ERRCODE='22023'; END IF;
    NEW.revision:=OLD.revision+1;
  ELSE NEW.revision:=1; END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_membership_settings_guard BEFORE INSERT OR UPDATE ON public.org_memberships FOR EACH ROW EXECUTE FUNCTION public.app_membership_settings_guard();

CREATE OR REPLACE FUNCTION public.app_membership_delete_scope_guard() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF OLD.user_id IS DISTINCT FROM auth.uid() AND OLD.role<>'ORG_MEMBER' AND public.app_has_org_role(OLD.organization_id,ARRAY['ORG_ADMIN'])
    AND NOT public.app_has_org_role(OLD.organization_id,ARRAY['ORG_OWNER']) AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Only owners can remove privileged memberships' USING ERRCODE='42501';
  END IF;
  RETURN OLD;
END;
$$;
CREATE TRIGGER app_membership_delete_scope_guard BEFORE DELETE ON public.org_memberships FOR EACH ROW EXECUTE FUNCTION public.app_membership_delete_scope_guard();

CREATE OR REPLACE FUNCTION public.app_membership_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF TG_OP='UPDATE' AND ROW(OLD.role,OLD.status) IS NOT DISTINCT FROM ROW(NEW.role,NEW.status) THEN RETURN NEW; END IF;
  INSERT INTO public.membership_audit(organization_id,membership_id,member_id,actor_id,action,previous_role,previous_status,role,status)
  VALUES(CASE WHEN TG_OP='DELETE' THEN OLD.organization_id ELSE NEW.organization_id END,
    CASE WHEN TG_OP='DELETE' THEN OLD.id ELSE NEW.id END,CASE WHEN TG_OP='DELETE' THEN OLD.user_id ELSE NEW.user_id END,auth.uid(),TG_OP,
    CASE WHEN TG_OP<>'INSERT' THEN OLD.role END,CASE WHEN TG_OP<>'INSERT' THEN OLD.status END,
    CASE WHEN TG_OP<>'DELETE' THEN NEW.role END,CASE WHEN TG_OP<>'DELETE' THEN NEW.status END);
  IF TG_OP='DELETE' THEN RETURN OLD; END IF; RETURN NEW;
END;
$$;
CREATE TRIGGER app_membership_audit AFTER INSERT OR UPDATE OR DELETE ON public.org_memberships FOR EACH ROW EXECUTE FUNCTION public.app_membership_audit();
CREATE OR REPLACE FUNCTION public.app_membership_audit_immutable() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'Membership audit is append only' USING ERRCODE='42501'; END;
$$;
CREATE TRIGGER app_membership_audit_immutable BEFORE UPDATE OR DELETE ON public.membership_audit FOR EACH ROW EXECUTE FUNCTION public.app_membership_audit_immutable();

CREATE OR REPLACE FUNCTION public.save_organization_profile(target_organization uuid,document jsonb,expected_revision integer) RETURNS public.organizations
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.organizations; key_name text;
BEGIN
  SELECT * INTO result FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_role(result.id,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN RAISE EXCEPTION 'Organization management required' USING ERRCODE='42501'; END IF;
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
  ) SELECT jsonb_build_object('id',o.id,'slug',o.slug,'name',o.name,'category',o.category,'mission',coalesce(o.mission,''),'vision',coalesce(o.vision,''),'description',coalesce(o.description,''),
    'institutionAffiliation',coalesce(o.institution_affiliation,''),'logoUrl',coalesce(o.logo_url,''),'coverUrl',coalesce(o.cover_url,''),'websiteUrl',coalesce(o.website_url,''),
    'openRecruitment',o.open_recruitment,'verifiedStatus',o.verified_status,'isPublic',o.is_public OR o.verified_status='VERIFIED',
    'memberCount',(SELECT count(*) FROM public.org_memberships WHERE organization_id=o.id AND status='ACTIVE'),
    'viewerRole',own.role,'viewerStatus',own.status,'viewerMembershipId',own.id,'viewerMembershipRevision',own.revision,
    'canManage',public.app_has_org_role(o.id,ARRAY['ORG_OWNER','ORG_ADMIN']),'canManageRoles',public.app_has_org_role(o.id,ARRAY['ORG_OWNER']),
    'revision',CASE WHEN public.app_has_org_role(o.id,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN o.revision END,
    'activeOwnerCount',CASE WHEN public.app_has_org_role(o.id,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN (SELECT count(*) FROM public.org_memberships WHERE organization_id=o.id AND role='ORG_OWNER' AND status='ACTIVE') END)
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
  ELSE RAISE EXCEPTION 'Invalid membership action' USING ERRCODE='22023'; END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_organization_categories() RETURNS SETOF text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT DISTINCT category FROM public.organizations WHERE is_public OR verified_status='VERIFIED' OR public.app_is_org_member(id) ORDER BY category LIMIT 100;
$$;

CREATE OR REPLACE FUNCTION public.review_organization_membership(target_organization uuid,membership uuid,review_action text,expected_revision integer,new_role text DEFAULT NULL) RETURNS public.org_memberships
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE result public.org_memberships; owner boolean;
BEGIN
  PERFORM id FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF NOT public.app_has_org_role(target_organization,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN RAISE EXCEPTION 'Organization management required' USING ERRCODE='42501'; END IF;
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
  ELSIF review_action='CHANGE_ROLE' AND result.status='ACTIVE' THEN
    IF NOT owner THEN RAISE EXCEPTION 'Only owners can assign roles' USING ERRCODE='42501'; END IF;
    IF new_role IS NULL OR new_role NOT IN ('ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','INSTITUTION_ADMIN') THEN RAISE EXCEPTION 'Invalid organization role' USING ERRCODE='22023'; END IF;
    UPDATE public.org_memberships SET role=new_role WHERE id=result.id RETURNING * INTO result;
  ELSE RAISE EXCEPTION 'Invalid membership transition' USING ERRCODE='23514'; END IF;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_visible_member_name(person uuid) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT full_name FROM public.profiles WHERE id=person AND (is_discoverable OR id=auth.uid() OR public.app_are_connected(id));
$$;
CREATE OR REPLACE FUNCTION public.organization_members(target_organization uuid,status_filter text DEFAULT 'ALL',after_id uuid DEFAULT NULL,page_size integer DEFAULT 50) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.app_has_org_role(target_organization,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN RAISE EXCEPTION 'Organization management required' USING ERRCODE='42501'; END IF;
  IF status_filter NOT IN ('ALL','ACTIVE','PENDING','INACTIVE') OR status_filter IS NULL THEN RAISE EXCEPTION 'Invalid membership filter' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT jsonb_build_object('id',m.id,'name',coalesce(public.app_visible_member_name(m.user_id),'Private member'),'role',m.role,'status',m.status,'revision',m.revision,'joinedAt',m.joined_at)
    FROM public.org_memberships m WHERE organization_id=target_organization AND (status_filter='ALL' OR m.status=status_filter) AND (after_id IS NULL OR m.id>after_id)
    ORDER BY m.id LIMIT least(100,greatest(1,coalesce(page_size,50)));
END;
$$;
CREATE OR REPLACE FUNCTION public.organization_membership_history(target_organization uuid,before_id bigint DEFAULT NULL,page_size integer DEFAULT 20) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT public.app_has_org_role(target_organization,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN RAISE EXCEPTION 'Organization management required' USING ERRCODE='42501'; END IF;
  IF before_id IS NOT NULL AND before_id<1 THEN RAISE EXCEPTION 'Invalid history page' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT jsonb_build_object('id',a.id::text,'memberName',coalesce(public.app_visible_member_name(a.member_id),'Private member'),
    'actorName',coalesce(public.app_visible_member_name(a.actor_id),'Private account'),'action',a.action,'previousRole',a.previous_role,'previousStatus',a.previous_status,'role',a.role,'status',a.status,'occurredAt',a.occurred_at)
    FROM public.membership_audit a WHERE organization_id=target_organization AND (before_id IS NULL OR a.id<before_id) ORDER BY a.id DESC LIMIT least(100,greatest(1,coalesce(page_size,20)));
END;
$$;
CREATE OR REPLACE FUNCTION public.visible_organization_events(target_organization uuid,after_date date DEFAULT NULL,after_id uuid DEFAULT NULL,page_size integer DEFAULT 12) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF (after_date IS NULL)<>(after_id IS NULL) THEN RAISE EXCEPTION 'Invalid event page' USING ERRCODE='22023'; END IF;
  RETURN QUERY WITH candidates AS (
    SELECT e.id FROM public.events e JOIN public.organizations o ON o.id=e.organization_id WHERE e.organization_id=target_organization
      AND (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id))
      AND (after_date IS NULL OR (e.event_date,e.id)>(after_date,after_id))
    ORDER BY e.event_date,e.id LIMIT least(50,greatest(1,coalesce(page_size,12)))
  ) SELECT to_jsonb(v)||jsonb_build_object('description',left(v.description,300)) FROM candidates c
    CROSS JOIN LATERAL public.visible_events(event_key=>c.id::text,period_filter=>'ALL',page_size=>1) v ORDER BY v.event_date,v.id;
END;
$$;
REVOKE ALL ON TABLE public.membership_audit FROM PUBLIC,anon,authenticated;
GRANT SELECT ON TABLE public.membership_audit TO authenticated;
REVOKE ALL ON FUNCTION public.app_guard_org_settings(),public.app_membership_settings_guard(),public.app_membership_delete_scope_guard(),public.app_membership_audit(),public.app_membership_audit_immutable(),public.app_visible_member_name(uuid),
  public.save_organization_profile(uuid,jsonb,integer),public.visible_organizations(text,text,boolean,boolean,text,uuid,integer,text),public.change_own_membership(uuid,text),
  public.review_organization_membership(uuid,uuid,text,integer,text),public.organization_members(uuid,text,uuid,integer),public.organization_membership_history(uuid,bigint,integer),public.visible_organization_events(uuid,date,uuid,integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.visible_organization_categories() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visible_organizations(text,text,boolean,boolean,text,uuid,integer,text),public.visible_organization_categories() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.visible_organization_events(uuid,date,uuid,integer) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_organization_profile(uuid,jsonb,integer),public.change_own_membership(uuid,text),public.review_organization_membership(uuid,uuid,text,integer,text),
  public.organization_members(uuid,text,uuid,integer),public.organization_membership_history(uuid,bigint,integer) TO authenticated;
