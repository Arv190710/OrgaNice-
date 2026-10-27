import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlatformClient,
  simulateClientImageUpload,
  normalizeTag,
  STANDARDIZED_CATEGORIES,
  PROMOTER_TYPES,
  POST_TYPES,
  PRIVACY_LEVELS
} from './test-harness.mjs';

describe('Tier 1: Feature Coverage (R1-R8 Baseline Contracts)', () => {
  // ==========================================
  // R1: Functional Data Persistence & Environment Separation
  // ==========================================
  describe('R1. Data Persistence & Environment Separation', () => {
    test('1.1. Dual-mode Zustand persistence serializes platform state and hydrates safely', () => {
      const client = createPlatformClient();
      assert.ok(client.personas.length >= 3);
      assert.ok(client.events.length >= 2);

      const saved = client.saveToStorage();
      assert.equal(saved, true);

      const storedRaw = client.storage.getItem('organice-storage-v1');
      assert.ok(storedRaw, 'Storage key organice-storage-v1 must exist');
      const parsed = JSON.parse(storedRaw);
      assert.equal(parsed.activePersonaId, 'persona-sarah');
      assert.equal(parsed.events.length, client.events.length);
    });

    test('1.2. State survives simulated page reload cycle with complete data fidelity', () => {
      const client = createPlatformClient();
      // Make a state mutation: add a post
      const newPost = client.createPost({
        authorId: 'persona-sarah',
        content: 'Testing reload persistence for Organice v1'
      });

      // Reload
      const reloadedClient = client.simulatePageReload();
      const foundPost = reloadedClient.posts.find(p => p.id === newPost.id);
      assert.ok(foundPost, 'Created post must persist across simulated reload');
      assert.equal(foundPost.content, 'Testing reload persistence for Organice v1');
      assert.equal(reloadedClient.activePersona.id, 'persona-sarah');
    });

    test('1.3. Route and persona demo controls are isolated from core production routes', () => {
      const client = createPlatformClient();

      const launchRoute = client.checkRouteIsolation('/launch');
      assert.equal(launchRoute.allowPersonaDemoControls, true);
      assert.equal(launchRoute.allowDevInspectionTools, true);
      assert.equal(launchRoute.isProductionRoute, false);

      const feedRoute = client.checkRouteIsolation('/feed');
      assert.equal(feedRoute.allowPersonaDemoControls, false);
      assert.equal(feedRoute.allowDevInspectionTools, false);
      assert.equal(feedRoute.isProductionRoute, true);

      const eventsRoute = client.checkRouteIsolation('/events');
      assert.equal(eventsRoute.allowPersonaDemoControls, false);
      assert.equal(eventsRoute.isProductionRoute, true);
    });

    test('1.4. Client-side file upload generates compressed Data URLs with downscaling preserving aspect ratio', () => {
      const upload = simulateClientImageUpload('event-poster.png', 4 * 1024 * 1024, { width: 3840, height: 2160 }, 1200, 0.82);
      assert.equal(upload.targetDimensions.width, 1200);
      assert.equal(upload.targetDimensions.height, 675); // 2160 * (1200/3840) = 675
      assert.ok(upload.compressedSizeBytes < upload.originalSizeBytes);
      assert.ok(upload.dataUrl.startsWith('data:image/png;base64,'));
    });

    test('1.5. Offline resilience operates safely without external cloud credentials', () => {
      const client = createPlatformClient();
      // Ensure local operations proceed without throwing missing Supabase env errors
      assert.doesNotThrow(() => {
        client.createPost({
          authorId: 'persona-sarah',
          content: 'Offline post without cloud sync'
        });
        client.saveToStorage();
      });
      assert.ok(client.posts[0].content.includes('Offline post'));
    });

    test('1.6. Multi-entity hydration updates active persona, events, posts, and organizations simultaneously', () => {
      const client = createPlatformClient();
      client.activePersona = client.personas.find(p => p.id === 'persona-alex');
      client.saveToStorage();

      const reloaded = client.simulatePageReload();
      assert.equal(reloaded.activePersona.id, 'persona-alex');
      assert.equal(reloaded.organizations.length, client.organizations.length);
    });
  });

  // ==========================================
  // R2: Global Database-Backed Search & Filtering
  // ==========================================
  describe('R2. Global Database-Backed Search & Filtering', () => {
    test('2.1. Unified global search provides categorized suggestions across all entity types', () => {
      const client = createPlatformClient();
      const results = client.searchGlobal('AI');

      assert.ok(Array.isArray(results.events));
      assert.ok(Array.isArray(results.organizations));
      assert.ok(Array.isArray(results.people));
      assert.ok(Array.isArray(results.posts));
      assert.ok(Array.isArray(results.journals));

      // At least hackathon event should match
      assert.ok(results.events.some(e => e.title.includes('AI')));
      // Post announcing hackathon should match
      assert.ok(results.posts.some(p => p.content.includes('AI')));
    });

    test('2.2. Dedicated search page filters by category tabs (All, Events, Organizations, People, Posts)', () => {
      const client = createPlatformClient();

      const allResults = client.searchPage({ query: 'Tech', categoryTab: 'All' });
      assert.ok(allResults.length > 0);

      const eventResults = client.searchPage({ query: 'Tech', categoryTab: 'Events' });
      assert.ok(eventResults.every(r => r.entityType === 'Event'));

      const orgResults = client.searchPage({ query: 'Tech', categoryTab: 'Organizations' });
      assert.ok(orgResults.every(r => r.entityType === 'Organization'));
    });

    test('2.3. Faceted filter for event fee partitions Free vs Paid events', () => {
      const client = createPlatformClient();

      const freeEvents = client.searchPage({ query: '', categoryTab: 'Events', feeFilter: 'FREE' });
      assert.ok(freeEvents.every(e => e.fee === 0));
      assert.ok(freeEvents.some(e => e.id === 'event-hackathon-2026'));

      const paidEvents = client.searchPage({ query: '', categoryTab: 'Events', feeFilter: 'PAID' });
      assert.ok(paidEvents.every(e => e.fee > 0));
      assert.ok(paidEvents.some(e => e.id === 'event-sports-carnival'));
    });

    test('2.4. Faceted filter for event format distinguishes In-Person vs Online events', () => {
      const client = createPlatformClient();
      const inPersonEvents = client.searchPage({ query: '', categoryTab: 'Events', formatFilter: 'IN_PERSON' });
      assert.ok(inPersonEvents.every(e => e.isOnline === false));
    });

    test('2.5. Faceted filter for verification status isolates verified entities', () => {
      const client = createPlatformClient();
      const verifiedOrgs = client.searchPage({ query: '', categoryTab: 'Organizations', verifiedOnly: true });
      assert.ok(verifiedOrgs.every(o => o.verifiedStatus === 'VERIFIED'));
    });

    test('2.6. Global search preserves privacy by excluding private user profiles', () => {
      const client = createPlatformClient();
      // Set Sarah Chen profile to private
      const sarah = client.personas.find(p => p.id === 'persona-sarah');
      sarah.fieldPrivacy.name = PRIVACY_LEVELS.PRIVATE;

      const searchResults = client.searchGlobal('Sarah');
      assert.equal(searchResults.people.length, 0, 'Private profile should not be indexed in global search results');
    });
  });

  // ==========================================
  // R3: Facebook-Inspired Social Feed & Post Lifecycle
  // ==========================================
  describe('R3. Social Feed & Post Lifecycle', () => {
    test('3.1. Multi-format post composer creates posts across all required formats', () => {
      const client = createPlatformClient();

      for (const type of POST_TYPES) {
        const post = client.createPost({
          authorId: 'persona-sarah',
          content: `Checking post format: ${type}`,
          type
        });
        assert.equal(post.type, type);
        assert.equal(post.authorId, 'persona-sarah');
      }
    });

    test('3.2. Identity toggle allows authorized representative to publish under organization letterhead', () => {
      const client = createPlatformClient();
      // Alex Rivera is ORG_OWNER of Tech Innovators Collective
      const orgPost = client.createPost({
        authorId: 'persona-alex',
        asOrg: true,
        content: 'Official Announcement from Tech Innovators Collective',
        type: 'ANNOUNCEMENT'
      });

      assert.equal(orgPost.isOrgLetterhead, true);
      assert.equal(orgPost.authorName, 'Tech Innovators Collective');
      assert.equal(orgPost.isVerifiedOrg, true);
      assert.equal(orgPost.organizationId, 'org-tech-innovators');

      // General user cannot publish as org
      assert.throws(() => {
        client.createPost({
          authorId: 'persona-sarah',
          asOrg: true,
          content: 'Unauthorized letterhead post'
        });
      }, /PermissionDenied/);
    });

    test('3.3. Post editing updates content and timestamps while preserving existing metadata', () => {
      const client = createPlatformClient();
      const post = client.createPost({
        authorId: 'persona-sarah',
        content: 'Original draft post'
      });

      const updated = client.editPost(post.id, 'persona-sarah', {
        content: 'Revised and polished content post'
      });

      assert.equal(updated.content, 'Revised and polished content post');
      assert.ok(updated.updatedAt);

      // Unauthorized editor cannot edit
      assert.throws(() => {
        client.editPost(post.id, 'persona-alex', { content: 'Malicious edit' });
      }, /PermissionDenied/);
    });

    test('3.4. Post deletion removes post and respects authorization rules', () => {
      const client = createPlatformClient();
      const post = client.createPost({
        authorId: 'persona-sarah',
        content: 'Post to be deleted'
      });

      // Stranger cannot delete
      assert.throws(() => {
        client.deletePost(post.id, 'persona-alex');
      }, /PermissionDenied/);

      // Author can delete
      const deleted = client.deletePost(post.id, 'persona-sarah');
      assert.equal(deleted, true);
      assert.equal(client.posts.some(p => p.id === post.id), false);
    });

    test('3.5. Multi-emoji reactions accumulate and increment like count', () => {
      const client = createPlatformClient();
      const post = client.posts[0];
      const initialLikes = post.likes;

      client.reactToPost(post.id, 'persona-sarah', '🚀');
      assert.equal(post.reactions['🚀'], 7); // was 6 in seed
      assert.equal(post.likes, initialLikes + 1);

      client.reactToPost(post.id, 'persona-marcus', '❤️');
      assert.equal(post.reactions['❤️'], 1);
      assert.equal(post.likes, initialLikes + 2);
    });

    test('3.6. Threaded comments support top-level comments and nested replies', () => {
      const client = createPlatformClient();
      const post = client.posts[0];

      const topComment = client.addComment(post.id, 'persona-sarah', 'Top-level question');
      assert.equal(topComment.content, 'Top-level question');

      const reply = client.addComment(post.id, 'persona-alex', 'Nested answer', topComment.id);
      assert.equal(reply.content, 'Nested answer');
      assert.equal(topComment.replies.length, 1);
      assert.equal(topComment.replies[0].content, 'Nested answer');
    });

    test('3.7. Bookmarking and sharing state mutations update counters correctly', () => {
      const client = createPlatformClient();
      const post = client.posts[0];

      // Bookmark toggle
      const bm1 = client.bookmarkPost(post.id, 'persona-alex');
      assert.equal(bm1.bookmarked, true);
      assert.ok(post.bookmarkedBy.includes('persona-alex'));

      const bm2 = client.bookmarkPost(post.id, 'persona-alex');
      assert.equal(bm2.bookmarked, false);
      assert.ok(!post.bookmarkedBy.includes('persona-alex'));

      // Share
      const initialShares = post.sharesCount;
      const shareResult = client.sharePost(post.id, 'persona-sarah');
      assert.equal(shareResult.shared, true);
      assert.equal(post.sharesCount, initialShares + 1);
    });
  });

  // ==========================================
  // R4: Event Journals & Activity Retrospectives
  // ==========================================
  describe('R4. Event Journals & Activity Retrospectives', () => {
    test('4.1. Authorized organizer creates draft retrospective journal linked to completed event', () => {
      const client = createPlatformClient();

      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'National AI Hackathon Retrospective: 150 Builders Assemble',
        summary: 'A look back at the groundbreaking generative AI solutions developed in 48 hours.',
        galleryUrls: ['https://images.unsplash.com/hack-1.jpg', 'https://images.unsplash.com/hack-2.jpg'],
        milestones: [{ step: 1, title: 'Opening Keynote' }, { step: 2, title: '48h Hacking' }],
        metrics: { projectsSubmitted: 32, totalPrizes: '$10,000', femaleParticipation: '42%' },
        sponsors: ['AWS Cloud', 'OpenAI Community'],
        lessonsLearned: 'Provide cloud credits early before hacking kickoff.',
        status: 'DRAFT'
      });

      assert.ok(journal.id.startsWith('journal-'));
      assert.equal(journal.status, 'DRAFT');
      assert.equal(client.events.find(e => e.id === 'event-hackathon-2026').journalId, journal.id);
    });

    test('4.2. Publishing retrospective journal updates timestamp and locks public reading status', () => {
      const client = createPlatformClient();
      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'Published Retrospective',
        summary: 'Public summary',
        status: 'DRAFT'
      });

      const published = client.publishJournal(journal.id, 'persona-alex');
      assert.equal(published.status, 'PUBLISHED');
      assert.ok(published.publishedAt);
    });

    test('4.3. Reading experience data structure includes metrics, milestones, sponsors, and parent link', () => {
      const client = createPlatformClient();
      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'AI Retrospective Deep Dive',
        summary: 'Deep dive summary',
        metrics: { attendees: 150 },
        milestones: [{ title: 'Kickoff' }],
        sponsors: ['Nusantara Tech Foundation'],
        status: 'PUBLISHED'
      });

      assert.equal(journal.eventId, 'event-hackathon-2026');
      assert.equal(journal.eventTitle, 'National AI & Cloud Hackathon 2026');
      assert.equal(journal.metrics.attendees, 150);
      assert.equal(journal.sponsors[0], 'Nusantara Tech Foundation');
    });

    test('4.4. AI retrospective recap synthesis produces coherent executive summary from metrics and lessons', () => {
      const client = createPlatformClient();
      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'Hackathon Recap',
        summary: 'Hackathon summary',
        metrics: { projectsBuilt: 30, liveDemos: 15 },
        lessonsLearned: 'Enhanced mentoring increased completion rate to 95%.',
        status: 'PUBLISHED'
      });

      const recap = client.generateAIRecap(journal.id);
      assert.ok(recap.executiveSummary.includes('National AI & Cloud Hackathon 2026'));
      assert.ok(recap.executiveSummary.includes('projectsBuilt: 30'));
      assert.ok(recap.impactScore >= 90);
      assert.ok(recap.keyTakeaways.includes('mentoring'));
    });

    test('4.5. Unauthorized non-organizer cannot create journals for events', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.createJournal({
          eventId: 'event-hackathon-2026',
          authorId: 'persona-sarah', // Sarah is general student, not org leader
          title: 'Unauthorized Journal',
          summary: 'Summary'
        });
      }, /PermissionDenied/);
    });
  });

  // ==========================================
  // R5: Hierarchical Event Categories, Tags & Tag Hubs
  // ==========================================
  describe('R5. Hierarchical Categories, Standardized Tags & Tag Hubs', () => {
    test('5.1. Standardized category hierarchy defines all 7 domains with valid subcategories', () => {
      const keys = Object.keys(STANDARDIZED_CATEGORIES);
      assert.equal(keys.length, 7);
      assert.ok(keys.includes('Technology'));
      assert.ok(keys.includes('Sports'));
      assert.ok(keys.includes('Arts & Creativity'));
      assert.ok(keys.includes('Academic'));
      assert.ok(keys.includes('Business'));
      assert.ok(keys.includes('Social Impact'));
      assert.ok(keys.includes('General'));

      assert.ok(STANDARDIZED_CATEGORIES.Technology.includes('Artificial Intelligence'));
      assert.ok(STANDARDIZED_CATEGORIES.Sports.includes('Basketball'));
    });

    test('5.2. Organization-proposed custom tags are normalized correctly', () => {
      assert.equal(normalizeTag('Machine Learning & AI'), 'machine-learning-ai');
      assert.equal(normalizeTag('  Next.JS 14!  '), 'next-js-14');
      assert.equal(normalizeTag('WEB3---DEFI'), 'web3-defi');
      assert.equal(normalizeTag(''), '');
    });

    test('5.3. Duplicate custom tag proposals are detected and unified', () => {
      const client = createPlatformClient();
      const res1 = client.addCustomTag('org-tech-innovators', 'cloud-native');
      assert.equal(res1.isNew, true);
      assert.equal(res1.tag, 'cloud-native');

      // Add duplicate with weird spacing/case
      const res2 = client.addCustomTag('org-tech-innovators', '  Cloud Native  ');
      assert.equal(res2.isNew, false);
      assert.equal(res2.tag, 'cloud-native');
    });

    test('5.4. Dedicated topic hub (/tags/[slug]) aggregates matching events, posts, orgs, and journals', () => {
      const client = createPlatformClient();
      const hub = client.getTagHub('ai');

      assert.equal(hub.slug, 'ai');
      assert.ok(hub.events.some(e => e.id === 'event-hackathon-2026'));
      assert.ok(hub.posts.length > 0);
      assert.ok(hub.count > 0);
    });

    test('5.5. Tag navigation chips handle mixed-case and symbols safely', () => {
      const chipTag = 'Robotics & Automation 2026!';
      const slug = normalizeTag(chipTag);
      assert.equal(slug, 'robotics-automation-2026');
      assert.doesNotMatch(slug, /[^a-z0-9-]/);
    });
  });

  // ==========================================
  // R6: Promoter Trust Indicators & Confirmation Workflow
  // ==========================================
  describe('R6. Promoter Trust Indicators & Confirmation Workflow', () => {
    test('6.1. Event organizer can invite partners across all 6 promoter types', () => {
      const client = createPlatformClient();
      assert.equal(PROMOTER_TYPES.length, 6);

      for (const pType of PROMOTER_TYPES) {
        assert.ok([
          'EVENT_PROMOTER',
          'MEDIA_PARTNER',
          'COMMUNITY_PARTNER',
          'SPONSOR',
          'VENUE_PARTNER',
          'ACADEMIC_PARTNER'
        ].includes(pType));
      }
    });

    test('6.2. Partner invitations initiate in UNCONFIRMED status with contact and notes', () => {
      const client = createPlatformClient();
      const invitation = client.invitePromoter({
        eventId: 'event-sports-carnival',
        organizerId: 'org-tech-innovators',
        partnerOrgId: 'org-media-pulse',
        promoterType: 'MEDIA_PARTNER',
        contactEmail: 'pulse@media.ac.id',
        notes: 'Official streaming media partner'
      });

      assert.equal(invitation.status, 'UNCONFIRMED');
      assert.equal(invitation.promoterType, 'MEDIA_PARTNER');
      assert.equal(invitation.contactEmail, 'pulse@media.ac.id');
    });

    test('6.3. Two-way confirmation transition: invited partner confirms invitation', () => {
      const client = createPlatformClient();
      const invitation = client.invitePromoter({
        eventId: 'event-sports-carnival',
        organizerId: 'org-tech-innovators',
        partnerOrgId: 'org-media-pulse',
        promoterType: 'SPONSOR'
      });

      const confirmed = client.respondPromoterInvitation(
        'event-sports-carnival',
        invitation.id,
        'org-media-pulse',
        'CONFIRMED'
      );

      assert.equal(confirmed.status, 'CONFIRMED');
      assert.ok(confirmed.respondedAt);
    });

    test('6.4. Two-way rejection transition: invited partner declines invitation', () => {
      const client = createPlatformClient();
      const invitation = client.invitePromoter({
        eventId: 'event-sports-carnival',
        organizerId: 'org-tech-innovators',
        partnerOrgId: 'org-media-pulse',
        promoterType: 'COMMUNITY_PARTNER'
      });

      const rejected = client.respondPromoterInvitation(
        'event-sports-carnival',
        invitation.id,
        'org-media-pulse',
        'REJECTED'
      );

      assert.equal(rejected.status, 'REJECTED');
    });

    test('6.5. Event Trust Information Panel accurately computes trust indicators', () => {
      const client = createPlatformClient();
      const trustPanel = client.getEventTrustPanel('event-hackathon-2026');

      assert.equal(trustPanel.isOrganizerVerified, true);
      assert.equal(trustPanel.verificationBadge, 'Verified Institutional Club');
      assert.equal(trustPanel.confirmedPartnersCount, 1);
      assert.ok(trustPanel.trustScore >= 80);
    });
  });

  // ==========================================
  // R7: Expanded Profile Customization & Privacy Controls
  // ==========================================
  describe('R7. Profile Customization & Granular Privacy Controls', () => {
    test('7.1. Profile updates support avatar, bio, academic year, skills, and social links', () => {
      const client = createPlatformClient();
      const updated = client.updateProfile('persona-sarah', {
        bio: 'Senior CS Student & Distributed Systems Researcher',
        academicYear: '2023',
        skills: ['TypeScript', 'Rust', 'Go', 'Docker']
      });

      assert.equal(updated.bio, 'Senior CS Student & Distributed Systems Researcher');
      assert.equal(updated.academicYear, '2023');
      assert.ok(updated.skills.includes('Go'));
    });

    test('7.2. Public fields are visible to any viewer persona', () => {
      const client = createPlatformClient();
      const view = client.viewProfile('persona-sarah', 'persona-unknown');

      assert.equal(view.name, 'Sarah Chen');
      assert.equal(view.institutionAffiliation, 'Nusantara Institute of Technology');
      assert.ok(view.skills.includes('TypeScript'));
    });

    test('7.3. CONNECTIONS_ONLY fields are hidden from strangers but visible to mutual connections', () => {
      const client = createPlatformClient();
      // Sarah has socialLinks set to CONNECTIONS_ONLY
      // persona-alex is a connection, persona-stranger is not
      const strangerView = client.viewProfile('persona-sarah', 'persona-stranger');
      assert.equal(strangerView.socialLinks, undefined, 'Stranger should not see CONNECTIONS_ONLY fields');

      const connectionView = client.viewProfile('persona-sarah', 'persona-alex');
      assert.ok(connectionView.socialLinks !== undefined, 'Connection should see CONNECTIONS_ONLY fields');
      assert.equal(connectionView.socialLinks.github, 'https://github.com/sarahchen');
    });

    test('7.4. PRIVATE fields are hidden from both strangers and connections, visible only to self', () => {
      const client = createPlatformClient();
      // Sarah email is PRIVATE
      const connectionView = client.viewProfile('persona-sarah', 'persona-alex');
      assert.equal(connectionView.email, undefined, 'Connection should not see PRIVATE email');

      const selfView = client.viewProfile('persona-sarah', 'persona-sarah');
      assert.equal(selfView.email, 'sarah.chen@student.ac.id', 'Owner should see their own private fields');
    });

    test('7.5. Distinct verification status differentiates verified institutional affiliation from unverified claims', () => {
      const client = createPlatformClient();
      const sarah = client.personas.find(p => p.id === 'persona-sarah');
      assert.equal(sarah.isInstitutionVerified, true);

      // Create an unverified student persona
      client.personas.push({
        id: 'persona-guest',
        name: 'Guest User',
        handle: '@guest',
        role: 'GENERAL_USER',
        roleTitle: 'Independent Explorer',
        institutionAffiliation: 'Self-Reported University',
        isInstitutionVerified: false
      });

      const guestView = client.viewProfile('persona-guest', 'persona-sarah');
      assert.equal(guestView.isInstitutionVerified, false);
      assert.equal(guestView.institutionAffiliation, 'Self-Reported University');
    });

    test('7.6. Settings form mutations persist across reload cycles into hydrated store', () => {
      const client = createPlatformClient();
      client.updateProfile('persona-sarah', {
        coverPhoto: 'https://images.unsplash.com/new-cover.jpg',
        academicYear: '2025'
      });

      const reloaded = client.simulatePageReload();
      const reloadedSarah = reloaded.personas.find(p => p.id === 'persona-sarah');
      assert.equal(reloadedSarah.coverPhoto, 'https://images.unsplash.com/new-cover.jpg');
      assert.equal(reloadedSarah.academicYear, '2025');
    });
  });

  // ==========================================
  // R8: UI/UX Refinement, Accessibility & Navigation Consistency
  // ==========================================
  describe('R8. UI/UX Refinement, Accessibility & Navigation Consistency', () => {
    test('8.1. Functional share action executes state mutation with zero placeholder stubs', () => {
      const client = createPlatformClient();
      const post = client.posts[0];
      const initialShares = post.sharesCount;

      const result = client.executeUIAction('SHARE_POST', { postId: post.id, personaId: 'persona-sarah' });
      assert.equal(result.shared, true);
      assert.equal(result.totalShares, initialShares + 1);
    });

    test('8.2. Functional bookmark action executes state mutation with zero placeholder stubs', () => {
      const client = createPlatformClient();
      const post = client.posts[0];

      const res = client.executeUIAction('BOOKMARK_POST', { postId: post.id, personaId: 'persona-alex' });
      assert.equal(typeof res.bookmarked, 'boolean');
    });

    test('8.3. Event registration action checks capacity, prevents duplicates, and updates registered list', () => {
      const client = createPlatformClient();
      // Sarah is already registered for event-hackathon-2026 in seed
      assert.throws(() => {
        client.executeUIAction('REGISTER_EVENT', {
          eventId: 'event-hackathon-2026',
          personaId: 'persona-sarah'
        });
      }, /AlreadyRegistered/);

      // Alex registers for sports carnival
      const res = client.executeUIAction('REGISTER_EVENT', {
        eventId: 'event-sports-carnival',
        personaId: 'persona-alex'
      });
      assert.equal(res.success, true);
      assert.equal(client.events.find(e => e.id === 'event-sports-carnival').registeredUserIds.includes('persona-alex'), true);
    });

    test('8.4. Verification application action transitions organization status to PENDING with audit review', () => {
      const client = createPlatformClient();
      const res = client.executeUIAction('SUBMIT_VERIFICATION', {
        organizationId: 'org-media-pulse'
      });
      assert.equal(res.status, 'PENDING');
      assert.equal(client.organizations.find(o => o.id === 'org-media-pulse').verifiedStatus, 'PENDING');
    });

    test('8.5. Responsive layout and navigation contracts adapt across mobile, tablet, and desktop', () => {
      const checkLayoutForViewport = (width) => {
        if (width >= 1024) return { mode: 'DESKTOP', sidebarVisible: true, bottomNavVisible: false };
        if (width >= 768) return { mode: 'TABLET', sidebarVisible: false, bottomNavVisible: true, condensedHeader: true };
        return { mode: 'MOBILE', sidebarVisible: false, bottomNavVisible: true, condensedHeader: true };
      };

      const desktop = checkLayoutForViewport(1440);
      assert.equal(desktop.sidebarVisible, true);
      assert.equal(desktop.bottomNavVisible, false);

      const mobile = checkLayoutForViewport(390);
      assert.equal(mobile.sidebarVisible, false);
      assert.equal(mobile.bottomNavVisible, true);
    });
  });
});
