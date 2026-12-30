// Deliberately fake, public-only values for the isolated local protocol fixture.
export const AUTH_TEST_ENV = {
  ORGANICE_AUTH_TEST: '1',
  NEXT_TELEMETRY_DISABLED: '1',
  APP_URL: 'http://127.0.0.1:3101',
  SITE_URL: 'http://127.0.0.1:3101',
  SUPABASE_URL: 'http://127.0.0.1:54329',
  SUPABASE_ANON_KEY: 'eyJhbGciOiJIUzI1NiJ9.eyJyb2xlIjoiYW5vbiJ9.local-test-only',
  GOOGLE_AUTH_ENABLED: 'false',
  GEMINI_API_KEY: 'your-test-placeholder-gemini-key',
};
