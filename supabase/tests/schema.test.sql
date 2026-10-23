-- Schema & RLS Policy Verification Tests for Supabase
-- Can be executed via pg_prove or Supabase DB test runner

BEGIN;
SELECT plan(6);

-- Check tables exist
SELECT has_table('public', 'profiles', 'public.profiles table should exist');
SELECT has_table('public', 'organizations', 'public.organizations table should exist');
SELECT has_table('public', 'financial_records', 'public.financial_records table should exist');
SELECT has_table('public', 'fundraising_campaigns', 'public.fundraising_campaigns table should exist');

-- Check RLS is enabled
SELECT rls_is_enabled('public', 'financial_records', 'RLS must be enabled on financial_records');
SELECT rls_is_enabled('public', 'verification_applications', 'RLS must be enabled on verification_applications');

SELECT * FROM finish();
ROLLBACK;
