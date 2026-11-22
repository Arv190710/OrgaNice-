-- Authorized operator only: AFTER migration 000015 commits, BEFORE 000016.
-- Run each statement outside a transaction. Confirm validity and definition before proceeding.
-- IF NOT EXISTS does not repair failed/invalid or differently defined indexes.
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS posts_author_request_idx ON public.posts(author_id,request_id);
CREATE UNIQUE INDEX CONCURRENTLY IF NOT EXISTS comments_author_request_idx ON public.post_comments(author_id,request_id);
CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_created_page_idx ON public.posts(created_at DESC,id DESC);
CREATE INDEX CONCURRENTLY IF NOT EXISTS posts_tags_idx ON public.posts USING gin(tags);
CREATE INDEX CONCURRENTLY IF NOT EXISTS comments_post_page_idx ON public.post_comments(post_id,created_at,id);

SELECT c.relname,i.indisvalid,pg_get_indexdef(i.indexrelid) FROM pg_index i JOIN pg_class c ON c.oid=i.indexrelid WHERE c.relname IN ('posts_author_request_idx','comments_author_request_idx','posts_created_page_idx','posts_tags_idx','comments_post_page_idx');
