-- Public event read model: bounded discovery, real capacity counts and only the
-- current viewer's participation. Private organizations stay behind membership.
CREATE INDEX IF NOT EXISTS events_date_id_idx ON public.events(event_date,id);
CREATE INDEX IF NOT EXISTS events_organization_idx ON public.events(organization_id);
CREATE INDEX IF NOT EXISTS registrations_event_status_idx ON public.event_registrations(event_id,status);
CREATE INDEX IF NOT EXISTS events_search_idx ON public.events USING gin
  (to_tsvector('simple',title || ' ' || description || ' ' || location));

CREATE OR REPLACE FUNCTION public.app_can_view_event(event_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT EXISTS(SELECT 1 FROM public.events e JOIN public.organizations o ON o.id=e.organization_id
    WHERE e.id=event_id AND (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id)));
$$;
-- Public readers use the explicit projection. Raw rows include internal links
-- and are kept to the scoped managers allowed by events_manage.
DROP POLICY events_read ON public.events;
DROP POLICY reviews_read ON public.event_reviews;
CREATE POLICY reviews_read ON public.event_reviews FOR SELECT USING (public.app_can_view_event(event_id));
DROP POLICY journals_read ON public.event_journals;
CREATE POLICY journals_read ON public.event_journals FOR SELECT USING
  ((status='PUBLISHED' AND public.app_can_view_event(event_id)) OR
    public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
-- The trigger checks relation consistency; completed/self participation is
-- independently required by the INSERT policy. It must not need raw event reads.
ALTER FUNCTION public.app_guard_review() SECURITY DEFINER;

CREATE OR REPLACE FUNCTION public.app_validate_event() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF length(trim(NEW.title)) NOT BETWEEN 2 AND 150 OR length(NEW.slug) NOT BETWEEN 2 AND 120
    OR NEW.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(trim(NEW.description)) NOT BETWEEN 1 AND 10000
    OR length(trim(NEW.location)) NOT BETWEEN 1 AND 300 OR NEW.max_participants IS NULL
    OR NEW.max_participants NOT BETWEEN 1 AND 100000 OR NEW.fee IS NULL OR NEW.fee < 0 OR NEW.fee > 1000000000
    OR cardinality(NEW.registration_roles) NOT BETWEEN 1 AND 3
    OR array_ndims(NEW.registration_roles) <> 1
    OR cardinality(NEW.registration_roles) <> (SELECT count(DISTINCT role) FROM unnest(NEW.registration_roles) role)
    OR NOT (NEW.registration_roles <@ ARRAY['PARTICIPANT','COMPETITOR','VOLUNTEER']::text[])
    OR array_position(NEW.registration_roles,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid event details, capacity, fee or registration roles' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_validate_event BEFORE INSERT OR UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.app_validate_event();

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
    public.app_has_org_role(e.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']),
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
REVOKE ALL ON FUNCTION public.visible_events(text,text,text,text,text,date,uuid,integer,text),public.app_validate_event() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.visible_events(text,text,text,text,text,date,uuid,integer,text) TO anon,authenticated;

-- Publishing an organization's events is an explicit decision by its owner or
-- administrator. Verification already makes its public representation visible.
CREATE FUNCTION public.set_organization_visibility(target_organization uuid, make_public boolean)
RETURNS public.organizations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE organization public.organizations;
BEGIN
  SELECT * INTO organization FROM public.organizations WHERE id=target_organization FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Organization not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_role(target_organization,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Only organization owners and administrators may change visibility' USING ERRCODE='42501';
  END IF;
  IF make_public IS NULL OR (NOT make_public AND organization.verified_status='VERIFIED') THEN
    RAISE EXCEPTION 'Verified institutional representation remains public' USING ERRCODE='23514';
  END IF;
  UPDATE public.organizations SET is_public=make_public WHERE id=target_organization RETURNING * INTO organization;
  RETURN organization;
END;
$$;
REVOKE ALL ON FUNCTION public.set_organization_visibility(uuid,boolean) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.set_organization_visibility(uuid,boolean) TO authenticated;
