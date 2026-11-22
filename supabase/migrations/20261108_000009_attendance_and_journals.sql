-- Attendance is confirmed by scoped event managers, never by registrants.
ALTER TABLE public.event_registrations
  ADD COLUMN completed_at timestamptz,
  ADD COLUMN completed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL;
CREATE INDEX reviews_event_created_idx ON public.event_reviews(event_id,created_at DESC,id DESC);
CREATE INDEX journals_event_updated_idx ON public.event_journals(event_id,updated_at DESC,id);
ALTER TABLE public.event_journals ADD COLUMN revision integer NOT NULL DEFAULT 1;

CREATE FUNCTION public.complete_event_participation(target_event uuid, registration uuid)
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; result public.event_registrations; starts_at timestamptz;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
  END IF;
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

CREATE FUNCTION public.event_attendance(target_event uuid, after_id uuid DEFAULT NULL, page_size integer DEFAULT 50)
RETURNS TABLE(id uuid,participant_name text,role text,status text,registered_at timestamptz,completed_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events e WHERE e.id=target_event AND
    public.app_has_org_role(e.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'])) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'Invalid page size' USING ERRCODE='22023'; END IF;
  RETURN QUERY SELECT r.id,coalesce(p.full_name,'Private participant'),r.role,r.status,r.registered_at,r.completed_at
    FROM public.event_registrations r LEFT JOIN public.visible_profiles() p ON p.id=r.user_id
    WHERE r.event_id=target_event AND (after_id IS NULL OR r.id>after_id) ORDER BY r.id LIMIT page_size;
END;
$$;

-- Keep validation at the table boundary for direct authenticated writes too.
CREATE OR REPLACE FUNCTION public.app_guard_review() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events WHERE id=NEW.event_id AND organization_id=NEW.organization_id)
    OR NEW.rating NOT BETWEEN 1 AND 5 OR NEW.organization_score NOT BETWEEN 1 AND 5
    OR NEW.communication_score NOT BETWEEN 1 AND 5 OR NEW.experience_score NOT BETWEEN 1 AND 5
    OR NEW.transparency_score NOT BETWEEN 1 AND 5 OR length(trim(NEW.comment)) NOT BETWEEN 1 AND 3000 THEN
    RAISE EXCEPTION 'Invalid review event, organization, score or feedback' USING ERRCODE='23514';
  END IF;
  NEW.comment := trim(NEW.comment); NEW.is_verified_participant := true; NEW.created_at := now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.submit_event_review(target_event uuid, review_data jsonb)
RETURNS public.event_reviews LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; previous public.event_reviews; score_key text; score_text text;
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_can_view_event(target_event) OR NOT EXISTS(
    SELECT 1 FROM public.event_registrations WHERE event_id=target_event AND user_id=auth.uid() AND status='COMPLETED') THEN
    RAISE EXCEPTION 'Completed participation required' USING ERRCODE='42501';
  END IF;
  IF review_data IS NULL OR jsonb_typeof(review_data)<>'object' OR octet_length(review_data::text)>16000 OR
    EXISTS(SELECT 1 FROM jsonb_object_keys(review_data) k WHERE k NOT IN ('rating','organizationScore','communicationScore','experienceScore','transparencyScore','comment')) OR
    jsonb_typeof(review_data->'comment') IS DISTINCT FROM 'string' OR length(trim(review_data->>'comment')) NOT BETWEEN 1 AND 3000 THEN
    RAISE EXCEPTION 'Invalid review details' USING ERRCODE='22023';
  END IF;
  FOREACH score_key IN ARRAY ARRAY['rating','organizationScore','communicationScore','experienceScore','transparencyScore'] LOOP
    score_text := review_data->>score_key;
    IF jsonb_typeof(review_data->score_key) IS DISTINCT FROM 'number' OR score_text !~ '^[1-5]$' THEN
      RAISE EXCEPTION 'Use whole scores from one to five' USING ERRCODE='22023';
    END IF;
  END LOOP;
  SELECT * INTO occasion FROM public.events WHERE id=target_event;
  INSERT INTO public.event_reviews(event_id,organization_id,user_id,rating,organization_score,communication_score,experience_score,transparency_score,comment)
    VALUES(target_event,occasion.organization_id,auth.uid(),(review_data->>'rating')::integer,(review_data->>'organizationScore')::integer,
      (review_data->>'communicationScore')::integer,(review_data->>'experienceScore')::integer,(review_data->>'transparencyScore')::integer,trim(review_data->>'comment'))
    ON CONFLICT(event_id,user_id) DO NOTHING RETURNING * INTO previous;
  IF previous.id IS NULL THEN
    SELECT * INTO previous FROM public.event_reviews WHERE event_id=target_event AND user_id=auth.uid();
    IF previous.rating<>(review_data->>'rating')::integer OR previous.comment<>trim(review_data->>'comment')
      OR previous.organization_score<>(review_data->>'organizationScore')::integer OR previous.communication_score<>(review_data->>'communicationScore')::integer
      OR previous.experience_score<>(review_data->>'experienceScore')::integer OR previous.transparency_score<>(review_data->>'transparencyScore')::integer THEN
      RAISE EXCEPTION 'You already submitted a different review' USING ERRCODE='23505';
    END IF;
  END IF;
  RETURN previous;
END;
$$;

CREATE FUNCTION public.event_reviews_page(target_event uuid, before_created timestamptz DEFAULT NULL, before_id uuid DEFAULT NULL, page_size integer DEFAULT 10)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE entries jsonb; result jsonb;
BEGIN
  IF NOT public.app_can_view_event(target_event) THEN RETURN NULL; END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR (before_created IS NULL)<>(before_id IS NULL) THEN
    RAISE EXCEPTION 'Invalid review page' USING ERRCODE='22023';
  END IF;
  SELECT coalesce(jsonb_agg(jsonb_build_object('id',r.id,'rating',r.rating,'comment',r.comment,'createdAt',r.created_at,
    'isOwn',coalesce(r.user_id=auth.uid(),false),'isVerifiedParticipant',r.is_verified_participant) ORDER BY r.created_at DESC,r.id DESC),'[]'::jsonb)
    INTO entries FROM (SELECT * FROM public.event_reviews WHERE event_id=target_event AND
      (before_created IS NULL OR (created_at,id)<(before_created,before_id)) ORDER BY created_at DESC,id DESC LIMIT page_size) r;
  SELECT jsonb_build_object('reviews',entries,'reviewCount',count(*),'averageRating',avg(rating),
    'hasReviewed',EXISTS(SELECT 1 FROM public.event_reviews WHERE event_id=target_event AND user_id=auth.uid()),
    'canReview',EXISTS(SELECT 1 FROM public.event_registrations WHERE event_id=target_event AND user_id=auth.uid() AND status='COMPLETED'))
    INTO result FROM public.event_reviews WHERE event_id=target_event;
  RETURN result;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_event_participation(uuid,uuid),public.event_attendance(uuid,uuid,integer),
  public.submit_event_review(uuid,jsonb),public.event_reviews_page(uuid,timestamptz,uuid,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_event_participation(uuid,uuid),public.event_attendance(uuid,uuid,integer),public.submit_event_review(uuid,jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.event_reviews_page(uuid,timestamptz,uuid,integer) TO anon,authenticated;

-- The editor accepts public media URLs, not private document storage objects.
CREATE FUNCTION public.app_valid_journal_url(value text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT value IS NULL OR value='' OR (length(value)<=1000 AND value ~* '^https?://[^/[:space:]]+' AND value !~ '[[:cntrl:]]');
$$;

CREATE OR REPLACE FUNCTION public.app_guard_journal() RETURNS trigger
LANGUAGE plpgsql SET search_path='' AS $$
DECLARE entry jsonb; asset text;
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events WHERE id=NEW.event_id AND organization_id=NEW.organization_id)
    OR NEW.status NOT IN ('DRAFT','PUBLISHED','ARCHIVED') OR length(trim(NEW.title)) NOT BETWEEN 2 AND 150
    OR length(trim(NEW.summary)) NOT BETWEEN 1 AND 1000 OR length(trim(NEW.content)) NOT BETWEEN 1 AND 20000
    OR NOT public.app_valid_journal_url(NEW.cover_url)
    OR cardinality(NEW.gallery_urls)>8 OR cardinality(NEW.lessons_learned)>20
    OR octet_length(jsonb_build_array(NEW.title,NEW.summary,NEW.content,NEW.cover_url,NEW.gallery_urls,NEW.metrics,NEW.milestones,NEW.sponsors,NEW.lessons_learned)::text)>65536 THEN
    RAISE EXCEPTION 'Invalid journal content, media or size' USING ERRCODE='23514';
  END IF;
  FOREACH asset IN ARRAY coalesce(NEW.gallery_urls,'{}'::text[]) LOOP
    IF asset IS NULL OR asset='' OR NOT public.app_valid_journal_url(asset) THEN RAISE EXCEPTION 'Invalid gallery URL' USING ERRCODE='23514'; END IF;
  END LOOP;
  FOREACH asset IN ARRAY coalesce(NEW.lessons_learned,'{}'::text[]) LOOP
    IF asset IS NULL OR length(trim(asset)) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid lesson' USING ERRCODE='23514'; END IF;
  END LOOP;
  IF jsonb_typeof(coalesce(NEW.metrics,'{}')) NOT IN ('array','object')
    OR jsonb_typeof(coalesce(NEW.milestones,'[]'))<>'array' OR jsonb_typeof(coalesce(NEW.sponsors,'[]'))<>'array' THEN
    RAISE EXCEPTION 'Invalid journal sections' USING ERRCODE='23514';
  END IF;
  IF jsonb_typeof(NEW.metrics)='array' THEN
    IF jsonb_array_length(NEW.metrics)>12 THEN RAISE EXCEPTION 'Too many metrics' USING ERRCODE='23514'; END IF;
    FOR entry IN SELECT * FROM jsonb_array_elements(NEW.metrics) LOOP
      IF jsonb_typeof(entry)<>'object' OR jsonb_typeof(entry->'label') IS DISTINCT FROM 'string'
        OR length(trim(entry->>'label')) NOT BETWEEN 1 AND 80 OR jsonb_typeof(entry->'value') NOT IN ('string','number')
        OR entry->'value' IS NULL OR length(entry->>'value') NOT BETWEEN 1 AND 120 THEN
        RAISE EXCEPTION 'Invalid journal metric' USING ERRCODE='23514';
      END IF;
    END LOOP;
  ELSIF jsonb_typeof(NEW.metrics)='object' AND (SELECT count(*) FROM jsonb_object_keys(NEW.metrics))>12 THEN
    RAISE EXCEPTION 'Too many metrics' USING ERRCODE='23514';
  END IF;
  IF jsonb_array_length(coalesce(NEW.milestones,'[]'))>20 OR jsonb_array_length(coalesce(NEW.sponsors,'[]'))>12 THEN
    RAISE EXCEPTION 'Too many journal entries' USING ERRCODE='23514';
  END IF;
  FOR entry IN SELECT * FROM jsonb_array_elements(coalesce(NEW.milestones,'[]')) LOOP
    IF jsonb_typeof(entry)<>'object' OR jsonb_typeof(entry->'title') IS DISTINCT FROM 'string'
      OR length(trim(entry->>'title')) NOT BETWEEN 1 AND 120 OR jsonb_typeof(entry->'description') IS DISTINCT FROM 'string'
      OR length(entry->>'description')>500 OR jsonb_typeof(entry->'achieved') IS DISTINCT FROM 'boolean' THEN
      RAISE EXCEPTION 'Invalid milestone' USING ERRCODE='23514';
    END IF;
  END LOOP;
  FOR entry IN SELECT * FROM jsonb_array_elements(coalesce(NEW.sponsors,'[]')) LOOP
    IF jsonb_typeof(entry)<>'object' OR jsonb_typeof(entry->'name') IS DISTINCT FROM 'string'
      OR length(trim(entry->>'name')) NOT BETWEEN 1 AND 120 OR NOT public.app_valid_journal_url(entry->>'logo')
      OR NOT public.app_valid_journal_url(entry->>'websiteUrl') THEN
      RAISE EXCEPTION 'Invalid sponsor attribution' USING ERRCODE='23514';
    END IF;
  END LOOP;
  IF TG_OP='INSERT' THEN
    NEW.author_id:=auth.uid(); NEW.revision:=1;
    NEW.published_at:=CASE WHEN NEW.status='PUBLISHED' THEN now() ELSE NULL END;
  ELSE
    IF NEW.author_id IS DISTINCT FROM OLD.author_id OR NEW.event_id IS DISTINCT FROM OLD.event_id
      OR NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Journal ownership cannot change' USING ERRCODE='42501';
    END IF;
    NEW.revision:=OLD.revision+1;
    NEW.published_at:=CASE WHEN NEW.status='PUBLISHED' THEN coalesce(OLD.published_at,now()) ELSE OLD.published_at END;
  END IF;
  NEW.title:=trim(NEW.title); NEW.summary:=trim(NEW.summary); NEW.content:=trim(NEW.content); NEW.updated_at:=now();
  RETURN NEW;
END;
$$;

CREATE FUNCTION public.save_event_journal(target_event uuid, document jsonb, expected_revision integer, target_journal uuid DEFAULT NULL)
RETURNS public.event_journals LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.events; result public.event_journals;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id=target_event FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Event not found' USING ERRCODE='P0002'; END IF;
  IF NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN
    RAISE EXCEPTION 'Active event management role required' USING ERRCODE='42501';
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

CREATE FUNCTION public.visible_journal(journal_key uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('id',j.id,'eventId',j.event_id,'eventTitle',e.title,'organizationId',j.organization_id,
    'organizationName',o.name,'isPublic',o.is_public OR o.verified_status='VERIFIED','organizerVerified',o.verified_status='VERIFIED',
    'title',j.title,'summary',j.summary,'content',j.content,'coverUrl',j.cover_url,'galleryUrls',coalesce(j.gallery_urls,'{}'),
    'metrics',coalesce(j.metrics,'{}'),'milestones',coalesce(j.milestones,'[]'),'sponsors',coalesce(j.sponsors,'[]'),
    'lessonsLearned',coalesce(j.lessons_learned,'{}'),'status',j.status,'publishedAt',j.published_at,'updatedAt',j.updated_at,
    'revision',j.revision,'canManage',public.app_has_org_role(j.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']))
  FROM public.event_journals j JOIN public.events e ON e.id=j.event_id JOIN public.organizations o ON o.id=j.organization_id
  WHERE j.id=journal_key AND ((j.status='PUBLISHED' AND public.app_can_view_event(e.id)) OR
    public.app_has_org_role(j.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']));
$$;
REVOKE ALL ON FUNCTION public.save_event_journal(uuid,jsonb,integer,uuid),public.visible_journal(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_event_journal(uuid,jsonb,integer,uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.visible_journal(uuid) TO anon,authenticated;
