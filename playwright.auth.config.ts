import { defineConfig } from '@playwright/test';
import { AUTH_TEST_ENV } from './tests/fixtures/auth-environment.mjs';

// Isolated local provider fixture exercises Next/SDK/cookie wiring without
// contacting a real account service or pretending to establish hosted acceptance.
const production = process.env.PLAYWRIGHT_AUTH_PRODUCTION === '1';
export default defineConfig({
  testDir: './tests/auth-browser',
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  timeout: 60000,
  expect: { timeout: 15000 },
  reporter: [['list'], ['html', { outputFolder: production ? 'playwright-report/auth-production' : 'playwright-report/auth', open: 'never' }]],
  outputDir: production ? 'test-results/auth-production' : 'test-results/auth',
  use: { baseURL: 'http://127.0.0.1:3101', browserName: 'chromium', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: [
    { command: 'node tests/fixtures/auth-service.mjs', url: 'http://127.0.0.1:54329/health', reuseExistingServer: false, timeout: 30000 },
    {
      command: `node node_modules/next/dist/bin/next ${production ? 'start' : 'dev'} --hostname 127.0.0.1 --port 3101`,
      url: 'http://127.0.0.1:3101/login', reuseExistingServer: false, timeout: 120000,
      env: AUTH_TEST_ENV,
    },
  ],
});
