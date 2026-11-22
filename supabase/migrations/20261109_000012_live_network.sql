-- Forward-only network integration. Preserve existing requests/follows and consent.
-- Private projections are used because raw profiles contain hidden contact fields.
DROP POLICY "Users can view relevant connections" ON public.user_connections;
CREATE POLICY "Users can view relevant connections" ON public.user_connections FOR SELECT TO authenticated USING (auth.uid()=user_id OR auth.uid()=target_user_id);
DROP POLICY "User follows are readable" ON public.user_follows;
CREATE POLICY "User follows are readable" ON public.user_follows FOR SELECT TO authenticated USING (auth.uid()=user_id);
DROP POLICY "Organization follows are viewable" ON public.organization_follows;
CREATE POLICY "Organization follows are viewable" ON public.organization_follows FOR SELECT TO authenticated USING (auth.uid()=user_id);

CREATE OR REPLACE FUNCTION public.app_guard_network_target() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_TABLE_NAME='organization_follows' THEN
      IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=NEW.organization_id AND (is_public OR verified_status='VERIFIED' OR public.app_is_org_member(id))) THEN
        RAISE EXCEPTION 'Organization unavailable' USING ERRCODE='42501';
      END IF;
    ELSIF public.visible_profile(NEW.target_user_id) IS NULL THEN RAISE EXCEPTION 'Profile unavailable' USING ERRCODE='42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_network_target BEFORE INSERT ON public.user_connections FOR EACH ROW EXECUTE FUNCTION public.app_guard_network_target();
CREATE TRIGGER app_guard_network_target BEFORE INSERT ON public.user_follows FOR EACH ROW EXECUTE FUNCTION public.app_guard_network_target();
CREATE TRIGGER app_guard_network_target BEFORE INSERT ON public.organization_follows FOR EACH ROW EXECUTE FUNCTION public.app_guard_network_target();

CREATE OR REPLACE FUNCTION public.network_relationship(target_person uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE relation public.user_connections; available boolean;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO relation FROM public.user_connections WHERE (user_id=auth.uid() AND target_user_id=target_person) OR (target_user_id=auth.uid() AND user_id=target_person)
    ORDER BY CASE status WHEN 'CONNECTED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,created_at,id LIMIT 1;
  available:=public.visible_profile(target_person) IS NOT NULL;
  RETURN jsonb_build_object('targetId',target_person,'state',CASE WHEN relation.status='CONNECTED' THEN 'CONNECTED' WHEN relation.status='REJECTED' THEN 'DECLINED' WHEN relation.status='PENDING' AND relation.user_id=auth.uid() THEN 'OUTGOING' WHEN relation.status='PENDING' THEN 'INCOMING' ELSE 'NONE' END,
    'connectionId',relation.id,'connectionStatus',relation.status,'following',EXISTS(SELECT 1 FROM public.user_follows WHERE user_id=auth.uid() AND target_user_id=target_person),
    'profileAvailable',available,'canRequest',available AND target_person<>auth.uid() AND relation.id IS NULL);
END;
$$;

CREATE OR REPLACE FUNCTION public.change_network_connection(target_person uuid,connection_action text,expected_connection uuid DEFAULT NULL,expected_status text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE relation public.user_connections;
BEGIN
  IF auth.uid() IS NULL OR target_person IS NULL OR target_person=auth.uid() THEN RAISE EXCEPTION 'Choose another person' USING ERRCODE='42501'; END IF;
  IF connection_action IS NULL OR connection_action NOT IN ('REQUEST','ACCEPT','DECLINE','CANCEL','DISCONNECT','CLEAR') THEN RAISE EXCEPTION 'Invalid connection action' USING ERRCODE='22023'; END IF;
  -- Same pair lock as the existing consent trigger; reverse requests never auto-accept.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(least(auth.uid(),target_person)::text||':'||greatest(auth.uid(),target_person)::text,0));
  SELECT * INTO relation FROM public.user_connections WHERE (user_id=auth.uid() AND target_user_id=target_person) OR (target_user_id=auth.uid() AND user_id=target_person)
    ORDER BY CASE status WHEN 'CONNECTED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,created_at,id LIMIT 1 FOR UPDATE;
  IF connection_action='REQUEST' THEN
    IF expected_connection IS NOT NULL OR expected_status IS NOT NULL THEN RAISE EXCEPTION 'Unexpected connection reference' USING ERRCODE='22023'; END IF;
    IF relation.id IS NOT NULL THEN RETURN public.network_relationship(target_person); END IF;
    IF public.visible_profile(target_person) IS NULL THEN RAISE EXCEPTION 'Profile unavailable' USING ERRCODE='42501'; END IF;
    INSERT INTO public.user_connections(user_id,target_user_id,status) VALUES(auth.uid(),target_person,'PENDING');
  ELSE
    IF relation.id IS NULL OR expected_connection IS DISTINCT FROM relation.id OR expected_status IS DISTINCT FROM relation.status THEN RAISE EXCEPTION 'Connection changed' USING ERRCODE='40001'; END IF;
    IF connection_action IN ('ACCEPT','DECLINE') AND relation.status='PENDING' AND relation.target_user_id=auth.uid() THEN
      UPDATE public.user_connections SET status=CASE WHEN connection_action='ACCEPT' THEN 'CONNECTED' ELSE 'REJECTED' END WHERE id=relation.id;
    ELSIF (connection_action='CANCEL' AND relation.status='PENDING' AND relation.user_id=auth.uid()) OR (connection_action='DISCONNECT' AND relation.status='CONNECTED') OR (connection_action='CLEAR' AND relation.status='REJECTED') THEN
      -- Pre-consent installations could contain both directions. End the entire
      -- approved/declined pair so a legacy duplicate cannot retain shared access.
      DELETE FROM public.user_connections WHERE CASE WHEN connection_action IN ('DISCONNECT','CLEAR') THEN
        (user_id=auth.uid() AND target_user_id=target_person) OR (target_user_id=auth.uid() AND user_id=target_person) ELSE id=relation.id END;
    ELSE RAISE EXCEPTION 'Connection action not permitted' USING ERRCODE='42501'; END IF;
  END IF;
  RETURN public.network_relationship(target_person);
END;
$$;

CREATE OR REPLACE FUNCTION public.set_network_follow(target_kind text,target_id uuid,make_following boolean) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF target_id IS NULL OR target_kind IS NULL OR target_kind NOT IN ('PERSON','ORGANIZATION') OR make_following IS NULL THEN RAISE EXCEPTION 'Invalid follow choice' USING ERRCODE='22023'; END IF;
  IF target_kind='PERSON' THEN
    IF target_id=auth.uid() THEN RAISE EXCEPTION 'Choose another person' USING ERRCODE='22023'; END IF;
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('person-follow:'||auth.uid()::text||':'||target_id::text,0));
    IF make_following THEN
      IF public.visible_profile(target_id) IS NULL THEN RAISE EXCEPTION 'Profile unavailable' USING ERRCODE='42501'; END IF;
      INSERT INTO public.user_follows(user_id,target_user_id) VALUES(auth.uid(),target_id) ON CONFLICT(user_id,target_user_id) DO NOTHING;
    ELSE DELETE FROM public.user_follows WHERE user_id=auth.uid() AND target_user_id=target_id; END IF;
  ELSE
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('organization-follow:'||auth.uid()::text||':'||target_id::text,0));
    IF make_following THEN
      IF NOT EXISTS(SELECT 1 FROM public.organizations WHERE id=target_id AND (is_public OR verified_status='VERIFIED' OR public.app_is_org_member(id))) THEN RAISE EXCEPTION 'Organization unavailable' USING ERRCODE='42501'; END IF;
      INSERT INTO public.organization_follows(user_id,organization_id) VALUES(auth.uid(),target_id) ON CONFLICT(user_id,organization_id) DO NOTHING;
    ELSE DELETE FROM public.organization_follows WHERE user_id=auth.uid() AND organization_id=target_id; END IF;
  END IF;
  RETURN make_following;
END;
$$;

CREATE OR REPLACE FUNCTION public.network_summary() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  RETURN (WITH canonical AS (
    SELECT DISTINCT ON (CASE WHEN user_id=auth.uid() THEN target_user_id ELSE user_id END) * FROM public.user_connections WHERE auth.uid() IN (user_id,target_user_id)
    ORDER BY CASE WHEN user_id=auth.uid() THEN target_user_id ELSE user_id END,CASE status WHEN 'CONNECTED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,created_at,id
  ) SELECT jsonb_build_object('connections',(SELECT count(*) FROM canonical WHERE status='CONNECTED'),
    'incoming',(SELECT count(*) FROM canonical WHERE status='PENDING' AND target_user_id=auth.uid()),'outgoing',(SELECT count(*) FROM canonical WHERE status='PENDING' AND user_id=auth.uid()),
    'followedPeople',(SELECT count(*) FROM public.user_follows WHERE user_id=auth.uid()),'followedOrganizations',(SELECT count(*) FROM public.organization_follows WHERE user_id=auth.uid())));
END;
$$;

CREATE OR REPLACE FUNCTION public.network_people(view_filter text DEFAULT 'DISCOVER',search_text text DEFAULT '',institution_filter text DEFAULT '',after_id uuid DEFAULT NULL,page_size integer DEFAULT 12) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF view_filter IS NULL OR view_filter NOT IN ('DISCOVER','CONNECTIONS','FOLLOWING','REQUESTS','SENT') OR search_text IS NULL OR length(search_text)>100 OR institution_filter IS NULL OR length(institution_filter)>150 THEN RAISE EXCEPTION 'Invalid people filters' USING ERRCODE='22023'; END IF;
  RETURN QUERY WITH candidates AS (
    SELECT p.id,p.full_name,p.handle,p.avatar_url,c.status,c.user_id,c.target_user_id,public.visible_profile(p.id) AS profile
    FROM public.profiles p LEFT JOIN LATERAL (SELECT relation.* FROM public.user_connections relation WHERE (relation.user_id=auth.uid() AND relation.target_user_id=p.id) OR (relation.target_user_id=auth.uid() AND relation.user_id=p.id)
      ORDER BY CASE relation.status WHEN 'CONNECTED' THEN 0 WHEN 'PENDING' THEN 1 ELSE 2 END,relation.created_at,relation.id LIMIT 1) c ON true
    WHERE p.id<>auth.uid() AND (after_id IS NULL OR p.id>after_id) AND CASE view_filter
      WHEN 'DISCOVER' THEN p.is_discoverable OR c.status='CONNECTED'
      WHEN 'CONNECTIONS' THEN c.status='CONNECTED'
      WHEN 'FOLLOWING' THEN EXISTS(SELECT 1 FROM public.user_follows WHERE user_id=auth.uid() AND target_user_id=p.id)
      WHEN 'REQUESTS' THEN (c.status='PENDING' AND c.target_user_id=auth.uid()) OR c.status='REJECTED'
      WHEN 'SENT' THEN c.status='PENDING' AND c.user_id=auth.uid() END
  ), projected AS (
    SELECT c.id,jsonb_build_object('id',c.id,'name',CASE WHEN c.profile IS NOT NULL OR c.status='PENDING' THEN c.full_name ELSE 'Private person' END,
      'handle',CASE WHEN c.profile IS NOT NULL OR c.status='PENDING' THEN c.handle ELSE '' END,
      'avatarUrl',CASE WHEN c.profile IS NOT NULL OR c.status='PENDING' THEN c.avatar_url END,'headline',coalesce(c.profile->>'headline',''),
      'institution',c.profile->>'institutionAffiliation','skills',coalesce(c.profile->'skills','[]'::jsonb),'profileAvailable',c.profile IS NOT NULL,
      'requestIdentity',c.profile IS NULL AND c.status='PENDING','relationship',public.network_relationship(c.id)) AS document
    FROM candidates c
  ) SELECT p.document FROM projected p WHERE (btrim(search_text)='' OR strpos(lower(p.document->>'name'||' '||(p.document->>'handle')||' '||(p.document->>'headline')||' '||coalesce(p.document->>'institution','')||' '||(p.document->'skills')::text),lower(btrim(search_text)))>0)
    AND (btrim(institution_filter)='' OR p.document->>'institution'=btrim(institution_filter)) ORDER BY p.id LIMIT least(25,greatest(1,coalesce(page_size,12)));
END;
$$;

CREATE OR REPLACE FUNCTION public.network_organizations(search_text text DEFAULT '',following_only boolean DEFAULT false,after_id uuid DEFAULT NULL,page_size integer DEFAULT 12) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF search_text IS NULL OR length(search_text)>100 THEN RAISE EXCEPTION 'Invalid organization search' USING ERRCODE='22023'; END IF;
  RETURN QUERY WITH candidates AS (
    SELECT o.*, (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id)) AS available,
      EXISTS(SELECT 1 FROM public.organization_follows WHERE user_id=auth.uid() AND organization_id=o.id) AS following FROM public.organizations o
  ), projected AS (
    SELECT o.id,jsonb_build_object('id',o.id,'name',CASE WHEN available THEN o.name ELSE 'Private organization' END,'category',CASE WHEN available THEN o.category ELSE '' END,
      'mission',CASE WHEN available THEN left(coalesce(o.mission,''),300) ELSE '' END,'logoUrl',CASE WHEN available THEN o.logo_url END,'available',available,'following',following,'verified',available AND o.verified_status='VERIFIED') AS document
    FROM candidates o WHERE (available OR following) AND (NOT coalesce(following_only,false) OR following) AND (after_id IS NULL OR o.id>after_id)
  ) SELECT p.document FROM projected p WHERE btrim(search_text)='' OR strpos(lower(p.document->>'name'||' '||(p.document->>'category')||' '||(p.document->>'mission')),lower(btrim(search_text)))>0 ORDER BY p.id LIMIT least(25,greatest(1,coalesce(page_size,12)));
END;
$$;

CREATE OR REPLACE FUNCTION public.network_organization_follow(target_organization uuid) RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  RETURN EXISTS(SELECT 1 FROM public.organization_follows WHERE user_id=auth.uid() AND organization_id=target_organization);
END;
$$;
REVOKE ALL ON FUNCTION public.app_guard_network_target() FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.network_relationship(uuid),public.change_network_connection(uuid,text,uuid,text),public.set_network_follow(text,uuid,boolean),public.network_summary(),public.network_people(text,text,text,uuid,integer),public.network_organizations(text,boolean,uuid,integer),public.network_organization_follow(uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.network_relationship(uuid),public.change_network_connection(uuid,text,uuid,text),public.set_network_follow(text,uuid,boolean),public.network_summary(),public.network_people(text,text,text,uuid,integer),public.network_organizations(text,boolean,uuid,integer),public.network_organization_follow(uuid) TO authenticated;
