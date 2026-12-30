-- Migration 000021: Online Attendance Check-In Codes, Announcement & Document Archives,
-- AI Meeting Minutes (Notula), Organization Verification Submissions, and Platform Admin Role Console.

-- =========================================================================
-- 1. Presensi Daring: Event Check-In Codes & Participant Self-Check-In
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.event_checkin_sessions (
  event_id UUID PRIMARY KEY REFERENCES public.events(id) ON DELETE CASCADE,
  checkin_code TEXT NOT NULL,
  is_open BOOLEAN NOT NULL DEFAULT true,
  opened_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (checkin_code ~ '^[A-Z0-9]{6}$')
);

ALTER TABLE public.event_checkin_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_checkin_sessions FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS event_checkin_sessions_deny_direct ON public.event_checkin_sessions;
CREATE POLICY event_checkin_sessions_deny_direct ON public.event_checkin_sessions
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.app_generate_checkin_code() RETURNS text
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  raw_hex text := md5(gen_random_uuid()::text || clock_timestamp()::text);
  result text := '';
  idx integer;
BEGIN
  FOR idx IN 1..6 LOOP
    result := result || substr(alphabet, (get_byte(decode(substr(raw_hex, (idx - 1) * 2 + 1, 2), 'hex'), 0) % length(alphabet)) + 1, 1);
  END LOOP;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_event_checkin_session(target_event uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
BEGIN
  SELECT * INTO occasion FROM public.events WHERE id = target_event;
  IF occasion.id IS NULL THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts')
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO sess FROM public.event_checkin_sessions WHERE event_id = target_event;
  IF sess.event_id IS NULL THEN
    RETURN jsonb_build_object(
      'eventId', target_event,
      'checkinCode', null,
      'isOpen', false,
      'updatedAt', null
    );
  END IF;
  RETURN jsonb_build_object(
    'eventId', sess.event_id,
    'checkinCode', sess.checkin_code,
    'isOpen', sess.is_open,
    'updatedAt', sess.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.rotate_event_checkin_code(target_event uuid, make_open boolean DEFAULT true) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
  next_code text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_has_org_permission(occasion.organization_id, 'publish_events_and_posts')
    AND NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Event cancelled' USING ERRCODE = '23514';
  END IF;

  next_code := public.app_generate_checkin_code();
  INSERT INTO public.event_checkin_sessions (event_id, checkin_code, is_open, opened_by, updated_at)
  VALUES (target_event, next_code, coalesce(make_open, true), auth.uid(), now())
  ON CONFLICT (event_id) DO UPDATE
    SET checkin_code = CASE WHEN coalesce(make_open, true) THEN EXCLUDED.checkin_code ELSE public.event_checkin_sessions.checkin_code END,
        is_open = coalesce(make_open, true),
        opened_by = auth.uid(),
        updated_at = now()
  RETURNING * INTO sess;

  RETURN jsonb_build_object(
    'eventId', sess.event_id,
    'checkinCode', sess.checkin_code,
    'isOpen', sess.is_open,
    'updatedAt', sess.updated_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.self_checkin_event(target_event uuid, supplied_code text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  occasion public.events;
  sess public.event_checkin_sessions;
  reg public.event_registrations;
  starts_at timestamptz;
  clean_code text := upper(btrim(coalesce(supplied_code, '')));
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL OR NOT public.app_can_view_event(target_event) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF occasion.cancelled_at IS NOT NULL THEN
    RAISE EXCEPTION 'Event cancelled' USING ERRCODE = '23514';
  END IF;

  starts_at := CASE WHEN occasion.event_time ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
    THEN (occasion.event_date::text || ' ' || occasion.event_time)::timestamp AT TIME ZONE 'Asia/Jakarta'
    ELSE (occasion.event_date + 1)::timestamp AT TIME ZONE 'Asia/Jakarta' END;
  IF now() < starts_at THEN
    RAISE EXCEPTION 'Check-in opens after the event starts' USING ERRCODE = '23514';
  END IF;

  SELECT * INTO reg FROM public.event_registrations
  WHERE event_id = target_event AND user_id = auth.uid() FOR UPDATE;
  IF reg.id IS NULL OR reg.status IN ('WITHDRAWN', 'CANCELLED') THEN
    RAISE EXCEPTION 'Active registration required before check-in' USING ERRCODE = '42501';
  END IF;
  IF reg.status = 'COMPLETED' THEN
    RETURN jsonb_build_object('id', reg.id, 'status', reg.status, 'completedAt', reg.completed_at);
  END IF;

  SELECT * INTO sess FROM public.event_checkin_sessions WHERE event_id = target_event;
  IF sess.event_id IS NULL OR NOT sess.is_open OR clean_code !~ '^[A-Z0-9]{6}$' OR sess.checkin_code <> clean_code THEN
    RAISE EXCEPTION 'Invalid or closed check-in code' USING ERRCODE = '22023';
  END IF;

  UPDATE public.event_registrations
    SET status = 'COMPLETED',
        completed_at = now(),
        completed_by = auth.uid()
    WHERE id = reg.id
    RETURNING * INTO reg;

  RETURN jsonb_build_object('id', reg.id, 'status', reg.status, 'completedAt', reg.completed_at);
END;
$$;

CREATE OR REPLACE FUNCTION public.search_event_attendance(target_event uuid, search_text text DEFAULT '', page_size integer DEFAULT 50)
RETURNS TABLE(id uuid, participant_name text, role text, status text, registered_at timestamptz, completed_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  clean_search text := btrim(coalesce(search_text, ''));
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.events e
    WHERE e.id = target_event
      AND (public.app_has_org_permission(e.organization_id, 'publish_events_and_posts') OR public.app_is_platform_admin())
  ) THEN
    RAISE EXCEPTION 'Active event management permission required' USING ERRCODE = '42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT r.id, coalesce(p.full_name, 'Private participant'), r.role, r.status, r.registered_at, r.completed_at
  FROM public.event_registrations r
  LEFT JOIN public.visible_profiles() p ON p.id = r.user_id
  WHERE r.event_id = target_event
    AND (
      clean_search = ''
      OR r.id::text ILIKE '%' || clean_search || '%'
      OR (p.full_name IS NOT NULL AND p.full_name ILIKE '%' || clean_search || '%')
    )
  ORDER BY r.registered_at DESC, r.id
  LIMIT page_size;
END;
$$;

-- =========================================================================
-- 2. Pengumuman dan Arsip: Organization & Event Document Archive + Approval
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.archive_documents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  post_id UUID REFERENCES public.posts(id) ON DELETE SET NULL,
  uploaded_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  doc_category TEXT NOT NULL DEFAULT 'OFFICIAL',
  visibility TEXT NOT NULL DEFAULT 'ORG_MEMBERS',
  approval_status TEXT NOT NULL DEFAULT 'PENDING',
  reviewed_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewer_notes TEXT,
  reviewed_at TIMESTAMPTZ,
  file_name TEXT NOT NULL,
  mime_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  content_base64 TEXT NOT NULL,
  sha256_hex TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (length(btrim(title)) BETWEEN 2 AND 150),
  CHECK (length(description) <= 1000),
  CHECK (doc_category IN ('ANNOUNCEMENT', 'MINUTES', 'PROPOSAL', 'REPORT', 'GUIDE', 'OFFICIAL')),
  CHECK (visibility IN ('PUBLIC', 'ORG_MEMBERS')),
  CHECK (approval_status IN ('PENDING', 'APPROVED', 'REJECTED')),
  CHECK (mime_type IN (
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'text/markdown',
    'image/png',
    'image/jpeg',
    'image/webp'
  )),
  CHECK (size_bytes BETWEEN 1 AND 3145728),
  CHECK (length(content_base64) BETWEEN 4 AND 4400000)
);

CREATE INDEX IF NOT EXISTS archive_documents_org_idx ON public.archive_documents(organization_id, created_at DESC, id);
CREATE INDEX IF NOT EXISTS archive_documents_status_idx ON public.archive_documents(approval_status, created_at DESC);

ALTER TABLE public.archive_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.archive_documents FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS archive_documents_deny_direct ON public.archive_documents;
CREATE POLICY archive_documents_deny_direct ON public.archive_documents
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.upload_archive_document(
  target_organization uuid,
  doc_title text,
  doc_description text,
  doc_category text,
  doc_visibility text,
  p_file_name text,
  p_mime_type text,
  p_size_bytes integer,
  p_content_base64 text,
  p_sha256_hex text,
  target_event uuid DEFAULT NULL,
  target_post uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  row_rec public.archive_documents;
  is_admin boolean := public.app_is_platform_admin();
  initial_status text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT is_admin
    AND NOT public.app_has_org_permission(target_organization, 'publish_events_and_posts')
    AND NOT public.app_has_org_permission(target_organization, 'edit_organization')
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Organization publishing permission required' USING ERRCODE = '42501';
  END IF;

  IF target_event IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = target_event AND e.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Event does not belong to this organization' USING ERRCODE = '22023';
  END IF;
  IF target_post IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.posts p WHERE p.id = target_post AND p.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Post does not belong to this organization' USING ERRCODE = '22023';
  END IF;

  initial_status := CASE WHEN is_admin THEN 'APPROVED' ELSE 'PENDING' END;

  INSERT INTO public.archive_documents (
    organization_id, event_id, post_id, uploaded_by, title, description, doc_category, visibility,
    approval_status, reviewed_by, reviewed_at, reviewer_notes,
    file_name, mime_type, size_bytes, content_base64, sha256_hex
  ) VALUES (
    target_organization,
    target_event,
    target_post,
    auth.uid(),
    btrim(coalesce(doc_title, '')),
    btrim(coalesce(doc_description, '')),
    coalesce(doc_category, 'OFFICIAL'),
    coalesce(doc_visibility, 'ORG_MEMBERS'),
    initial_status,
    CASE WHEN is_admin THEN auth.uid() ELSE NULL END,
    CASE WHEN is_admin THEN now() ELSE NULL END,
    CASE WHEN is_admin THEN 'Approved on upload by platform administrator' ELSE NULL END,
    left(btrim(coalesce(p_file_name, 'document')), 150),
    p_mime_type,
    p_size_bytes,
    p_content_base64,
    p_sha256_hex
  )
  RETURNING * INTO row_rec;

  RETURN jsonb_build_object(
    'id', row_rec.id,
    'organizationId', row_rec.organization_id,
    'organizationName', org.name,
    'title', row_rec.title,
    'docCategory', row_rec.doc_category,
    'visibility', row_rec.visibility,
    'approvalStatus', row_rec.approval_status,
    'fileName', row_rec.file_name,
    'mimeType', row_rec.mime_type,
    'sizeBytes', row_rec.size_bytes,
    'createdAt', row_rec.created_at,
    'revision', row_rec.revision
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.visible_archive_documents(
  org_filter uuid DEFAULT NULL,
  category_filter text DEFAULT 'ALL',
  search_text text DEFAULT '',
  include_pending boolean DEFAULT false,
  page_size integer DEFAULT 30
) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  clean_search text := btrim(coalesce(search_text, ''));
  is_admin boolean := public.app_is_platform_admin();
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', d.id,
    'organizationId', d.organization_id,
    'organizationName', o.name,
    'organizationSlug', o.slug,
    'eventId', d.event_id,
    'eventTitle', e.title,
    'postId', d.post_id,
    'uploadedByName', coalesce(up.full_name, 'Organization member'),
    'title', d.title,
    'description', d.description,
    'docCategory', d.doc_category,
    'visibility', d.visibility,
    'approvalStatus', d.approval_status,
    'reviewerNotes', CASE
      WHEN is_admin OR d.uploaded_by = auth.uid() OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN'])
      THEN d.reviewer_notes
      ELSE NULL
    END,
    'reviewedAt', d.reviewed_at,
    'fileName', d.file_name,
    'mimeType', d.mime_type,
    'sizeBytes', d.size_bytes,
    'createdAt', d.created_at,
    'updatedAt', d.updated_at,
    'revision', d.revision,
    'canReview', (
      is_admin
      OR (d.visibility = 'ORG_MEMBERS' AND public.app_has_org_role(o.id, ARRAY['ORG_OWNER']) AND d.uploaded_by <> auth.uid())
    )
  )
  FROM public.archive_documents d
  JOIN public.organizations o ON o.id = d.organization_id
  LEFT JOIN public.events e ON e.id = d.event_id
  LEFT JOIN public.profiles up ON up.id = d.uploaded_by
  WHERE (org_filter IS NULL OR d.organization_id = org_filter)
    AND (category_filter IS NULL OR category_filter = 'ALL' OR d.doc_category = category_filter)
    AND (
      clean_search = ''
      OR d.title ILIKE '%' || clean_search || '%'
      OR d.description ILIKE '%' || clean_search || '%'
      OR d.file_name ILIKE '%' || clean_search || '%'
      OR o.name ILIKE '%' || clean_search || '%'
    )
    AND (
      (
        d.approval_status = 'APPROVED'
        AND (
          (d.visibility = 'PUBLIC' AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id) OR is_admin))
          OR (d.visibility = 'ORG_MEMBERS' AND (public.app_is_org_member(o.id) OR is_admin))
        )
      )
      OR (
        include_pending
        AND d.approval_status IN ('PENDING', 'REJECTED')
        AND (
          is_admin
          OR d.uploaded_by = auth.uid()
          OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN'])
        )
      )
    )
  ORDER BY CASE d.approval_status WHEN 'PENDING' THEN 1 WHEN 'APPROVED' THEN 2 ELSE 3 END, d.created_at DESC, d.id DESC
  LIMIT page_size;
END;
$$;

CREATE OR REPLACE FUNCTION public.download_archive_document(doc_id uuid) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d public.archive_documents;
  o public.organizations;
  is_admin boolean := public.app_is_platform_admin();
  allowed boolean := false;
BEGIN
  SELECT * INTO d FROM public.archive_documents WHERE id = doc_id;
  IF d.id IS NULL THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;
  SELECT * INTO o FROM public.organizations WHERE id = d.organization_id;
  IF is_admin THEN
    allowed := true;
  ELSIF d.approval_status = 'APPROVED' THEN
    IF d.visibility = 'PUBLIC' AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id)) THEN
      allowed := true;
    ELSIF d.visibility = 'ORG_MEMBERS' AND public.app_is_org_member(o.id) THEN
      allowed := true;
    END IF;
  ELSIF d.uploaded_by = auth.uid() OR public.app_has_org_role(o.id, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    allowed := true;
  END IF;

  IF NOT allowed THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;

  RETURN jsonb_build_object(
    'id', d.id,
    'fileName', d.file_name,
    'mimeType', d.mime_type,
    'sizeBytes', d.size_bytes,
    'contentBase64', d.content_base64
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.review_archive_document(
  doc_id uuid,
  decision text,
  notes text,
  expected_revision integer DEFAULT 1
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  d public.archive_documents;
  is_admin boolean := public.app_is_platform_admin();
  can_org_approve boolean := false;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF decision IS NULL OR decision NOT IN ('APPROVED', 'REJECTED') OR notes IS NULL OR length(btrim(notes)) NOT BETWEEN 1 AND 1000 THEN
    RAISE EXCEPTION 'Provide a valid decision and review note' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO d FROM public.archive_documents WHERE id = doc_id FOR UPDATE;
  IF d.id IS NULL THEN
    RAISE EXCEPTION 'Document not found' USING ERRCODE = 'P0002';
  END IF;

  can_org_approve := d.visibility = 'ORG_MEMBERS'
    AND public.app_has_org_role(d.organization_id, ARRAY['ORG_OWNER'])
    AND d.uploaded_by <> auth.uid();
  IF NOT is_admin AND NOT can_org_approve THEN
    RAISE EXCEPTION 'Platform administrator or organization approval permission required' USING ERRCODE = '42501';
  END IF;

  IF d.revision <> expected_revision THEN
    RAISE EXCEPTION 'Document changed since opened' USING ERRCODE = '40001';
  END IF;

  UPDATE public.archive_documents
    SET approval_status = decision,
        reviewed_by = auth.uid(),
        reviewer_notes = btrim(notes),
        reviewed_at = now(),
        updated_at = now(),
        revision = revision + 1
    WHERE id = d.id
    RETURNING * INTO d;

  RETURN jsonb_build_object(
    'id', d.id,
    'approvalStatus', d.approval_status,
    'reviewedAt', d.reviewed_at,
    'reviewerNotes', d.reviewer_notes,
    'revision', d.revision
  );
END;
$$;

-- =========================================================================
-- 3. Ringkasan Notula: Persistent AI / Structured Meeting Minutes
-- =========================================================================

CREATE TABLE IF NOT EXISTS public.meeting_minutes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  event_id UUID REFERENCES public.events(id) ON DELETE SET NULL,
  created_by UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  meeting_date DATE NOT NULL DEFAULT current_date,
  raw_notes TEXT NOT NULL DEFAULT '',
  summary TEXT NOT NULL,
  decisions JSONB NOT NULL DEFAULT '[]'::jsonb,
  action_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  generated_by TEXT NOT NULL DEFAULT 'MANUAL',
  status TEXT NOT NULL DEFAULT 'DRAFT',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  revision INTEGER NOT NULL DEFAULT 1,
  CHECK (length(btrim(title)) BETWEEN 2 AND 150),
  CHECK (length(raw_notes) <= 25000),
  CHECK (length(btrim(summary)) BETWEEN 1 AND 6000),
  CHECK (jsonb_typeof(decisions) = 'array'),
  CHECK (jsonb_typeof(action_items) = 'array'),
  CHECK (generated_by IN ('GEMINI_AI', 'TEMPLATE', 'MANUAL')),
  CHECK (status IN ('DRAFT', 'FINAL'))
);

CREATE INDEX IF NOT EXISTS meeting_minutes_org_idx ON public.meeting_minutes(organization_id, meeting_date DESC, created_at DESC);

ALTER TABLE public.meeting_minutes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.meeting_minutes FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS meeting_minutes_deny_direct ON public.meeting_minutes;
CREATE POLICY meeting_minutes_deny_direct ON public.meeting_minutes
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.save_meeting_minutes(
  target_organization uuid,
  minutes_doc jsonb,
  expected_revision integer DEFAULT 0,
  target_minutes uuid DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  row_rec public.meeting_minutes;
  ev_id uuid := NULLIF(btrim(coalesce(minutes_doc->>'eventId', '')), '')::uuid;
  m_date date;
  gen_mode text := coalesce(minutes_doc->>'generatedBy', 'MANUAL');
  m_status text := coalesce(minutes_doc->>'status', 'DRAFT');
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_is_platform_admin()
    AND NOT public.app_has_org_permission(target_organization, 'publish_events_and_posts')
    AND NOT public.app_has_org_permission(target_organization, 'edit_organization')
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Organization permission required' USING ERRCODE = '42501';
  END IF;

  IF ev_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.events e WHERE e.id = ev_id AND e.organization_id = target_organization
  ) THEN
    RAISE EXCEPTION 'Event does not belong to this organization' USING ERRCODE = '22023';
  END IF;

  IF minutes_doc IS NULL OR jsonb_typeof(minutes_doc) <> 'object' OR octet_length(minutes_doc::text) > 40960 THEN
    RAISE EXCEPTION 'Invalid meeting minutes payload' USING ERRCODE = '22023';
  END IF;
  m_date := coalesce(NULLIF(btrim(minutes_doc->>'meetingDate'), '')::date, current_date);

  IF target_minutes IS NULL THEN
    INSERT INTO public.meeting_minutes (
      organization_id, event_id, created_by, title, meeting_date, raw_notes, summary,
      decisions, action_items, generated_by, status
    ) VALUES (
      target_organization,
      ev_id,
      auth.uid(),
      btrim(coalesce(minutes_doc->>'title', '')),
      m_date,
      coalesce(minutes_doc->>'rawNotes', ''),
      btrim(coalesce(minutes_doc->>'summary', '')),
      coalesce(minutes_doc->'decisions', '[]'::jsonb),
      coalesce(minutes_doc->'actionItems', '[]'::jsonb),
      gen_mode,
      m_status
    )
    RETURNING * INTO row_rec;
  ELSE
    SELECT * INTO row_rec FROM public.meeting_minutes WHERE id = target_minutes FOR UPDATE;
    IF row_rec.id IS NULL OR row_rec.organization_id <> target_organization THEN
      RAISE EXCEPTION 'Meeting minutes not found' USING ERRCODE = 'P0002';
    END IF;
    IF row_rec.revision <> expected_revision THEN
      RAISE EXCEPTION 'Meeting minutes changed since opened' USING ERRCODE = '40001';
    END IF;
    UPDATE public.meeting_minutes
      SET event_id = ev_id,
          title = btrim(coalesce(minutes_doc->>'title', '')),
          meeting_date = m_date,
          raw_notes = coalesce(minutes_doc->>'rawNotes', ''),
          summary = btrim(coalesce(minutes_doc->>'summary', '')),
          decisions = coalesce(minutes_doc->'decisions', '[]'::jsonb),
          action_items = coalesce(minutes_doc->'actionItems', '[]'::jsonb),
          generated_by = gen_mode,
          status = m_status,
          updated_at = now(),
          revision = revision + 1
      WHERE id = row_rec.id
      RETURNING * INTO row_rec;
  END IF;

  RETURN jsonb_build_object(
    'id', row_rec.id,
    'organizationId', row_rec.organization_id,
    'organizationName', org.name,
    'eventId', row_rec.event_id,
    'title', row_rec.title,
    'meetingDate', row_rec.meeting_date,
    'rawNotes', row_rec.raw_notes,
    'summary', row_rec.summary,
    'decisions', row_rec.decisions,
    'actionItems', row_rec.action_items,
    'generatedBy', row_rec.generated_by,
    'status', row_rec.status,
    'createdAt', row_rec.created_at,
    'updatedAt', row_rec.updated_at,
    'revision', row_rec.revision
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.list_meeting_minutes(
  org_filter uuid DEFAULT NULL,
  event_filter uuid DEFAULT NULL,
  page_size integer DEFAULT 30
) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  is_admin boolean := public.app_is_platform_admin();
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 100 THEN
    RAISE EXCEPTION 'Invalid page size' USING ERRCODE = '22023';
  END IF;
  RETURN QUERY
  SELECT jsonb_build_object(
    'id', m.id,
    'organizationId', m.organization_id,
    'organizationName', o.name,
    'eventId', m.event_id,
    'eventTitle', e.title,
    'createdByName', coalesce(p.full_name, 'Organization member'),
    'title', m.title,
    'meetingDate', m.meeting_date,
    'rawNotes', m.raw_notes,
    'summary', m.summary,
    'decisions', m.decisions,
    'actionItems', m.action_items,
    'generatedBy', m.generated_by,
    'status', m.status,
    'createdAt', m.created_at,
    'updatedAt', m.updated_at,
    'revision', m.revision
  )
  FROM public.meeting_minutes m
  JOIN public.organizations o ON o.id = m.organization_id
  LEFT JOIN public.events e ON e.id = m.event_id
  LEFT JOIN public.profiles p ON p.id = m.created_by
  WHERE (org_filter IS NULL OR m.organization_id = org_filter)
    AND (event_filter IS NULL OR m.event_id = event_filter)
    AND (is_admin OR public.app_is_org_member(m.organization_id))
  ORDER BY m.meeting_date DESC, m.updated_at DESC, m.id DESC
  LIMIT page_size;
END;
$$;

-- =========================================================================
-- 4. Organization Verification Submission + Platform Admin Role Console
-- =========================================================================

CREATE OR REPLACE FUNCTION public.submit_org_verification(
  target_organization uuid,
  rep_name text,
  rep_role text,
  official_email text,
  official_phone text,
  doc_url text,
  doc_file_name text DEFAULT 'letterhead.pdf'
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  org public.organizations;
  app public.verification_applications;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO org FROM public.organizations WHERE id = target_organization FOR UPDATE;
  IF org.id IS NULL THEN
    RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
  END IF;
  IF NOT public.app_is_platform_admin()
    AND NOT public.app_has_org_role(target_organization, ARRAY['ORG_OWNER', 'ORG_ADMIN', 'INSTITUTION_ADMIN']) THEN
    RAISE EXCEPTION 'Organization representation permission required' USING ERRCODE = '42501';
  END IF;
  IF length(btrim(coalesce(rep_name, ''))) NOT BETWEEN 2 AND 120
    OR length(btrim(coalesce(rep_role, ''))) NOT BETWEEN 2 AND 100
    OR length(btrim(coalesce(official_email, ''))) NOT BETWEEN 5 AND 180
    OR length(btrim(coalesce(official_phone, ''))) NOT BETWEEN 5 AND 40
    OR NOT public.app_profile_http_url(doc_url)
    OR length(btrim(coalesce(doc_url, ''))) < 8 THEN
    RAISE EXCEPTION 'Provide valid representative details and a document URL' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.verification_applications (
    organization_id, organization_name, category, representative_name, representative_role,
    official_email, official_phone, letterhead_document_url, letterhead_file_name, status
  ) VALUES (
    org.id,
    org.name,
    org.category,
    btrim(rep_name),
    btrim(rep_role),
    btrim(official_email),
    btrim(official_phone),
    btrim(doc_url),
    left(btrim(coalesce(doc_file_name, 'letterhead.pdf')), 150),
    'PENDING'
  )
  RETURNING * INTO app;

  IF org.verified_status IN ('NOT_VERIFIED', 'REJECTED', 'NEEDS_INFO') THEN
    UPDATE public.organizations SET verified_status = 'PENDING' WHERE id = org.id;
  END IF;

  RETURN jsonb_build_object(
    'id', app.id,
    'organizationId', app.organization_id,
    'status', app.status,
    'submittedAt', app.submitted_at
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_admin_overview() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'users', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', p.id,
        'email', p.email,
        'fullName', p.full_name,
        'handle', p.handle,
        'role', p.role,
        'isPromoter', coalesce(p.is_promoter, false),
        'promotionOrgId', p.promotion_org_id,
        'promotionOrgName', po.name,
        'isPersonalVerified', coalesce(p.is_personal_verified, false),
        'memberships', coalesce((
          SELECT jsonb_agg(jsonb_build_object(
            'organizationId', m.organization_id,
            'organizationName', o.name,
            'orgType', o.org_type,
            'role', m.role,
            'status', m.status
          ) ORDER BY o.name)
          FROM public.org_memberships m
          JOIN public.organizations o ON o.id = m.organization_id
          WHERE m.user_id = p.id AND m.status = 'ACTIVE'
        ), '[]'::jsonb)
      ) ORDER BY CASE p.role WHEN 'PLATFORM_ADMIN' THEN 1 ELSE 2 END, p.full_name, p.id)
      FROM (SELECT * FROM public.profiles ORDER BY created_at DESC NULLS LAST, id LIMIT 100) p
      LEFT JOIN public.organizations po ON po.id = p.promotion_org_id
    ), '[]'::jsonb),
    'organizations', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', o.id,
        'name', o.name,
        'slug', o.slug,
        'category', o.category,
        'orgType', o.org_type,
        'isPublic', o.is_public,
        'verifiedStatus', o.verified_status,
        'memberCount', (SELECT count(*) FROM public.org_memberships m WHERE m.organization_id = o.id AND m.status = 'ACTIVE')
      ) ORDER BY o.name)
      FROM (SELECT * FROM public.organizations ORDER BY name LIMIT 100) o
    ), '[]'::jsonb),
    'orgVerifications', coalesce((
      SELECT jsonb_agg(jsonb_build_object(
        'id', v.id,
        'organizationId', v.organization_id,
        'organizationName', v.organization_name,
        'category', v.category,
        'representativeName', v.representative_name,
        'representativeRole', v.representative_role,
        'officialEmail', v.official_email,
        'officialPhone', v.official_phone,
        'letterheadDocumentUrl', v.letterhead_document_url,
        'letterheadFileName', v.letterhead_file_name,
        'status', v.status,
        'submittedAt', v.submitted_at,
        'reviewedAt', v.reviewed_at,
        'reviewerNotes', v.reviewer_notes
      ) ORDER BY CASE v.status WHEN 'PENDING' THEN 1 WHEN 'NEEDS_INFO' THEN 2 ELSE 3 END, v.submitted_at DESC)
      FROM (SELECT * FROM public.verification_applications ORDER BY submitted_at DESC LIMIT 50) v
    ), '[]'::jsonb),
    'pendingArchivesCount', (SELECT count(*) FROM public.archive_documents WHERE approval_status = 'PENDING'),
    'pendingPersonalVerificationsCount', (SELECT count(*) FROM public.personal_verification_applications WHERE status IN ('PENDING', 'NEEDS_INFO')),
    'pendingOrgVerificationsCount', (SELECT count(*) FROM public.verification_applications WHERE status IN ('PENDING', 'NEEDS_INFO'))
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.platform_assign_user_roles(
  target_user_id uuid,
  make_promoter boolean DEFAULT NULL,
  target_promotion_org_id uuid DEFAULT NULL,
  target_org_id uuid DEFAULT NULL,
  make_org_leader boolean DEFAULT NULL,
  next_platform_role text DEFAULT NULL
) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  target_prof public.profiles;
  admin_count integer;
  existing_membership public.org_memberships;
  promo_org public.organizations;
  leader_org public.organizations;
BEGIN
  IF auth.uid() IS NULL OR NOT public.app_is_platform_admin() THEN
    RAISE EXCEPTION 'Platform administrator access required' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO target_prof FROM public.profiles WHERE id = target_user_id FOR UPDATE;
  IF target_prof.id IS NULL THEN
    RAISE EXCEPTION 'User not found' USING ERRCODE = 'P0002';
  END IF;

  IF next_platform_role IS NOT NULL THEN
    IF next_platform_role NOT IN ('PLATFORM_ADMIN', 'GENERAL_USER') THEN
      RAISE EXCEPTION 'Invalid platform role selection' USING ERRCODE = '22023';
    END IF;
    IF target_prof.role = 'PLATFORM_ADMIN' AND next_platform_role <> 'PLATFORM_ADMIN' THEN
      SELECT count(*)::integer INTO admin_count FROM public.profiles WHERE role = 'PLATFORM_ADMIN';
      IF admin_count <= 1 THEN
        RAISE EXCEPTION 'At least one platform administrator must remain' USING ERRCODE = '23514';
      END IF;
    END IF;
    UPDATE public.profiles SET role = next_platform_role WHERE id = target_user_id;
  END IF;

  IF target_promotion_org_id IS NOT NULL THEN
    SELECT * INTO promo_org FROM public.organizations WHERE id = target_promotion_org_id;
    IF promo_org.id IS NULL THEN
      RAISE EXCEPTION 'Promotion organization not found' USING ERRCODE = 'P0002';
    END IF;
    INSERT INTO public.org_memberships (organization_id, user_id, role, status)
    VALUES (promo_org.id, target_user_id, 'ORG_OWNER', 'ACTIVE')
    ON CONFLICT (organization_id, user_id) DO UPDATE
      SET status = 'ACTIVE',
          role = CASE WHEN public.org_memberships.role = 'ORG_MEMBER' THEN 'ORG_OWNER' ELSE public.org_memberships.role END;
  END IF;

  IF make_promoter IS NOT NULL OR target_promotion_org_id IS NOT NULL THEN
    UPDATE public.profiles
      SET is_promoter = coalesce(make_promoter, CASE WHEN target_promotion_org_id IS NOT NULL THEN true ELSE is_promoter END),
          promotion_org_id = CASE
            WHEN make_promoter = false THEN NULL
            WHEN target_promotion_org_id IS NOT NULL THEN target_promotion_org_id
            ELSE promotion_org_id
          END
      WHERE id = target_user_id;
  END IF;

  IF target_org_id IS NOT NULL AND make_org_leader IS NOT NULL THEN
    SELECT * INTO leader_org FROM public.organizations WHERE id = target_org_id;
    IF leader_org.id IS NULL THEN
      RAISE EXCEPTION 'Organization not found' USING ERRCODE = 'P0002';
    END IF;
    SELECT * INTO existing_membership
    FROM public.org_memberships
    WHERE organization_id = target_org_id AND user_id = target_user_id FOR UPDATE;

    IF make_org_leader THEN
      IF existing_membership.id IS NULL THEN
        INSERT INTO public.org_memberships (organization_id, user_id, role, status)
        VALUES (target_org_id, target_user_id, 'ORG_OWNER', 'ACTIVE');
      ELSE
        UPDATE public.org_memberships
          SET role = 'ORG_OWNER', status = 'ACTIVE'
          WHERE id = existing_membership.id;
      END IF;
    ELSE
      IF existing_membership.id IS NOT NULL AND existing_membership.role = 'ORG_OWNER' AND existing_membership.status = 'ACTIVE' THEN
        UPDATE public.org_memberships
          SET role = 'ORG_MEMBER'
          WHERE id = existing_membership.id;
      END IF;
    END IF;
  END IF;

  SELECT * INTO target_prof FROM public.profiles WHERE id = target_user_id;
  RETURN jsonb_build_object(
    'id', target_prof.id,
    'fullName', target_prof.full_name,
    'role', target_prof.role,
    'isPromoter', target_prof.is_promoter,
    'promotionOrgId', target_prof.promotion_org_id
  );
END;
$$;

REVOKE ALL ON FUNCTION
  public.app_generate_checkin_code(),
  public.get_event_checkin_session(uuid),
  public.rotate_event_checkin_code(uuid, boolean),
  public.self_checkin_event(uuid, text),
  public.search_event_attendance(uuid, text, integer),
  public.upload_archive_document(uuid, text, text, text, text, text, text, integer, text, text, uuid, uuid),
  public.visible_archive_documents(uuid, text, text, boolean, integer),
  public.download_archive_document(uuid),
  public.review_archive_document(uuid, text, text, integer),
  public.save_meeting_minutes(uuid, jsonb, integer, uuid),
  public.list_meeting_minutes(uuid, uuid, integer),
  public.submit_org_verification(uuid, text, text, text, text, text, text),
  public.platform_admin_overview(),
  public.platform_assign_user_roles(uuid, boolean, uuid, uuid, boolean, text)
FROM PUBLIC;

GRANT EXECUTE ON FUNCTION
  public.get_event_checkin_session(uuid),
  public.rotate_event_checkin_code(uuid, boolean),
  public.self_checkin_event(uuid, text),
  public.search_event_attendance(uuid, text, integer),
  public.upload_archive_document(uuid, text, text, text, text, text, text, integer, text, text, uuid, uuid),
  public.download_archive_document(uuid),
  public.review_archive_document(uuid, text, text, integer),
  public.save_meeting_minutes(uuid, jsonb, integer, uuid),
  public.list_meeting_minutes(uuid, uuid, integer),
  public.submit_org_verification(uuid, text, text, text, text, text, text),
  public.platform_admin_overview(),
  public.platform_assign_user_roles(uuid, boolean, uuid, uuid, boolean, text)
TO authenticated;

GRANT EXECUTE ON FUNCTION
  public.visible_archive_documents(uuid, text, text, boolean, integer),
  public.download_archive_document(uuid)
TO anon, authenticated;
