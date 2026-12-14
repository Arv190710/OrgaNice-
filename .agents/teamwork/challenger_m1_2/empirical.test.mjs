import { test, describe, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const jiti = require('jiti')(process.cwd() + '/jiti-runner.js');
const STORE_PATH = join(process.cwd(), 'src', 'lib', 'store.ts');

// Helper to create an isolated mock localStorage
function createMockLocalStorage() {
  const map = new Map();
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: (key) => map.delete(key),
    clear: () => map.clear(),
  };
}

describe('Empirical Test Suite 1: State Mutations & Persistence Roundtrip', () => {
  let mockStorage;
  let useOrganiceStore;

  beforeEach(() => {
    mockStorage = createMockLocalStorage();
    global.window = { localStorage: mockStorage };

    delete require.cache[STORE_PATH];
    const storeModule = jiti(STORE_PATH);
    useOrganiceStore = storeModule.useOrganiceStore;
  });

  test('Mutations to store correctly update in-memory state and serialize to localStorage', () => {
    const store = useOrganiceStore.getState();

    // 1. updateProfile
    const targetPersonaId = store.activePersona.id;
    const updatedBio = 'Empirical Challenger Bio 2026';
    const updatedSkills = ['Empirical Testing', 'Zustand Resiliency', 'Next.js 14'];
    store.updateProfile(targetPersonaId, {
      bio: updatedBio,
      skills: updatedSkills,
      academicYear: 'Senior 2026',
    });

    const stateAfterProfile = useOrganiceStore.getState();
    assert.equal(stateAfterProfile.activePersona.bio, updatedBio);
    assert.deepEqual(stateAfterProfile.activePersona.skills, updatedSkills);

    // 2. createPost
    const postContent = 'Verification post for Milestone 1 roundtrip';
    store.createPost({
      content: postContent,
      type: 'GENERAL',
      mediaUrls: ['data:image/webp;base64,mockImagePayload12345'],
    });

    const stateAfterPost = useOrganiceStore.getState();
    const createdPost = stateAfterPost.posts.find((p) => p.content === postContent);
    assert.ok(createdPost, 'Created post must exist in state');
    assert.equal(createdPost.type, 'GENERAL');
    assert.equal(createdPost.likes, 0);

    // 3. invitePromoter
    store.invitePromoter('evt-hackathon-2026', {
      promoterName: 'Empirical Tech Media',
      promoterType: 'MEDIA_PARTNER',
      promoterLogo: 'https://images.unsplash.com/mock-logo.jpg',
      tier: 'Diamond Media Partner',
      contactEmail: 'contact@empiricalmedia.com',
    });

    const stateAfterInvite = useOrganiceStore.getState();
    const invitedPromoter = stateAfterInvite.promoterInvitations.find(
      (inv) => inv.promoterName === 'Empirical Tech Media'
    );
    assert.ok(invitedPromoter, 'Invited promoter must exist in store');
    assert.equal(invitedPromoter.status, 'UNCONFIRMED');

    // Also verify event has the invitation
    const targetEvent = stateAfterInvite.events.find((e) => e.id === 'evt-hackathon-2026');
    assert.ok(
      targetEvent.promoterInvitations.some((inv) => inv.id === invitedPromoter.id),
      'Event must contain promoter invitation'
    );

    // 4. respondPromoterInvitation
    store.respondPromoterInvitation(invitedPromoter.id, 'CONFIRMED');

    const stateAfterConfirm = useOrganiceStore.getState();
    const confirmedPromoter = stateAfterConfirm.promoterInvitations.find(
      (inv) => inv.id === invitedPromoter.id
    );
    assert.equal(confirmedPromoter.status, 'CONFIRMED');
    assert.ok(confirmedPromoter.respondedAt, 'Must set respondedAt timestamp');

    // Check localStorage serialization
    const rawStorage = mockStorage.getItem('organice-storage-v1');
    assert.ok(rawStorage, 'localStorage must contain organice-storage-v1');
    const parsed = JSON.parse(rawStorage);
    assert.ok(parsed.state, 'Serialized storage must have state wrapper');
    assert.equal(parsed.state.activePersona.bio, updatedBio);
    assert.ok(parsed.state.posts.some((p) => p.content === postContent));
    assert.ok(
      parsed.state.promoterInvitations.some(
        (inv) => inv.id === invitedPromoter.id && inv.status === 'CONFIRMED'
      )
    );
  });

  test('Simulated browser restart: reloading from localStorage preserves 100% data fidelity', () => {
    // Stage initial persisted data directly in localStorage
    const savedState = {
      state: {
        activePersona: {
          id: 'persona-sarah',
          name: 'Sarah Chen Rehydrated',
          role: 'GENERAL_USER',
          bio: 'Persisted across simulated browser restart',
          skills: ['Offline Persistence', 'Hydration Safety'],
          academicYear: '2026',
        },
        personas: [
          {
            id: 'persona-sarah',
            name: 'Sarah Chen Rehydrated',
            role: 'GENERAL_USER',
            bio: 'Persisted across simulated browser restart',
            skills: ['Offline Persistence', 'Hydration Safety'],
            academicYear: '2026',
          },
        ],
        organizations: [],
        events: [
          {
            id: 'evt-test-restart',
            title: 'Restart Survival Event',
            registeredCount: 3,
            registeredUserIds: ['u1', 'u2', 'u3'],
            tags: ['offline', 'resilient'],
            promoterInvitations: [
              {
                id: 'inv-persisted-99',
                eventId: 'evt-test-restart',
                promoterName: 'Persisted Partner Co',
                promoterType: 'SPONSOR',
                status: 'CONFIRMED',
                respondedAt: '2026-10-23T12:00:00Z',
              },
            ],
          },
        ],
        campaigns: [],
        donations: [],
        financialRecords: [],
        verificationApplications: [],
        posts: [
          {
            id: 'post-persisted-1',
            content: 'This post survived browser restart',
            authorName: 'Sarah Chen Rehydrated',
            authorId: 'persona-sarah',
            type: 'ANNOUNCEMENT',
            likes: 42,
            isLiked: true,
            reactions: { LIKE: 42 },
            commentsCount: 1,
            comments: [
              {
                id: 'c-101',
                postId: 'post-persisted-1',
                authorName: 'Alex Rivera',
                content: 'Confirmed persisted!',
              },
            ],
          },
        ],
        reviews: [],
        journals: [
          {
            id: 'jnl-persisted-1',
            eventId: 'evt-test-restart',
            title: 'Persisted Journal Record',
            summary: 'Summary survived reload',
            content: 'Full retrospective content survived reload',
            status: 'PUBLISHED',
          },
        ],
        promoterInvitations: [
          {
            id: 'inv-persisted-99',
            eventId: 'evt-test-restart',
            promoterName: 'Persisted Partner Co',
            promoterType: 'SPONSOR',
            status: 'CONFIRMED',
            respondedAt: '2026-10-23T12:00:00Z',
          },
        ],
        customTags: ['offline-first', 'roundtrip-verified'],
        bookmarkedPostIds: ['post-persisted-1'],
      },
      version: 1,
    };

    mockStorage.setItem('organice-storage-v1', JSON.stringify(savedState));

    // Force complete store re-initialization (simulating cold browser start)
    delete require.cache[STORE_PATH];
    const freshStoreModule = jiti(STORE_PATH);
    const freshStore = freshStoreModule.useOrganiceStore.getState();

    // Verify 100% data fidelity on rehydrated slices
    assert.equal(freshStore.activePersona.name, 'Sarah Chen Rehydrated');
    assert.equal(freshStore.activePersona.bio, 'Persisted across simulated browser restart');
    assert.deepEqual(freshStore.activePersona.skills, ['Offline Persistence', 'Hydration Safety']);

    // Posts fidelity
    const rehydratedPost = freshStore.posts.find((p) => p.id === 'post-persisted-1');
    assert.ok(rehydratedPost, 'Post must be rehydrated');
    assert.equal(rehydratedPost.content, 'This post survived browser restart');
    assert.equal(rehydratedPost.likes, 42);
    assert.equal(rehydratedPost.isLiked, true);
    assert.equal(rehydratedPost.comments.length, 1);
    assert.equal(rehydratedPost.comments[0].content, 'Confirmed persisted!');

    // Bookmarks fidelity
    assert.ok(
      freshStore.bookmarkedPostIds.includes('post-persisted-1'),
      'Bookmark list must retain saved post ID'
    );

    // Journals fidelity
    const rehydratedJournal = freshStore.journals.find((j) => j.id === 'jnl-persisted-1');
    assert.ok(rehydratedJournal, 'Journal must be rehydrated');
    assert.equal(rehydratedJournal.title, 'Persisted Journal Record');

    // Promoter invitations fidelity
    const rehydratedInvite = freshStore.promoterInvitations.find(
      (inv) => inv.id === 'inv-persisted-99'
    );
    assert.ok(rehydratedInvite, 'Promoter invitation must be rehydrated');
    assert.equal(rehydratedInvite.status, 'CONFIRMED');

    // Custom tags fidelity
    assert.ok(
      freshStore.customTags.includes('offline-first') &&
      freshStore.customTags.includes('roundtrip-verified'),
      'Custom tags must be rehydrated'
    );
  });
});

describe('Empirical Test Suite 2: Route Isolation Logic & Layout Segregation', () => {
  // Pure evaluation function matching ScopedPersonaSwitcher logic in src/app/layout.tsx
  function shouldRenderPersonaSwitcher(pathname, searchParams = {}) {
    const isDemoRoute = pathname === '/launch' || pathname === '/preview';
    const isDemoQuery = searchParams.get
      ? searchParams.get('demo') === 'true'
      : searchParams.demo === 'true';

    return Boolean(isDemoRoute || isDemoQuery);
  }

  test('Core production routes exclude demo switcher by default', () => {
    const productionRoutes = [
      '/feed',
      '/events',
      '/events/evt-hackathon-2026',
      '/organizations',
      '/org/tech-innovators',
      '/profile',
      '/profile/persona-sarah',
      '/verification',
      '/search',
      '/settings',
    ];

    for (const route of productionRoutes) {
      assert.equal(
        shouldRenderPersonaSwitcher(route, new URLSearchParams()),
        false,
        `Route ${route} must NOT render PersonaSwitcher by default`
      );
    }
  });

  test('Demo switcher is rendered when ?demo=true query param is explicitly supplied', () => {
    const productionRoutes = ['/feed', '/events', '/profile', '/organizations'];

    for (const route of productionRoutes) {
      const searchParams = new URLSearchParams('demo=true');
      assert.equal(
        shouldRenderPersonaSwitcher(route, searchParams),
        true,
        `Route ${route}?demo=true MUST render PersonaSwitcher`
      );
    }
  });

  test('Arbitrary or negative query params do NOT enable demo switcher on production routes', () => {
    const invalidQueries = [
      new URLSearchParams('demo=false'),
      new URLSearchParams('demo=1'),
      new URLSearchParams('demo=preview'),
      new URLSearchParams('test=true'),
    ];

    for (const query of invalidQueries) {
      assert.equal(
        shouldRenderPersonaSwitcher('/feed', query),
        false,
        `Query ${query.toString()} must not enable demo switcher on /feed`
      );
    }
  });

  test('/launch and /preview routes always render PersonaSwitcher regardless of query', () => {
    assert.equal(
      shouldRenderPersonaSwitcher('/launch', new URLSearchParams()),
      true,
      '/launch must always render PersonaSwitcher'
    );
    assert.equal(
      shouldRenderPersonaSwitcher('/preview', new URLSearchParams()),
      true,
      '/preview must always render PersonaSwitcher'
    );
    assert.equal(
      shouldRenderPersonaSwitcher('/launch', new URLSearchParams('demo=false')),
      true,
      '/launch must render PersonaSwitcher even if demo=false'
    );
  });

  test('Sidebar.tsx completely isolates /launch from primary and secondary public navigation', () => {
    const sidebarContent = readFileSync(
      join(process.cwd(), 'src', 'components', 'layout', 'Sidebar.tsx'),
      'utf8'
    );

    // Primary nav check
    const primaryNavMatch = sidebarContent.match(/const primaryNav = \[([\s\S]*?)\];/);
    assert.ok(primaryNavMatch, 'primaryNav must be defined');
    assert.ok(!primaryNavMatch[1].includes("'/launch'"), 'primaryNav must not contain /launch');

    // Secondary nav check
    const secondaryNavMatch = sidebarContent.match(/const secondaryNav = \[([\s\S]*?)\];/);
    assert.ok(secondaryNavMatch, 'secondaryNav must be defined');
    assert.ok(!secondaryNavMatch[1].includes("'/launch'"), 'secondaryNav must not contain /launch');

    // Studio & Demo Tools isolated section check
    assert.ok(
      sidebarContent.includes('Studio & Demo Tools'),
      'Sidebar must have Studio & Demo Tools header'
    );
    assert.ok(
      sidebarContent.includes('Insta Launch Studio'),
      'Sidebar must contain Insta Launch Studio in demo section'
    );
  });
});

describe('Empirical Test Suite 3: All 12 Actions State Coherence & Contracts', () => {
  let mockStorage;
  let useOrganiceStore;

  beforeEach(() => {
    mockStorage = createMockLocalStorage();
    global.window = { localStorage: mockStorage };

    delete require.cache[STORE_PATH];
    const storeModule = jiti(STORE_PATH);
    useOrganiceStore = storeModule.useOrganiceStore;
  });

  // Action 1: updateProfile
  test('Action 1: updateProfile correctly mutates persona and activePersona', () => {
    const store = useOrganiceStore.getState();
    const targetId = store.activePersona.id;

    store.updateProfile(targetId, {
      name: 'Dr. Sarah Chen',
      institutionAffiliation: 'MIT Indonesia',
      isInstitutionVerified: true,
      socialLinks: { github: 'https://github.com/drsarah', linkedin: 'https://linkedin.com/in/drsarah' },
    });

    const updated = useOrganiceStore.getState();
    assert.equal(updated.activePersona.name, 'Dr. Sarah Chen');
    assert.equal(updated.activePersona.institutionAffiliation, 'MIT Indonesia');
    assert.equal(updated.activePersona.isInstitutionVerified, true);
    assert.equal(updated.activePersona.socialLinks.github, 'https://github.com/drsarah');
  });

  // Action 2: createEvent
  test('Action 2: createEvent initializes defaults and prepends event', () => {
    const store = useOrganiceStore.getState();
    const eventCountBefore = store.events.length;

    const eventId = store.createEvent({
      title: 'Empirical AI Summit 2026',
      description: 'Stress testing event creation',
      date: '2026-11-20',
      time: '09:00 - 17:00',
      location: 'Auditorium Hall 1',
      category: 'Technology',
      organizationId: 'org-tech-innovators',
      organizationName: 'Tech Innovators Collective',
      maxParticipants: 200,
      format: 'IN_PERSON',
      fee: 'FREE',
      tags: ['ai', 'summit'],
    });

    const updated = useOrganiceStore.getState();
    assert.ok(eventId.startsWith('evt-'), 'Event ID must start with evt-');
    assert.equal(updated.events.length, eventCountBefore + 1);
    const created = updated.events[0];
    assert.equal(created.id, eventId);
    assert.equal(created.registeredCount, 0);
    assert.deepEqual(created.registeredUserIds, []);
    assert.deepEqual(created.tags, ['ai', 'summit']);
  });

  // Action 3: createJournal
  test('Action 3: createJournal creates journal and attaches journalId to parent event', () => {
    const store = useOrganiceStore.getState();
    const parentEventId = 'evt-hackathon-2026';

    const journalId = store.createJournal({
      eventId: parentEventId,
      organizationId: 'org-tech-innovators',
      title: 'Robotics Summit Retrospective',
      summary: 'Retrospective metrics and achievements',
      content: 'Detailed retrospective body',
      status: 'PUBLISHED',
      author: {
        id: 'user-sarah',
        name: 'Sarah Chen',
        avatar: 'https://images.unsplash.com/sarah.jpg',
        role: 'Tech Lead',
      },
    });

    const updated = useOrganiceStore.getState();
    assert.ok(journalId.startsWith('jnl-'), 'Journal ID must start with jnl-');
    const createdJournal = updated.journals.find((j) => j.id === journalId);
    assert.ok(createdJournal, 'Journal must be added to store');
    assert.equal(createdJournal.status, 'PUBLISHED');

    // Verify bidirectional link in events slice
    const parentEvent = updated.events.find((e) => e.id === parentEventId);
    assert.equal(parentEvent.journalId, journalId, 'Parent event must be updated with journalId');
  });

  // Action 4: updateJournal
  test('Action 4: updateJournal modifies specified fields and timestamps', () => {
    const store = useOrganiceStore.getState();
    const existingJournal = store.journals[0];

    store.updateJournal(existingJournal.id, {
      summary: 'Updated summary by empirical challenger',
      status: 'ARCHIVED',
    });

    const updated = useOrganiceStore.getState();
    const modified = updated.journals.find((j) => j.id === existingJournal.id);
    assert.equal(modified.summary, 'Updated summary by empirical challenger');
    assert.equal(modified.status, 'ARCHIVED');
    assert.ok(modified.updatedAt, 'Must set updatedAt');
  });

  // Action 5: editPost
  test('Action 5: editPost modifies content, mediaUrls, and sets updatedAt', () => {
    const store = useOrganiceStore.getState();
    const targetPost = store.posts[0];

    const newContent = 'Revised post content after adversarial inspection';
    const newMedia = ['https://images.unsplash.com/photo-revised.jpg'];
    store.editPost(targetPost.id, newContent, newMedia);

    const updated = useOrganiceStore.getState();
    const modified = updated.posts.find((p) => p.id === targetPost.id);
    assert.equal(modified.content, newContent);
    assert.deepEqual(modified.mediaUrls, newMedia);
    assert.ok(modified.updatedAt, 'Must set updatedAt');
  });

  // Action 6: deletePost
  test('Action 6: deletePost removes post and purges dangling bookmarks', () => {
    const store = useOrganiceStore.getState();
    const targetPost = store.posts[0];

    // Bookmark it first
    store.bookmarkPost(targetPost.id);
    assert.ok(useOrganiceStore.getState().bookmarkedPostIds.includes(targetPost.id));

    // Now delete it
    store.deletePost(targetPost.id);

    const updated = useOrganiceStore.getState();
    assert.ok(!updated.posts.some((p) => p.id === targetPost.id), 'Post must be removed');
    assert.ok(
      !updated.bookmarkedPostIds.includes(targetPost.id),
      'Post ID must be purged from bookmarks'
    );
  });

  // Action 7: reactToPost
  test('Action 7: reactToPost executes state machine transitions accurately', () => {
    const store = useOrganiceStore.getState();
    const targetPost = store.posts[0];
    const initialLikes = targetPost.likes;

    // 1. Toggle ON 'LIKE'
    store.reactToPost(targetPost.id, 'LIKE');
    let state = useOrganiceStore.getState();
    let post = state.posts.find((p) => p.id === targetPost.id);
    assert.equal(post.userReaction, 'LIKE');
    assert.equal(post.isLiked, true);
    assert.equal(post.likes, initialLikes + 1);
    assert.equal(post.reactions.LIKE, 1);

    // 2. Switch to 'INSIGHTFUL' (should transfer reaction without double-counting likes)
    store.reactToPost(targetPost.id, 'INSIGHTFUL');
    state = useOrganiceStore.getState();
    post = state.posts.find((p) => p.id === targetPost.id);
    assert.equal(post.userReaction, 'INSIGHTFUL');
    assert.equal(post.isLiked, true);
    assert.equal(post.likes, initialLikes + 1);
    assert.equal(post.reactions.LIKE, 0);
    assert.equal(post.reactions.INSIGHTFUL, 1);

    // 3. Toggle OFF 'INSIGHTFUL'
    store.reactToPost(targetPost.id, 'INSIGHTFUL');
    state = useOrganiceStore.getState();
    post = state.posts.find((p) => p.id === targetPost.id);
    assert.equal(post.userReaction, undefined);
    assert.equal(post.isLiked, false);
    assert.equal(post.likes, initialLikes);
    assert.equal(post.reactions.INSIGHTFUL, 0);
  });

  // Action 8: addComment
  test('Action 8: addComment supports string content, custom author, and nested parentId', () => {
    const store = useOrganiceStore.getState();
    const targetPost = store.posts[0];
    const initialCommentCount = (targetPost.comments || []).length;

    // Standard comment
    store.addComment(targetPost.id, 'Great initiative!');
    let state = useOrganiceStore.getState();
    let post = state.posts.find((p) => p.id === targetPost.id);
    assert.equal(post.comments.length, initialCommentCount + 1);
    const addedComment = post.comments[post.comments.length - 1];
    const parentCommentId = addedComment.id;
    assert.equal(addedComment.content, 'Great initiative!');

    // Nested reply with explicit author
    store.addComment(
      targetPost.id,
      'Thanks! Looking forward to seeing you there.',
      { id: 'user-organizer', name: 'Lead Organizer', avatar: 'https://avatar.url' },
      parentCommentId
    );

    state = useOrganiceStore.getState();
    post = state.posts.find((p) => p.id === targetPost.id);
    assert.equal(post.comments.length, initialCommentCount + 2);
    const replyComment = post.comments[post.comments.length - 1];
    assert.equal(replyComment.parentId, parentCommentId);
    assert.equal(replyComment.authorName, 'Lead Organizer');
  });

  // Action 9: bookmarkPost
  test('Action 9: bookmarkPost toggles bookmark state cleanly', () => {
    const store = useOrganiceStore.getState();
    const targetPost = store.posts[0];

    // Bookmark
    store.bookmarkPost(targetPost.id);
    let state = useOrganiceStore.getState();
    assert.ok(state.bookmarkedPostIds.includes(targetPost.id));
    assert.equal(state.posts.find((p) => p.id === targetPost.id).isBookmarked, true);

    // Unbookmark
    store.bookmarkPost(targetPost.id);
    state = useOrganiceStore.getState();
    assert.ok(!state.bookmarkedPostIds.includes(targetPost.id));
    assert.equal(state.posts.find((p) => p.id === targetPost.id).isBookmarked, false);
  });

  // Action 10: invitePromoter
  test('Action 10: invitePromoter adds invitation to store and event', () => {
    const store = useOrganiceStore.getState();
    const eventId = 'evt-hackathon-2026';

    store.invitePromoter(eventId, {
      promoterName: 'IndoMedia Group',
      promoterType: 'MEDIA_PARTNER',
      tier: 'Gold',
      contactEmail: 'partner@indomedia.id',
    });

    const state = useOrganiceStore.getState();
    const invite = state.promoterInvitations.find((i) => i.promoterName === 'IndoMedia Group');
    assert.ok(invite, 'Invitation must be in promoterInvitations');
    assert.equal(invite.eventId, eventId);
    assert.equal(invite.status, 'UNCONFIRMED');

    const event = state.events.find((e) => e.id === eventId);
    assert.ok(event.promoterInvitations.some((i) => i.id === invite.id));
  });

  // Action 11: respondPromoterInvitation
  test('Action 11: respondPromoterInvitation transitions status to CONFIRMED or REJECTED', () => {
    const store = useOrganiceStore.getState();
    const invite = store.promoterInvitations.find((i) => i.status === 'UNCONFIRMED');
    assert.ok(invite, 'Must have unconfirmed invitation to test');

    // Confirm
    store.respondPromoterInvitation(invite.id, 'CONFIRMED');
    let state = useOrganiceStore.getState();
    let updatedInvite = state.promoterInvitations.find((i) => i.id === invite.id);
    assert.equal(updatedInvite.status, 'CONFIRMED');
    assert.ok(updatedInvite.respondedAt);

    // Reject another
    store.invitePromoter('evt-hackathon-2026', {
      promoterName: 'Declined Partner',
      promoterType: 'COMMUNITY_PARTNER',
    });
    state = useOrganiceStore.getState();
    const secondInvite = state.promoterInvitations.find(
      (i) => i.promoterName === 'Declined Partner'
    );

    store.respondPromoterInvitation(secondInvite.id, 'REJECTED');
    state = useOrganiceStore.getState();
    updatedInvite = state.promoterInvitations.find((i) => i.id === secondInvite.id);
    assert.equal(updatedInvite.status, 'REJECTED');
  });

  // Action 12: addCustomTag
  test('Action 12: addCustomTag normalizes case, removes hash, trims, and deduplicates', () => {
    const store = useOrganiceStore.getState();
    const countBefore = store.customTags.length;

    // Normal add
    store.addCustomTag('  #GreenEnergy  ');
    let state = useOrganiceStore.getState();
    assert.ok(state.customTags.includes('greenenergy'));
    assert.equal(state.customTags.length, countBefore + 1);

    // Duplicate add should no-op
    store.addCustomTag('GREENENERGY');
    state = useOrganiceStore.getState();
    assert.equal(state.customTags.length, countBefore + 1, 'Duplicate tag must not be added');

    // Empty or whitespace only should no-op
    store.addCustomTag('   ');
    store.addCustomTag('###');
    state = useOrganiceStore.getState();
    assert.equal(state.customTags.length, countBefore + 1, 'Empty tags must be ignored');
  });
});

describe('Empirical Test Suite 4: Adversarial Boundaries & Edge Cases', () => {
  let mockStorage;
  let useOrganiceStore;

  beforeEach(() => {
    mockStorage = createMockLocalStorage();
    global.window = { localStorage: mockStorage };

    delete require.cache[STORE_PATH];
    const storeModule = jiti(STORE_PATH);
    useOrganiceStore = storeModule.useOrganiceStore;
  });

  test('Invoking actions with non-existent IDs gracefully no-ops without throwing', () => {
    const store = useOrganiceStore.getState();

    assert.doesNotThrow(() => {
      store.editPost('non-existent-post-id', 'Updated content');
    });

    assert.doesNotThrow(() => {
      store.deletePost('non-existent-post-id');
    });

    assert.doesNotThrow(() => {
      store.updateJournal('non-existent-journal-id', { title: 'Ghost journal' });
    });

    assert.doesNotThrow(() => {
      store.respondPromoterInvitation('non-existent-invitation-id', 'CONFIRMED');
    });

    assert.doesNotThrow(() => {
      store.reactToPost('non-existent-post-id', 'LIKE');
    });

    assert.doesNotThrow(() => {
      store.addComment('non-existent-post-id', 'Comment on ghost post');
    });
  });

  test('Reactions never allow likes counter to become negative even under corrupted initial state', () => {
    const store = useOrganiceStore.getState();

    // Create post with 0 likes
    store.createPost({ content: 'Zero likes post', type: 'GENERAL' });
    const post = useOrganiceStore.getState().posts[0];

    // Corrupt userReaction to 'LIKE' while likes is 0
    useOrganiceStore.setState((s) => ({
      posts: s.posts.map((p) =>
        p.id === post.id
          ? { ...p, likes: 0, userReaction: 'LIKE', reactions: { LIKE: 0 } }
          : p
      ),
    }));

    // Toggling off should not produce negative likes
    store.reactToPost(post.id, 'LIKE');
    const updatedPost = useOrganiceStore.getState().posts.find((p) => p.id === post.id);
    assert.equal(updatedPost.likes, 0, 'Likes must not drop below 0');
    assert.equal(updatedPost.reactions.LIKE, 0);
  });

  test('Hydration merge function handles corrupted/missing localStorage slices gracefully', () => {
    // Provide corrupted state missing new slices entirely
    const legacyStorage = {
      state: {
        activePersona: { id: 'persona-sarah', name: 'Legacy Sarah' },
        // journals, promoterInvitations, customTags, bookmarkedPostIds missing!
      },
      version: 1,
    };

    mockStorage.setItem('organice-storage-v1', JSON.stringify(legacyStorage));

    delete require.cache[STORE_PATH];
    const freshStoreModule = jiti(STORE_PATH);
    const freshStore = freshStoreModule.useOrganiceStore.getState();

    // Ensure fallback defaults prevent undefined errors
    assert.ok(Array.isArray(freshStore.journals), 'journals must be array');
    assert.ok(Array.isArray(freshStore.promoterInvitations), 'promoterInvitations must be array');
    assert.ok(Array.isArray(freshStore.customTags), 'customTags must be array');
    assert.ok(Array.isArray(freshStore.bookmarkedPostIds), 'bookmarkedPostIds must be array');
    assert.equal(freshStore._hasHydrated, true, '_hasHydrated must be true after onRehydrateStorage callback runs');
  });

  test('SSR Environment simulation: absence of window object does not crash getSafeLocalStorage', () => {
    // Completely unset window
    delete global.window;

    delete require.cache[STORE_PATH];
    let storeModule;
    assert.doesNotThrow(() => {
      storeModule = jiti(STORE_PATH);
    }, 'Must not throw ReferenceError when window is undefined');

    assert.ok(storeModule.useOrganiceStore, 'Store must initialize in Node SSR context');
  });
});
