-- Forward-only event editing/cancellation. Existing participation is retained.
-- Constant defaults add no historical rewrite; no existing event is cancelled.
ALTER TABLE public.events
  ADD COLUMN revision integer NOT NULL DEFAULT 1,
  ADD COLUMN cancelled_at timestamptz,
  ADD COLUMN cancelled_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN cancellation_reason text;

-- Keep manager reads and publication, but route changes through scoped,
-- revision-checked transactions. Deletion cannot erase participation history.
DROP POLICY events_manage ON public.events;
CREATE POLICY events_manager_read ON public.events FOR SELECT TO authenticated USING
  (public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
CREATE POLICY events_manager_create ON public.events FOR INSERT TO authenticated WITH CHECK
  (public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));

CREATE FUNCTION public.app_event_revision() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF TG_OP='INSERT' THEN
    NEW.revision:=1; NEW.cancelled_at:=NULL; NEW.cancelled_by:=NULL; NEW.cancellation_reason:=NULL;
  ELSE NEW.revision:=OLD.revision+1;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_event_revision BEFORE INSERT OR UPDATE ON public.events
  FOR EACH ROW EXECUTE FUNCTION public.app_event_revision();
REVOKE ALL ON FUNCTION public.app_event_revision() FROM PUBLIC,anon,authenticated;

-- One bounded batch enriches existing event projections without changing their
-- return types or exposing the private cancellation actor/internal event links.
CREATE FUNCTION public.event_lifecycle(event_ids uuid[],include_details boolean DEFAULT false)
RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF event_ids IS NULL OR cardinality(event_ids)>50 OR array_ndims(event_ids)>1 OR include_details IS NULL THEN
    RAISE EXCEPTION 'Invalid event page' USING ERRCODE='22023';
  END IF;
  -- Details and revision must share a snapshot: joining a later revision onto
  -- an earlier read could let a stale editor silently overwrite another save.
  RETURN QUERY SELECT to_jsonb(v)||jsonb_build_object('revision',e.revision,'cancelled_at',e.cancelled_at,
    'cancellation_reason',e.cancellation_reason,'description',CASE WHEN include_details THEN v.description ELSE left(v.description,300) END)
    FROM public.events e CROSS JOIN LATERAL public.visible_events(event_key=>e.id::text,period_filter=>'ALL',page_size=>1) v
    WHERE e.id=ANY(event_ids);
END;
$$;

CREATE FUNCTION public.save_event_details(target_event uuid,document jsonb,expected_revision integer)
RETURNS public.events LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; active_count bigint; starts_at timestamptz; previous_start timestamptz; field text;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
  END IF;
  IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN
    RAISE EXCEPTION 'Event changed since this editor was opened' USING ERRCODE='40001';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Cancelled events are read only' USING ERRCODE='23514'; END IF;
  IF document IS NULL OR jsonb_typeof(document)<>'object' THEN
    RAISE EXCEPTION 'Invalid event document' USING ERRCODE='22023';
  END IF;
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

CREATE FUNCTION public.cancel_event(target_event uuid,reason text,expected_revision integer)
RETURNS public.events LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF auth.uid() IS NULL OR NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
  END IF;
  IF reason IS NULL OR length(trim(reason)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'A public cancellation reason is required' USING ERRCODE='22023'; END IF;
  -- An exact retry preserves the original actor and time, even after a lost response.
  IF occasion.cancelled_at IS NOT NULL AND occasion.cancellation_reason=trim(reason) THEN RETURN occasion; END IF;
  IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN RAISE EXCEPTION 'Event changed' USING ERRCODE='40001'; END IF;
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Event already cancelled' USING ERRCODE='23514'; END IF;
  UPDATE public.events SET cancelled_at=now(),cancelled_by=auth.uid(),cancellation_reason=trim(reason)
    WHERE id=target_event RETURNING * INTO occasion;
  UPDATE public.event_registrations SET status='CANCELLED' WHERE event_id=target_event AND status IN ('UPCOMING','ONGOING');
  RETURN occasion;
END;
$$;

REVOKE ALL ON FUNCTION public.event_lifecycle(uuid[],boolean),public.save_event_details(uuid,jsonb,integer),public.cancel_event(uuid,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.event_lifecycle(uuid[],boolean) TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_event_details(uuid,jsonb,integer),public.cancel_event(uuid,text,integer) TO authenticated;


-- Use the same event row lock for lifecycle changes and participation.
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
  IF occasion.cancelled_at IS NOT NULL THEN RAISE EXCEPTION 'Event cancelled' USING ERRCODE='23514'; END IF;
  IF participation_role IS NULL OR participation_role NOT IN ('PARTICIPANT','COMPETITOR','VOLUNTEER')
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


-- Use the same event row lock for lifecycle changes and participation.
CREATE OR REPLACE FUNCTION public.complete_event_participation(target_event uuid, registration uuid)
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; result public.event_registrations; starts_at timestamptz;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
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
