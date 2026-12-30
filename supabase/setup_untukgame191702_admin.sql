-- Idempotent Supabase SQL setup for Website Admin, Org Leader, and Promoter capabilities
-- Run in Supabase Dashboard -> SQL Editor AFTER applying migrations 000001 through 000021.

DO $$
DECLARE
  target_email CONSTANT text := 'untukgame191702@gmail.com';
  v_user_id uuid;
  v_promo_org_id uuid;
  v_org_rec record;
BEGIN
  -- 0. Ensure migrations 000018-000021 (promoter columns + admin RPCs) are installed
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'is_promoter'
  ) OR to_regprocedure('public.platform_assign_user_roles(uuid,boolean,uuid,uuid,boolean,text)') IS NULL THEN
    RAISE EXCEPTION 'Database migrations 000018 through 000021 are not applied yet. Run supabase/apply_migrations_18_to_21_and_setup_admin.sql in Supabase SQL Editor first (it applies 000018-000021 and configures %).', target_email;
  END IF;

  -- 1. Locate user from auth.users
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE lower(email) = lower(target_email)
  LIMIT 1;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'User % does not exist in auth.users yet. Create or register the account first.', target_email;
  END IF;

  -- 2. Ensure public.profiles row exists
  INSERT INTO public.profiles (id, email, full_name, handle, role, is_promoter, is_personal_verified, personal_verified_at)
  VALUES (
    v_user_id,
    target_email,
    'OrgaNice Admin',
    'organice-admin-' || substr(replace(v_user_id::text, '-', ''), 1, 6),
    'PLATFORM_ADMIN',
    true,
    true,
    now()
  )
  ON CONFLICT (id) DO UPDATE
    SET role = 'PLATFORM_ADMIN',
        is_promoter = true,
        is_personal_verified = true,
        personal_verified_at = coalesce(public.profiles.personal_verified_at, now());

  -- Establish the promoted user's claim inside this transaction so app_guard_membership()
  -- recognizes the session as PLATFORM_ADMIN when run from Supabase SQL Editor.
  PERFORM set_config('request.jwt.claim.sub', v_user_id::text, true);

  -- 3. Ensure a Promotion Organization exists and attach as Promoter + Org Leader
  SELECT id INTO v_promo_org_id
  FROM public.organizations
  WHERE slug = 'organice-official-promo'
  LIMIT 1;

  IF v_promo_org_id IS NULL THEN
    INSERT INTO public.organizations (
      name, slug, category, org_type, is_public, open_recruitment, verified_status, verified_at, created_by, mission, description
    ) VALUES (
      'OrgaNice Official Promotion',
      'organice-official-promo',
      'Event Promotion & Media',
      'PROMOTION',
      true,
      true,
      'VERIFIED',
      now(),
      v_user_id,
      'Official promotion and event partnership hub managed by platform leadership.',
      'Coordinates campus and community event promotions across OrgaNice.'
    )
    RETURNING id INTO v_promo_org_id;
  END IF;

  PERFORM public.app_seed_org_role_permissions(v_promo_org_id);

  UPDATE public.profiles
  SET promotion_org_id = v_promo_org_id,
      is_promoter = true,
      role = 'PLATFORM_ADMIN'
  WHERE id = v_user_id;

  INSERT INTO public.org_memberships (organization_id, user_id, role, status)
  VALUES (v_promo_org_id, v_user_id, 'ORG_OWNER', 'ACTIVE')
  ON CONFLICT (organization_id, user_id) DO UPDATE
    SET role = 'ORG_OWNER', status = 'ACTIVE';

  -- 4. Also grant ORG_OWNER (Organization Leader) on existing organizations if desired so admin can lead directly
  FOR v_org_rec IN SELECT id FROM public.organizations LOOP
    INSERT INTO public.org_memberships (organization_id, user_id, role, status)
    VALUES (v_org_rec.id, v_user_id, 'ORG_OWNER', 'ACTIVE')
    ON CONFLICT (organization_id, user_id) DO UPDATE
      SET role = 'ORG_OWNER', status = 'ACTIVE';
  END LOOP;
END $$;
