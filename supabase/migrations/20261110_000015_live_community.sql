-- Schema expansion first; no existing post/comment rows are rewritten.
-- Operators may prebuild existing-table indexes after this migration and before 000016.
-- Forward-only live social feed. Existing posts/comments are retained, and
-- legacy aggregate counters are never treated as interaction evidence.
ALTER TABLE public.posts ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
  ADD COLUMN revision integer NOT NULL DEFAULT 1,ADD COLUMN deleted_at timestamptz,
  ADD COLUMN request_id uuid,ADD COLUMN request_document jsonb;
ALTER TABLE public.post_comments ADD COLUMN deleted_at timestamptz,ADD COLUMN request_id uuid;
CREATE TABLE public.community_views(user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK(kind IN ('POST','EVENT')),target_id uuid NOT NULL,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,kind,target_id));
CREATE INDEX community_views_target_idx ON public.community_views(kind,target_id);
CREATE TABLE public.community_shares(user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  post_id uuid NOT NULL REFERENCES public.posts(id) ON DELETE CASCADE,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(user_id,post_id));
CREATE INDEX community_shares_post_idx ON public.community_shares(post_id);
ALTER TABLE public.community_views ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_shares ENABLE ROW LEVEL SECURITY;
CREATE POLICY community_views_own ON public.community_views FOR SELECT TO authenticated USING(user_id=auth.uid());
CREATE POLICY community_shares_own ON public.community_shares FOR SELECT TO authenticated USING(user_id=auth.uid());

