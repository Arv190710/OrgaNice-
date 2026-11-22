import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { INITIAL_PERSONAS, INITIAL_EVENTS, INITIAL_ORGANIZATIONS } from '../../src/lib/data';

const errors = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const messages: string[] = [];
  errors.set(page, messages);
  page.on('pageerror', error => messages.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydration|tree hydrated|maximum update depth|minified react error/i.test(message.text())) messages.push(message.text());
  });
  await page.addInitScript(({ personas, event, organizations }) => {
    if (localStorage.getItem('organice-storage-v1')) return;
    const author = personas[0];
    const posts = Array.from({ length: 12 }, (_, index) => ({
      id: index === 11 ? 'post-late' : `post-fixture-${index}`, authorId: author.id,
      authorName: author.name, authorHandle: author.handle, authorRole: author.roleTitle,
      authorAvatar: '/images/event-unavailable.svg', isVerifiedOrg: false, type: 'GENERAL',
      content: index === 11 ? 'Late-ranked campus highlight #campus-lab' : `Campus field note ${index} #campus-lab`,
      audience: 'CAMPUS', tags: ['campus-lab'], likes: 0, isLiked: false,
      views: index === 11 ? 900 : 800 - index * 10, commentsCount: 0, sharesCount: 0,
      createdAt: `2026-11-${String(20 - index).padStart(2, '0')}T10:00:00Z`,
      comments: index === 0 ? [{ id: 'comment-known', postId: 'post-fixture-0', authorId: author.id, authorName: author.name, authorAvatar: '/images/event-unavailable.svg', content: 'Original campus comment', createdAt: '2026-11-08T10:00:00Z' }] : [],
    }));
    posts.push({ ...posts[0], id: 'post-hidden', content: 'Private members secret', audience: 'MEMBERS', views: 999999 });
    const campusEvent = { ...event, id: 'event-campus-lab', title: 'Campus Lab Workshop', organizerId: organizations[0].id, date: '2099-05-20', registrationDeadline: '2099-05-19', tags: ['campus-lab'], views: 1000, registeredCount: 0, registeredUserIds: [], posterUrl: '/images/event-unavailable.svg', organizerLogo: '/images/event-unavailable.svg' };
    localStorage.setItem('organice-storage-v1', JSON.stringify({ version: 1, state: {
      activePersona: author, personas, organizations, events: [campusEvent], posts,
      journals: [{ id: 'journal-campus-lab', eventId: campusEvent.id, organizationId: organizations[0].id, title: 'Workshop report', summary: 'Our findings', content: 'Our notes', status: 'PUBLISHED' }],
      connections: [], follows: [], userFollows: [], directMessages: {}, customTags: [],
    } }));
  }, { personas: INITIAL_PERSONAS, event: INITIAL_EVENTS[0], organizations: INITIAL_ORGANIZATIONS });
});
test.afterEach(async ({ page }) => expect(errors.get(page) || []).toEqual([]));

async function ready(page: Page, route = '/feed') {
  await page.goto(route,{waitUntil:'domcontentloaded'});
  await expect(page.locator('main[data-hydrated="true"]')).toBeVisible();
}

test('top-five hype controls open the correct late post, retain real counts and honor reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ready(page);
  const carousel = page.getByRole('region', { name: 'Campus hype highlights' });
  await expect(carousel.getByRole('button', { name: /^Show highlight/ })).toHaveCount(0);
  await expect(carousel).toContainText('Top 5 by hype');
  await expect(carousel.getByRole('heading', { name: 'Campus Lab Workshop' })).toBeVisible();
  await expect(carousel).toContainText('1,000 recorded views');
  await expect(carousel.getByRole('button', { name: 'Play highlights' })).toBeDisabled();
  await carousel.getByRole('button', { name: 'Next hype slide' }).click();
  await expect(carousel.getByRole('heading', { name: /Late-ranked campus highlight/ })).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await expect(carousel.getByRole('heading', { name: 'Campus Lab Workshop' })).toBeVisible();
  await carousel.getByRole('button', { name: 'Next hype slide' }).click();
  await carousel.getByRole('link', { name: 'View post', exact: true }).click();
  await expect(page).toHaveURL(/\/feed#post-late$/);
  const post = page.locator('[data-post-id="post-late"]');
  await expect(post).toBeInViewport();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.posts.find((item: { id: string }) => item.id === 'post-late').views)).toBe(901);
  await page.reload();
  await expect(post).toBeInViewport();
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.posts.find((item: { id: string }) => item.id === 'post-late').views)).toBe(901);
  await post.getByRole('button', { name: 'Like', exact: true }).click();
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.posts.find((item: { id: string }) => item.id === 'post-late'));
  expect(saved.likes).toBe(1);
  await carousel.scrollIntoViewIfNeeded();
  await carousel.getByRole('button', { name: 'Next hype slide' }).click();
  await expect(carousel).toContainText('906 hype');
  await expect(carousel).not.toContainText('Private members secret');
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await expect(carousel.getByRole('button', { name: 'Play highlights' })).toBeEnabled();
  await carousel.getByRole('button', { name: 'Play highlights' }).focus();
  await page.keyboard.press('Space');
  await expect(carousel.getByRole('button', { name: 'Pause highlights' })).toBeVisible();
  await carousel.getByRole('button', { name: 'Next hype slide' }).focus();
  await expect(carousel.getByRole('button', { name: 'Play highlights' })).toBeVisible();
});

test('hype preview automatically slides through all five every four seconds without numbered selectors', async ({ page },testInfo) => {
  const clockStart=new Date('2026-11-10T12:00:00Z');
  await page.clock.install({time:clockStart});
  await page.emulateMedia({reducedMotion:'no-preference'});
  await ready(page);
  const carousel=page.getByRole('region',{name:'Campus hype highlights'}),active=carousel.getByRole('group',{name:/of 5$/});
  await expect(carousel.getByRole('button',{name:'Pause highlights',exact:true})).toBeVisible();
  await expect(carousel.getByRole('button',{name:/^Show highlight/})).toHaveCount(0);
  // A fixed future deadline avoids host/browser clock skew during pauseAt.
  await page.mouse.move(0,0);await page.clock.pauseAt(new Date(clockStart.getTime()+60000));
  // Asset loading can take longer than one dwell. Check a complete cycle from
  // the current position rather than assuming autoplay waited for page load.
  const initial=Number((await active.getAttribute('aria-label'))!.split(' ')[0]);
  expect(initial).toBeGreaterThanOrEqual(1);expect(initial).toBeLessThanOrEqual(5);
  const label=(offset:number)=>`${(initial-1+offset)%5+1} of 5`;
  const ids=[await active.getAttribute('data-highlight-id')];
  for(let offset=1;offset<=4;offset++){
    await page.clock.fastForward(4000);await expect(active).toHaveAttribute('aria-label',label(offset));ids.push(await active.getAttribute('data-highlight-id'));
  }
  expect(new Set(ids).size).toBe(5);
  await page.clock.fastForward(4000);await expect(active).toHaveAttribute('aria-label',label(0));
  await expect(active).toHaveAttribute('data-direction','next');
  await carousel.hover();await page.clock.fastForward(5000);await expect(active).toHaveAttribute('aria-label',label(0));
  await page.mouse.move(0,0);await page.clock.fastForward(4000);await expect(active).toHaveAttribute('aria-label',label(1));
  await carousel.getByRole('button',{name:'Pause highlights',exact:true}).click();await expect(carousel.getByRole('button',{name:'Play highlights',exact:true})).toBeVisible();await page.mouse.move(0,0);await page.clock.fastForward(5000);await expect(active).toHaveAttribute('aria-label',label(1));
  await carousel.getByRole('button',{name:'Play highlights',exact:true}).focus();await page.keyboard.press('Space');await carousel.getByRole('button',{name:'Next hype slide',exact:true}).focus();await page.clock.fastForward(5000);await expect(active).toHaveAttribute('aria-label',label(1));await expect(carousel.getByRole('button',{name:'Play highlights',exact:true})).toBeVisible();
  await page.emulateMedia({reducedMotion:'reduce'});await expect(carousel.getByRole('button',{name:'Play highlights',exact:true})).toBeDisabled();
  await page.screenshot({path:testInfo.outputPath('automatic-hype-preview.png')});
  await page.clock.resume();
  const axe=await new AxeBuilder({page}).include('.hype-dashboard').analyze();expect(axe.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
});

test('only the desktop post stream moves while both side panels and header remain anchored', async ({ page }, testInfo) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page);
  const stream = page.getByRole('region', { name: 'Community post stream' });
  const rail = page.getByRole('complementary', { name: 'Upcoming events and recommended organizations' });
  const railBefore = await rail.boundingBox();
  const headerBefore = await page.locator('header').boundingBox();
  await stream.hover();
  await page.mouse.wheel(0, 900);
  await expect.poll(() => stream.evaluate(element => element.scrollTop)).toBeGreaterThan(400);
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  expect((await rail.boundingBox())?.y).toBe(railBefore?.y);
  expect((await page.locator('header').boundingBox())?.y).toBe(headerBefore?.y);
  await expect(rail.getByRole('heading', { name: 'Recommended Organizations' })).toBeInViewport();
  await page.screenshot({ path: testInfo.outputPath('feed-fixed-panels-1440.png') });
  await stream.focus();
  await page.keyboard.press('Home');
  await expect.poll(() => stream.evaluate(element => element.scrollTop)).toBe(0);
  for (const width of [360, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`connected-feed-${width}.png`), fullPage: true });
  }
  const axe = await new AxeBuilder({ page }).include('#main-content').analyze();
  expect(axe.violations.filter(item => ['serious', 'critical'].includes(item.impact || ''))).toEqual([]);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(rail).not.toBeVisible();
  await page.mouse.move(180, 500);
  await page.mouse.wheel(0, 900);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
});

test('header tag search, related entities and followed topics agree across reloads', async ({ page }) => {
  await ready(page);
  const search = page.getByRole('textbox', { name: 'Search events, organizations, people, posts, journals, and campaigns' });
  await search.fill('#campus-lab');
  await expect(page.locator('header').getByRole('link', { name: '#campus-lab', exact: true })).toBeVisible();
  await search.press('ArrowDown');
  await search.press('Enter');
  await expect(page).toHaveURL(/\/search\?.*tag=campus-lab/);
  await expect(page.getByRole('link', { name: /Workshop report/ })).toBeVisible();
  await page.goto('/tags/campus-lab');
  await page.getByRole('button', { name: 'Follow Topic', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Following Topic', exact: true })).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('main').locator('form')).toContainText('campus-lab');
  await page.goto('/profile/user-sarah');
  await expect(page.getByRole('link', { name: /campus.lab/i }).first()).toBeVisible();
});

test('settings synchronize identity and cover while social URLs and private skills remain correct', async ({ page }) => {
  await ready(page, '/settings');
  await page.getByRole('textbox', { name: 'Full Display Name', exact: true }).fill('Sarah Campus Builder');
  await page.getByRole('textbox', { name: 'Username Handle', exact: true }).fill('@campusbuilder');
  await page.getByRole('textbox', { name: 'Role / Headline', exact: true }).fill('Workshop coordinator');
  await page.getByRole('textbox', { name: 'GitHub URL', exact: true }).fill('https://github.com/campusbuilder');
  await page.getByRole('textbox', { name: 'Instagram Handle or URL', exact: true }).fill('@campusbuilder');
  await page.getByRole('button', { name: 'Innovation Lab', exact: true }).click();
  await page.getByRole('textbox', { name: 'Skills & Competencies', exact: true }).fill('Secret Rare Skill');
  await page.getByRole('textbox', { name: 'Skills & Competencies', exact: true }).press('Enter');
  await page.locator('#settings-skills-visibility').selectOption('PRIVATE');
  await page.getByRole('button', { name: 'Save Preferences', exact: true }).click();
  await page.reload();
  await expect(page.getByRole('textbox', { name: 'Full Display Name', exact: true })).toHaveValue('Sarah Campus Builder');
  await page.goto('/profile/user-sarah');
  await expect(page.getByRole('heading', { name: 'Sarah Campus Builder', exact: true })).toBeVisible();
  await expect(page.getByRole('link', { name: 'GitHub', exact: true })).toHaveAttribute('href', 'https://github.com/campusbuilder');
  await expect(page.getByRole('link', { name: 'GitHub profile', exact: true })).toHaveAttribute('href', 'https://github.com/campusbuilder');
  await expect(page.getByRole('link', { name: 'Instagram', exact: true })).toHaveAttribute('href', 'https://www.instagram.com/campusbuilder');
  await page.goto('/feed');
  const post = page.locator('[data-post-id="post-fixture-0"]');
  await expect(post).toContainText('Sarah Campus Builder');
  await expect(post).toContainText('@campusbuilder');
  await expect(post).toContainText('Workshop coordinator');
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('organice-storage-v1')!).state);
  expect(saved.posts[0].comments[0].authorName).toBe('Sarah Campus Builder');
  expect(saved.activePersona.coverPhoto).toContain('photo-1517245386807');
  await page.goto('/search?q=%23secret-rare-skill');
  await expect(page.getByRole('main').getByRole('link', { name: /Sarah Campus Builder/ })).toHaveCount(0);
});

test('event attachments, explicit tags, replies and share permalinks perform persistent actions', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await ready(page, '/feed?compose=true');
  await page.getByRole('button', { name: 'Event', exact: true }).click();
  await page.getByRole('combobox', { name: 'Link campus event' }).selectOption('event-campus-lab');
  await page.getByRole('textbox', { name: 'Post content' }).fill('Join our campus workshop');
  await page.getByRole('textbox', { name: 'Add topic tag' }).fill('Campus Lab');
  await page.getByRole('textbox', { name: 'Add topic tag' }).press('Enter');
  await page.getByRole('button', { name: 'Post', exact: true }).click();
  const post = page.locator('[data-post-id]').filter({ hasText: 'Join our campus workshop' });
  await expect(post.getByRole('link', { name: /Register Now/ })).toHaveAttribute('href', '/events/event-campus-lab');
  await expect(post.getByRole('button', { name: '#campus-lab', exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Comment', exact: true }).click();
  await post.getByRole('textbox', { name: /Comment on/ }).fill('First question');
  await post.getByRole('button', { name: 'Send comment' }).click();
  await post.getByRole('button', { name: 'Reply', exact: true }).click();
  await post.getByRole('textbox', { name: /Comment on/ }).fill('A specific reply');
  await post.getByRole('button', { name: 'Send comment' }).click();
  await expect(post.getByText('Reply to Sarah Chen', { exact: true })).toBeVisible();
  await post.getByRole('button', { name: 'Share', exact: true }).click();
  await expect(page.getByRole('status')).toContainText('link copied');
  const permalink = await page.evaluate(() => navigator.clipboard.readText());
  const postId = await post.getAttribute('data-post-id');
  expect(permalink).toContain(`/feed#${postId}`);
  await page.reload();
  const saved = await page.evaluate(id => JSON.parse(localStorage.getItem('organice-storage-v1')!).state.posts.find((item: { id: string }) => item.id === id), postId);
  expect(saved.eventId).toBe('event-campus-lab');
  expect(saved.tags).toContain('campus-lab');
  expect(saved.comments[1].parentId).toBe(saved.comments[0].id);
  expect(saved.sharesCount).toBe(1);
});
