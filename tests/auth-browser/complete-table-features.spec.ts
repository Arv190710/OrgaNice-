import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const origin = 'http://127.0.0.1:3101';
const errorsByPage = new WeakMap<Page, string[]>();

function watch(page: Page, errors: string[]) {
  page.on('pageerror', (error) => errors.push(error.message));
  page.on('console', (message) => {
    if (
      message.type() === 'error' &&
      /hydration|tree hydrated|maximum update depth|minified react error|same key/i.test(message.text())
    ) {
      errors.push(message.text());
    }
  });
}

test.beforeEach(async ({ page, request, context }) => {
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  watch(page, errors);
  context.on('page', (next) => watch(next, errors));
});

test.afterEach(async ({ page }) => {
  expect(errorsByPage.get(page) || []).toEqual([]);
});

async function signIn(page: Page, email = 'account@example.test', next = '/feed') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}

test('Kalender Agenda, Presensi Daring QR check-in, Document Archive, Notula AI fallback, and Admin Role Console pass end-to-end', async ({
  page,
  browser,
  request,
}) => {
  test.setTimeout(120000);

  // 1. Organizer creates public org + event, then finishes clock so check-in opens
  await signIn(page, 'account@example.test', '/account');
  const orgRes = await page.request.post('/api/organizations', {
    headers: { origin },
    data: { name: 'Campus Agenda Guild', slug: 'campus-agenda-guild', category: 'Technology & Engineering' },
  });
  expect(orgRes.status()).toBe(201);
  const org = (await orgRes.json()).organization;
  await page.request.patch(`/api/organizations/${org.id}`, { headers: { origin }, data: { isPublic: true } });

  const evRes = await page.request.post('/api/events', {
    headers: { origin },
    data: {
      organizationId: org.id,
      title: 'Agenda & Check-In Summit',
      slug: 'agenda-checkin-summit',
      description: 'Interactive calendar, QR check-in, document archive, and meeting minutes.',
      category: 'WORKSHOP',
      date: '2099-04-15',
      time: '09:30',
      location: 'Main Auditorium',
      isOnline: false,
      registrationDeadline: '2099-04-14T12:00:00Z',
      fee: 0,
      maxParticipants: 50,
      registrationRoles: ['PARTICIPANT'],
    },
  });
  expect(evRes.status()).toBe(201);
  const ev = (await evRes.json()).event;

  // 2. Kalender Agenda: /events switches from List view to Month Grid & Week Agenda
  await page.goto('/events');
  await expect(page.getByRole('heading', { name: 'Agenda & Check-In Summit' }).first()).toBeVisible();
  await page.getByRole('button', { name: 'Calendar view' }).click();
  await expect(page.getByRole('heading', { name: 'April 2099', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Week agenda' }).click();
  await expect(page.getByRole('heading', { name: /^Week of / })).toBeVisible();
  await expect(
    page
      .locator('section[aria-labelledby="agenda-calendar-heading"]')
      .getByRole('link', { name: 'Agenda & Check-In Summit', exact: true })
      .first()
  ).toBeVisible();
  const calAxe = await new AxeBuilder({ page }).analyze();
  expect(calAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

  // 3. Participant registers on /events/[id], organizer opens Presensi Daring QR/code, participant self-checks-in
  const peerContext = await browser.newContext({ baseURL: origin });
  const peerPage = await peerContext.newPage();
  watch(peerPage, errorsByPage.get(page)!);
  try {
    await signIn(peerPage, 'other@example.test', `/events/${ev.id}`);
    await peerPage.getByRole('button', { name: 'Register for event', exact: true }).click();
    await expect(peerPage.getByText('Registered as PARTICIPANT · UPCOMING')).toBeVisible();
    await expect(peerPage.getByRole('img', { name: /Registration pass QR/ })).toBeVisible();

    // Advance event date to past in fixture so check-in opens
    await request.post('http://127.0.0.1:54329/__test/finish-event', { data: { id: ev.id } });

    await page.goto(`/events/${ev.id}/manage`);
    await page.getByRole('button', { name: 'Generate check-in code' }).click();
    await expect(page.getByText('A7K9M2', { exact: true })).toBeVisible();
    await expect(page.getByRole('img', { name: /QR code for event check-in code A7K9M2/ })).toBeVisible();

    // Organizer searches attendance by participant name
    await page.getByLabel('Search registration reference or participant name').fill('Other Account');
    await page.getByRole('button', { name: 'Find registrant' }).click();
    await expect(
      page
        .getByRole('list', { name: 'Event registrations' })
        .getByRole('heading', { name: 'Other Account Fixture', exact: true })
    ).toBeVisible();

    // Participant verifies attendance online via 6-char check-in code
    await peerPage.reload();
    await peerPage.getByLabel('6-character check-in code').fill('A7K9M2');
    await peerPage.getByRole('button', { name: 'Verify attendance' }).click();
    await expect(peerPage.getByText('Registered as PARTICIPANT · COMPLETED')).toBeVisible();

    // Non-admin cannot open /dashboard/admin
    expect((await peerPage.request.get('/dashboard/admin')).status()).toBe(404);
  } finally {
    await peerContext.close();
  }

  // 4. Ringkasan Notula: Draft with template fallback, save, and archive
  await page.goto('/notula');
  await page.getByLabel('Meeting title').fill('Rapat Persiapan Acara');
  await page
    .getByLabel('Raw meeting notes / transcript')
    .fill('Evaluasi rundown pembukaan.\nKeputusan: Mulai registrasi jam 08.00 WIB.\nTodo: Cetak banner QR check-in.');
  await page.getByRole('button', { name: 'Use structured template fallback' }).click();
  await expect(page.getByLabel('Structured Summary (Ringkasan)')).toHaveValue(/Evaluasi rundown pembukaan/);
  await page.getByRole('button', { name: 'Save minutes' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Meeting minutes saved.');
  await page.getByRole('button', { name: 'Send to Archive' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Notula saved to Document Archive');

  // 5. Pengumuman dan Arsip: Organizer submits a PUBLIC PDF document -> stays PENDING until Admin approves
  await page.goto('/archives');
  await page.getByRole('button', { name: 'Upload document' }).click();
  await page.getByLabel('Document title').fill('Proposal Acara Resmi 2026');
  await page.getByLabel('Visibility').selectOption('PUBLIC');
  await page.locator('input[type="file"]').setInputFiles({
    name: 'proposal.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n'),
  });
  await page.getByRole('button', { name: 'Submit to archive' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('queued for approval');

  // 6. Admin Console: admin@example.test approves document and grants Promoter + Org Leader to other@example.test
  const adminContext = await browser.newContext({ baseURL: origin });
  const adminPage = await adminContext.newPage();
  watch(adminPage, errorsByPage.get(page)!);
  try {
    await signIn(adminPage, 'admin@example.test', '/dashboard/admin');
    await expect(adminPage.getByRole('heading', { name: 'Website Admin Console' })).toBeVisible();

    const adminAxe = await new AxeBuilder({ page: adminPage }).analyze();
    expect(adminAxe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);

    // Grant Promoter & Org Leader to Other Account Fixture
    const otherCard = adminPage.locator('li').filter({ hasText: 'other@example.test' });
    await otherCard.getByRole('button', { name: 'Grant Promoter' }).click();
    await expect(adminPage.getByRole('main').getByRole('status')).toContainText('Granted Promoter role');
    await otherCard.getByRole('button', { name: 'Make Org Leader' }).click();
    await expect(adminPage.getByRole('main').getByRole('status')).toContainText('Assigned Other Account Fixture as Organization Leader');

    // Approve pending public archive document
    await adminPage.getByRole('button', { name: /Document Archive Approvals/ }).click();
    const docCard = adminPage.locator('li').filter({ hasText: 'Proposal Acara Resmi 2026' });
    await docCard.getByLabel('Decision note').fill('Verified official proposal.');
    await docCard.getByRole('button', { name: 'Approve document' }).click();
    await expect(adminPage.getByRole('main').getByRole('status')).toContainText('Approved document "Proposal Acara Resmi 2026"');
  } finally {
    await adminContext.close();
  }
});
