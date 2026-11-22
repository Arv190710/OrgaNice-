import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { INITIAL_PERSONAS, INITIAL_EVENTS } from '../../src/lib/data';
import { readFile } from 'node:fs/promises';

const runtimeErrors = new WeakMap<Page, string[]>();

test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  runtimeErrors.set(page, errors);
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error' && /hydration|tree hydrated|maximum update depth|cannot update a component|getsnapshot should be cached|minified react error/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(({ personas }) => {
    if (!localStorage.getItem('organice-storage-v1')) {
      localStorage.setItem('organice-storage-v1', JSON.stringify({ version: 1, state: {
        activePersona: personas[0], personas, connections: [], userFollows: [], follows: [], directMessages: {},
      } }));
    }
  }, { personas: INITIAL_PERSONAS });
});

test.afterEach(async ({ page }) => {
  expect(runtimeErrors.get(page) || [], 'No page crashes or hydration failures').toEqual([]);
});

async function switchPersona(page: Page, id: string) {
  await page.evaluate((personaId) => {
    const saved = JSON.parse(localStorage.getItem('organice-storage-v1')!);
    saved.state.activePersona = saved.state.personas.find((p: { id: string }) => p.id === personaId);
    localStorage.setItem('organice-storage-v1', JSON.stringify(saved));
  }, id);
  await page.reload({waitUntil:'domcontentloaded'});
}

async function seedParticipationEvent(page: Page, completed = false) {
  await page.goto('/events');
  await expect(page.locator('main[data-hydrated="true"]')).toBeVisible();
  const event = { ...INITIAL_EVENTS[0], id: 'demo-participation-test', title: 'Demo Participation Workshop', date: '2099-01-02', registrationDeadline: '2099-01-01', registeredCount: completed ? 1 : 0, maxParticipants: 1, registeredUserIds: completed ? ['user-sarah'] : [], registrationRoles: ['Participant'] };
  await page.evaluate(({ event, completed }) => {
    const saved = JSON.parse(localStorage.getItem('organice-storage-v1')!);
    saved.state.events = [event]; saved.state.reviews = [];
    saved.state.eventParticipations = completed ? [{ id: 'completed-fixture', eventId: event.id, userId: 'user-sarah', role: 'Participant', status: 'COMPLETED', registeredAt: '2026-01-01' }] : [];
    localStorage.setItem('organice-storage-v1', JSON.stringify(saved));
  }, { event, completed });
  await page.goto(`/events/${event.id}`);
  await expect(page.locator('main[data-hydrated="true"]')).toBeVisible();
}

test('demo registration persists, withdraws and downloads a labelled sample pass without inventing admission', async ({ page }) => {
  await seedParticipationEvent(page);
  await expect(page.getByRole('button', { name: 'Write a Review', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Register (0/1)', exact: true }).click();
  await expect(page.getByText('Registered as Participant', { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole('button', { name: 'View demo participation pass', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Demo participation pass', exact: true });
  await expect(dialog).toBeVisible();
  const downloadPromise = page.waitForEvent('download');
  await dialog.getByRole('button', { name: 'Download demo pass', exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('organice-demo-pass.txt');
  expect(await readFile((await download.path())!, 'utf8')).toContain('does not grant admission or confirm payment');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'View demo participation pass', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Withdraw registration', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Register (0/1)', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Register (0/1)', exact: true })).toBeVisible();
});

test('a completed demo participation enables one accessible, persistent review', async ({ page }) => {
  // Completion is seeded explicitly; organizer completion management is pending.
  await seedParticipationEvent(page, true);
  await page.getByRole('button', { name: 'Write a Review', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Submit participant review', exact: true });
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Write a Review', exact: true })).toBeFocused();
  await page.getByRole('button', { name: 'Write a Review', exact: true }).click();
  await dialog.getByRole('button', { name: 'Rate 4 stars', exact: true }).click();
  await dialog.getByLabel('Your Feedback & Experience', { exact: true }).fill('A thoughtful workshop with useful feedback.');
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  await dialog.getByRole('button', { name: 'Submit Review', exact: true }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByText('“A thoughtful workshop with useful feedback.”', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Write a Review', exact: true })).toBeDisabled();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.reviews.length)).toBe(1);
});

test('demo entry is explicit and does not simulate Google authentication', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Explore Organice' })).toBeVisible();
  await expect(page.getByLabel('Password', { exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Continue with Google' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Enter student demo' }).click();
  await expect(page).toHaveURL(/\/feed$/);
  await page.goto('/login');
  await page.getByRole('button', { name: 'Organization / Institution', exact: true }).click();
  await page.getByRole('button', { name: 'Enter organization demo' }).click();
  await expect(page).toHaveURL(/\/dashboard\/org$/);
  await expect(page.getByRole('note')).toContainText('Interactive demo');
});

test('connection requests require recipient consent and filters update immediately', async ({ page }) => {
  await page.goto('/connections');
  const david = page.locator('div.bg-white.rounded-xl').filter({ has: page.getByRole('link', { name: 'David Prasetyo', exact: true }) });
  await david.getByRole('button', { name: 'Follow', exact: true }).click();
  await page.getByRole('button', { name: 'Following (1)', exact: true }).click();
  await expect(david).toBeVisible();
  await david.getByRole('button', { name: 'Following', exact: true }).click();
  await expect(page.getByText('No student profiles found')).toBeVisible();
  await page.getByRole('button', { name: /^All \(/ }).click();
  await david.getByRole('button', { name: 'Connect', exact: true }).click();
  await expect(david.getByRole('button', { name: 'Cancel request' })).toBeVisible();
  await page.getByRole('button', { name: 'Connections (0)', exact: true }).click();
  await expect(page.getByText('No student profiles found')).toBeVisible();
  await switchPersona(page, 'user-david');
  await page.getByRole('button', { name: 'Requests (1)' }).click();
  await page.getByRole('button', { name: 'Accept request' }).click();
  await page.getByRole('button', { name: 'Connections (1)', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Sarah Chen', exact: true }).last()).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Connections (1)', exact: true })).toBeVisible();
});

test('messages persist in the correct two-person thread with a mobile back action', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/messages?recipient=user-david');
  await page.getByRole('textbox', { name: 'Message David Prasetyo' }).fill('Sarah to David only');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('log')).toContainText('Sarah to David only');
  await page.reload();
  await expect(page.getByRole('log')).toContainText('Sarah to David only');
  await switchPersona(page, 'user-maya');
  await expect(page.getByRole('log')).not.toContainText('Sarah to David only');
  await page.getByRole('textbox', { name: 'Message David Prasetyo' }).fill('Maya to David only');
  await page.getByRole('button', { name: 'Send message' }).click();
  await switchPersona(page, 'user-sarah');
  await expect(page.getByRole('log')).toContainText('Sarah to David only');
  await expect(page.getByRole('log')).not.toContainText('Maya to David only');
  await page.getByRole('button', { name: 'Back to conversations' }).click();
  await expect(page.getByRole('heading', { name: 'Messages', exact: true })).toBeVisible();
});

test('mobile drawer contains focus, closes on Escape, and restores its trigger', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/connections');
  const trigger = page.getByRole('button', { name: 'Open navigation' });
  await trigger.click();
  const dialog = page.getByRole('dialog', { name: 'Navigation' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Close navigation' })).toBeFocused();
  await page.keyboard.press('Shift+Tab');
  await expect.poll(() => page.evaluate(() => Boolean(document.activeElement?.closest('dialog')))).toBe(true);
  await page.keyboard.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

for (const width of [360, 390, 768, 1024, 1440]) {
  test(`connections and messages have no horizontal overflow at ${width}px`, async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 900 });
    for (const route of ['/connections', '/messages?recipient=user-david', '/feed', '/profile/user-sarah']) {
      await page.goto(route);
      await expect(page.locator('main#main-content[data-hydrated="true"]')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.screenshot({ path: testInfo.outputPath(`${route.split('?')[0].replaceAll('/', '-')}-${width}.png`), fullPage: true, caret: 'initial' });
    }
  });
}

test('updated inbox has no serious or critical axe violations', async ({ page }) => {
  await page.goto('/messages?recipient=user-david');
  const result = await new AxeBuilder({ page }).include('#main-content').analyze();
  expect(result.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

test('feed keeps private audiences across reloads and Following excludes unfollowed sources', async ({ page }) => {
  await page.goto('/feed');
  await page.getByRole('button', { name: 'Following', exact: true }).first().click();
  await expect(page.locator('[id^="post-"]')).toHaveCount(0);
  await page.getByRole('button', { name: 'For You', exact: true }).click();
  await page.getByRole('button', { name: 'Share something with the community...' }).click();
  await page.getByRole('textbox', { name: 'Post content' }).fill('Connections-only regression post');
  await page.getByRole('combobox', { name: 'Post audience' }).selectOption('CONNECTIONS');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  await expect(page.getByText('Connections-only regression post', { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByText('Connections-only regression post', { exact: true })).toBeVisible();
  await switchPersona(page, 'user-david');
  await expect(page.getByText('Connections-only regression post', { exact: true })).toHaveCount(0);
  await page.goto('/profile/user-sarah');
  await page.getByRole('button', { name: 'Posts', exact: false }).click();
  await expect(page.getByText('Connections-only regression post', { exact: true })).toHaveCount(0);
});

test('notification read state agrees with the header and survives refresh', async ({ page }) => {
  await page.goto('/connections');
  const david = page.locator('div.bg-white.rounded-xl').filter({ has: page.getByRole('link', { name: 'David Prasetyo', exact: true }) });
  await david.getByRole('button', { name: 'Connect', exact: true }).click();
  await switchPersona(page, 'user-david');
  await page.goto('/notifications');
  await expect(page.getByRole('link', { name: /Sarah Chen wants to connect/ })).toBeVisible();
  await page.getByRole('button', { name: 'Mark all as read', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Notifications (0)', exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Notifications (0)', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Notifications', exact: true })).toBeVisible();
});

test('service endpoints reject invalid inputs and never invent gateway or audit success', async ({ request }) => {
  const invalid = await request.post('/api/donate', { data: { campaignId: 'campaign', amount: true, method: 'QRIS_MANUAL' } });
  expect(invalid.status()).toBe(400);
  const gateway = await request.post('/api/donate', { data: { campaignId: 'campaign', amount: 100000, method: 'GATEWAY_CARD' } });
  expect(gateway.status()).toBe(503);
  expect((await gateway.json()).success).toBe(false);
  const audit = await request.post('/api/ai', { data: { action: 'AUDIT_ANOMALY', prompt: 'Audit invoices' } });
  expect(audit.status()).toBe(503);
  expect((await audit.json()).success).toBe(false);
});

test('finance scopes records to the organization and exports safe CSV without a fabricated receipt', async ({ page }) => {
  await page.goto('/feed');
  await switchPersona(page, 'user-maya');
  await page.goto('/dashboard/finance');
  await expect(page.getByRole('combobox', { name: 'Organization workspace' })).toHaveValue('org-tech-innovators');
  await expect(page.getByText('Budi Darmawan', { exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Record Expense', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: 'Record project expenditure' });
  await dialog.getByRole('spinbutton', { name: 'Amount (IDR)' }).fill('50000');
  await dialog.getByRole('textbox', { name: 'Description & Vendor Name' }).fill('=1+1');
  await dialog.getByRole('button', { name: 'Save expense for review' }).click();
  await expect(dialog).not.toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: '=1+1' })).toContainText('PENDING');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download CSV Report' }).click();
  const download = await downloadPromise;
  const contents = await readFile((await download.path())!, 'utf8');
  expect(contents).toContain('"\'=1+1"');
  await page.reload();
  await expect(page.getByRole('row').filter({ hasText: '=1+1' })).toBeVisible();
});

test('demo guide identifies local templates and supports Escape with focus restoration', async ({ page }) => {
  await page.goto('/connections');
  const trigger = page.getByRole('button', { name: 'Open demo guide', exact: true });
  await trigger.click();
  const guide = page.getByRole('dialog', { name: 'OrgaNice demo guide' });
  await expect(guide).toBeVisible();
  await guide.getByRole('button', { name: 'Summarize RoboCup budget expenditures', exact: true }).click();
  await expect(guide.getByRole('log')).toContainText('These are local sample records');
  await page.keyboard.press('Escape');
  await expect(guide).not.toBeVisible();
  await expect(trigger).toBeFocused();
});

test('failed remote images use local assets without broken boxes or image text', async ({ page }) => {
  await page.route(/https:\/\/(images\.unsplash\.com|api\.dicebear\.com)\//, (route) => route.abort());
  await page.goto('/feed');
  await expect.poll(() => page.locator('img[src^="/images/"]').count()).toBeGreaterThan(0);
  await expect.poll(() => page.locator('img').evaluateAll((images) => images.every((image) => image instanceof HTMLImageElement && image.complete && image.naturalWidth > 0))).toBe(true);
});

test('profile shortcut waits for the persisted persona rather than redirecting to the seed user', async ({ page }) => {
  await page.goto('/feed',{waitUntil:'domcontentloaded'});
  await expect(page.locator('main[data-hydrated="true"]')).toBeVisible();
  await switchPersona(page, 'user-david');
  await page.goto('/profile',{waitUntil:'domcontentloaded'});
  await expect(page).toHaveURL(/\/profile\/user-david$/);
});

test('URL discovery changes and journal deep links work after the framework upgrade', async ({ page }) => {
  await page.goto('/journals/jnl-hackfest-2025');
  await expect(page.getByRole('heading', { name: /Nusantara HackFest Retrospective/ })).toBeVisible();
  await page.goto('/events?category=COMPETITION');
  await expect(page.locator('main[data-hydrated="true"]')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Competition', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.evaluate(() => window.history.pushState(null, '', '/events?category=ACADEMIC'));
  await expect(page.getByRole('button', { name: 'Academic', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Competition', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/search?q=Nusantara&tab=Events');
  await expect(page.getByRole('main').getByRole('textbox')).toHaveValue('Nusantara');
  await page.evaluate(() => window.history.pushState(null, '', '/search?tab=People'));
  await expect(page.getByRole('main').getByRole('textbox')).toHaveValue('');
});

test('settings keep saved edits on reload and reset drafts when the persona changes', async ({ page }) => {
  await page.goto('/settings');
  await page.getByRole('textbox', { name: 'Full Display Name', exact: true }).fill('Sarah Community');
  await page.getByRole('textbox', { name: 'Bio & Interests', exact: true }).fill('Browser regression biography');
  await page.getByRole('button', { name: 'Save Preferences', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Full Display Name', exact: true })).toHaveValue('Sarah Community');
  await expect(page.getByRole('textbox', { name: 'Bio & Interests', exact: true })).toHaveValue('Browser regression biography');
  await page.getByRole('textbox', { name: 'Full Display Name', exact: true }).fill('Unsaved Sarah draft');
  await switchPersona(page, 'user-david');
  await expect(page.getByRole('textbox', { name: 'Full Display Name', exact: true })).toHaveValue('David Prasetyo');
});

test('unreadable demo data offers backup and an explicit restart instead of an endless loading state', async ({ page }) => {
  await page.goto('/feed');
  await page.evaluate(() => localStorage.setItem('organice-storage-v1', '{saved but unreadable'));
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Restore your demo workspace' })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('organice-storage-v1'))).toBe('{saved but unreadable');
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download saved demo' }).click();
  expect(await readFile((await (await downloaded).path())!, 'utf8')).toBe('{saved but unreadable');
  await page.getByRole('button', { name: 'Start a fresh demo' }).click();
  await expect(page.getByRole('button', { name: 'Share something with the community...' })).toBeVisible();
  expect(await page.evaluate(() => Object.keys(localStorage).some((key) => key.startsWith('organice-storage-v1-recovery-') && localStorage.getItem(key) === '{saved but unreadable'))).toBe(true);
});
