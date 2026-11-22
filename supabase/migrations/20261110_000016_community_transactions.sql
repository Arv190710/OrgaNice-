-- Apply after 000015; an online index prebuild is available for busy databases.
CREATE UNIQUE INDEX IF NOT EXISTS posts_author_request_idx ON public.posts(author_id,request_id);
CREATE UNIQUE INDEX IF NOT EXISTS comments_author_request_idx ON public.post_comments(author_id,request_id);
CREATE INDEX IF NOT EXISTS posts_created_page_idx ON public.posts(created_at DESC,id DESC);
CREATE INDEX IF NOT EXISTS posts_tags_idx ON public.posts USING gin(tags);
CREATE INDEX IF NOT EXISTS comments_post_page_idx ON public.post_comments(post_id,created_at,id);

CREATE FUNCTION public.app_community_tags(content text,explicit_tags text[]) RETURNS text[]
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT coalesce(array_agg(tag ORDER BY tag),'{}'::text[]) FROM (SELECT tag FROM (SELECT DISTINCT trim(both '-' FROM regexp_replace(lower(raw),'[^a-z0-9]+','-','g')) AS tag
    FROM unnest(coalesce(explicit_tags,'{}')||ARRAY(SELECT m[1] FROM regexp_matches(coalesce(content,''),'#([a-zA-Z0-9_-]+)','g') m)) raw
    WHERE length(raw)<=100) normalized WHERE length(tag) BETWEEN 1 AND 64 ORDER BY tag LIMIT 12) bounded;
$$;
-- Organization privacy is independent of the declared audience. A private
-- organization's campus post cannot become a public discovery back door.
CREATE OR REPLACE FUNCTION public.app_can_view_post(author uuid,org_id uuid,audience text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT author=auth.uid() OR ((org_id IS NULL OR EXISTS(SELECT 1 FROM public.organizations o WHERE o.id=org_id AND
    (o.is_public OR o.verified_status='VERIFIED' OR public.app_is_org_member(o.id)))) AND
    (audience='CAMPUS' OR (audience='CONNECTIONS' AND public.app_are_connected(author)) OR (audience='MEMBERS' AND public.app_is_org_member(org_id))));
$$;
CREATE FUNCTION public.app_visible_community_post(post_id uuid) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT EXISTS(SELECT 1 FROM public.posts p WHERE p.id=post_id AND p.deleted_at IS NULL AND isfinite(p.created_at)
    AND (p.author_type='PERSONAL' OR p.organization_id IS NOT NULL) AND public.app_can_view_post(p.author_id,p.organization_id,p.audience));
$$;
DROP POLICY posts_visible ON public.posts;
-- Raw rows include the original idempotency document and actor reference.
-- Readers receive the explicit projection; authors retain only their own rows.
CREATE POLICY posts_visible ON public.posts FOR SELECT TO authenticated USING(author_id=auth.uid() AND deleted_at IS NULL);
DROP POLICY posts_update ON public.posts;
CREATE POLICY posts_update ON public.posts FOR UPDATE TO authenticated USING(author_id=auth.uid());
DROP POLICY posts_delete ON public.posts;
DROP POLICY comments_delete ON public.post_comments;
DROP POLICY comments_visible ON public.post_comments;
CREATE POLICY comments_visible ON public.post_comments FOR SELECT USING(deleted_at IS NULL AND public.app_visible_community_post(post_id));
DROP POLICY reactions_visible ON public.post_reactions;
CREATE POLICY reactions_visible ON public.post_reactions FOR SELECT TO authenticated USING(user_id=auth.uid() AND public.app_visible_community_post(post_id));

CREATE FUNCTION public.app_guard_community_post() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
  IF TG_OP='UPDATE' AND current_user IN ('authenticated','anon') THEN RAISE EXCEPTION 'Use the scoped post transaction' USING ERRCODE='42501'; END IF;
  IF length(trim(NEW.content)) NOT BETWEEN 1 AND 6000 OR NEW.author_type NOT IN ('PERSONAL','ORGANIZATION') OR
    (NEW.author_type='PERSONAL' AND (NEW.organization_id IS NOT NULL OR NEW.audience='MEMBERS')) OR
    (NEW.author_type='ORGANIZATION' AND NEW.organization_id IS NULL) OR NEW.audience NOT IN ('CAMPUS','CONNECTIONS','MEMBERS') OR
    NEW.type NOT IN ('GENERAL','ANNOUNCEMENT','EVENT','JOURNAL','COMPETITION','CAMPAIGN','RECAP') OR
    cardinality(NEW.tags)>12 OR array_ndims(NEW.tags)>1 OR array_position(NEW.tags,NULL) IS NOT NULL OR
    cardinality(NEW.media_urls)>4 OR array_ndims(NEW.media_urls)>1 OR array_position(NEW.media_urls,NULL) IS NOT NULL OR
    EXISTS(SELECT 1 FROM unnest(NEW.media_urls) u WHERE length(u)>1000 OR u!~*'^https?://[^[:space:]]+$') THEN
    RAISE EXCEPTION 'Invalid post content or audience' USING ERRCODE='23514';
  END IF;
  NEW.content:=trim(NEW.content);NEW.tags:=public.app_community_tags(NEW.content,NEW.tags);NEW.updated_at:=now();
  IF TG_OP='INSERT' THEN NEW.revision:=1;NEW.created_at:=now();NEW.deleted_at:=NULL;NEW.likes_count:=0;NEW.comments_count:=0;NEW.shares_count:=0;NEW.reactions:='{}';
  ELSE NEW.revision:=OLD.revision+1;NEW.likes_count:=OLD.likes_count;NEW.comments_count:=OLD.comments_count;NEW.shares_count:=OLD.shares_count;NEW.reactions:=OLD.reactions;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_community_post BEFORE INSERT OR UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.app_guard_community_post();
CREATE FUNCTION public.app_guard_community_comment() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF length(trim(NEW.content)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Invalid comment' USING ERRCODE='23514'; END IF;
  IF NEW.parent_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.post_comments c WHERE c.id=NEW.parent_id AND c.post_id=NEW.post_id AND c.parent_id IS NULL) THEN
    RAISE EXCEPTION 'Reply to a top-level comment on this post' USING ERRCODE='23514';
  END IF;
  IF TG_OP='INSERT' THEN NEW.created_at:=now();NEW.deleted_at:=NULL;NEW.reactions:='{}'; END IF;
  NEW.content:=trim(NEW.content);RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_community_comment BEFORE INSERT OR UPDATE ON public.post_comments FOR EACH ROW EXECUTE FUNCTION public.app_guard_community_comment();

CREATE FUNCTION public.community_post(post_key uuid) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  SELECT jsonb_build_object('id',p.id,'content',p.content,'audience',p.audience,'type',p.type,'tags',public.app_community_tags(p.content,p.tags),
    'mediaUrls',coalesce(p.media_urls,'{}'),'createdAt',p.created_at,'updatedAt',p.updated_at,'revision',p.revision,
    'authorName',CASE WHEN p.author_type='ORGANIZATION' THEN o.name ELSE a.full_name END,
    'authorAvatar',CASE WHEN p.author_type='ORGANIZATION' THEN o.logo_url ELSE a.avatar_url END,
    'authorHref',CASE WHEN p.author_type='PERSONAL' AND public.visible_profile(a.id) IS NOT NULL THEN '/profile/'||a.id::text END,
    'organizationId',p.organization_id,'organizationName',o.name,'organizationHref',CASE WHEN o.id IS NOT NULL THEN '/org/'||o.slug END,
    'verified',coalesce(o.verified_status='VERIFIED',false),'canEdit',coalesce(p.author_id=auth.uid() AND p.type IN ('GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP') AND
      (p.author_type='PERSONAL' OR public.app_has_org_role(p.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'])),false),
    'hasEvent',p.event_id IS NOT NULL,'event',(SELECT jsonb_build_object('id',e.id,'title',e.title,'date',e.event_date,'cancelled',e.cancelled_at IS NOT NULL)
      FROM public.events e WHERE e.id=p.event_id AND public.app_can_view_event(e.id)),
    'likes',(SELECT count(*) FROM public.post_reactions r WHERE r.post_id=p.id),
    'comments',(SELECT count(*) FROM public.post_comments c WHERE c.post_id=p.id AND c.deleted_at IS NULL),
    'shares',(SELECT count(*) FROM public.community_shares s WHERE s.post_id=p.id),
    'views',(SELECT count(*) FROM public.community_views v WHERE v.kind='POST' AND v.target_id=p.id),
    'liked',EXISTS(SELECT 1 FROM public.post_reactions r WHERE r.post_id=p.id AND r.user_id=auth.uid()),
    'saved',EXISTS(SELECT 1 FROM public.post_bookmarks b WHERE b.post_id=p.id AND b.user_id=auth.uid()),'score',0,'reason','Latest community activity')
  FROM public.posts p JOIN public.profiles a ON a.id=p.author_id LEFT JOIN public.organizations o ON o.id=p.organization_id
  WHERE p.id=post_key AND public.app_visible_community_post(p.id);
$$;

CREATE FUNCTION public.save_community_post(document jsonb,expected_revision integer,request_key uuid,target_post uuid DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.posts;result public.posts;org_id uuid;linked_event uuid;field text;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF request_key IS NULL OR expected_revision IS NULL OR expected_revision<0 OR document IS NULL OR jsonb_typeof(document)<>'object' THEN RAISE EXCEPTION 'Invalid post' USING ERRCODE='22023'; END IF;
  IF octet_length(document::text)>16384 OR (SELECT count(*) FROM jsonb_object_keys(document))<>7 OR EXISTS(SELECT 1 FROM jsonb_object_keys(document) k WHERE
    k NOT IN ('content','audience','type','organizationId','eventId','tags','mediaUrls')) THEN
    RAISE EXCEPTION 'Invalid post document' USING ERRCODE='22023';
  END IF;
  FOREACH field IN ARRAY ARRAY['content','audience','type'] LOOP
    IF jsonb_typeof(document->field) IS DISTINCT FROM 'string' THEN RAISE EXCEPTION 'Invalid post text' USING ERRCODE='22023'; END IF;
  END LOOP;
  IF jsonb_typeof(document->'tags') IS DISTINCT FROM 'array' OR jsonb_typeof(document->'mediaUrls') IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid post media/tags' USING ERRCODE='22023'; END IF;
  IF jsonb_array_length(document->'tags')>12 OR jsonb_array_length(document->'mediaUrls')>4 OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(document->'tags') t WHERE jsonb_typeof(t)<>'string' OR length(t#>>'{}')>100) OR
    EXISTS(SELECT 1 FROM jsonb_array_elements(document->'mediaUrls') t WHERE jsonb_typeof(t)<>'string') OR
    (document->>'type') NOT IN ('GENERAL','ANNOUNCEMENT','EVENT','COMPETITION','RECAP') THEN RAISE EXCEPTION 'Invalid post fields' USING ERRCODE='22023'; END IF;
  BEGIN org_id:=(document->>'organizationId')::uuid;linked_event:=(document->>'eventId')::uuid;
  EXCEPTION WHEN invalid_text_representation THEN RAISE EXCEPTION 'Invalid organization or event' USING ERRCODE='22023'; END;
  IF org_id IS NOT NULL AND NOT public.app_has_org_role(org_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) THEN RAISE EXCEPTION 'Scoped publishing role required' USING ERRCODE='42501'; END IF;
  IF linked_event IS NOT NULL AND NOT public.app_can_view_event(linked_event) THEN RAISE EXCEPTION 'Event unavailable' USING ERRCODE='42501'; END IF;
  IF target_post IS NOT NULL THEN
    SELECT * INTO previous FROM public.posts WHERE id=target_post FOR UPDATE;
    IF NOT FOUND OR previous.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
    IF previous.author_id<>auth.uid() OR previous.organization_id IS DISTINCT FROM org_id THEN RAISE EXCEPTION 'Post identity cannot change' USING ERRCODE='42501'; END IF;
    IF previous.revision<>expected_revision THEN RAISE EXCEPTION 'Post changed' USING ERRCODE='40001'; END IF;
    UPDATE public.posts SET content=document->>'content',audience=document->>'audience',type=document->>'type',event_id=linked_event,
      tags=ARRAY(SELECT jsonb_array_elements_text(document->'tags')),media_urls=ARRAY(SELECT jsonb_array_elements_text(document->'mediaUrls')) WHERE id=target_post RETURNING * INTO result;
  ELSE
    -- Serialize request retries before looking up a prior publication.
    PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||request_key::text,0));
    SELECT * INTO previous FROM public.posts WHERE author_id=auth.uid() AND request_id=request_key;
    IF FOUND THEN
      IF previous.deleted_at IS NOT NULL OR previous.request_document IS DISTINCT FROM document OR previous.revision<>1 THEN RAISE EXCEPTION 'Publication request already used' USING ERRCODE='23505'; END IF;
      RETURN public.community_post(previous.id);
    END IF;
    IF expected_revision<>0 THEN RAISE EXCEPTION 'New posts start at revision zero' USING ERRCODE='22023'; END IF;
    INSERT INTO public.posts(author_id,organization_id,author_type,content,audience,type,event_id,tags,media_urls,request_id,request_document)
      VALUES(auth.uid(),org_id,CASE WHEN org_id IS NULL THEN 'PERSONAL' ELSE 'ORGANIZATION' END,document->>'content',document->>'audience',document->>'type',linked_event,
        ARRAY(SELECT jsonb_array_elements_text(document->'tags')),ARRAY(SELECT jsonb_array_elements_text(document->'mediaUrls')),request_key,document) RETURNING * INTO result;
  END IF;
  RETURN public.community_post(result.id);
END;
$$;

CREATE FUNCTION public.change_community_post(target_post uuid,post_action text,make_enabled boolean DEFAULT NULL,expected_revision integer DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE occasion public.posts;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  SELECT * INTO occasion FROM public.posts WHERE id=target_post FOR UPDATE;
  IF NOT FOUND OR NOT public.app_visible_community_post(target_post) THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
  IF post_action IN ('LIKE','SAVE') AND make_enabled IS NULL THEN RAISE EXCEPTION 'Choose the new state' USING ERRCODE='22023'; END IF;
  CASE post_action
    WHEN 'LIKE' THEN IF make_enabled THEN INSERT INTO public.post_reactions(post_id,user_id,reaction_type) VALUES(target_post,auth.uid(),'LIKE') ON CONFLICT(post_id,user_id) DO NOTHING;
      ELSE DELETE FROM public.post_reactions WHERE post_id=target_post AND user_id=auth.uid(); END IF;
    WHEN 'SAVE' THEN IF make_enabled THEN INSERT INTO public.post_bookmarks(post_id,user_id) VALUES(target_post,auth.uid()) ON CONFLICT(post_id,user_id) DO NOTHING;
      ELSE DELETE FROM public.post_bookmarks WHERE post_id=target_post AND user_id=auth.uid(); END IF;
    WHEN 'SHARE' THEN INSERT INTO public.community_shares(user_id,post_id) VALUES(auth.uid(),target_post) ON CONFLICT DO NOTHING;
    WHEN 'DELETE' THEN
      IF occasion.author_id<>auth.uid() OR (occasion.organization_id IS NOT NULL AND NOT public.app_has_org_role(occasion.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER'])) THEN RAISE EXCEPTION 'Author permission required' USING ERRCODE='42501'; END IF;
      IF expected_revision IS NULL OR expected_revision<>occasion.revision THEN RAISE EXCEPTION 'Post changed' USING ERRCODE='40001'; END IF;
      UPDATE public.posts SET deleted_at=now() WHERE id=target_post;RETURN jsonb_build_object('id',target_post,'deleted',true);
    ELSE RAISE EXCEPTION 'Invalid post action' USING ERRCODE='22023';
  END CASE;
  RETURN public.community_post(target_post);
END;
$$;
CREATE FUNCTION public.record_community_view(target_kind text,target_key uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  IF (target_kind='POST' AND public.app_visible_community_post(target_key)) OR (target_kind='EVENT' AND public.app_can_view_event(target_key)) THEN
    INSERT INTO public.community_views(user_id,kind,target_id) VALUES(auth.uid(),target_kind,target_key) ON CONFLICT DO NOTHING;
  ELSE RAISE EXCEPTION 'Content unavailable' USING ERRCODE='P0002'; END IF;
END;
$$;

CREATE FUNCTION public.community_comments(target_post uuid,after_created timestamptz DEFAULT NULL,after_id uuid DEFAULT NULL,page_size integer DEFAULT 20) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF page_size IS NULL OR page_size NOT BETWEEN 1 AND 50 OR (after_created IS NULL)<>(after_id IS NULL) OR (after_created IS NOT NULL AND NOT isfinite(after_created)) THEN RAISE EXCEPTION 'Invalid comment page' USING ERRCODE='22023'; END IF;
  IF NOT public.app_visible_community_post(target_post) THEN RETURN; END IF;
  RETURN QUERY SELECT jsonb_build_object('id',c.id,'parentId',c.parent_id,'content',CASE WHEN c.deleted_at IS NULL THEN c.content ELSE 'Comment removed' END,
    'createdAt',c.created_at,'authorName',CASE WHEN c.deleted_at IS NULL THEN a.full_name ELSE 'Comment removed' END,
    'authorAvatar',CASE WHEN c.deleted_at IS NULL THEN a.avatar_url END,
    'authorHref',CASE WHEN c.deleted_at IS NULL AND public.visible_profile(a.id) IS NOT NULL THEN '/profile/'||a.id::text END,
    'canDelete',coalesce(c.deleted_at IS NULL AND c.author_id=auth.uid(),false),'deleted',c.deleted_at IS NOT NULL)
    FROM public.post_comments c JOIN public.profiles a ON a.id=c.author_id WHERE c.post_id=target_post AND isfinite(c.created_at)
      AND (after_id IS NULL OR (c.created_at,c.id)>(after_created,after_id)) ORDER BY c.created_at,c.id LIMIT page_size;
END;
$$;
CREATE FUNCTION public.add_community_comment(target_post uuid,comment_content text,request_key uuid,parent_comment uuid DEFAULT NULL) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE previous public.post_comments;result uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  PERFORM id FROM public.posts WHERE id=target_post FOR UPDATE;
  IF NOT public.app_visible_community_post(target_post) THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
  IF request_key IS NULL OR comment_content IS NULL OR length(trim(comment_content)) NOT BETWEEN 1 AND 2000 THEN RAISE EXCEPTION 'Invalid comment' USING ERRCODE='22023'; END IF;
  PERFORM pg_advisory_xact_lock(hashtextextended(auth.uid()::text||request_key::text,0));
  SELECT * INTO previous FROM public.post_comments WHERE author_id=auth.uid() AND request_id=request_key;
  IF FOUND THEN
    IF previous.post_id<>target_post OR previous.parent_id IS DISTINCT FROM parent_comment OR previous.content<>trim(comment_content) OR previous.deleted_at IS NOT NULL THEN RAISE EXCEPTION 'Comment request already used' USING ERRCODE='23505'; END IF;
    RETURN previous.id;
  END IF;
  INSERT INTO public.post_comments(post_id,author_id,parent_id,content,request_id) VALUES(target_post,auth.uid(),parent_comment,trim(comment_content),request_key) RETURNING id INTO result;
  RETURN result;
END;
$$;
CREATE FUNCTION public.remove_community_comment(target_post uuid,target_comment uuid) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE='42501'; END IF;
  PERFORM id FROM public.posts WHERE id=target_post FOR UPDATE;
  IF NOT public.app_visible_community_post(target_post) THEN RAISE EXCEPTION 'Post not found' USING ERRCODE='P0002'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.post_comments WHERE id=target_comment AND post_id=target_post AND author_id=auth.uid()) THEN RAISE EXCEPTION 'Comment author required' USING ERRCODE='42501'; END IF;
  UPDATE public.post_comments SET deleted_at=coalesce(deleted_at,now()) WHERE id=target_comment;
END;
$$;

CREATE FUNCTION public.app_community_quality(successes double precision,impressions double precision) RETURNS double precision
LANGUAGE sql IMMUTABLE SET search_path='' AS $$
  SELECT CASE WHEN impressions<=0 THEN 0 ELSE
    ((least(impressions,greatest(0,successes))/impressions)+3.8416/(2*impressions)-1.96*sqrt(
      ((least(impressions,greatest(0,successes))/impressions)*(1-least(impressions,greatest(0,successes))/impressions)+3.8416/(4*impressions))/impressions))/(1+3.8416/impressions) END;
$$;
CREATE FUNCTION public.community_feed(view_filter text DEFAULT 'FOR_YOU',tag_filter text DEFAULT '',before_score numeric DEFAULT NULL,
  before_created timestamptz DEFAULT NULL,before_id uuid DEFAULT NULL,as_of timestamptz DEFAULT now(),page_size integer DEFAULT 12) RETURNS SETOF jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE interests text[];
BEGIN
  IF view_filter IS NULL OR view_filter NOT IN ('FOR_YOU','FOLLOWING','SAVED') OR tag_filter IS NULL OR length(tag_filter)>64 OR
    (tag_filter<>'' AND tag_filter!~'^[a-z0-9]+(-[a-z0-9]+)*$') OR page_size IS NULL OR page_size NOT BETWEEN 1 AND 25 OR
    (before_id IS NULL)<>(before_created IS NULL) OR (before_id IS NULL)<>(before_score IS NULL) OR
    (before_created IS NOT NULL AND NOT isfinite(before_created)) OR (before_score IS NOT NULL AND (before_score<0 OR before_score>1)) OR
    as_of IS NULL OR NOT isfinite(as_of) OR as_of>now()+interval '1 minute' THEN RAISE EXCEPTION 'Invalid feed filters/cursor' USING ERRCODE='22023'; END IF;
  SELECT array_agg(DISTINCT normalized) FILTER(WHERE length(normalized) BETWEEN 1 AND 64) INTO interests FROM (
    SELECT trim(both '-' FROM regexp_replace(lower(t),'[^a-z0-9]+','-','g')) normalized FROM public.profiles p,
      unnest(coalesce(p.event_preferences,'{}')||coalesce(p.skills,'{}')) t WHERE p.id=auth.uid()) topics;
  interests:=coalesce(interests,'{}');
  RETURN QUERY WITH eligible AS MATERIALIZED (
    SELECT p.*,coalesce(o.verified_status='VERIFIED',false) AS trusted,
      CASE WHEN p.author_type='ORGANIZATION' THEN EXISTS(SELECT 1 FROM public.organization_follows f WHERE f.user_id=auth.uid() AND f.organization_id=p.organization_id)
        ELSE EXISTS(SELECT 1 FROM public.user_follows f WHERE f.user_id=auth.uid() AND f.target_user_id=p.author_id) END AS followed,
      EXISTS(SELECT 1 FROM public.post_bookmarks b WHERE b.post_id=p.id AND b.user_id=auth.uid()) AS bookmarked,
      EXISTS(SELECT 1 FROM public.community_views v WHERE v.kind='POST' AND v.target_id=p.id AND v.user_id=auth.uid()) AS seen,
      (SELECT count(*) FROM unnest(public.app_community_tags(p.content,p.tags)) t WHERE t=ANY(interests))::double precision/greatest(1,cardinality(interests)) AS interest,
      (SELECT count(*) FROM public.post_reactions r WHERE r.post_id=p.id) AS votes,
      (SELECT count(*) FROM public.post_comments c WHERE c.post_id=p.id AND c.deleted_at IS NULL) AS replies,
      (SELECT count(*) FROM public.community_shares s WHERE s.post_id=p.id) AS copies,
      (SELECT count(*) FROM public.community_views v WHERE v.kind='POST' AND v.target_id=p.id) AS impressions
    FROM public.posts p LEFT JOIN public.organizations o ON o.id=p.organization_id
    WHERE public.app_visible_community_post(p.id) AND p.created_at<=as_of AND (tag_filter='' OR tag_filter=ANY(public.app_community_tags(p.content,p.tags)))
  ), scored AS MATERIALIZED (
    SELECT e.*,CASE WHEN view_filter<>'FOR_YOU' THEN 0::numeric ELSE round(((0.30*CASE WHEN followed THEN 0.7 ELSE 0 END+0.25*interest+
      0.20*power(0.5,greatest(0,extract(epoch FROM(as_of-created_at))::double precision)/86400)+
      0.15*public.app_community_quality(votes+4*replies+5*copies,impressions)+0.10*CASE WHEN trusted THEN 1 ELSE 0 END)*CASE WHEN seen THEN 0.3 ELSE 1 END)::numeric,8) END AS rank_score
    FROM eligible e WHERE (view_filter<>'FOLLOWING' OR followed) AND (view_filter<>'SAVED' OR bookmarked)
  ), selected AS (
    SELECT * FROM scored WHERE before_id IS NULL OR (rank_score,created_at,id)<(before_score,before_created,before_id)
      ORDER BY rank_score DESC,created_at DESC,id DESC LIMIT page_size
  ) SELECT public.community_post(s.id)||jsonb_build_object('score',s.rank_score,'reason',CASE WHEN view_filter='FOLLOWING' THEN 'Latest from your follows'
      WHEN view_filter='SAVED' THEN 'Saved by you' WHEN followed THEN 'Because you follow this author' WHEN interest>0 THEN 'Matches your saved topics or skills' ELSE 'Recent community activity' END)
    FROM selected s ORDER BY rank_score DESC,created_at DESC,id DESC;
END;
$$;

CREATE FUNCTION public.community_hype() RETURNS SETOF jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
  WITH posts AS MATERIALIZED (
    SELECT public.community_post(p.id) AS doc FROM public.posts p LEFT JOIN public.organizations o ON o.id=p.organization_id WHERE p.deleted_at IS NULL AND p.audience='CAMPUS'
      AND (p.author_type='PERSONAL' OR (o.id IS NOT NULL AND (o.is_public OR o.verified_status='VERIFIED'))) AND public.app_visible_community_post(p.id)
  ), candidates AS (
    SELECT jsonb_build_object('id',doc->>'id','kind','POST','title',left(doc->>'content',150),'name',doc->>'authorName','image',doc->'mediaUrls'->>0,
      'href','/posts/'||(doc->>'id'),'views',doc->'views','likes',doc->'likes','comments',doc->'comments','shares',doc->'shares','tags',doc->'tags',
      'score',(doc->>'views')::bigint+5*(doc->>'likes')::bigint+8*(doc->>'comments')::bigint+10*(doc->>'shares')::bigint) AS item FROM posts
    UNION ALL SELECT jsonb_build_object('id',e.id,'kind','EVENT','title',e.title,'name',o.name,'image',e.poster_url,'href','/events/'||e.id::text,
      'views',(SELECT count(*) FROM public.community_views v WHERE v.kind='EVENT' AND v.target_id=e.id),
      'likes',(SELECT count(*) FROM public.event_registrations r WHERE r.event_id=e.id AND r.status NOT IN ('CANCELLED','WITHDRAWN')),'comments',0,'shares',0,'tags','[]'::jsonb,
      'score',(SELECT count(*) FROM public.community_views v WHERE v.kind='EVENT' AND v.target_id=e.id)+5*(SELECT count(*) FROM public.event_registrations r WHERE r.event_id=e.id AND r.status NOT IN ('CANCELLED','WITHDRAWN')))
      FROM public.events e JOIN public.organizations o ON o.id=e.organization_id WHERE e.cancelled_at IS NULL AND (o.is_public OR o.verified_status='VERIFIED')
  ) SELECT item FROM candidates ORDER BY (item->>'score')::bigint DESC,item->>'kind',item->>'id' LIMIT 5;
$$;

REVOKE ALL ON FUNCTION public.app_community_tags(text,text[]),public.app_visible_community_post(uuid),public.app_guard_community_post(),public.app_guard_community_comment(),public.app_community_quality(double precision,double precision),
  public.community_post(uuid),public.community_comments(uuid,timestamptz,uuid,integer),public.community_feed(text,text,numeric,timestamptz,uuid,timestamptz,integer),public.community_hype(),
  public.save_community_post(jsonb,integer,uuid,uuid),public.change_community_post(uuid,text,boolean,integer),public.add_community_comment(uuid,text,uuid,uuid),public.remove_community_comment(uuid,uuid),public.record_community_view(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.app_community_tags(text,text[]),public.app_visible_community_post(uuid),public.community_post(uuid),public.community_comments(uuid,timestamptz,uuid,integer),public.community_feed(text,text,numeric,timestamptz,uuid,timestamptz,integer),public.community_hype() TO anon,authenticated;
GRANT EXECUTE ON FUNCTION public.save_community_post(jsonb,integer,uuid,uuid),public.change_community_post(uuid,text,boolean,integer),public.add_community_comment(uuid,text,uuid,uuid),public.remove_community_comment(uuid,uuid),public.record_community_view(text,uuid) TO authenticated;
