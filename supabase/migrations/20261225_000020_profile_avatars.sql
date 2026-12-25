-- Profile photo binary store & RPCs supporting authenticated image upload.
CREATE TABLE IF NOT EXISTS public.profile_avatars (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  mime_type TEXT NOT NULL CHECK (mime_type IN ('image/png', 'image/jpeg', 'image/webp')),
  content_base64 TEXT NOT NULL CHECK (length(content_base64) BETWEEN 4 AND 3000000),
  size_bytes INTEGER NOT NULL CHECK (size_bytes BETWEEN 1 AND 2097152),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS profile_avatars_user_created_idx
  ON public.profile_avatars(user_id, created_at DESC);

ALTER TABLE public.profile_avatars ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profile_avatars FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS profile_avatars_deny_direct ON public.profile_avatars;
CREATE POLICY profile_avatars_deny_direct ON public.profile_avatars
  FOR ALL USING (false) WITH CHECK (false);

CREATE OR REPLACE FUNCTION public.upload_profile_avatar(
  p_mime_type TEXT,
  p_content_base64 TEXT,
  p_size_bytes INTEGER
)
RETURNS UUID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid UUID := auth.uid();
  v_id UUID;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;

  IF p_mime_type NOT IN ('image/png', 'image/jpeg', 'image/webp') THEN
    RAISE EXCEPTION 'Unsupported image format' USING ERRCODE = '22023';
  END IF;

  IF p_size_bytes IS NULL OR p_size_bytes < 1 OR p_size_bytes > 2097152 THEN
    RAISE EXCEPTION 'Profile image exceeds 2 MB limit' USING ERRCODE = '22023';
  END IF;

  IF p_content_base64 IS NULL OR length(p_content_base64) < 4 OR length(p_content_base64) > 3000000 THEN
    RAISE EXCEPTION 'Invalid image payload' USING ERRCODE = '22023';
  END IF;

  DELETE FROM public.profile_avatars
  WHERE user_id = v_uid
    AND id NOT IN (
      SELECT id FROM public.profile_avatars
      WHERE user_id = v_uid
      ORDER BY created_at DESC
      LIMIT 2
    );

  INSERT INTO public.profile_avatars (user_id, mime_type, content_base64, size_bytes)
  VALUES (v_uid, p_mime_type, p_content_base64, p_size_bytes)
  RETURNING id INTO v_id;

  RETURN v_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_profile_avatar(avatar_id UUID)
RETURNS JSONB
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT jsonb_build_object(
    'id', a.id,
    'mimeType', a.mime_type,
    'contentBase64', a.content_base64
  )
  FROM public.profile_avatars a
  WHERE a.id = avatar_id;
$$;

REVOKE ALL ON FUNCTION public.upload_profile_avatar(TEXT, TEXT, INTEGER), public.get_profile_avatar(UUID) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.upload_profile_avatar(TEXT, TEXT, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_profile_avatar(UUID) TO anon, authenticated;
