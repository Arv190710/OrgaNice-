import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { AUTH_TEST_ENV } from '../tests/fixtures/auth-environment.mjs';

const require = createRequire(import.meta.url);
const cwd = fileURLToPath(new URL('../', import.meta.url));
const env = { ...process.env, ...AUTH_TEST_ENV, NODE_ENV: 'production', PLAYWRIGHT_AUTH_PRODUCTION: '1' };
async function run(args) {
  const exitCode = await new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, { cwd, env, stdio: 'inherit', windowsHide: true });
    child.once('error', reject);
    child.once('exit', (code) => resolve(code ?? 1));
  });
  if (exitCode !== 0) process.exit(exitCode);
}

// Separate distDir keeps the normal demo build intact. Playwright owns and stops
// the local fixture/start server; no hosted services or deployments are involved.
await run([require.resolve('next/dist/bin/next'), 'build']);
await run([require.resolve('@playwright/test/cli'), 'test', '--config', 'playwright.auth.config.ts']);
