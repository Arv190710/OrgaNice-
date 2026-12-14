-- Enable COMMITTEE_MEMBER as an optional public event registration role
-- and add authorized RPCs for two-way partner invitations and discovery.

CREATE OR REPLACE FUNCTION public.app_validate_event() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF length(trim(NEW.title)) NOT BETWEEN 2 AND 150 OR length(NEW.slug) NOT BETWEEN 2 AND 120
    OR NEW.slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(trim(NEW.description)) NOT BETWEEN 1 AND 10000
    OR length(trim(NEW.location)) NOT BETWEEN 1 AND 300 OR NEW.max_participants IS NULL
    OR NEW.max_participants NOT BETWEEN 1 AND 100000 OR NEW.fee IS NULL OR NEW.fee < 0 OR NEW.fee > 1000000000
    OR cardinality(NEW.registration_roles) NOT BETWEEN 1 AND 4
    OR array_ndims(NEW.registration_roles) <> 1
    OR cardinality(NEW.registration_roles) <> (SELECT count(DISTINCT role) FROM unnest(NEW.registration_roles) role)
    OR NOT (NEW.registration_roles <@ ARRAY['PARTICIPANT','COMPETITOR','VOLUNTEER','COMMITTEE_MEMBER']::text[])
    OR array_position(NEW.registration_roles,NULL) IS NOT NULL THEN
    RAISE EXCEPTION 'Invalid event details, capacity, fee or registration roles' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.register_for_event(target_event uuid, participation_role text DEFAULT 'PARTICIPANT')
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE occasion public.events; result public.event_registrations; participant_count bigint;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL OR NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = occasion.organization_id
    AND (is_public OR verified_status = 'VERIFIED' OR public.app_is_org_member(id))) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Event cancelled' USING ERRCODE = '23514'; END IF;
  IF participation_role IS NULL OR participation_role NOT IN ('PARTICIPANT','COMPETITOR','VOLUNTEER','COMMITTEE_MEMBER')
    OR NOT (participation_role = ANY(occasion.registration_roles)) THEN
    RAISE EXCEPTION 'This role is not open for registration' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO result FROM public.event_registrations WHERE event_id = target_event AND user_id = auth.uid();
  IF result.id IS NOT NULL AND result.status NOT IN ('WITHDRAWN','CANCELLED') THEN
    IF result.role <> participation_role THEN RAISE EXCEPTION 'You already registered with another role' USING ERRCODE = '23505'; END IF;
    RETURN result;
  END IF;
  IF occasion.registration_deadline <= now() OR occasion.event_date < (now() AT TIME ZONE 'Asia/Jakarta')::date THEN
    RAISE EXCEPTION 'Registration is closed' USING ERRCODE = '23514';
  END IF;
  SELECT count(*) INTO participant_count FROM public.event_registrations
    WHERE event_id = target_event AND status NOT IN ('WITHDRAWN','CANCELLED');
  IF occasion.max_participants IS NULL OR occasion.max_participants < 1 OR participant_count >= occasion.max_participants THEN
    RAISE EXCEPTION 'Event has reached capacity' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.event_registrations(event_id,user_id,role,status) VALUES(target_event,auth.uid(),participation_role,'UPCOMING')
    ON CONFLICT (event_id,user_id) DO UPDATE SET role = EXCLUDED.role, status = 'UPCOMING', registered_at = now()
    RETURNING * INTO result;
  RETURN result;
END;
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
  IF NOT public.app_has_org_role(occasion.organization_id, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE = '42501';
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
    target_event,
    target_organization,
    resolved_name,
    resolved_logo,
    partner_type,
    'UNCONFIRMED',
    nullif(trim(coalesce(partner_notes, '')), ''),
    nullif(trim(coalesce(partner_contact, '')), '')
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
  IF host_org IS NULL OR auth.uid() IS NULL OR NOT public.app_has_org_role(host_org, ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE = '42501';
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
  IF auth.uid() IS NULL OR NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER','ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Organization owner or administrator role required' USING ERRCODE = '42501';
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

CREATE OR REPLACE FUNCTION public.visible_partner_opportunities(
  search_text text DEFAULT '',
  category_filter text DEFAULT 'ALL',
  needs_committee boolean DEFAULT false,
  page_size integer DEFAULT 20
)
RETURNS TABLE(
  event_id uuid, event_title text, event_slug text, event_date date, event_time text,
  location text, is_online boolean, category text, fee numeric, max_participants integer,
  registered_count bigint, registration_roles text[], poster_url text,
  organization_id uuid, organization_name text, organization_slug text, organizer_verified boolean,
  confirmed_partner_count bigint, confirmed_partner_types text[]
)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE query tsquery;
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50
    OR length(coalesce(search_text,'')) > 100
    OR category_filter IS NULL OR length(category_filter) > 60
    OR needs_committee IS NULL THEN
    RAISE EXCEPTION 'Invalid partner discovery filters' USING ERRCODE = '22023';
  END IF;
  IF trim(coalesce(search_text,'')) <> '' THEN
    query := websearch_to_tsquery('simple', search_text);
  END IF;
  RETURN QUERY
  SELECT e.id, e.title, e.slug, e.event_date, e.event_time,
    e.location, coalesce(e.is_online, false), e.category, e.fee, e.max_participants,
    (SELECT count(*) FROM public.event_registrations r WHERE r.event_id = e.id AND r.status NOT IN ('WITHDRAWN','CANCELLED')),
    e.registration_roles, e.poster_url,
    o.id, o.name, o.slug, (o.verified_status = 'VERIFIED'),
    (SELECT count(*) FROM public.promoter_invitations p WHERE p.event_id = e.id AND p.status = 'CONFIRMED'),
    coalesce((SELECT array_agg(DISTINCT p.promoter_type ORDER BY p.promoter_type) FROM public.promoter_invitations p WHERE p.event_id = e.id AND p.status = 'CONFIRMED'), '{}'::text[])
  FROM public.events e
  JOIN public.organizations o ON o.id = e.organization_id
  WHERE e.cancelled_at IS NULL
    AND e.event_date >= (now() AT TIME ZONE 'Asia/Jakarta')::date
    AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id))
    AND (category_filter = 'ALL' OR e.category = category_filter)
    AND (NOT needs_committee OR 'COMMITTEE_MEMBER' = ANY(e.registration_roles))
    AND (query IS NULL OR to_tsvector('simple', e.title || ' ' || e.description || ' ' || e.location || ' ' || o.name) @@ query)
  ORDER BY e.event_date ASC, e.id ASC
  LIMIT page_size;
END;
$$;

REVOKE ALL ON FUNCTION public.app_validate_event(),
  public.register_for_event(uuid,text),
  public.invite_event_partner(uuid,uuid,text,text,text,text),
  public.event_partner_invitations(uuid),
  public.organization_partner_invitations(uuid),
  public.visible_partner_opportunities(text,text,boolean,integer)
FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.register_for_event(uuid,text),
  public.invite_event_partner(uuid,uuid,text,text,text,text),
  public.event_partner_invitations(uuid),
  public.organization_partner_invitations(uuid)
TO authenticated;

GRANT EXECUTE ON FUNCTION public.visible_partner_opportunities(text,text,boolean,integer)
TO anon, authenticated;
