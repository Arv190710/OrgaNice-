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

async function signIn(page: Page, email = 'account@example.test', next = '/account') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}

const PNG_1X1 = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64'
);

test('landing, feed, left bar, organization role permission toggles, promoter collaboration, and personal verification work end-to-end', async ({
  page,
  browser,
}) => {
  test.setTimeout(120000);

  // 1. Public landing renders the hook version cleanly with the preserved wordmark logo
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: /Find your people and make community projects happen/i })
  ).toBeVisible();
  await expect(page.locator('header img[src*="organice-wordmark"]')).toBeVisible();

  // 2. Sign in as account@example.test, create a public community org, verify General User baseline & left bar
  await signIn(page, 'account@example.test', '/feed');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toContainText('Promoters & Partners');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).toContainText('Identity Verification');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' })).not.toContainText('Verification Review');
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByText('My Activity', { exact: true })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'My Activity' })).toHaveCount(0);
  const primaryNav = page.getByRole('navigation', { name: 'Primary navigation' });
  await expect(primaryNav).toContainText('Promoters & Partners');
  await expect(primaryNav).toContainText('Identity Verification');
  await expect(primaryNav).not.toContainText('Verification Review');

  const myActivityHeader = primaryNav.getByText('My Activity', { exact: true }).locator('xpath=ancestor::div[1]');
  await expect(myActivityHeader).toBeVisible();
  await expect(primaryNav.getByRole('link', { name: 'My Activity' })).toHaveCount(0);
  await expect(myActivityHeader).toHaveCSS('background-color', 'rgb(238, 245, 240)');
  await expect(myActivityHeader).toHaveCSS('font-weight', '700');

  const eventsLink = primaryNav.getByRole('link', { name: 'Events', exact: true });
  await expect(eventsLink).toBeVisible();
  await expect(eventsLink).toHaveCSS('background-color', 'rgb(238, 245, 240)');
  await expect(eventsLink).toHaveCSS('font-weight', '700');
  await eventsLink.click();
  await expect(page).toHaveURL(/\/events$/);
  await page.goto('/feed', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('aside img[src*="organice-wordmark"]').first()).toBeVisible();

  const orgRes = await page.request.post('/api/organizations', {
    headers: { origin },
    data: { name: 'Civic Robotics Guild', slug: 'civic-robotics-guild', category: 'Technology & Engineering' },
  });
  expect(orgRes.status()).toBe(201);
  const org = (await orgRes.json()).organization;
  await page.request.patch(`/api/organizations/${org.id}`, { headers: { origin }, data: { isPublic: true } });

  // Leader toggles ORG_MEMBER permission on /org/[id]/manage
  await page.goto(`/org/${org.id}/manage`);
  await expect(page.getByRole('heading', { name: 'Organization Role Permissions' })).toBeVisible();
  const memberDetails = page.locator('details').filter({ hasText: 'Regular member' });
  await memberDetails.locator('summary').click();
  await memberDetails.getByLabel(/Publish events and posts/).check();
  await memberDetails.getByRole('button', { name: 'Save Regular member' }).click();
  await expect(page.getByRole('main').getByRole('status')).toContainText('Updated permissions for Regular member');

  // 3. Second account acts as Promoter: creates promotion org, checks profile tag, sends collaboration request
  const promoContext = await browser.newContext({ baseURL: origin });
  try {
    const promoPage = await promoContext.newPage();
    watch(promoPage, errorsByPage.get(page)!);
    await signIn(promoPage, 'other@example.test', '/partners');

    // Non-admin cannot open verification review page or API
    expect((await promoPage.request.get('/identity/review')).status()).toBe(404);
    expect(
      (
        await promoPage.request.post(`/api/personal-verification/${org.id}/decision`, {
          headers: { origin },
          data: { decision: 'VERIFIED', notes: 'Forged', expectedRevision: 1 },
        })
      ).status()
    ).toBe(403);

    await promoPage.getByLabel('Promotion organization name').fill('Campus Media Collective');
    await promoPage.getByLabel('Promotion organization address').fill('campus-media-collective');
    await promoPage.getByRole('button', { name: 'Create promotion organization' }).click();
    await expect(promoPage.getByRole('main').getByRole('status')).toContainText('Created promotion organization');

    // Profile shows Promoter tag with promotion organization name
    await promoPage.goto('/profile/80000000-0000-4000-8000-000000000002');
    await expect(promoPage.getByText('Promoter · Campus Media Collective')).toBeVisible();

    // Non-leader viewing Civic Robotics Guild sees About/Events/Members/Posts tabs and privacy boundary for private roster
    await promoPage.goto(`/org/${org.id}`);
    const orgTabs = promoPage.getByRole('navigation', { name: 'Organization sections' });
    await expect(orgTabs).toContainText('About');
    await expect(orgTabs).toContainText('Events');
    await expect(orgTabs).toContainText('Members');
    await expect(orgTabs).toContainText('Posts');
    await orgTabs.getByRole('button', { name: /^Members/ }).click();
    await expect(
      promoPage.getByText(/Individual member names, roles, and private roster details are visible only to authorized leaders/i)
    ).toBeVisible();
    await orgTabs.getByRole('button', { name: /^Posts/ }).click();
    await expect(promoPage.getByRole('heading', { name: 'Posts & Updates' })).toBeVisible();
    await orgTabs.getByRole('button', { name: 'Overview' }).click();

    // Send collaboration request to Civic Robotics Guild
    await promoPage.goto('/partners');
    await promoPage
      .getByRole('navigation', { name: 'Promoter workspace sections' })
      .getByRole('button', { name: /^Collaborations & Requests/ })
      .click();
    await promoPage.getByLabel('Target organization').selectOption(org.id);
    await promoPage.getByLabel('Proposal title').fill('Annual Robotics Expo Coverage');
    await promoPage.getByLabel('Collaboration scope & deliverables').fill('Full event photography, campus posters, and partner recap.');
    await promoPage.getByRole('button', { name: 'Send collaboration request' }).click();
    await expect(promoPage.getByRole('list', { name: 'Sent collaboration requests' })).toContainText('PENDING');

    // Leader reviews and accepts on /org/[id]/manage
    await page.reload();
    const collabInbox = page.getByRole('list', { name: 'Pending collaboration requests' });
    await expect(collabInbox).toContainText('Annual Robotics Expo Coverage');
    await expect(collabInbox).toContainText('Campus Media Collective');
    await collabInbox.getByRole('button', { name: 'Accept collaboration' }).click();
    await expect(page.getByRole('main').getByRole('status')).toContainText('Collaboration request accepted');

    await promoPage.reload();
    await expect(promoPage.getByRole('list', { name: 'Sent collaboration requests' })).toContainText('ACCEPTED');

    // 4. Personal identity verification: upload private evidence, review as PLATFORM_ADMIN, check green verified badge
    await promoPage.goto('/identity/verification');
    await promoPage.getByLabel('Legal full name').fill('Other Account Legal Name');
    await promoPage.getByLabel('Institution or organization affiliation').fill('Campus University');
    await promoPage.getByLabel('Affiliation role or title').fill('Media Coordinator');
    await promoPage.getByLabel('Private evidence documents (1 to 3 files)').setInputFiles({
      name: 'campus-id.png',
      mimeType: 'image/png',
      buffer: PNG_1X1,
    });
    await promoPage.getByRole('button', { name: 'Submit verification application' }).click();
    await expect(promoPage.getByRole('main').getByRole('status')).toContainText('submitted for platform administrator review');

    // Non-owner / non-admin cannot download private document
    const ownState = await (await promoPage.request.get('/api/personal-verification')).json();
    const docId = ownState.documents[0].id;
    expect((await page.request.get(`/api/personal-verification/documents/${docId}`)).status()).toBe(403);

    // Platform Admin signs in and approves
    const adminContext = await browser.newContext({ baseURL: origin });
    try {
      const adminPage = await adminContext.newPage();
      watch(adminPage, errorsByPage.get(page)!);
      await signIn(adminPage, 'admin@example.test', '/identity/review');
      await expect(adminPage.getByRole('navigation', { name: 'Primary navigation' })).toContainText('Verification Review');
      await expect(adminPage.getByRole('list', { name: 'Personal verification submissions' })).toContainText('Other Account Legal Name');
      expect((await adminPage.request.get(`/api/personal-verification/documents/${docId}`)).status()).toBe(200);
      await adminPage.getByLabel('Decision note (recorded in audit history)').fill('Student card matches affiliation.');
      await adminPage.getByRole('button', { name: 'Approve & Verify' }).click();
      await expect(adminPage.getByRole('main').getByRole('status')).toContainText('Recorded decision (VERIFIED)');
    } finally {
      await adminContext.close();
    }

    // Verified green check appears on profile, while private document name never leaks
    await promoPage.goto('/profile/80000000-0000-4000-8000-000000000002');
    await expect(promoPage.getByText('Identity verified', { exact: true }).first()).toBeVisible();
    const profileHtml = await (await page.request.get('/profile/80000000-0000-4000-8000-000000000002')).text();
    expect(profileHtml).not.toContain('campus-id.png');
    expect(profileHtml).not.toContain('Other Account Legal Name');

    // Profile shows verified badge while private document name never leaks
  } finally {
    await promoContext.close();
  }

  // 5. Visual comparison screenshots + Responsive and Axe accessibility audit across redesigned routes
  // Populate mission, 1 public event, and 1 community post so visual captures reflect populated cards
  await page.goto(`/org/${org.id}/manage`);
  await page.getByRole('textbox', { name: 'Mission', exact: true }).fill('Build open hardware robotics workshops, repair labs, and student mentorship across local campuses.');
  await page.getByRole('button', { name: 'Save organization profile' }).click();
  await expect(page.getByRole('main').getByRole('status')).toBeVisible();

  const evRes = await page.request.post('/api/events', {
    headers: { origin },
    data: {
      organizationId: org.id,
      title: 'Green Robotics Community Build Day',
      slug: 'green-robotics-build-day',
      description: 'Hands-on open robotics assembly, repair clinic, and community demo.',
      category: 'ACADEMIC',
      date: '2099-04-18',
      time: '10:00',
      location: 'Innovation Courtyard & Garden Lab',
      isOnline: false,
      registrationDeadline: '2099-04-17T18:00:00Z',
      fee: 0,
      maxParticipants: 40,
      registrationRoles: ['PARTICIPANT'],
    },
  });
  expect(evRes.status()).toBe(201);
  const createdEvent = (await evRes.json()).event;
  await page.request.patch(`/api/events/${createdEvent.id}`, {
    headers: { origin },
    data: { isPublic: true },
  });

  // Verify Promotion Organization Trust Profile & Confirmed Event Partnership + Bilingual ID/EN toggle
  await page.goto('/org/campus-media-collective');
  await expect(page.getByRole('heading', { name: 'Promotion Organization Trust Profile' })).toBeVisible();
  await expect(page.getByText('Unverified Promotion Collective')).toBeVisible();

  // Host invites Campus Media Collective as an event promoter and promo org confirms -> trust profile updates
  const promoProfileRes = await page.request.get('/org/campus-media-collective');
  expect(promoProfileRes.status()).toBe(200);
  const promoManageContext = await browser.newContext({ baseURL: origin });
  try {
    const promoMemberPage = await promoManageContext.newPage();
    watch(promoMemberPage, errorsByPage.get(page)!);
    await signIn(promoMemberPage, 'other@example.test', '/partners');
    await promoMemberPage.getByRole('link', { name: 'Edit trust profile' }).click();
    await promoMemberPage.waitForURL(/\/org\/[^/]+\/manage/);
    const promoOrgId = promoMemberPage.url().match(/\/org\/([^/]+)\/manage/)?.[1] || '';
    expect(promoOrgId).not.toBe('');

    const inviteRes = await page.request.post(`/api/events/${createdEvent.id}/partners`, {
      headers: { origin },
      data: {
        organizationId: promoOrgId,
        partnerName: 'Campus Media Collective',
        partnerType: 'EVENT_PROMOTER',
        notes: 'Campus posters and recap reel coverage.',
        contactEmail: '',
      },
    });
    expect(inviteRes.status()).toBe(201);

    await promoMemberPage.reload();
    await promoMemberPage.getByRole('button', { name: 'Accept partnership' }).click();
    await expect(promoMemberPage.getByRole('main').getByRole('status')).toContainText('Partnership confirmed');
  } finally {
    await promoManageContext.close();
  }

  await page.goto('/org/campus-media-collective');
  await expect(page.getByText('1 confirmed events')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Confirmed Partnered Events' })).toBeVisible();
  await expect(page.getByText('Green Robotics Community Build Day')).toBeVisible();

  // Test full-website EN <-> ID language toggle across SSR + Client UI
  const idRadio = page.getByRole('radio', { name: 'Switch language to Bahasa Indonesia' });
  await idRadio.click();
  await expect(page.getByRole('heading', { name: 'Profil Kepercayaan Organisasi Promosi' })).toBeVisible();
  await page.goto('/partners');
  await expect(page.getByRole('heading', { name: 'Ruang kerja promoter & hub kolaborasi' })).toBeVisible();
  await page.goto('/feed');
  await expect(page.getByRole('link', { name: 'Tersimpan' }).first()).toBeVisible();
  await page.getByRole('radio', { name: 'Switch language to English' }).click();
  await expect(page.getByRole('link', { name: 'Saved' }).first()).toBeVisible();

  await page.goto('/feed');
  await page.getByRole('textbox', { name: 'Your update', exact: true }).fill(
    'Welcoming hardware volunteers and campus promoters for our upcoming Green Robotics Build Day!'
  );
  await page.getByLabel('Topic tags, separated by commas', { exact: true }).fill('robotics, community');
  await page.getByRole('button', { name: 'Publish post', exact: true }).click();
  await expect(page.getByText(/Welcoming hardware volunteers/i)).toBeVisible();

  for (const route of ['/', '/login', '/feed', '/organizations', '/events', `/org/${org.id}`, '/partners', `/org/${org.id}/manage`, '/identity/verification']) {
    await page.goto(route);
    for (const width of [360, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Horizontal overflow on ${route} at ${width}px`
      ).toBe(true);
    }
    const axe = await new AxeBuilder({ page }).analyze();
    expect(
      axe.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious'),
      `Axe violations on ${route}`
    ).toEqual([]);
  }
});
