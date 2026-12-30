import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

const origin = 'http://127.0.0.1:3101';
const ownId = '80000000-0000-4000-8000-000000000001';
const profilePath = `/profile/${ownId}`;
const errorsByPage = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page, request, context }) => {
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors: string[] = []; errorsByPage.set(page, errors);
  function watch(target: Page) { target.on('pageerror', error => errors.push(error.message)); target.on('console', message => { if (message.type() === 'error' && /hydration|tree hydrated|maximum update depth|minified react error/i.test(message.text())) errors.push(message.text()); }); }
  watch(page); context.on('page', watch);
  await page.addInitScript(() => localStorage.setItem('organice-storage-v1', JSON.stringify({ version: 1, state: { activePersona: { id: 'forged', name: 'Forged Demo Administrator', role: 'PLATFORM_ADMIN' } } })));
});
test.afterEach(async ({ page }) => expect(errorsByPage.get(page) || []).toEqual([]));
async function signIn(page: Page, email = 'account@example.test', next = '/settings') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}
const profileDocument = () => ({ fullName: 'Campus Profile Builder', handle: 'campus_builder', headline: 'Robotics coordinator', bio: 'A campus profile biography.', institutionAffiliation: 'Private Institute Marker', academicYear: 'Private Year Marker', avatarUrl: `${origin}/images/event-unavailable.svg`, coverPhotoUrl: `${origin}/images/event-unavailable.svg`, skills: ['Private Skill Marker'], eventPreferences: ['Robotics'], socialLinks: { github: 'https://github.com/private-profile-marker', linkedin: '', instagram: '', x: '', website: '' }, emailNotifications: false, isDiscoverable: true, fieldVisibility: { email: 'PRIVATE', institutionAffiliation: 'CONNECTIONS_ONLY', academicYear: 'PRIVATE', skills: 'PRIVATE', socialLinks: 'PRIVATE', eventPreferences: 'PUBLIC', registeredEvents: 'PRIVATE' } });

test('live customization persists, refreshes identity and keeps private fields out of anonymous HTML', async ({ page, browser }) => {
  await signIn(page, 'account@example.test', '/account');
  await page.getByRole('textbox', { name: 'Display name', exact: true }).fill('Campus Profile Builder');
  await page.getByRole('textbox', { name: 'Username handle', exact: true }).fill('@Campus_Builder');
  await page.getByRole('textbox', { name: 'Public role or headline', exact: true }).fill('Robotics coordinator');
  await page.getByRole('textbox', { name: 'Short bio', exact: true }).fill('A campus profile biography.');
  await page.getByRole('textbox', { name: 'School, university, or institution', exact: true }).fill('Private Institute Marker');
  await page.getByRole('textbox', { name: 'Grade, cohort, or class (optional)', exact: true }).fill('Private Year Marker');
  await page.getByRole('textbox', { name: 'Custom image URL', exact: true }).fill(`${origin}/images/event-unavailable.svg`);
  await page.getByRole('textbox', { name: 'Custom cover image URL (optional)', exact: true }).fill(`${origin}/images/event-unavailable.svg`);
  await page.getByRole('textbox', { name: 'GitHub URL', exact: true }).fill('https://github.com/private-profile-marker');
  await page.getByRole('button', { name: 'Save profile', exact: true }).click();
  await expect(page.getByText('Profile photo, identity, and affiliation changes saved.')).toBeVisible();

  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Add skills', exact: true }).fill('Private Skill Marker');
  await page.getByRole('button', { name: 'Add skills', exact: true }).click();
  await page.getByRole('textbox', { name: 'Add skills', exact: true }).fill('Temporary skill');
  await page.getByRole('button', { name: 'Add skills', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Temporary skill from skills', exact: true }).click();
  await page.getByRole('textbox', { name: 'Add topics', exact: true }).fill('Robotics');
  await page.getByRole('textbox', { name: 'Add topics', exact: true }).press('Enter');
  await page.getByRole('textbox', { name: 'Add topics', exact: true }).fill('Temporary topic');
  await page.getByRole('button', { name: 'Add topics', exact: true }).click();
  await page.getByRole('button', { name: 'Remove Temporary topic from topics', exact: true }).click();

  await page.getByRole('tab', { name: 'Privacy & Discovery' }).click();
  await page.getByRole('combobox', { name: 'Affiliation or institution visibility', exact: true }).selectOption('CONNECTIONS_ONLY');
  for (const name of ['Cohort or academic year', 'Skills', 'Social links', 'Event history']) await page.getByRole('combobox', { name: `${name} visibility`, exact: true }).selectOption('PRIVATE');

  await page.getByRole('tab', { name: 'Account Preferences' }).click();
  await page.getByRole('checkbox', { name: /^Email notification preference/ }).uncheck();
  await page.getByRole('button', { name: 'Save profile settings', exact: true }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('settings are saved');

  await page.reload();
  await expect(page.getByRole('main')).toContainText('@campus_builder');
  await page.getByRole('tab', { name: 'Account Preferences' }).click();
  await expect(page.getByRole('checkbox', { name: /^Email notification preference/ })).not.toBeChecked();
  await page.getByRole('tab', { name: 'Privacy & Discovery' }).click();
  await expect(page.getByRole('combobox', { name: 'Skills visibility', exact: true })).toHaveValue('PRIVATE');
  await page.getByRole('button', { name: 'Save profile settings', exact: true }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('settings are saved');
  await page.getByRole('link', { name: 'View your profile', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Your account, Campus Profile Builder', exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Campus Profile Builder', exact: true })).toBeVisible();
  await expect(page.getByText('Private Institute Marker', { exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'GitHub', exact: true })).toHaveAttribute('href', 'https://github.com/private-profile-marker');
  await page.goto('/profile'); await expect(page).toHaveURL(`${origin}${profilePath}`);
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.activePersona.id)).toBe('forged');
  const anonymous = await browser.newContext();
  try {
    const outsider = await anonymous.newPage();
    const response = await outsider.goto(`${origin}${profilePath}`); expect(response?.status()).toBe(200);
    await expect(outsider).toHaveTitle('Campus Profile Builder | OrgaNice');
    await expect(outsider.getByRole('heading', { name: 'Campus Profile Builder', exact: true })).toBeVisible();
    await expect(outsider.getByRole('link', { name: 'Edit profile', exact: true })).toHaveCount(0);
    await expect(outsider.getByRole('link', { name: 'Robotics', exact: true })).toHaveAttribute('href', '/events?q=Robotics&period=ALL');
    const html = await (await outsider.request.get(`${origin}${profilePath}`)).text();
    for (const value of ['account@example.test', 'Private Institute Marker', 'Private Year Marker', 'Private Skill Marker', 'private-profile-marker']) expect(html).not.toContain(value);
  } finally { await anonymous.close(); }
});

test('stale profile forms preserve unsaved input and download it before reloading the latest save', async ({ page, context }) => {
  await signIn(page);
  const stale = await context.newPage(); await stale.goto(`${origin}/settings`);
  await page.getByRole('textbox', { name: 'Add topics', exact: true }).fill('First saved topic');
  await page.getByRole('button', { name: 'Add topics', exact: true }).click();
  await page.getByRole('button', { name: 'Save profile settings', exact: true }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('settings are saved');
  await stale.getByRole('textbox', { name: 'Add skills', exact: true }).fill('My preserved unsaved skill');
  await stale.getByRole('button', { name: 'Add skills', exact: true }).click();
  await stale.getByRole('button', { name: 'Save profile settings', exact: true }).click();
  await expect(stale.getByRole('main').getByRole('alert')).toContainText('another tab');
  await expect(stale.getByText('My preserved unsaved skill', { exact: true })).toBeVisible();
  const downloaded = stale.waitForEvent('download');
  await stale.getByRole('button', { name: 'Download unsaved settings', exact: true }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe('organice-profile-draft.json');
  expect(JSON.parse(await readFile((await download.path())!, 'utf8')).skills).toContain('My preserved unsaved skill');
  stale.once('dialog', dialog => dialog.accept());
  await stale.getByRole('button', { name: 'Reload latest profile', exact: true }).click();
  await expect(stale.getByText('First saved topic', { exact: true })).toBeVisible();
  await stale.close();
});

test('live profile API rejects spoofed fields, unsafe URLs, invalid privacy and duplicate handles across accounts', async ({ page, browser }) => {
  const headers = { origin };
  expect((await page.request.post('/api/profile', { headers, data: { expectedRevision: 1, document: profileDocument() } })).status()).toBe(401);
  await signIn(page);
  const document = profileDocument();
  expect((await page.request.post('/api/profile', { headers: { origin: 'https://attacker.test' }, data: { expectedRevision: 1, document } })).status()).toBe(403);
  for (const change of [{ userId: ownId }, { role: 'PLATFORM_ADMIN' }, { avatarUrl: 'javascript:alert(1)' }, { emailNotifications: 'true' }, { fieldVisibility: { ...document.fieldVisibility, email: 'EVERYONE' } }]) {
    expect((await page.request.post('/api/profile', { headers, data: { expectedRevision: 1, document: { ...document, ...change } } })).status()).toBe(400);
  }
  expect((await page.request.post('/api/profile', { headers, data: { expectedRevision: 1, document: { ...document, bio: 'x'.repeat(17000) } } })).status()).toBe(413);
  const saved = await page.request.post('/api/profile', { headers, data: { expectedRevision: 1, document } }); expect(saved.status()).toBe(200);
  const result = await saved.json(); expect(result.revision).toBe(2); expect(result.document.role).toBeUndefined();
  const other = await browser.newContext();
  try {
    const peer = await other.newPage(); await signIn(peer, 'other@example.test');
    const duplicate = await peer.request.post('/api/profile', { headers, data: { expectedRevision: 1, document } });
    expect(duplicate.status()).toBe(409); expect((await duplicate.json()).error.code).toBe('HANDLE_TAKEN');
    await peer.reload(); await expect(peer.getByRole('main')).toContainText('Other Account Fixture');
    await peer.goto('/account'); await expect(peer.getByRole('main')).toContainText('GENERAL USER');
  } finally { await other.close(); }
});

test('unlisted and unknown profiles return real 404s and Auth-revoked settings cannot reuse database permissions', async ({ page, browser, request }) => {
  await signIn(page);
  const saved = await page.request.post('/api/profile', { headers: { origin }, data: { expectedRevision: 1, document: profileDocument() } }); expect(saved.status()).toBe(200);
  await page.reload();
  await page.getByRole('tab', { name: 'Privacy & Discovery' }).click();
  await page.getByRole('checkbox', { name: /^Make my profile discoverable/ }).uncheck();
  await page.getByRole('button', { name: 'Save profile settings', exact: true }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('settings are saved');
  await page.goto(profilePath); await expect(page.getByRole('link', { name: 'Edit profile', exact: true })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  const anonymous = await browser.newContext();
  try {
    for (const path of [profilePath, '/profile/80000000-0000-4000-8000-000000000099', '/profile/not-a-profile']) {
      const response = await anonymous.request.get(`${origin}${path}`); expect(response.status()).toBe(404); expect(await response.text()).not.toContain('Private Institute Marker');
    }
  } finally { await anonymous.close(); }
  await request.post('http://127.0.0.1:54329/__test/revoke-auth-only');
  const denied = await page.request.get(profilePath); expect(denied.status()).toBe(404);
  await page.goto('/settings'); await expect(page).toHaveURL(/\/login/);
  expect((await page.request.post('/api/profile', { headers: { origin }, data: { expectedRevision: 2, document: profileDocument() } })).status()).toBe(401);
});

test('live profile reader and customization form keep long content readable at five widths with accessible controls', async ({ page }, testInfo) => {
  await signIn(page);
  const document = { ...profileDocument(), fullName: 'N'.repeat(100), headline: 'H'.repeat(100), handle: 'h'.repeat(40), bio: 'B'.repeat(2000), skills: ['S'.repeat(60)], eventPreferences: ['T'.repeat(60)], fieldVisibility: { email: 'PRIVATE', institutionAffiliation: 'PUBLIC', academicYear: 'PUBLIC', skills: 'PUBLIC', socialLinks: 'PUBLIC', eventPreferences: 'PUBLIC', registeredEvents: 'PRIVATE' } };
  expect((await page.request.post('/api/profile', { headers: { origin }, data: { expectedRevision: 1, document } })).status()).toBe(200);
  for (const route of [profilePath, '/settings']) {
    await page.goto(route);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible();
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => window.document.documentElement.scrollWidth <= window.innerWidth), `${route} at ${width}px`).toBe(true);
      if (width === 390 || width === 1440) await page.screenshot({ path: testInfo.outputPath(`${route === '/settings' ? 'profile-settings' : 'profile-reader'}-${width}.png`), fullPage: true, caret: 'initial' });
    }
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter(item => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);
  }
  await page.goto('/onboarding'); await expect(page).toHaveURL(`${origin}/settings?setup=true`);
});
