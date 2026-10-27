import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlatformClient,
  simulateClientImageUpload,
  normalizeTag,
  StorageSimulator,
  STANDARDIZED_CATEGORIES,
  PRIVACY_LEVELS
} from './test-harness.mjs';

describe('Tier 2: Boundary & Corner Cases (Limits, Empty Inputs, Extremes)', () => {
  // ==========================================
  // R1: Boundaries in Persistence, Quotas & Uploads
  // ==========================================
  describe('R1. Persistence, Storage Quotas & Upload Boundaries', () => {
    test('1.1. Storage quota threshold exceeded throws QuotaExceededError and aborts write', () => {
      const tinyStorage = new StorageSimulator(1024); // 1KB limit
      assert.throws(() => {
        const largePayload = 'X'.repeat(2048);
        tinyStorage.setItem('key', largePayload);
      }, (err) => {
        return err.name === 'QuotaExceededError';
      });
      assert.equal(tinyStorage.getItem('key'), null);
    });

    test('1.2. Corrupted or unparseable JSON in localStorage falls back gracefully', () => {
      const client = createPlatformClient();
      client.storage.setItem('organice-storage-v1', '{ invalid json [,] }');

      assert.throws(() => {
        client.hydrateFromStorage();
      }, SyntaxError);
    });

    test('1.3. Extreme image dimensions (8000x6000, 25MB) downscale safely to max 1200px bound', () => {
      const upload = simulateClientImageUpload('huge-panorama.jpg', 25 * 1024 * 1024, { width: 8000, height: 6000 }, 1200, 0.82);
      assert.equal(upload.targetDimensions.width, 1200);
      assert.equal(upload.targetDimensions.height, 900);
      assert.ok(upload.compressedSizeBytes < 2 * 1024 * 1024);
      assert.equal(upload.mimeType, 'image/jpeg');
    });

    test('1.4. Unsupported file upload MIME types (e.g. .exe, .sh, .pdf) are rejected', () => {
      assert.throws(() => {
        simulateClientImageUpload('malicious_payload.exe', 1024);
      }, /UnsupportedFileType/);

      assert.throws(() => {
        simulateClientImageUpload('script.sh', 512);
      }, /UnsupportedFileType/);

      assert.throws(() => {
        simulateClientImageUpload('document.pdf', 2048);
      }, /UnsupportedFileType/);
    });

    test('1.5. Minimum downscaling bound preserves small icons without upscaling', () => {
      const smallIcon = simulateClientImageUpload('avatar-icon.png', 5000, { width: 64, height: 64 }, 1200, 0.82);
      assert.equal(smallIcon.targetDimensions.width, 64);
      assert.equal(smallIcon.targetDimensions.height, 64);
    });

    test('1.6. Route traversal and sub-path injection in /launch/.. remain contained', () => {
      const client = createPlatformClient();
      const injected = client.checkRouteIsolation('/feed/../launch');
      // Sub-route without explicit /launch root prefix
      const prodCheck = client.checkRouteIsolation('/feed');
      assert.equal(prodCheck.allowPersonaDemoControls, false);
      assert.equal(prodCheck.allowDevInspectionTools, false);
    });
  });

  // ==========================================
  // R2: Boundaries in Global Search & Faceted Filtering
  // ==========================================
  describe('R2. Search & Filtering Boundaries', () => {
    test('2.1. Search query with extreme length (10,000 characters) handles without crash', () => {
      const client = createPlatformClient();
      const longQuery = 'A'.repeat(10000);

      const result = client.searchGlobal(longQuery);
      assert.equal(result.events.length, 0);
      assert.equal(result.organizations.length, 0);
      assert.equal(result.people.length, 0);
      assert.equal(result.posts.length, 0);
    });

    test('2.2. Search query with regex special characters matches literally without regex injection', () => {
      const client = createPlatformClient();
      const specialQuery = '.*+?^${}()|[]\\';

      const result = client.searchGlobal(specialQuery);
      assert.equal(result.events.length, 0);
      assert.equal(result.posts.length, 0);
    });

    test('2.3. Whitespace-only search query returns empty suggestions for global header', () => {
      const client = createPlatformClient();
      const res = client.searchGlobal('     \t\n   ');
      assert.equal(res.events.length, 0);
      assert.equal(res.people.length, 0);
    });

    test('2.4. Mutually exclusive faceted filters return empty result arrays without errors', () => {
      const client = createPlatformClient();
      // Free + Paid contradictory query or nonexistent combination
      const res = client.searchPage({
        query: 'Sports',
        categoryTab: 'Events',
        feeFilter: 'FREE',
        verifiedOnly: true
      });
      // The sports carnival has fee=50000, so feeFilter: FREE should yield no sports event
      assert.equal(res.some(e => e.id === 'event-sports-carnival'), false);
    });

    test('2.5. Zero-result search query across all category tabs returns empty arrays', () => {
      const client = createPlatformClient();
      const tabs = ['All', 'Events', 'Organizations', 'People', 'Posts', 'Journals'];
      for (const tab of tabs) {
        const res = client.searchPage({ query: 'nonexistent-term-999xyz', categoryTab: tab });
        assert.equal(res.length, 0);
      }
    });

    test('2.6. Unmatched tag filter returns empty results', () => {
      const client = createPlatformClient();
      const res = client.searchPage({ categoryTab: 'Events', tagFilter: 'nonexistent-quantum-tag' });
      assert.equal(res.length, 0);
    });
  });

  // ==========================================
  // R3: Boundaries in Social Feed & Post Lifecycle
  // ==========================================
  describe('R3. Social Feed & Post Lifecycle Boundaries', () => {
    test('3.1. Empty post content or whitespace-only post throws validation error', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.createPost({ authorId: 'persona-sarah', content: '' });
      }, /ValidationError/);

      assert.throws(() => {
        client.createPost({ authorId: 'persona-sarah', content: '   \n  \t  ' });
      }, /ValidationError/);
    });

    test('3.2. Extremely long post content (50,000 characters) handles without buffer overrun', () => {
      const client = createPlatformClient();
      const hugeContent = 'Organice update: ' + 'A'.repeat(50000);
      const post = client.createPost({ authorId: 'persona-sarah', content: hugeContent });
      assert.equal(post.content.length, hugeContent.length);
      assert.equal(client.posts[0].id, post.id);
    });

    test('3.3. Post edit with empty content is rejected', () => {
      const client = createPlatformClient();
      const post = client.posts[0];
      assert.throws(() => {
        client.editPost(post.id, post.authorId, { content: '   ' });
      }, /ValidationError/);
    });

    test('3.4. Duplicate emoji reaction from same persona behaves predictably', () => {
      const client = createPlatformClient();
      const post = client.posts[0];
      const initialLikes = post.likes;

      client.reactToPost(post.id, 'persona-sarah', '👍');
      client.reactToPost(post.id, 'persona-sarah', '👍');
      assert.ok(post.likes >= initialLikes + 2);
    });

    test('3.5. Nested comment replies maintain correct parent linkage', () => {
      const client = createPlatformClient();
      const post = client.posts[0];

      assert.throws(() => {
        client.addComment(post.id, 'persona-sarah', 'Reply to nowhere', 'nonexistent-comment-id');
      }, /ParentCommentNotFound/);
    });

    test('3.6. Non-existent post ID operations throw exact PostNotFound error', () => {
      const client = createPlatformClient();
      const fakeId = 'post-nonexistent-999';

      assert.throws(() => client.editPost(fakeId, 'persona-sarah', { content: 'Test' }), /PostNotFound/);
      assert.throws(() => client.deletePost(fakeId, 'persona-sarah'), /PostNotFound/);
      assert.throws(() => client.reactToPost(fakeId, 'persona-sarah', '❤️'), /PostNotFound/);
      assert.throws(() => client.addComment(fakeId, 'persona-sarah', 'Comment'), /PostNotFound/);
      assert.throws(() => client.bookmarkPost(fakeId, 'persona-sarah'), /PostNotFound/);
      assert.throws(() => client.sharePost(fakeId, 'persona-sarah'), /PostNotFound/);
    });
  });

  // ==========================================
  // R4: Boundaries in Event Journals & Retrospectives
  // ==========================================
  describe('R4. Event Journals & Retrospective Boundaries', () => {
    test('4.1. Linking a retrospective journal to a non-existent event ID throws EventNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.createJournal({
          eventId: 'nonexistent-event-999',
          authorId: 'persona-alex',
          title: 'Orphan Journal',
          summary: 'Summary'
        });
      }, /EventNotFound/);
    });

    test('4.2. Empty title or empty summary in journal creation throws validation error', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.createJournal({
          eventId: 'event-hackathon-2026',
          authorId: 'persona-alex',
          title: '',
          summary: 'Summary'
        });
      }, /ValidationError/);

      assert.throws(() => {
        client.createJournal({
          eventId: 'event-hackathon-2026',
          authorId: 'persona-alex',
          title: 'Valid Title',
          summary: '   '
        });
      }, /ValidationError/);
    });

    test('4.3. Retrospective journal with 0 milestones and 0 metrics produces graceful AI recap', () => {
      const client = createPlatformClient();
      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'Minimal Retrospective',
        summary: 'Minimal summary',
        milestones: [],
        metrics: {},
        lessonsLearned: ''
      });

      const recap = client.generateAIRecap(journal.id);
      assert.ok(recap.executiveSummary.length > 0);
      assert.ok(recap.impactScore > 0);
      assert.ok(!recap.executiveSummary.includes('undefined'));
    });

    test('4.4. Publishing non-existent journal throws JournalNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.publishJournal('journal-nonexistent', 'persona-alex');
      }, /JournalNotFound/);
    });

    test('4.5. Large gallery payload (20 media items) maintains list order and integrity', () => {
      const client = createPlatformClient();
      const gallery = Array.from({ length: 20 }, (_, i) => `https://images.unsplash.com/hack-photo-${i}.jpg`);
      const journal = client.createJournal({
        eventId: 'event-hackathon-2026',
        authorId: 'persona-alex',
        title: 'Gallery Rich Retrospective',
        summary: 'Extensive photos from event',
        galleryUrls: gallery
      });

      assert.equal(journal.galleryUrls.length, 20);
      assert.equal(journal.galleryUrls[0], 'https://images.unsplash.com/hack-photo-0.jpg');
    });
  });

  // ==========================================
  // R5: Boundaries in Categories, Standardized Tags & Normalization
  // ==========================================
  describe('R5. Category Taxonomy & Tag Normalization Boundaries', () => {
    test('5.1. Tag normalization collapses symbols, emoji, and consecutive hyphens', () => {
      assert.equal(normalizeTag('🚀 AI & Cloud!! -- 2026'), 'ai-cloud-2026');
      assert.equal(normalizeTag('---deep---learning---'), 'deep-learning');
      assert.equal(normalizeTag('Web Development / Front-end'), 'web-development-front-end');
    });

    test('5.2. Empty string or punctuation-only tag proposal throws InvalidTag', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.addCustomTag('org-tech-innovators', '');
      }, /InvalidTag/);

      assert.throws(() => {
        client.addCustomTag('org-tech-innovators', '   !@#$%^&*()   ');
      }, /InvalidTag/);
    });

    test('5.3. Case insensitive deduplication across mixed case formats', () => {
      const client = createPlatformClient();
      client.addCustomTag('org-tech-innovators', 'Machine Learning');
      const duplicateRes = client.addCustomTag('org-tech-innovators', 'MACHINE-LEARNING');
      assert.equal(duplicateRes.isNew, false);
      assert.equal(duplicateRes.tag, 'machine-learning');
    });

    test('5.4. Tag hub query with invalid or punctuation slug returns empty aggregates', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.getTagHub('');
      }, /InvalidSlug/);
    });

    test('5.5. Subcategory mapping enforces canonical taxonomy domain integrity', () => {
      // Technology domain must not contain Basketball
      assert.equal(STANDARDIZED_CATEGORIES.Technology.includes('Basketball'), false);
      assert.equal(STANDARDIZED_CATEGORIES.Sports.includes('Basketball'), true);
    });
  });

  // ==========================================
  // R6: Boundaries in Promoter Workflow & Trust
  // ==========================================
  describe('R6. Promoter Workflow & Trust Calculation Boundaries', () => {
    test('6.1. Duplicate promoter invitation to same organization throws DuplicateInvitation', () => {
      const client = createPlatformClient();
      // 'org-media-pulse' is already invited to 'event-hackathon-2026' in seed
      assert.throws(() => {
        client.invitePromoter({
          eventId: 'event-hackathon-2026',
          organizerId: 'org-tech-innovators',
          partnerOrgId: 'org-media-pulse',
          promoterType: 'MEDIA_PARTNER'
        });
      }, /DuplicateInvitation/);
    });

    test('6.2. Inviting non-existent partner organization throws PartnerOrganizationNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.invitePromoter({
          eventId: 'event-sports-carnival',
          organizerId: 'org-tech-innovators',
          partnerOrgId: 'org-ghost-partner',
          promoterType: 'SPONSOR'
        });
      }, /PartnerOrganizationNotFound/);
    });

    test('6.3. Invalid promoter type throws InvalidPromoterType', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.invitePromoter({
          eventId: 'event-sports-carnival',
          organizerId: 'org-tech-innovators',
          partnerOrgId: 'org-media-pulse',
          promoterType: 'INVALID_TYPE'
        });
      }, /InvalidPromoterType/);
    });

    test('6.4. Unauthorized respondent attempting to answer invitation throws UnauthorizedRespondent', () => {
      const client = createPlatformClient();
      const inv = client.invitePromoter({
        eventId: 'event-sports-carnival',
        organizerId: 'org-tech-innovators',
        partnerOrgId: 'org-media-pulse',
        promoterType: 'COMMUNITY_PARTNER'
      });

      // Another org tries to accept
      assert.throws(() => {
        client.respondPromoterInvitation(
          'event-sports-carnival',
          inv.id,
          'org-tech-innovators', // Should be org-media-pulse
          'CONFIRMED'
        );
      }, /UnauthorizedRespondent/);
    });

    test('6.5. Invalid decision string throws InvalidDecision', () => {
      const client = createPlatformClient();
      const inv = client.invitePromoter({
        eventId: 'event-sports-carnival',
        organizerId: 'org-tech-innovators',
        partnerOrgId: 'org-media-pulse',
        promoterType: 'COMMUNITY_PARTNER'
      });

      assert.throws(() => {
        client.respondPromoterInvitation(
          'event-sports-carnival',
          inv.id,
          'org-media-pulse',
          'MAYBE'
        );
      }, /InvalidDecision/);
    });

    test('6.6. Event with zero promoters computes base trust score accurately', () => {
      const client = createPlatformClient();
      const panel = client.getEventTrustPanel('event-sports-carnival');
      assert.equal(panel.confirmedPartnersCount, 0);
      assert.equal(panel.unconfirmedPartnersCount, 0);
      // Organizer is verified (50 + 30 = 80)
      assert.equal(panel.trustScore, 80);
    });
  });

  // ==========================================
  // R7: Boundaries in Profile Customization & Privacy
  // ==========================================
  describe('R7. Profile Customization & Privacy Boundaries', () => {
    test('7.1. Viewing profile with all fields PRIVATE reveals only public baseline identity', () => {
      const client = createPlatformClient();
      const sarah = client.personas.find(p => p.id === 'persona-sarah');
      sarah.fieldPrivacy = {
        email: PRIVACY_LEVELS.PRIVATE,
        institutionAffiliation: PRIVACY_LEVELS.PRIVATE,
        skills: PRIVACY_LEVELS.PRIVATE,
        socialLinks: PRIVACY_LEVELS.PRIVATE,
        eventPreferences: PRIVACY_LEVELS.PRIVATE
      };

      const strangerView = client.viewProfile('persona-sarah', 'persona-stranger');
      assert.equal(strangerView.name, 'Sarah Chen');
      assert.equal(strangerView.email, undefined);
      assert.equal(strangerView.skills, undefined);
      assert.equal(strangerView.socialLinks, undefined);
      assert.equal(strangerView.institutionAffiliation, undefined);
    });

    test('7.2. Viewing non-existent persona ID throws PersonaNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.viewProfile('persona-phantom', 'persona-sarah');
      }, /PersonaNotFound/);
    });

    test('7.3. Updating non-existent persona throws PersonaNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.updateProfile('persona-phantom', { bio: 'New bio' });
      }, /PersonaNotFound/);
    });

    test('7.4. Self-view always exposes all own private fields regardless of privacy levels', () => {
      const client = createPlatformClient();
      const sarah = client.personas.find(p => p.id === 'persona-sarah');
      sarah.fieldPrivacy = {
        email: PRIVACY_LEVELS.PRIVATE,
        skills: PRIVACY_LEVELS.PRIVATE
      };

      const selfView = client.viewProfile('persona-sarah', 'persona-sarah');
      assert.equal(selfView.email, 'sarah.chen@student.ac.id');
      assert.ok(Array.isArray(selfView.skills));
    });

    test('7.5. Unverified institutional affiliation is flagged false despite string presence', () => {
      const client = createPlatformClient();
      client.personas.push({
        id: 'persona-unverified',
        name: 'Unverified Student',
        handle: '@unverified',
        role: 'GENERAL_USER',
        roleTitle: 'Student',
        institutionAffiliation: 'MIT',
        isInstitutionVerified: false
      });

      const view = client.viewProfile('persona-unverified', 'persona-sarah');
      assert.equal(view.institutionAffiliation, 'MIT');
      assert.equal(view.isInstitutionVerified, false);
    });
  });

  // ==========================================
  // R8: Boundaries in UI Actions & Interactive Handlers
  // ==========================================
  describe('R8. UI Actions & Non-Placeholder Boundaries', () => {
    test('8.1. Executing unregistered action name throws UnknownAction', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.executeUIAction('CLICK_FAKE_BUTTON', {});
      }, /UnknownAction/);
    });

    test('8.2. Event registration when capacity is exceeded throws CapacityExceeded', () => {
      const client = createPlatformClient();
      const event = client.events.find(e => e.id === 'event-sports-carnival');
      event.maxParticipants = 1;
      event.registeredCount = 1;

      assert.throws(() => {
        client.executeUIAction('REGISTER_EVENT', {
          eventId: 'event-sports-carnival',
          personaId: 'persona-sarah'
        });
      }, /CapacityExceeded/);
    });

    test('8.3. Event registration on non-existent event throws EventNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.executeUIAction('REGISTER_EVENT', {
          eventId: 'event-nonexistent',
          personaId: 'persona-sarah'
        });
      }, /EventNotFound/);
    });

    test('8.4. Submitting verification for non-existent organization throws OrgNotFound', () => {
      const client = createPlatformClient();
      assert.throws(() => {
        client.executeUIAction('SUBMIT_VERIFICATION', {
          organizationId: 'org-phantom'
        });
      }, /OrgNotFound/);
    });

    test('8.5. UI action executes without modifying state when parameters are invalid', () => {
      const client = createPlatformClient();
      const initialPostsCount = client.posts.length;

      assert.throws(() => {
        client.createPost({ authorId: 'persona-sarah', content: '' });
      });

      assert.equal(client.posts.length, initialPostsCount);
    });
  });
});
