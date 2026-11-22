// Deliberately fake, public-only values for the isolated local protocol fixture.
// Keep build-time and server-time NEXT_PUBLIC settings identical.
export const AUTH_TEST_ENV = {
  ORGANICE_AUTH_TEST: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  NEXT_PUBLIC_DATA_MODE: 'live',
  NEXT_PUBLIC_APP_URL: 'http://127.0.0.1:3101',
  NEXT_PUBLIC_SUPABASE_URL: 'http://127.0.0.1:54329',
  NEXT_PUBLIC_SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.local-test-only',
  NEXT_PUBLIC_GOOGLE_AUTH_ENABLED: 'false',
};
