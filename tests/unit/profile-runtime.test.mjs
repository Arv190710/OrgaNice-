import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';
const { profileDocumentSchema, profileDocumentFromRow, saveProfileSchema, isProfileHttpUrl } = loadTypescript('src/lib/profiles.ts');
const base = { fullName: 'Campus Builder', handle: '@Campus_Builder', headline: 'Coordinator', bio: '', institutionAffiliation: '', academicYear: '', avatarUrl: '', coverPhotoUrl: '', skills: [], eventPreferences: [], socialLinks: { github: '', linkedin: '', instagram: '', x: '', website: '' }, emailNotifications: true, isDiscoverable: true, fieldVisibility: { email: 'PRIVATE', institutionAffiliation: 'PUBLIC', academicYear: 'PUBLIC', skills: 'PUBLIC', socialLinks: 'PUBLIC', eventPreferences: 'PUBLIC', registeredEvents: 'CONNECTIONS_ONLY' } };

test('profile schema normalizes display handles and accepts all seven explicit visibility choices', () => {
  const document = profileDocumentSchema.parse(base);
  assert.equal(document.handle, 'campus_builder');
  assert.equal(Object.keys(document.fieldVisibility).length, 7);
  assert.equal(saveProfileSchema.safeParse({ document, expectedRevision: 1 }).success, true);
  assert.equal(saveProfileSchema.safeParse({ document, expectedRevision: 0 }).success, false);
});
test('profile payload cannot assign identity, role, verification or actor fields', () => {
  for (const key of ['id', 'role', 'email', 'isInstitutionVerified', 'userId']) assert.equal(profileDocumentSchema.safeParse({ ...base, [key]: 'forged' }).success, false, key);
});
test('profile schema rejects unsafe media, social credentials, malformed lists and missing privacy', () => {
  for (const value of ['data:image/png,abc', 'javascript:alert(1)', 'https://user:pass@example.test/a', 'https://example.test/has space']) {
    assert.equal(isProfileHttpUrl(value), false);
    assert.equal(profileDocumentSchema.safeParse({ ...base, avatarUrl: value }).success, false);
    assert.equal(profileDocumentSchema.safeParse({ ...base, socialLinks: { ...base.socialLinks, github: value } }).success, false);
  }
  assert.equal(isProfileHttpUrl('https://example.test/image.png'), true);
  for (const change of [{ skills: ['AI', 'ai'] }, { eventPreferences: [null] }, { skills: Array(21).fill('skill') }, { fieldVisibility: { email: 'PRIVATE' } }, { emailNotifications: 'true' }]) assert.equal(profileDocumentSchema.safeParse({ ...base, ...change }).success, false);
});
test('owner form projection normalizes legacy links and fills private-email defaults without granting privilege fields', () => {
  const document = profileDocumentFromRow({ full_name: 'Legacy Person', handle: 'legacy', role: 'PLATFORM_ADMIN', role_title: '', social_links: { github: 'legacy', linkedin: 'https://www.linkedin.com/in/legacy', x: '@legacy', website: 'javascript:alert(1)' }, field_visibility: {}, skills: null, event_preferences: null, is_discoverable: true, email_notifications: false });
  assert.equal(document.socialLinks.github, 'https://github.com/legacy');
  assert.equal(document.socialLinks.x, 'https://x.com/legacy');
  assert.equal(document.socialLinks.website, '');
  assert.equal(document.fieldVisibility.email, 'PRIVATE');
  assert.equal(document.emailNotifications, false);
  assert.equal(document.role, undefined);
});
