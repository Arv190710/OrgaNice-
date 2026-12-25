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
