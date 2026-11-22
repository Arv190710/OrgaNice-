-- Forward-only read projection. No registration/profile data is rewritten.
-- On a busy existing database, prebuild this same index concurrently using
-- supabase/operations/20261110_profile_participation_index.sql before upgrading.
CREATE INDEX IF NOT EXISTS registrations_profile_history_idx ON public.event_registrations(user_id,(CASE WHEN isfinite(registered_at) THEN registered_at END) DESC NULLS LAST,event_id DESC);

CREATE OR REPLACE FUNCTION public.visible_profile_participation(profile_key uuid,status_filter text DEFAULT 'ALL',before_registered timestamptz DEFAULT NULL,before_event uuid DEFAULT NULL,page_size integer DEFAULT 12,before_undated boolean DEFAULT false) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE visibility text; own_profile boolean; result jsonb;
BEGIN
  SELECT coalesce(field_visibility->>'registeredEvents','CONNECTIONS_ONLY') INTO visibility FROM public.profiles WHERE id=profile_key;
  -- NULL from a visibility predicate never authorizes an anonymous reader.
  IF public.visible_profile(profile_key) IS NULL OR public.app_profile_field_visible(profile_key,visibility) IS DISTINCT FROM true THEN RETURN NULL; END IF;
  IF status_filter IS NULL OR status_filter NOT IN ('ALL','UPCOMING','ONGOING','COMPLETED','WITHDRAWN','CANCELLED') OR before_undated IS NULL
    OR (before_undated AND (before_event IS NULL OR before_registered IS NOT NULL)) OR (NOT before_undated AND (before_registered IS NULL)<>(before_event IS NULL))
    OR (before_registered IS NOT NULL AND NOT isfinite(before_registered)) THEN RAISE EXCEPTION 'Invalid profile activity page' USING ERRCODE='22023'; END IF;
  own_profile:=coalesce(auth.uid()=profile_key,false);
  WITH personal AS (
    SELECT r.*,CASE WHEN isfinite(r.registered_at) THEN r.registered_at END AS activity_registered FROM public.event_registrations r WHERE r.user_id=profile_key
  ), candidates AS (
    SELECT r.event_id,r.activity_registered AS registered_at,left(r.role,100) AS role,left(r.status,30) AS status,CASE WHEN isfinite(r.completed_at) THEN r.completed_at END AS completed_at,e.title,
      CASE WHEN isfinite(e.event_date) THEN e.event_date END AS event_date,o.name AS organization_name,
      (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id)) AS available
    FROM personal r JOIN public.events e ON e.id=r.event_id JOIN public.organizations o ON o.id=e.organization_id
    WHERE (status_filter='ALL' OR r.status=status_filter)
      AND (own_profile OR (r.status IN ('UPCOMING','ONGOING','COMPLETED') AND (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id))))
      AND (before_event IS NULL OR (before_undated AND r.activity_registered IS NULL AND r.event_id<before_event)
        OR (NOT before_undated AND (r.activity_registered IS NULL OR (r.activity_registered,r.event_id)<(before_registered,before_event))))
    ORDER BY r.activity_registered DESC NULLS LAST,r.event_id DESC LIMIT least(25,greatest(1,coalesce(page_size,12)))
  ) SELECT jsonb_build_object('entries',coalesce(jsonb_agg(jsonb_build_object('eventId',c.event_id,'registeredAt',c.registered_at,'role',c.role,'status',c.status,
      'completedAt',c.completed_at,'available',c.available,'title',CASE WHEN c.available THEN left(c.title,150) ELSE 'Private event' END,
      'eventDate',CASE WHEN c.available THEN c.event_date END,'organizationName',CASE WHEN c.available THEN left(c.organization_name,150) END)
      ORDER BY c.registered_at DESC NULLS LAST,c.event_id DESC),'[]'::jsonb),'visibility',CASE WHEN own_profile THEN visibility END) INTO result FROM candidates c;
  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION public.visible_profile_participation(uuid,text,timestamptz,uuid,integer,boolean) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.visible_profile_participation(uuid,text,timestamptz,uuid,integer,boolean) TO anon,authenticated;
