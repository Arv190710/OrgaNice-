-- Mutations that span rows, enforce capacity, or change trust state are atomic
-- functions. No client-supplied user ID or reviewer identity is accepted.
ALTER TABLE public.events ADD COLUMN IF NOT EXISTS registration_roles TEXT[] NOT NULL DEFAULT ARRAY['PARTICIPANT'];
ALTER TABLE public.verification_applications ADD COLUMN IF NOT EXISTS reviewed_by UUID REFERENCES public.profiles(id);

CREATE TRIGGER app_event_identity BEFORE UPDATE ON public.events FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id','organization_id','created_at');
CREATE TRIGGER app_participation_identity BEFORE UPDATE ON public.event_registrations FOR EACH ROW
  EXECUTE FUNCTION public.app_immutable_fields('id','event_id','user_id');

CREATE OR REPLACE FUNCTION public.create_organization(org_name text, org_slug text, org_category text)
RETURNS public.organizations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.organizations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  IF length(trim(org_name)) NOT BETWEEN 2 AND 100 OR length(org_slug) NOT BETWEEN 2 AND 100
    OR org_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' OR length(trim(org_category)) NOT BETWEEN 2 AND 100
    OR org_name IS NULL OR org_slug IS NULL OR org_category IS NULL THEN
    RAISE EXCEPTION 'Invalid organization details' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.organizations(name,slug,category,created_by)
    VALUES(trim(org_name),org_slug,trim(org_category),auth.uid()) RETURNING * INTO result;
  INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES(result.id,auth.uid(),'ORG_OWNER','ACTIVE');
  RETURN result;
END;
$$;
DROP POLICY organizations_create ON public.organizations;
-- Creation plus initial ownership must succeed together.

CREATE OR REPLACE FUNCTION public.register_for_event(target_event uuid, participation_role text DEFAULT 'PARTICIPANT')
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE occasion public.events; result public.event_registrations; participant_count bigint;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  SELECT * INTO occasion FROM public.events WHERE id = target_event FOR UPDATE;
  IF occasion.id IS NULL OR NOT EXISTS (SELECT 1 FROM public.organizations WHERE id = occasion.organization_id
    AND (is_public OR verified_status = 'VERIFIED' OR public.app_is_org_member(id))) THEN
    RAISE EXCEPTION 'Event not found' USING ERRCODE = 'P0002';
  END IF;
  IF participation_role IS NULL OR participation_role NOT IN ('PARTICIPANT','COMPETITOR','VOLUNTEER')
    OR NOT (participation_role = ANY(occasion.registration_roles)) THEN
    RAISE EXCEPTION 'This role is not open for registration' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO result FROM public.event_registrations WHERE event_id = target_event AND user_id = auth.uid();
  IF result.id IS NOT NULL AND result.status NOT IN ('WITHDRAWN','CANCELLED') THEN
    IF result.role <> participation_role THEN RAISE EXCEPTION 'You already registered with another role' USING ERRCODE = '23505'; END IF;
    RETURN result;
  END IF;
  IF occasion.registration_deadline <= now() OR occasion.event_date < (now() AT TIME ZONE 'Asia/Jakarta')::date THEN
    RAISE EXCEPTION 'Registration is closed' USING ERRCODE = '23514';
  END IF;
  SELECT count(*) INTO participant_count FROM public.event_registrations
    WHERE event_id = target_event AND status NOT IN ('WITHDRAWN','CANCELLED');
  IF occasion.max_participants IS NULL OR occasion.max_participants < 1 OR participant_count >= occasion.max_participants THEN
    RAISE EXCEPTION 'Event has reached capacity' USING ERRCODE = '23514';
  END IF;
  INSERT INTO public.event_registrations(event_id,user_id,role,status) VALUES(target_event,auth.uid(),participation_role,'UPCOMING')
    ON CONFLICT (event_id,user_id) DO UPDATE SET role = EXCLUDED.role, status = 'UPCOMING', registered_at = now()
    RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.withdraw_from_event(target_event uuid)
RETURNS public.event_registrations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.event_registrations;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501'; END IF;
  PERFORM id FROM public.events WHERE id = target_event FOR UPDATE;
  SELECT * INTO result FROM public.event_registrations WHERE event_id = target_event AND user_id = auth.uid() FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Registration not found' USING ERRCODE = 'P0002'; END IF;
  IF result.status = 'WITHDRAWN' THEN RETURN result; END IF;
  IF result.status <> 'UPCOMING' THEN RAISE EXCEPTION 'This registration cannot be withdrawn' USING ERRCODE = '23514'; END IF;
  UPDATE public.event_registrations SET status = 'WITHDRAWN' WHERE id = result.id RETURNING * INTO result;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.respond_to_partner(invitation uuid, response text)
RETURNS public.promoter_invitations LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.promoter_invitations;
BEGIN
  SELECT * INTO result FROM public.promoter_invitations WHERE id = invitation FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002'; END IF;
  IF NOT public.app_has_org_role(result.organization_id,ARRAY['ORG_OWNER','ORG_ADMIN']) THEN
    RAISE EXCEPTION 'Only the invited organization may respond' USING ERRCODE = '42501';
  END IF;
  IF response IS NULL OR response NOT IN ('CONFIRMED','REJECTED') THEN RAISE EXCEPTION 'Invalid response' USING ERRCODE = '22023'; END IF;
  IF result.status = response THEN RETURN result; END IF;
  IF result.status <> 'UNCONFIRMED' THEN RAISE EXCEPTION 'Invitation has already been answered' USING ERRCODE = '23514'; END IF;
  UPDATE public.promoter_invitations SET status = response, responded_at = now() WHERE id = invitation RETURNING * INTO result;
  RETURN result;
END;
$$;

-- Public partner attribution excludes contact emails and internal notes.
DROP POLICY partners_read ON public.promoter_invitations;
CREATE POLICY partners_private_read ON public.promoter_invitations FOR SELECT TO authenticated USING
  (public.app_has_org_role((SELECT organization_id FROM public.events WHERE id = event_id),ARRAY['ORG_OWNER','ORG_ADMIN','EVENT_MANAGER']) OR
   public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN']));
CREATE OR REPLACE FUNCTION public.visible_partners(target_event uuid)
RETURNS TABLE(id uuid,event_id uuid,organization_id uuid,promoter_name text,promoter_logo text,promoter_type text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT p.id,p.event_id,p.organization_id,p.promoter_name,p.promoter_logo,p.promoter_type
  FROM public.promoter_invitations p JOIN public.events e ON e.id = p.event_id
  JOIN public.organizations o ON o.id = e.organization_id
  WHERE p.event_id = target_event AND p.status = 'CONFIRMED'
    AND (o.is_public OR o.verified_status = 'VERIFIED' OR public.app_is_org_member(o.id));
$$;

CREATE TABLE public.verification_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES public.verification_applications(id),
  reviewer_id UUID NOT NULL REFERENCES public.profiles(id),
  previous_status TEXT NOT NULL,
  status TEXT NOT NULL,
  notes TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
ALTER TABLE public.verification_decisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY decisions_read ON public.verification_decisions FOR SELECT TO authenticated USING
  (public.app_is_platform_admin() OR EXISTS(SELECT 1 FROM public.verification_applications WHERE id = application_id));
DROP POLICY verification_review ON public.verification_applications;
DROP POLICY verification_submit ON public.verification_applications;
CREATE POLICY verification_submit ON public.verification_applications FOR INSERT TO authenticated WITH CHECK
  (status = 'PENDING' AND reviewed_at IS NULL AND reviewed_by IS NULL AND reviewer_notes IS NULL AND
   public.app_has_org_role(organization_id,ARRAY['ORG_OWNER','ORG_ADMIN','INSTITUTION_ADMIN']));

CREATE OR REPLACE FUNCTION public.review_verification(application uuid, decision text, notes text)
RETURNS public.verification_applications LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE result public.verification_applications;
BEGIN
  IF NOT public.app_is_platform_admin() THEN RAISE EXCEPTION 'Platform reviewer required' USING ERRCODE = '42501'; END IF;
  IF decision IS NULL OR decision NOT IN ('VERIFIED','REJECTED','NEEDS_INFO') OR notes IS NULL OR length(trim(notes)) NOT BETWEEN 1 AND 2000 THEN
    RAISE EXCEPTION 'A valid decision and review note are required' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO result FROM public.verification_applications WHERE id = application FOR UPDATE;
  IF result.id IS NULL THEN RAISE EXCEPTION 'Application not found' USING ERRCODE = 'P0002'; END IF;
  IF result.status = decision THEN RETURN result; END IF;
  IF result.status NOT IN ('PENDING','NEEDS_INFO') THEN RAISE EXCEPTION 'Review has already been finalized' USING ERRCODE = '23514'; END IF;
  INSERT INTO public.verification_decisions(application_id,reviewer_id,previous_status,status,notes)
    VALUES(application,auth.uid(),result.status,decision,trim(notes));
  UPDATE public.verification_applications SET status = decision, reviewer_notes = trim(notes), reviewed_at = now(), reviewed_by = auth.uid()
    WHERE id = application RETURNING * INTO result;
  UPDATE public.organizations SET verified_status = decision, verified_at = CASE WHEN decision = 'VERIFIED' THEN now() ELSE NULL END
    WHERE id = result.organization_id;
  RETURN result;
END;
$$;

CREATE OR REPLACE FUNCTION public.app_guard_journal() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id)
    OR NEW.status NOT IN ('DRAFT','PUBLISHED','ARCHIVED') THEN
    RAISE EXCEPTION 'Invalid journal event, organization or status' USING ERRCODE = '23514';
  END IF;
  IF TG_OP = 'INSERT' THEN
    NEW.author_id := auth.uid();
    NEW.published_at := CASE WHEN NEW.status = 'PUBLISHED' THEN now() ELSE NULL END;
  ELSE
    IF NEW.author_id IS DISTINCT FROM OLD.author_id OR NEW.event_id IS DISTINCT FROM OLD.event_id
      OR NEW.organization_id IS DISTINCT FROM OLD.organization_id OR NEW.id IS DISTINCT FROM OLD.id THEN
      RAISE EXCEPTION 'Journal ownership cannot change' USING ERRCODE = '42501';
    END IF;
    NEW.published_at := CASE WHEN NEW.status = 'PUBLISHED' THEN coalesce(OLD.published_at,now()) ELSE OLD.published_at END;
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_journal BEFORE INSERT OR UPDATE ON public.event_journals FOR EACH ROW EXECUTE FUNCTION public.app_guard_journal();

CREATE OR REPLACE FUNCTION public.app_guard_review() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF NOT EXISTS(SELECT 1 FROM public.events WHERE id = NEW.event_id AND organization_id = NEW.organization_id)
    OR NEW.rating NOT BETWEEN 1 AND 5 OR NEW.organization_score NOT BETWEEN 1 AND 5
    OR NEW.communication_score NOT BETWEEN 1 AND 5 OR NEW.experience_score NOT BETWEEN 1 AND 5
    OR NEW.transparency_score NOT BETWEEN 1 AND 5 THEN
    RAISE EXCEPTION 'Invalid review event, organization or score' USING ERRCODE = '23514';
  END IF;
  NEW.is_verified_participant := true;
  RETURN NEW;
END;
$$;
CREATE TRIGGER app_guard_review BEFORE INSERT ON public.event_reviews FOR EACH ROW EXECUTE FUNCTION public.app_guard_review();

REVOKE ALL ON FUNCTION public.create_organization(text,text,text),public.register_for_event(uuid,text),public.withdraw_from_event(uuid),
  public.respond_to_partner(uuid,text),public.review_verification(uuid,text,text),public.visible_partners(uuid),public.app_guard_journal(),public.app_guard_review() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_organization(text,text,text),public.register_for_event(uuid,text),public.withdraw_from_event(uuid),
  public.respond_to_partner(uuid,text),public.review_verification(uuid,text,text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.visible_partners(uuid) TO anon,authenticated;
