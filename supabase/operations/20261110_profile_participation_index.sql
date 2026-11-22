-- Optional online prebuild for a busy existing database, before migration 000013.
-- Run as an authorized operator OUTSIDE a transaction. Never run the bootstrap
-- snapshot over existing data. Inspect an existing index before reusing its name.
CREATE INDEX CONCURRENTLY IF NOT EXISTS registrations_profile_history_idx
  ON public.event_registrations(user_id,(CASE WHEN isfinite(registered_at) THEN registered_at END) DESC NULLS LAST,event_id DESC);

-- Require indisvalid=true and confirm the exact user/date/event definition.
-- IF NOT EXISTS does not repair an invalid or differently defined index.
SELECT indexrelid::regclass AS index_name,indisvalid,pg_get_indexdef(indexrelid) AS definition
FROM pg_index WHERE indexrelid=to_regclass('public.registrations_profile_history_idx');
