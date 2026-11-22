import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('Organice UI/UX Refinement Audit Verification', () => {
  const landingPath = join(process.cwd(), 'src', 'app', 'page.tsx');
  const feedPath = join(process.cwd(), 'src', 'components', 'feed', 'DemoFeed.tsx');
  const storePath = join(process.cwd(), 'src', 'lib', 'store.ts');
  const typesPath = join(process.cwd(), 'src', 'lib', 'types.ts');
  const profilePath = join(process.cwd(), 'src', 'app', 'profile', '[id]', 'page.tsx');
  const connectionsPath = join(process.cwd(), 'src', 'app', 'connections', 'page.tsx');
  const orgsDirPath = join(process.cwd(), 'src', 'app', 'organizations', 'page.tsx');
  const orgDetailPath = join(process.cwd(), 'src', 'app', 'org', '[slug]', 'page.tsx');

  test('Landing page uses editorial layout with two clear primary journeys and no fabricated metric claims', () => {
    assert.ok(existsSync(landingPath), 'Landing page must exist');
    const content = readFileSync(landingPath, 'utf8');

    assert.ok(content.includes('Discover opportunities'), 'Landing page must include Discover opportunities primary CTA');
    assert.ok(content.includes('Register or sign in'), 'Landing page must include Register or sign in secondary CTA');
    assert.ok(content.includes('Live Workspace Preview') && content.includes('Sample Campus Data'), 'Landing page product preview must be clearly labeled');
  });

  test('Store and types implement 1-way UserFollow separate from mutual UserConnection', () => {
    const typesContent = readFileSync(typesPath, 'utf8');
    const storeContent = readFileSync(storePath, 'utf8');

    assert.ok(typesContent.includes('export interface UserFollow'), 'types.ts must define UserFollow');
    assert.ok(storeContent.includes('followUser:'), 'store.ts must implement followUser');
    assert.ok(storeContent.includes('unfollowUser:'), 'store.ts must implement unfollowUser');
    assert.ok(storeContent.includes('isUserFollowed:'), 'store.ts must implement isUserFollowed');
  });

  test('Main feed removes right-rail fundraising campaign preview and implements Following filter + incremental loading', () => {
    const feedContent = readFileSync(feedPath, 'utf8');

    assert.ok(!feedContent.includes('Support a Cause'), 'Feed right rail must not contain Support a Cause fundraising preview');
    assert.ok(feedContent.includes('userFollows'), 'Feed Following filter must include followed users');
    assert.ok(feedContent.includes('Load more posts'), 'Feed must support incremental pagination');
    assert.ok(feedContent.includes('editPost'), 'Feed must support editing own posts');
  });

  test('Profiles and Connections separate Follow, Connect, and Message and enforce fieldVisibility privacy', () => {
    const routeContent = readFileSync(profilePath, 'utf8');
    assert.ok(routeContent.includes('getVisibleProfile') && routeContent.includes('notFound()'), 'Live profile must use a privacy projection and real not-found state');
    const profileContent = readFileSync(join(process.cwd(), 'src/components/profile/DemoProfile.tsx'), 'utf8');
    const connectionsRoute = readFileSync(connectionsPath, 'utf8');
    assert.ok(connectionsRoute.includes('getVerifiedIdentity') && connectionsRoute.includes('getNetworkPage') && connectionsRoute.includes('<DemoConnections'), 'Live connections must isolate demo identity and use the verified network repository');
    const connectionsContent = readFileSync(join(process.cwd(), 'src/components/profile/DemoConnections.tsx'), 'utf8');

    assert.ok(
      profileContent.includes('{profile.isInstitutionVerified && ('),
      'Profile verification badge must be strictly gated on profile.isInstitutionVerified'
    );
    assert.ok(
      profileContent.includes('followUser') && profileContent.includes('ConnectionButton'),
      'Profile must separate Follow and Connect actions'
    );
    assert.ok(
      profileContent.includes('canViewEvents'),
      'Profile must enforce fieldVisibility.registeredEvents privacy'
    );
    assert.ok(
      connectionsContent.includes('isPersonaPrivate'),
      'Connections directory must respect persona privacy settings'
    );
  });

  test('Organization directory and detail pages avoid hardcoded org data and support comparison and membership states', () => {
    const directoryRoute = readFileSync(orgsDirPath, 'utf8'), detailRoute = readFileSync(orgDetailPath, 'utf8');
    assert.ok(directoryRoute.includes('listVisibleOrganizations') && directoryRoute.includes('<DemoOrganizations'), 'Organization directory must isolate demo and authorized live reads');
    assert.ok(detailRoute.includes('getVisibleOrganization') && detailRoute.includes('notFound()'), 'Live organization detail must use a scoped projection and actual not-found state');
    const orgsDirContent = readFileSync(join(process.cwd(), 'src/components/organizations/DemoOrganizations.tsx'), 'utf8');
    const orgDetailContent = readFileSync(join(process.cwd(), 'src/components/organizations/DemoOrganizationDetail.tsx'), 'utf8');

    assert.ok(orgsDirContent.includes('Request to join'), 'Organizations directory must use explicit Request to join CTA');
    assert.ok(orgsDirContent.includes("viewMode === 'COMPARE'"), 'Organizations directory must support comparison view');
    assert.ok(!orgDetailContent.includes('Rp 18,750,000'), 'Org detail page must compute financial totals dynamically instead of hardcoding Rp 18,750,000');
    assert.ok(orgDetailContent.includes('Organization Updates'), 'Org detail page must display organization updates');
  });

  test('Retrospective journal route /journals/[id] exists and renders journal content', () => {
    const journalDetailPath = join(process.cwd(), 'src', 'app', 'journals', '[id]', 'page.tsx');
    assert.ok(existsSync(journalDetailPath), 'src/app/journals/[id]/page.tsx must exist so journal links do not 404');
    const route = readFileSync(journalDetailPath, 'utf8');
    assert.ok(route.includes('getVisibleJournal') && route.includes('JournalArticle'), 'Live journals must use the authorized repository and reader');
    const content = readFileSync(join(process.cwd(), 'src', 'components', 'journals', 'DemoJournalDetail.tsx'), 'utf8');
    assert.ok(content.includes('Retrospective Journal Not Found'), 'Journal page must handle invalid journal IDs');
    assert.ok(content.includes('Recorded Event Outcomes'), 'Journal page must display event outcomes');
  });

  test('Management dashboards eliminate placeholder alert() calls and hardcoded club metrics', () => {
    const financePath = join(process.cwd(), 'src', 'app', 'dashboard', 'finance', 'page.tsx');
    const orgDashPath = join(process.cwd(), 'src', 'app', 'dashboard', 'org', 'page.tsx');
    const financeContent = readFileSync(financePath, 'utf8');
    const routeContent = readFileSync(orgDashPath, 'utf8');
    assert.ok(routeContent.includes('getVerifiedIdentity') && routeContent.includes('listAccountOrganizations'), 'Live workspaces must resolve the verified account and its scoped organizations');
    const orgDashContent = readFileSync(join(process.cwd(), 'src/components/organizations/DemoOrganizationDashboard.tsx'), 'utf8');

    assert.ok(!financeContent.includes('alert('), 'Finance dashboard must not use placeholder alert()');
    assert.ok(financeContent.includes('handleDownloadCsv'), 'Finance dashboard must implement real CSV download');
    assert.ok(!orgDashContent.includes('alert('), 'Org dashboard must not use placeholder alert()');
    assert.ok(!orgDashContent.includes('5 of 482 shown'), 'Org dashboard must not hardcode static roster counts');
    assert.ok(orgDashContent.includes('updateMembershipRole'), 'Org dashboard must wire Edit Role to updateMembershipRole');
  });

  test('Store persists memberships, eventParticipations, and directMessages across reloads', () => {
    const storeContent = readFileSync(storePath, 'utf8');
    const messagesPath = join(process.cwd(), 'src', 'app', 'messages', 'page.tsx');
    const messagesContent = readFileSync(messagesPath, 'utf8');

    assert.ok(storeContent.includes('sendDirectMessage:'), 'store.ts must implement sendDirectMessage');
    assert.ok(storeContent.includes('directMessages: state.directMessages'), 'store.ts must persist directMessages in partialize');
    assert.ok(storeContent.includes('memberships: state.memberships'), 'store.ts must persist memberships in partialize');
    assert.ok(storeContent.includes('eventParticipations: state.eventParticipations'), 'store.ts must persist eventParticipations in partialize');
    assert.ok(messagesContent.includes('sendDirectMessage'), 'Messages page must use store sendDirectMessage');
  });

  test('Onboarding persists user inputs and Search enforces institutionAffiliation privacy and explicit CTAs', () => {
    const onboardingPath = join(process.cwd(), 'src', 'app', 'onboarding', 'page.tsx');
    const searchPagePath = join(process.cwd(), 'src', 'app', 'search', 'page.tsx');
    const donateApiPath = join(process.cwd(), 'src', 'app', 'api', 'donate', 'route.ts');

    const routeContent = readFileSync(onboardingPath, 'utf8');
    assert.ok(routeContent.includes("redirect('/settings?setup=true')") && routeContent.includes('<DemoOnboarding'), 'Onboarding must select the actual data-mode customization flow');
    const onboardingContent = readFileSync(join(process.cwd(), 'src/components/profile/DemoOnboarding.tsx'), 'utf8');
    const searchPageContent = readFileSync(searchPagePath, 'utf8');
    const donateApiContent = readFileSync(donateApiPath, 'utf8');

    assert.ok(onboardingContent.includes('updateProfile'), 'Onboarding page must persist profile updates');
    assert.ok(onboardingContent.includes('followOrganization'), 'Onboarding page must wire follow buttons to store');
    assert.ok(
      searchPageContent.includes('item.fieldVisibility?.institutionAffiliation'),
      'Search page must respect fieldVisibility.institutionAffiliation'
    );
    assert.ok(
      searchPageContent.includes('View campaign') &&
        searchPageContent.includes('View organization') &&
        searchPageContent.includes('View profile'),
      'Search result cards must provide explicit entity CTAs'
    );
    assert.ok(
      donateApiContent.includes('status: 400'),
      'POST /api/donate must validate payload and return 400 on invalid inputs'
    );
  });
});
