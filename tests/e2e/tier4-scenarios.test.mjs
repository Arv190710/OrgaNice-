import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlatformClient,
  simulateClientImageUpload,
  normalizeTag,
  PRIVACY_LEVELS
} from './test-harness.mjs';

describe('Tier 4: Real-World Application Scenarios (End-to-End User Journeys)', () => {
  test('Scenario 4.1: Student Onboarding, Profile Customization, Privacy Setup, Search Discovery to Event Registration', () => {
    const client = createPlatformClient();

    // 1. Sarah Chen updates her profile
    const avatarUpload = simulateClientImageUpload('sarah-profile.jpg', 3 * 1024 * 1024, { width: 2000, height: 2000 }, 1200, 0.82);
    client.updateProfile('persona-sarah', {
      avatar: avatarUpload.dataUrl,
      bio: 'Junior CS student passionate about distributed systems, autonomous robotics, and Next.js.',
      academicYear: '2024',
      skills: ['TypeScript', 'Rust', 'ROS', 'Next.js'],
      eventPreferences: ['Technology', 'Academic', 'Competitions']
    });

    // 2. Sarah configures privacy: email PRIVATE, socialLinks CONNECTIONS_ONLY, skills PUBLIC
    client.updateProfile('persona-sarah', {
      fieldPrivacy: {
        email: PRIVACY_LEVELS.PRIVATE,
        socialLinks: PRIVACY_LEVELS.CONNECTIONS_ONLY,
        skills: PRIVACY_LEVELS.PUBLIC
      }
    });

    // Verify privacy projection for strangers
    const strangerView = client.viewProfile('persona-sarah', 'persona-stranger');
    assert.equal(strangerView.email, undefined);
    assert.equal(strangerView.socialLinks, undefined);
    assert.ok(strangerView.skills.includes('Rust'));

    // 3. Sarah searches for free technology events using global search & faceted filters
    const searchResults = client.searchPage({
      query: 'Hackathon',
      categoryTab: 'Events',
      feeFilter: 'FREE',
      formatFilter: 'IN_PERSON'
    });
    assert.ok(searchResults.length > 0);
    const targetEvent = searchResults[0];

    // 4. Sarah inspects Event Trust Panel
    const trustPanel = client.getEventTrustPanel(targetEvent.id);
    assert.equal(trustPanel.isOrganizerVerified, true);
    assert.ok(trustPanel.trustScore >= 80);

    // 5. Sarah registers for the sports championship (not yet registered)
    const sportsEvent = client.events.find(e => e.id === 'event-sports-carnival');
    const initialCount = sportsEvent.registeredCount;
    const regResult = client.executeUIAction('REGISTER_EVENT', {
      eventId: 'event-sports-carnival',
      personaId: 'persona-sarah'
    });
    assert.equal(regResult.success, true);
    assert.equal(sportsEvent.registeredCount, initialCount + 1);
    assert.ok(sportsEvent.registeredUserIds.includes('persona-sarah'));

    // 6. Complete persistence reload cycle
    const reloaded = client.simulatePageReload();
    const reloadedSarah = reloaded.personas.find(p => p.id === 'persona-sarah');
    assert.ok(reloadedSarah.avatar.startsWith('data:image/jpeg;base64,'));
    assert.ok(reloadedSarah.skills.includes('ROS'));

    const reloadedSports = reloaded.events.find(e => e.id === 'event-sports-carnival');
    assert.ok(reloadedSports.registeredUserIds.includes('persona-sarah'));
  });

  test('Scenario 4.2: Student Tech Club Annual Hackathon Full Lifecycle (Publish -> Promoters -> Retrospective Journal -> AI Recap)', () => {
    const client = createPlatformClient();

    // 1. Alex Rivera logs in as ORG_OWNER of Tech Innovators Collective
    client.activePersona = client.personas.find(p => p.id === 'persona-alex');

    // 2. Publish new event
    const newEvent = {
      id: 'event-robotics-summit-2026',
      title: 'Autonomous Robotics & Vision Summit 2026',
      slug: 'autonomous-robotics-vision-summit-2026',
      posterUrl: 'https://images.unsplash.com/poster-robotics.jpg',
      organizerId: 'org-tech-innovators',
      organizerName: 'Tech Innovators Collective',
      organizerLogo: 'https://images.unsplash.com/photo-tech-logo.jpg',
      isOrganizerVerified: true,
      category: 'Technology',
      subCategory: 'Robotics',
      description: 'Annual gathering of autonomous systems researchers and engineering teams.',
      date: '2026-12-10',
      time: '10:00 WIB',
      location: 'Robotics Lab 3',
      isOnline: false,
      registrationDeadline: '2026-12-01',
      fee: 0,
      maxParticipants: 100,
      registeredCount: 0,
      registeredUserIds: [],
      tags: ['robotics', 'vision', 'autonomous'],
      journalId: null,
      promoterInvitations: []
    };
    client.events.push(newEvent);

    // 3. Organizer invites partner: Campus Media Pulse as MEDIA_PARTNER
    const invitation = client.invitePromoter({
      eventId: 'event-robotics-summit-2026',
      organizerId: 'org-tech-innovators',
      partnerOrgId: 'org-media-pulse',
      promoterType: 'MEDIA_PARTNER',
      contactEmail: 'pulse@media.ac.id',
      notes: 'Live coverage and developer podcast'
    });
    assert.equal(invitation.status, 'UNCONFIRMED');

    // 4. Partner confirms invitation
    client.respondPromoterInvitation(
      'event-robotics-summit-2026',
      invitation.id,
      'org-media-pulse',
      'CONFIRMED'
    );

    // 5. Check Event Trust Panel
    const trust = client.getEventTrustPanel('event-robotics-summit-2026');
    assert.equal(trust.confirmedPartnersCount, 1);
    assert.equal(trust.isOrganizerVerified, true);
    assert.ok(trust.trustScore >= 85);

    // 6. Alex publishes announcement post on /feed with organization letterhead
    const post = client.createPost({
      authorId: 'persona-alex',
      asOrg: true,
      content: 'Official Announcement: Autonomous Robotics Summit 2026 is scheduled for Dec 10! Sponsored by Media Pulse.',
      type: 'ANNOUNCEMENT',
      eventId: 'event-robotics-summit-2026'
    });
    assert.equal(post.authorName, 'Tech Innovators Collective');
    assert.equal(post.isOrgLetterhead, true);

    // 7. Post-event: Alex drafts and publishes retrospective journal
    const journal = client.createJournal({
      eventId: 'event-robotics-summit-2026',
      authorId: 'persona-alex',
      title: 'Robotics Summit 2026 Retrospective: 12 Autonomous Drones Flown',
      summary: 'Remarkable showcase of autonomous SLAM navigation and obstacle avoidance.',
      galleryUrls: ['https://images.unsplash.com/drone-1.jpg'],
      milestones: [
        { step: 1, title: 'Opening Demonstration' },
        { step: 2, title: 'Live Obstacle Course Challenge' }
      ],
      metrics: { liveDemos: 12, attendees: 95, sponsorsContributing: 3 },
      sponsors: ['Campus Media Pulse', 'Nusantara Robotics Lab'],
      lessonsLearned: 'Lighting calibration is critical for visual-inertial odometry.',
      status: 'PUBLISHED'
    });

    assert.equal(newEvent.journalId, journal.id);

    // 8. Generate AI recap
    const aiRecap = client.generateAIRecap(journal.id);
    assert.ok(aiRecap.executiveSummary.includes('Autonomous Robotics & Vision Summit 2026'));
    assert.ok(aiRecap.executiveSummary.includes('liveDemos: 12'));
    assert.ok(aiRecap.keyTakeaways.includes('Lighting calibration'));

    // 9. Full persistence reload check
    const reloaded = client.simulatePageReload();
    const reloadedEvent = reloaded.events.find(e => e.id === 'event-robotics-summit-2026');
    assert.equal(reloadedEvent.journalId, journal.id);
    const reloadedJournal = reloaded.journals.find(j => j.id === journal.id);
    assert.equal(reloadedJournal.status, 'PUBLISHED');
  });

  test('Scenario 4.3: Discovery, Tag Hub Navigation & Social Engagement Pipeline', () => {
    const client = createPlatformClient();

    // 1. Normalize and register tag
    const { tag } = client.addCustomTag('org-tech-innovators', 'Cloud Computing');
    assert.equal(tag, 'cloud-computing');

    // 2. Add an event and a post with the tag
    client.events.push({
      id: 'event-cloud-summit',
      title: 'Global Cloud Architecture Forum',
      category: 'Technology',
      fee: 0,
      isOnline: true,
      tags: [tag]
    });

    client.createPost({
      authorId: 'persona-sarah',
      content: 'Excited for the #cloud-computing forum this weekend!',
      type: 'GENERAL'
    });

    // 3. User visits topic hub /tags/cloud-computing
    const hub = client.getTagHub('cloud-computing');
    assert.ok(hub.events.some(e => e.id === 'event-cloud-summit'));
    assert.ok(hub.posts.some(p => p.content.includes('#cloud-computing')));

    // 4. User engages on post: reacts, comments, bookmarks, shares
    const targetPost = hub.posts[0];
    client.reactToPost(targetPost.id, 'persona-alex', '👍');
    client.addComment(targetPost.id, 'persona-alex', 'See you there!');
    const bm = client.bookmarkPost(targetPost.id, 'persona-alex');
    assert.equal(bm.bookmarked, true);
    const sh = client.sharePost(targetPost.id, 'persona-alex');
    assert.equal(sh.shared, true);

    assert.equal(targetPost.likes, 1);
    assert.equal(targetPost.commentsCount, 1);
    assert.equal(targetPost.sharesCount, 1);
  });

  test('Scenario 4.4: Campus Club Verification, Official Representation & Compliance Review', () => {
    const client = createPlatformClient();

    // 1. Submit verification application for unverified club
    client.organizations.push({
      id: 'org-cyber-defense',
      name: 'Cyber Defense Student Guild',
      slug: 'cyber-defense',
      category: 'Technology',
      verifiedStatus: 'NOT_VERIFIED',
      verificationBadgeLabel: 'Unverified Student Club',
      ownerPersonaId: 'persona-sarah'
    });

    const submitRes = client.executeUIAction('SUBMIT_VERIFICATION', {
      organizationId: 'org-cyber-defense'
    });
    assert.equal(submitRes.status, 'PENDING');

    const club = client.organizations.find(o => o.id === 'org-cyber-defense');
    assert.equal(club.verifiedStatus, 'PENDING');

    // 2. Platform Admin reviews and grants verification
    client.activePersona = client.personas.find(p => p.id === 'persona-marcus');
    club.verifiedStatus = 'VERIFIED';
    club.verificationBadgeLabel = 'Verified Institutional Club';
    club.verifiedAt = '2026-10-23';

    // 3. Club owner can now publish official post with verified badge
    const verifiedPost = client.createPost({
      authorId: 'persona-sarah',
      asOrg: false,
      content: 'Our club is now officially verified by the University Administration!'
    });
    assert.ok(verifiedPost.id);

    // 4. Reload verification
    const reloaded = client.simulatePageReload();
    const reloadedClub = reloaded.organizations.find(o => o.id === 'org-cyber-defense');
    assert.equal(reloadedClub.verifiedStatus, 'VERIFIED');
    assert.equal(reloadedClub.verificationBadgeLabel, 'Verified Institutional Club');
  });

  test('Scenario 4.5: Offline Resilience, Client-Side Media Quota Safety & Safe State Recovery', () => {
    const client = createPlatformClient();

    // 1. User uploads high-res 4K image (3840x2160, 8MB)
    const upload = simulateClientImageUpload(
      'large-banner.jpg',
      8 * 1024 * 1024,
      { width: 3840, height: 2160 },
      1200,
      0.82
    );
    assert.equal(upload.targetDimensions.width, 1200);
    assert.equal(upload.targetDimensions.height, 675);
    assert.ok(upload.compressedSizeBytes < 1024 * 1024);

    // 2. Attach to post and save to storage
    client.createPost({
      authorId: 'persona-sarah',
      content: 'Offline post with compressed 4K banner media',
      mediaUrls: [upload.dataUrl]
    });

    client.saveToStorage();

    // 3. Check storage quota safety (< 2MB used out of 5MB quota)
    const usedBytes = client.storage.getUsageBytes();
    assert.ok(usedBytes < 2 * 1024 * 1024);

    // 4. Safe recovery after reload
    const reloaded = client.simulatePageReload();
    assert.equal(reloaded.posts[0].mediaUrls[0], upload.dataUrl);
  });

  test('Scenario 4.6: Multi-Party Promoter Partnership Negotiation (Accept, Decline, Unconfirmed Partition)', () => {
    const client = createPlatformClient();

    // Setup event
    const event = client.events.find(e => e.id === 'event-sports-carnival');

    // Register 2 partner organizations
    client.organizations.push({
      id: 'org-sports-gear',
      name: 'Campus Sports Gear',
      category: 'Sports',
      verifiedStatus: 'VERIFIED'
    });
    client.organizations.push({
      id: 'org-energy-drink',
      name: 'Revive Energy Drink',
      category: 'Sports',
      verifiedStatus: 'NOT_VERIFIED'
    });

    // 1. Organizer invites 3 partners
    const inv1 = client.invitePromoter({
      eventId: event.id,
      organizerId: 'org-tech-innovators',
      partnerOrgId: 'org-media-pulse',
      promoterType: 'MEDIA_PARTNER'
    });

    const inv2 = client.invitePromoter({
      eventId: event.id,
      organizerId: 'org-tech-innovators',
      partnerOrgId: 'org-sports-gear',
      promoterType: 'VENUE_PARTNER'
    });

    const inv3 = client.invitePromoter({
      eventId: event.id,
      organizerId: 'org-tech-innovators',
      partnerOrgId: 'org-energy-drink',
      promoterType: 'SPONSOR'
    });

    // 2. Partner 1 accepts (Media Pulse)
    client.respondPromoterInvitation(event.id, inv1.id, 'org-media-pulse', 'CONFIRMED');

    // 3. Partner 2 accepts (Sports Gear)
    client.respondPromoterInvitation(event.id, inv2.id, 'org-sports-gear', 'CONFIRMED');

    // 4. Partner 3 declines (Energy Drink)
    client.respondPromoterInvitation(event.id, inv3.id, 'org-energy-drink', 'REJECTED');

    // 5. Inspect Trust Panel
    const trust = client.getEventTrustPanel(event.id);
    assert.equal(trust.confirmedPartnersCount, 2);
    assert.equal(trust.unconfirmedPartnersCount, 0); // inv3 is rejected, not unconfirmed
    assert.ok(trust.confirmedPromoters.some(p => p.partnerOrgId === 'org-media-pulse'));
    assert.ok(trust.confirmedPromoters.some(p => p.partnerOrgId === 'org-sports-gear'));
    assert.ok(!trust.confirmedPromoters.some(p => p.partnerOrgId === 'org-energy-drink'));
  });
});
