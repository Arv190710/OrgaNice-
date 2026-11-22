-- Close drift: these fields existed in the schema snapshot but not in migrations.
-- Existing participation history is retained. PostgreSQL applies constant defaults
-- without rewriting the table on supported Supabase PostgreSQL versions.
ALTER TABLE public.event_registrations
  ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'PARTICIPANT',
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'UPCOMING';
