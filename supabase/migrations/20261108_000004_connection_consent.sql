-- Require recipient consent. Preserve existing relationships and never reset user data.
ALTER TABLE public.user_connections ALTER COLUMN status SET DEFAULT 'PENDING';

DROP POLICY IF EXISTS "Users can insert own connections" ON public.user_connections;
CREATE POLICY "Users can insert own connections" ON public.user_connections
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'PENDING');

DROP POLICY IF EXISTS "Users can update own connections" ON public.user_connections;
CREATE POLICY "Recipients can answer pending connections" ON public.user_connections
FOR UPDATE TO authenticated
USING (auth.uid() = target_user_id AND status = 'PENDING')
WITH CHECK (auth.uid() = target_user_id AND status IN ('CONNECTED', 'REJECTED'));

CREATE OR REPLACE FUNCTION public.enforce_connection_consent()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    -- Serialize requests for the same unordered pair, including simultaneous reverse requests.
    PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(
      LEAST(NEW.user_id, NEW.target_user_id)::text || ':' || GREATEST(NEW.user_id, NEW.target_user_id)::text, 0));
    IF EXISTS (
      SELECT 1 FROM public.user_connections c
      WHERE (c.user_id = NEW.user_id AND c.target_user_id = NEW.target_user_id)
         OR (c.user_id = NEW.target_user_id AND c.target_user_id = NEW.user_id)
    ) THEN
      RAISE EXCEPTION 'A relationship already exists for these participants' USING ERRCODE = '23505';
    END IF;
  ELSE
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.target_user_id IS DISTINCT FROM OLD.target_user_id
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Connection participants cannot be changed' USING ERRCODE = '42501';
    END IF;
    IF OLD.status <> 'PENDING' OR NEW.status NOT IN ('CONNECTED', 'REJECTED')
       OR auth.uid() IS DISTINCT FROM OLD.target_user_id THEN
      RAISE EXCEPTION 'Only the recipient may answer a pending request' USING ERRCODE = '42501';
    END IF;
    NEW.updated_at := pg_catalog.now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS enforce_connection_consent ON public.user_connections;
CREATE TRIGGER enforce_connection_consent BEFORE INSERT OR UPDATE ON public.user_connections
FOR EACH ROW EXECUTE FUNCTION public.enforce_connection_consent();

-- One-way user following is independent of approved mutual connections.
CREATE TABLE IF NOT EXISTS public.user_follows (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT user_follows_not_self CHECK (user_id <> target_user_id),
  CONSTRAINT user_follows_unique_pair UNIQUE (user_id, target_user_id)
);
CREATE INDEX IF NOT EXISTS user_follows_target_user_id_idx ON public.user_follows(target_user_id);
ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;
CREATE POLICY "User follows are readable" ON public.user_follows FOR SELECT USING (true);
CREATE POLICY "Users follow as themselves" ON public.user_follows
FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users remove own user follows" ON public.user_follows
FOR DELETE TO authenticated USING (auth.uid() = user_id);
