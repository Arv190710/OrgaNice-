import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const origin = 'http://127.0.0.1:3101';
const shotsDir =
  'C:/Users/LENOVO/.gemini/antigravity/brain/68774522-35a9-4b77-9870-b0a9f96df894/scratch/shots';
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

async function axe(page: Page, label: string) {
  const result = await new AxeBuilder({ page }).analyze();
  const severe = result.violations.filter((v) => v.impact === 'critical' || v.impact === 'serious');
  expect(severe, `Axe violations on ${label}`).toEqual([]);
}

async function signIn(page: Page, email = 'account@example.test', next = '/feed') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`, { waitUntil: 'load' });
  await page.getByRole('textbox', { name: 'Email address' }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill('fixture-password');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}

async function checkWidthsAndCapture(page: Page, name: string) {
  mkdirSync(shotsDir, { recursive: true });
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const overflow = await page.evaluate(() => {
      if (document.documentElement.scrollWidth <= window.innerWidth) return null;
      const offenders = Array.from(document.querySelectorAll('*'))
        .filter((el) => el.getBoundingClientRect().right > window.innerWidth + 1)
        .slice(0, 5)
        .map((el) => `${el.tagName}.${String(el.className).slice(0, 60)} right=${Math.round(el.getBoundingClientRect().right)}`);
      return { scrollWidth: document.documentElement.scrollWidth, innerWidth: window.innerWidth, offenders };
    });
    expect(overflow, `${name} horizontal overflow at ${width}px: ${JSON.stringify(overflow)}`).toBeNull();
    if (width === 390 || width === 1440) {
      await page.evaluate(() => window.scrollTo(0, 0));
      await page.screenshot({
        path: join(shotsDir, `${name}-${width}.png`),
        fullPage: false,
        caret: 'initial',
      });
    }
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await axe(page, `${name} desktop`);
  await page.setViewportSize({ width: 390, height: 844 });
  await axe(page, `${name} mobile`);
  await page.setViewportSize({ width: 1440, height: 900 });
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

test('hook homepage, /events trending under greeting, revamped /account studio, lock-scroll /feed, org & promoter dashboards pass end-to-end', async ({
  page,
  browser,
}) => {
  test.setTimeout(240000);

  // 1. Account user creates GreenFuture Community + Tech Innovators Club + tagged events
  await signIn(page, 'account@example.test', '/feed');

  const org1Res = await page.request.post('/api/organizations', {
    headers: { origin },
    data: { name: 'GreenFuture Community', slug: 'greenfuture-community', category: 'Environment' },
  });
  expect(org1Res.status()).toBe(201);
  const org1 = (await org1Res.json()).organization;
  await page.request.post(`/api/organizations/${org1.id}/profile`, {
    headers: { origin },
    data: {
      document: {
        name: 'GreenFuture Community',
        category: 'Environment',
        mission: 'Building urban sustainability projects and volunteer days across Jakarta.',
        vision: 'Green neighborhoods led by local residents.',
        description: 'Community-led tree planting, zero-waste workshops, and urban runs.',
        institutionAffiliation: 'Jakarta',
        logoUrl: '',
        coverUrl: '',
        websiteUrl: '',
        openRecruitment: true,
      },
      expectedRevision: 1,
    },
  });
  await page.request.patch(`/api/organizations/${org1.id}`, {
    headers: { origin },
    data: { isPublic: true },
  });

  const org2Res = await page.request.post('/api/organizations', {
    headers: { origin },
    data: { name: 'Tech Innovators Club', slug: 'tech-innovators-club', category: 'Technology' },
  });
  expect(org2Res.status()).toBe(201);
  const org2 = (await org2Res.json()).organization;
  await page.request.post(`/api/organizations/${org2.id}/profile`, {
    headers: { origin },
    data: {
      document: {
        name: 'Tech Innovators Club',
        category: 'Technology',
        mission: 'Student engineers collaborating on civic AI and open robotics.',
        vision: 'Accessible hardware labs.',
        description: 'Monthly technical forums and student workshops.',
        institutionAffiliation: 'Bandung',
        logoUrl: '',
        coverUrl: '',
        websiteUrl: '',
        openRecruitment: true,
      },
      expectedRevision: 1,
    },
  });
  await page.request.patch(`/api/organizations/${org2.id}`, {
    headers: { origin },
    data: { isPublic: true },
  });

  const ev1Res = await page.request.post('/api/events', {
    headers: { origin },
    data: {
      organizationId: org1.id,
      title: 'Green City Run 2026',
      slug: 'green-city-run-2026',
      description: 'A community running event focused on promoting sustainable urban living.',
      category: 'SPORTS',
      date: '2099-12-28',
      time: '07:00',
      location: 'Monas, Central Jakarta',
      isOnline: false,
      registrationDeadline: '2099-12-27T12:00:00Z',
      fee: 0,
      maxParticipants: 250,
      registrationRoles: ['PARTICIPANT', 'VOLUNTEER'],
      tags: ['Environment', 'Running', 'Community'],
    },
  });
  expect(ev1Res.status()).toBe(201);
  const ev1 = (await ev1Res.json()).event;

  const ev2Res = await page.request.post('/api/events', {
    headers: { origin },
    data: {
      organizationId: org2.id,
      title: 'Youth Innovation Forum',
      slug: 'youth-innovation-forum',
      description: 'Hands-on robotics, programming, and open-source civic demos.',
      category: 'WORKSHOP',
      date: '2099-12-30',
      time: '09:00',
      location: 'Bandung Digital Hub',
      isOnline: false,
      registrationDeadline: '2099-12-29T12:00:00Z',
      fee: 0,
      maxParticipants: 120,
      registrationRoles: ['PARTICIPANT'],
      tags: ['Technology', 'Robotics'],
    },
  });
  expect(ev2Res.status()).toBe(201);

  // Create new custom tag via /events/new interactive UI & verify duplicate guard
  await page.goto('/events/new');
  await page.getByLabel('Event title').fill('Jakarta Tree Planting');
  await page.getByLabel('Event address').fill('jakarta-tree-planting');
  await page.getByLabel('Description').fill('Neighborhood tree planting initiative in South Jakarta.');
  await page.getByLabel('Category').selectOption('VOLUNTEER');
  await page.getByLabel('Event date (WIB)').fill('2099-11-15');
  await page.getByLabel('Start time (WIB)').fill('07:30');
  await page.getByLabel('Location').fill('Tebet Eco Park, Jakarta');
  await page.getByLabel('Registration deadline (your local time)').fill('2099-11-14T18:00');
  await page.getByLabel('Capacity').fill('90');
  await page.getByLabel('Event tags').fill('UrbanGardening');
  await page.getByRole('button', { name: /Create new tag: #UrbanGardening/i }).click();
  await expect(page.getByLabel('Selected event tags')).toContainText('#UrbanGardening');
  await page.getByRole('button', { name: 'Publish event', exact: true }).click();
  await expect(page).toHaveURL(/\/events\/[0-9a-f-]+$/);

  // 2. Reverted Hook Public Homepage (/) + /topics discovery + /events Trending Dashboard (anonymous browser)
  const anonContext = await browser.newContext();
  try {
    const anon = await anonContext.newPage();
    watch(anon, errorsByPage.get(page)!);
    await anon.goto(`${origin}/`, { waitUntil: 'domcontentloaded' });
    await expect(anon.locator('header img[src*="organice-wordmark"]')).toBeVisible();
    await expect(
      anon.getByRole('heading', { name: /Find your people and make community projects happen\./i })
    ).toBeVisible();
    await expect(anon.getByRole('link', { name: 'Sign in to OrgaNice' })).toBeVisible();
    await expect(anon.getByRole('link', { name: 'Create an account' })).toBeVisible();
    await expect(anon.getByPlaceholder(/Search events, organizations/i)).toHaveCount(0);
    await expect(anon.getByRole('link', { name: 'Create event' })).toHaveCount(0);
    await checkWidthsAndCapture(anon, 'homepage');

    // Public /topics/environment hub discovery
    await anon.goto(`${origin}/topics/environment`, { waitUntil: 'domcontentloaded' });
    await expect(anon.getByRole('heading', { name: '#Environment', exact: true })).toBeVisible();
    await expect(anon.getByText('Green City Run 2026').first()).toBeVisible();
    await checkWidthsAndCapture(anon, 'tag-hub');

    await anon.goto(`${origin}/topics/urbangardening`, { waitUntil: 'domcontentloaded' });
    await expect(anon.getByText('Jakarta Tree Planting').first()).toBeVisible();
  } finally {
    await anonContext.close();
  }

  // 3. Organization Dashboard (/dashboard/org & /org/[slug])
  await page.goto('/dashboard/org', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('heading', { name: 'Organization Overview' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Organization Events' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Your Role Capabilities' })).toBeVisible();
  await expect(page.getByText('View Finance')).toBeVisible();
  await checkWidthsAndCapture(page, 'org-dashboard');

  await page.goto(`/org/${org1.id}`, { waitUntil: 'domcontentloaded' });
  await checkWidthsAndCapture(page, 'org-public');

  // 4. General User Revamped /account Studio + /settings + /profile + /events Trending Dashboard + Lock-Scroll /feed
  const memberContext = await browser.newContext();
  try {
    const member = await memberContext.newPage();
    watch(member, errorsByPage.get(page)!);
    await signIn(member, 'other@example.test', '/account');

    // Upload real PNG photo from device file picker + set school/high school institution + save directly from /account
    await expect(member.getByRole('heading', { name: 'Your account' })).toBeVisible();
    const tinyPng = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
      'base64'
    );
    await member.locator('#quick-avatar-file').setInputFiles({
      name: 'student-avatar.png',
      mimeType: 'image/png',
      buffer: tinyPng,
    });
    await expect(member.getByText('Photo uploaded from device. Click Save profile to apply it.')).toBeVisible();
    await expect(member.getByLabel('Custom image URL')).toHaveValue(/\/api\/profile\/avatar\/[0-9a-f-]+$/);
    await member.getByLabel('School, university, or institution').fill('SMA Negeri 8 Jakarta');
    await member.getByLabel('Grade, cohort, or class (optional)').fill('Grade 11');
    await member.getByLabel('City or discovery area').fill('Jakarta');
    await member.getByRole('button', { name: 'Save profile' }).click();
    await expect(member.getByText('Profile photo, identity, and affiliation changes saved.')).toBeVisible();
    await expect(member.getByRole('link', { name: 'Customize your profile' })).toBeVisible();
    await expect(member.getByRole('link', { name: 'Open community feed' })).toBeVisible();
    await expect
      .poll(async () =>
        member.evaluate(() => {
          const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('img[src*="/api/profile/avatar/"]'));
          return imgs.length > 0 && imgs.every((img) => img.complete && img.naturalWidth > 0);
        })
      )
      .toBe(true);
    await checkWidthsAndCapture(member, 'account-hub');

    // Back button returns cleanly to /feed
    await member.getByRole('link', { name: 'Back' }).first().click();
    await expect(member).toHaveURL(/\/feed$/);

    // Separated sections in /settings: Personal Info links to /account; Interests & Tags shows ONLY Tags & Skills
    await member.goto(`${origin}/settings`, { waitUntil: 'domcontentloaded' });
    await expect(member.getByRole('link', { name: 'Personal Info', exact: true })).toHaveAttribute('href', '/account');
    await expect(member.getByRole('heading', { name: 'Interests, Tags & Skills' })).toBeVisible();
    await expect(member.getByRole('heading', { name: 'Privacy & Discovery' })).toHaveCount(0);

    await member.getByRole('tab', { name: 'Affiliations & Roles' }).click();
    await expect(member.getByRole('heading', { name: 'Affiliations & Roles' })).toBeVisible();
    await expect(member.getByRole('heading', { name: 'Interests, Tags & Skills' })).toHaveCount(0);

    await member.getByRole('tab', { name: 'Verification' }).click();
    await expect(member.getByRole('heading', { name: 'Verification' })).toBeVisible();
    await expect(member.getByText('Status: Not verified')).toBeVisible();

    await member.getByRole('tab', { name: 'Interests & Tags' }).click();
    await member.getByRole('button', { name: '#Environment' }).click();
    await member.getByRole('button', { name: 'Save profile settings', exact: true }).click();
    await expect(member.getByRole('main').getByRole('status')).toContainText('settings are saved');
    await checkWidthsAndCapture(member, 'profile-settings');

    // Public profile reflects uploaded photo, school/institution, and discovery area
    await member.goto(`${origin}/profile/80000000-0000-4000-8000-000000000002`);
    await expect(member.getByText('SMA Negeri 8 Jakarta').first()).toBeVisible();
    await expect(member.getByText('Jakarta').first()).toBeVisible();
    const avatarSrc = await member.locator('article img[src*="/api/profile/avatar/"]').first().getAttribute('src');
    expect(avatarSrc).toBeTruthy();
    const avatarRes = await member.request.get(avatarSrc!);
    expect(avatarRes.status()).toBe(200);
    await checkWidthsAndCapture(member, 'profile-public');

    // Events page (/events) renders Greeting directly above horizontal Trending Events dashboard
    await member.goto(`${origin}/events`, { waitUntil: 'domcontentloaded' });
    await expect(member.getByRole('heading', { name: /Good (morning|afternoon|evening),/i })).toBeVisible();
    await expect(member.getByRole('heading', { name: 'Trending Events' })).toBeVisible();
    await expect(member.getByText('Green City Run 2026').first()).toBeVisible();
    await checkWidthsAndCapture(member, 'events-trending');

    // General User /feed: Hype dashboard replaces second search bar + 3-card collapsible right rail + no outer scrollbar
    await member.goto(`${origin}/feed`, { waitUntil: 'load' });
    await member.setViewportSize({ width: 1440, height: 900 });
    const feedRegion = member.getByRole('region', { name: 'Community feed' });
    await expect(feedRegion.getByText('Here are events worth exploring based on your interests.')).toBeVisible();
    await expect(feedRegion.getByPlaceholder(/Filter events, organizations/i)).toHaveCount(0);
    await expect(feedRegion.getByRole('region', { name: 'Community highlights' })).toBeVisible();
    await expect(feedRegion.getByRole('heading', { name: 'Trending for You' })).toBeVisible();
    await member.mouse.move(20, 20);
    await member.mouse.wheel(0, 500);
    const outerMetrics = await member.evaluate(() => ({
      docOverflowY: getComputedStyle(document.documentElement).overflowY,
      bodyOverflowY: getComputedStyle(document.body).overflowY,
      bodyScrollH: document.body.scrollHeight,
      innerHeight: window.innerHeight,
      wheelScrollY: window.scrollY,
    }));
    expect(
      outerMetrics.docOverflowY === 'hidden' &&
        outerMetrics.bodyOverflowY === 'hidden' &&
        outerMetrics.bodyScrollH <= outerMetrics.innerHeight + 1 &&
        outerMetrics.wheelScrollY === 0,
      `Desktop /feed must not have outer window scroll line: ${JSON.stringify(outerMetrics)}`
    ).toBe(true);
    await expect(feedRegion.getByRole('heading', { name: 'Popular in Your Interests' })).toBeVisible();
    await expect(feedRegion.getByText('Because you follow #Environment').first()).toBeVisible();
    await expect(feedRegion.getByRole('heading', { name: /Upcoming in Your Area/i })).toBeVisible();
    await expect(feedRegion.getByRole('heading', { name: 'Discover Something New' })).toBeVisible();
    await expect(feedRegion.getByText('Youth Innovation Forum').first()).toBeVisible();

    // Right rail has ONLY the 3 cards + functional Hide/Show sidebar CTA
    const rightRail = member.getByRole('complementary', { name: 'Community opportunities' });
    await expect(rightRail.getByRole('heading', { name: 'Upcoming Events' })).toBeVisible();
    await expect(rightRail.getByRole('heading', { name: 'Organizations You Follow' })).toBeVisible();
    await expect(rightRail.getByRole('heading', { name: 'Suggested Organizations' })).toBeVisible();
    await expect(rightRail.getByRole('heading', { name: 'Recently Active Communities' })).toHaveCount(0);
    await rightRail.getByRole('button', { name: 'Hide sidebar' }).click();
    await expect(rightRail).toHaveCount(0);
    await feedRegion.getByRole('button', { name: 'Show sidebar' }).click();
    await expect(rightRail).toBeVisible();

    const runArticle = feedRegion.locator('article').filter({ hasText: 'Green City Run 2026' }).first();
    await runArticle.getByRole('button', { name: 'Save event' }).click();
    await expect(runArticle.getByRole('button', { name: 'Remove event from saved' })).toBeVisible();
    await checkWidthsAndCapture(member, 'general-feed');

    await expect(feedRegion.getByRole('heading', { name: 'Saved Events' })).toHaveCount(0);
    await member.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Saved', exact: true }).click();
    await expect(member).toHaveURL(/\/saved$/);
    const savedNavLink = member.getByRole('navigation', { name: 'Primary navigation' }).getByRole('link', { name: 'Saved', exact: true });
    await expect(savedNavLink).toHaveCSS('background-color', 'rgb(6, 78, 59)');
    await expect(member.getByRole('heading', { name: 'Saved Events' })).toBeVisible();
    await expect(member.getByText('Green City Run 2026').first()).toBeVisible();
    await checkWidthsAndCapture(member, 'saved-page');

    // Promoter Dashboard: Enable Promoter, create Promo Org, Request Collaboration -> My Campaigns
    await member.goto(`${origin}/partners`, { waitUntil: 'domcontentloaded' });
    await member.getByRole('button', { name: 'Enable Promoter workspace' }).click();
    await expect(member.getByRole('button', { name: 'Pause Promoter mode' })).toBeVisible();
    await member.getByLabel('Promotion organization name').fill('GreenFuture Promotions');
    await member.getByLabel('Promotion organization address').fill('greenfuture-promotions');
    await member.getByRole('button', { name: 'Create promotion organization' }).click();
    const partnerTabs = member.getByRole('navigation', { name: 'Promoter workspace sections' });
    await partnerTabs.getByRole('button', { name: /^Collaborations & Requests/ }).click();
    await expect(member.getByRole('heading', { name: 'Opportunity Discovery' })).toBeVisible();

    const targetCard = member
      .locator('section[aria-labelledby="promoter-opportunity-discovery-heading"] article')
      .filter({ hasText: 'GreenFuture Community' })
      .first();
    await targetCard.getByRole('button', { name: 'Request Collaboration' }).click();
    await member.getByLabel('Collaboration scope & deliverables').fill('City sustainability promotion and volunteer coordination.');
    await member.getByRole('button', { name: 'Send collaboration request' }).click();
    await expect(member.getByRole('list', { name: 'Sent collaboration requests' })).toContainText('PENDING');
    await checkWidthsAndCapture(member, 'promoter-dashboard');

    await page.goto(`/org/${org1.id}/manage`, { waitUntil: 'load' });
    const inbox = page.getByRole('list', { name: 'Pending collaboration requests' });
    const acceptBtn = inbox.getByRole('button', { name: 'Accept collaboration' });
    await expect(acceptBtn).toBeVisible();
    await Promise.all([
      page.waitForResponse((res) => res.url().includes('/api/collaborations/') && res.request().method() === 'PATCH'),
      acceptBtn.click(),
    ]);
    await expect(page.getByText('Collaboration request accepted.')).toBeVisible();
    await member.reload({ waitUntil: 'load' });
    await inbox.getByRole('button', { name: 'Accept collaboration' }).click();
    await expect(inbox.getByRole('button', { name: 'Accept collaboration' })).toHaveCount(0);
    await partnerTabs.getByRole('button', { name: /^My Campaigns/ }).click();
    await member.reload({ waitUntil: 'domcontentloaded' });
    await expect(
      member.locator('section[aria-labelledby="promoter-my-campaigns-heading"]')
    ).toContainText('Active collaboration');

    expect(ev1.id).toBeTruthy();
  } finally {
    await memberContext.close();
  }
});
