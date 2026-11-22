import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const errorsByPage = new WeakMap<Page, string[]>();
const origin = 'http://127.0.0.1:3101';

test.beforeEach(async ({ page, request }) => {
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydration|tree hydrated|maximum update depth|cannot update a component|getsnapshot should be cached|minified react error/i.test(message.text())) errors.push(message.text());
  });
});
test.afterEach(async ({ page }) => { expect(errorsByPage.get(page) || []).toEqual([]); });

async function signIn(page: Page, email = 'account@example.test', next = '/account') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`${next.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`));
}

async function createOrganization(page: Page) {
  await page.getByRole('textbox', { name: 'Organization name', exact: true }).fill('Campus Robotics Society');
  await page.getByRole('textbox', { name: 'Organization address', exact: true }).fill('campus-robotics-society');
  await page.getByRole('button', { name: 'Create organization', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('Organization created');
  return page.getByRole('list', { name: 'Your organization memberships' });
}

test('publishing, explicit visibility, public discovery, calendar and another account registration survive reload', async ({ page, browser }, testInfo) => {
  await signIn(page);
  const memberships = await createOrganization(page);
  await page.goto('/events/new');
  await expect(page.getByText(/visible only to active organization members/)).toBeVisible();
  await page.getByLabel('Event title', { exact: true }).fill('Robotics Workshop');
  await page.getByLabel('Event address', { exact: true }).fill('robotics-workshop');
  await page.getByLabel('Description', { exact: true }).fill('Build a campus robot with the society. Bring your notebook.');
  await page.getByRole('combobox', { name: 'Category', exact: true }).selectOption('ACADEMIC');
  await page.getByLabel('Event date (WIB)', { exact: true }).fill('2099-01-02');
  await page.getByLabel('Start time (WIB)', { exact: true }).fill('09:30');
  await page.getByLabel('Location', { exact: true }).fill('Campus Lab');
  await page.getByLabel('Registration deadline (your local time)', { exact: true }).fill('2099-01-01T18:00');
  await page.getByLabel('Capacity', { exact: true }).fill('1');
  const formAxe = await new AxeBuilder({ page }).analyze();
  expect(formAxe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await page.getByRole('button', { name: 'Publish event', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]{36}$/);
  const eventPath = new URL(page.url()).pathname;
  await expect(page.getByRole('heading', { name: 'Robotics Workshop', exact: true })).toBeVisible();
  await expect(page.getByText('Members only', { exact: true })).toBeVisible();
  const anonymous = await browser.newContext({ baseURL: origin });
  try {
    const privateResponse = await anonymous.request.get(`${origin}${eventPath}`);
    expect(privateResponse.status()).toBe(404);
    expect((await anonymous.request.get(`${origin}/api${eventPath}/calendar`)).status()).toBe(404);
    await page.goto('/account');
    await memberships.getByRole('button', { name: 'Make public', exact: true }).click();
    await expect(memberships.getByRole('button', { name: 'Make private', exact: true })).toBeVisible();
    const publicResponse = await anonymous.request.get(`${origin}${eventPath}`);
    expect(publicResponse.status()).toBe(200);
    expect(await publicResponse.text()).toContain('<title>Robotics Workshop | OrgaNice</title>');
    const visitor = await anonymous.newPage();
    await visitor.goto('/events');
    await expect(visitor.getByRole('heading', { name: 'Robotics Workshop', exact: true })).toBeVisible();
    await visitor.getByRole('form', { name: 'Filter events' }).getByRole('searchbox', { name: 'Search events', exact: true }).fill('no-such-topic');
    await visitor.getByRole('button', { name: 'Apply filters', exact: true }).click();
    await expect(visitor.getByRole('heading', { name: 'No events found', exact: true })).toBeVisible();
    await visitor.goto(eventPath);
    await expect(visitor.getByRole('link', { name: 'Sign in to register', exact: true })).toBeVisible();
    const downloadPromise = visitor.waitForEvent('download');
    await visitor.getByRole('link', { name: 'Add to calendar', exact: true }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toBe('organice-event.ics');
    await download.saveAs(testInfo.outputPath('event.ics'));
    const calendar = await anonymous.request.get(`${origin}/api${eventPath}/calendar`);
    expect(calendar.headers()['content-type']).toContain('text/calendar');
    const calendarText = await calendar.text();
    expect(calendarText).toContain('SUMMARY:Robotics Workshop\r\n');
    expect(calendarText).toContain('DTSTART:20990102T023000Z\r\n');
    for (const width of [360, 390, 768, 1024, 1440]) {
      await visitor.setViewportSize({ width, height: 900 });
      for (const route of ['/events', eventPath]) {
        await visitor.goto(route);
        await expect(visitor.getByRole('heading', { name: 'Robotics Workshop', exact: true })).toBeVisible();
        expect(await visitor.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        if (width === 390 || width === 1440) await visitor.screenshot({ path: testInfo.outputPath(`live-${route === '/events' ? 'events' : 'detail'}-${width}.png`), fullPage: true, caret: 'initial' });
      }
    }

    await page.goto('/account');
    await page.getByRole('button', { name: 'Sign out', exact: true }).click();
    await signIn(page, 'other@example.test', eventPath);
    await page.getByRole('button', { name: 'Register for event', exact: true }).click();
    await expect(page.getByText('Registered as PARTICIPANT · UPCOMING', { exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('1 of 1 places filled.', { exact: true })).toBeVisible();
    await visitor.reload();
    await expect(visitor.getByText('This event has reached capacity.', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Withdraw registration', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Register for event', exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByText('0 of 1 places filled.', { exact: true })).toBeVisible();
    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  } finally { await anonymous.close(); }
});

test('event publishing is scoped to active organization roles and cannot claim verification or another actor', async ({ page }) => {
  await page.goto('/events/new');
  await expect(page).toHaveURL(/\/login\?next=/);
  await signIn(page);
  await page.goto('/events/new');
  await expect(page.getByRole('heading', { name: 'An organization role is required' })).toBeVisible();
  const payload = { organizationId: '70000000-0000-4000-8000-000000000001', title: 'Event', slug: 'event', category: 'ACADEMIC', description: 'Details', date: '2099-01-02', time: '09:30', location: 'Campus', isOnline: false, registrationDeadline: '2099-01-01T11:00:00Z', fee: 0, maxParticipants: 1, registrationRoles: ['PARTICIPANT'] };
  expect((await page.request.post('/api/events', { headers: { origin }, data: payload })).status()).toBe(403);
  expect((await page.request.post('/api/events', { headers: { origin }, data: { ...payload, verified: true } })).status()).toBe(400);
  expect((await page.request.post('/api/events', { headers: { origin }, data: { ...payload, registrationRoles: ['JUDGE'] } })).status()).toBe(400);
  expect((await page.request.patch(`/api/organizations/${payload.organizationId}`, { headers: { origin }, data: { isPublic: true, userId: 'forged' } })).status()).toBe(400);
});

test('live event browsing has useful empty and invalid-filter states and a keyboard mobile drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'No events found' })).toBeVisible();
  await page.getByRole('button', { name: 'Open navigation' }).click();
  const drawer = page.getByRole('dialog', { name: 'Navigation' });
  await expect(drawer).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(drawer).not.toBeVisible();
  await expect(page.getByRole('button', { name: 'Open navigation' })).toBeFocused();
  await page.goto('/events?cursor=invalid-cursor');
  await expect(page.getByRole('heading', { name: 'This event page is invalid' })).toBeVisible();
  await page.getByRole('link', { name: 'Clear filters', exact: true }).click();
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  }
});
