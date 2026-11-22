-- Forward-only expansion. Existing records are retained; no destructive backfill.
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS role_title text NOT NULL DEFAULT '';
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS email_notifications boolean NOT NULL DEFAULT true;
ALTER TABLE public.profiles ADD COLUMN IF NOT EXISTS profile_revision integer NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.app_profile_http_url(value text) RETURNS boolean
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT value IS NULL OR value = '' OR (length(value) <= 1000 AND value !~ '[[:cntrl:][:space:]]'
    AND value ~* '^https?://([a-z0-9]([a-z0-9.-]*[a-z0-9])?|\[[0-9a-f:]+\])(:[0-9]{1,5})?([/?#][^[:space:]]*)?$');
$$;

CREATE OR REPLACE FUNCTION public.app_validate_profile_settings() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE entry record;
BEGIN
  IF NEW.profile_revision IS DISTINCT FROM OLD.profile_revision THEN
    RAISE EXCEPTION 'The profile revision is server managed' USING ERRCODE = '42501';
  END IF;
  IF OLD.profile_revision >= 2147483647 THEN RAISE EXCEPTION 'Profile revision limit reached' USING ERRCODE = '22023'; END IF;
  -- Validate changed settings. Legacy records are not rewritten during migration.
  IF ROW(NEW.full_name,NEW.handle,NEW.role_title,NEW.bio,NEW.institution_affiliation,NEW.academic_year,
    NEW.avatar_url,NEW.cover_photo_url,NEW.skills,NEW.event_preferences,NEW.social_links,NEW.field_visibility)
    IS DISTINCT FROM ROW(OLD.full_name,OLD.handle,OLD.role_title,OLD.bio,OLD.institution_affiliation,OLD.academic_year,
    OLD.avatar_url,OLD.cover_photo_url,OLD.skills,OLD.event_preferences,OLD.social_links,OLD.field_visibility) THEN
    NEW.full_name := btrim(NEW.full_name); NEW.handle := lower(ltrim(btrim(NEW.handle),'@'));
    NEW.role_title := btrim(NEW.role_title);
    IF length(NEW.full_name) NOT BETWEEN 2 AND 100 OR NEW.handle !~ '^[a-z0-9][a-z0-9_-]{1,39}$'
      OR length(NEW.role_title) > 100 OR length(coalesce(NEW.bio,'')) > 2000
      OR length(coalesce(NEW.institution_affiliation,'')) > 150 OR length(coalesce(NEW.academic_year,'')) > 60
      OR NOT public.app_profile_http_url(NEW.avatar_url) OR NOT public.app_profile_http_url(NEW.cover_photo_url) THEN
      RAISE EXCEPTION 'Invalid profile details or media URL' USING ERRCODE = '22023';
    END IF;
    PERFORM pg_advisory_xact_lock(hashtextextended(NEW.handle, 107));
    IF EXISTS (SELECT 1 FROM public.profiles WHERE id <> NEW.id AND lower(ltrim(btrim(handle),'@')) = NEW.handle) THEN
      RAISE EXCEPTION 'Handle already in use' USING ERRCODE = '23505';
    END IF;
    IF cardinality(NEW.skills) > 20 OR cardinality(NEW.event_preferences) > 30 THEN
      RAISE EXCEPTION 'Too many profile topics' USING ERRCODE = '22023';
    END IF;
    IF coalesce(array_ndims(NEW.skills),1) <> 1 OR coalesce(array_ndims(NEW.event_preferences),1) <> 1 THEN
      RAISE EXCEPTION 'Profile topics must be flat lists' USING ERRCODE = '22023';
    END IF;
    FOR entry IN SELECT unnest(coalesce(NEW.skills,'{}'::text[]) || coalesce(NEW.event_preferences,'{}'::text[])) AS value LOOP
      IF entry.value IS NULL OR length(btrim(entry.value)) NOT BETWEEN 1 AND 60 THEN
        RAISE EXCEPTION 'Invalid profile topic' USING ERRCODE = '22023';
      END IF;
    END LOOP;
    IF (SELECT count(*) <> count(DISTINCT lower(btrim(value))) FROM unnest(NEW.skills) value)
      OR (SELECT count(*) <> count(DISTINCT lower(btrim(value))) FROM unnest(NEW.event_preferences) value) THEN
      RAISE EXCEPTION 'Profile topics must be a unique flat list' USING ERRCODE = '22023';
    END IF;
    IF coalesce(jsonb_typeof(NEW.social_links),'object') <> 'object' THEN RAISE EXCEPTION 'Invalid social links' USING ERRCODE = '22023'; END IF;
    FOR entry IN SELECT key,value FROM jsonb_each(coalesce(NEW.social_links,'{}'::jsonb)) LOOP
      IF entry.key NOT IN ('github','linkedin','instagram','x','website') OR jsonb_typeof(entry.value) <> 'string'
        OR (NOT public.app_profile_http_url(entry.value #>> '{}') AND NOT (entry.key <> 'website' AND entry.value #>> '{}' ~ '^@?[a-zA-Z0-9_.-]{1,100}$')) THEN
        RAISE EXCEPTION 'Invalid social link' USING ERRCODE = '22023';
      END IF;
    END LOOP;
    IF coalesce(jsonb_typeof(NEW.field_visibility),'object') <> 'object' THEN RAISE EXCEPTION 'Invalid field visibility' USING ERRCODE = '22023'; END IF;
    FOR entry IN SELECT key,value FROM jsonb_each(coalesce(NEW.field_visibility,'{}'::jsonb)) LOOP
      IF entry.key NOT IN ('email','institutionAffiliation','academicYear','skills','socialLinks','eventPreferences','registeredEvents')
        OR jsonb_typeof(entry.value) <> 'string' OR entry.value #>> '{}' NOT IN ('PUBLIC','CONNECTIONS_ONLY','PRIVATE') THEN
        RAISE EXCEPTION 'Invalid field visibility' USING ERRCODE = '22023';
      END IF;
    END LOOP;
  END IF;
  NEW.profile_revision := OLD.profile_revision + 1;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_validate_profile_settings BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.app_validate_profile_settings();

CREATE OR REPLACE FUNCTION public.save_profile_settings(document jsonb, expected_revision integer) RETURNS public.profiles
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.profiles; key_name text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF document IS NULL OR jsonb_typeof(document) <> 'object' OR octet_length(document::text) > 16384 THEN
    RAISE EXCEPTION 'Invalid profile document' USING ERRCODE = '22023';
  END IF;
  IF (SELECT count(*) FROM jsonb_object_keys(document)) <> 14 OR EXISTS (SELECT 1 FROM jsonb_object_keys(document) key WHERE key NOT IN
    ('fullName','handle','headline','bio','institutionAffiliation','academicYear','avatarUrl','coverPhotoUrl','skills','eventPreferences','socialLinks','fieldVisibility','emailNotifications','isDiscoverable')) THEN
    RAISE EXCEPTION 'Unexpected profile fields' USING ERRCODE = '22023';
  END IF;
  FOREACH key_name IN ARRAY ARRAY['fullName','handle','headline','bio','institutionAffiliation','academicYear','avatarUrl','coverPhotoUrl'] LOOP
    IF jsonb_typeof(document->key_name) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid profile text' USING ERRCODE = '22023'; END IF;
  END LOOP;
  IF jsonb_typeof(document->'skills') IS DISTINCT FROM 'array' OR jsonb_typeof(document->'eventPreferences') IS DISTINCT FROM 'array'
    OR jsonb_typeof(document->'socialLinks') IS DISTINCT FROM 'object' OR jsonb_typeof(document->'fieldVisibility') IS DISTINCT FROM 'object'
    OR jsonb_typeof(document->'emailNotifications') IS DISTINCT FROM 'boolean' OR jsonb_typeof(document->'isDiscoverable') IS DISTINCT FROM 'boolean' THEN
    RAISE EXCEPTION 'Invalid profile field types' USING ERRCODE = '22023';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(document->'skills') value WHERE jsonb_typeof(value) <> 'string')
    OR EXISTS (SELECT 1 FROM jsonb_array_elements(document->'eventPreferences') value WHERE jsonb_typeof(value) <> 'string')
    OR (SELECT count(*) FROM jsonb_object_keys(document->'fieldVisibility')) <> 7 THEN
    RAISE EXCEPTION 'Invalid profile lists or visibility' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO result FROM public.profiles WHERE id = auth.uid() FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Profile not found' USING ERRCODE = 'P0002'; END IF;
  IF expected_revision IS NULL OR expected_revision <> result.profile_revision THEN RAISE EXCEPTION 'Profile changed in another tab' USING ERRCODE = '40001'; END IF;
  UPDATE public.profiles SET full_name=document->>'fullName',handle=document->>'handle',role_title=document->>'headline',bio=document->>'bio',
    institution_affiliation=document->>'institutionAffiliation',academic_year=document->>'academicYear',avatar_url=nullif(document->>'avatarUrl',''),cover_photo_url=nullif(document->>'coverPhotoUrl',''),
    skills=ARRAY(SELECT btrim(jsonb_array_elements_text(document->'skills'))),event_preferences=ARRAY(SELECT btrim(jsonb_array_elements_text(document->'eventPreferences'))),
    social_links=document->'socialLinks',field_visibility=document->'fieldVisibility',email_notifications=(document->>'emailNotifications')::boolean,is_discoverable=(document->>'isDiscoverable')::boolean
    WHERE id=auth.uid() RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_profile(profile_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT jsonb_build_object('id',p.id,'fullName',p.full_name,'handle',p.handle,'headline',p.role_title,'bio',coalesce(p.bio,''),
    'avatarUrl',p.avatar_url,'coverPhotoUrl',p.cover_photo_url,'isInstitutionVerified',coalesce(p.is_institution_verified,false),
    'institutionAffiliation',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'institutionAffiliation','PUBLIC')) THEN p.institution_affiliation END,
    'academicYear',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'academicYear','PUBLIC')) THEN p.academic_year END,
    'email',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'email','PRIVATE')) THEN p.email END,
    'skills',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'skills','PUBLIC')) THEN coalesce(p.skills,'{}'::text[]) ELSE '{}'::text[] END,
    'eventPreferences',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'eventPreferences','PUBLIC')) THEN coalesce(p.event_preferences,'{}'::text[]) ELSE '{}'::text[] END,
    'socialLinks',CASE WHEN public.app_profile_field_visible(p.id,coalesce(p.field_visibility->>'socialLinks','PUBLIC')) THEN coalesce(p.social_links,'{}'::jsonb) ELSE '{}'::jsonb END,
    'canEdit',coalesce(p.id=auth.uid(),false),'isPublic',p.is_discoverable)
  FROM public.profiles p WHERE p.id=profile_key AND (p.is_discoverable OR p.id=auth.uid() OR public.app_are_connected(p.id));
$$;
REVOKE ALL ON FUNCTION public.save_profile_settings(jsonb,integer),public.visible_profile(uuid),public.app_profile_http_url(text),public.app_validate_profile_settings() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.save_profile_settings(jsonb,integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.visible_profile(uuid) TO anon,authenticated;
