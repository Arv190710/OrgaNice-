import { beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const saved = new Map();
globalThis.localStorage = {
  getItem: (key) => saved.get(key) ?? null,
  setItem: (key, value) => saved.set(key, value),
  removeItem: (key) => saved.delete(key),
};
globalThis.window = { localStorage: globalThis.localStorage };
const { useOrganiceStore: store } = loadTypescript('src/lib/store.ts');
const { getConnection, areConnected, canViewProfileField, getDirectThreadKey, canManageOrganizationFinance } = loadTypescript('src/lib/relationships.ts');
const { buildNotifications, getUnreadMessageCount } = loadTypescript('src/lib/notifications.ts');
const { hasCampaignDeadlinePassed, validateDonationRequest } = loadTypescript('src/lib/donations.ts');
const { escapeCsvCell } = loadTypescript('src/lib/csv.ts');
const initial = store.getState();

beforeEach(() => {
  saved.clear();
  store.setState({ ...initial, connections: [], userFollows: [], follows: [], directMessages: {} }, true);
  store.getState().setActivePersona('user-sarah');
});

test('a connection request does not reveal connections-only fields before recipient acceptance', () => {
  store.getState().connectUser('user-david');
  const request = getConnection(store.getState().connections, 'user-sarah', 'user-david');
  assert.equal(request.status, 'PENDING');
  assert.equal(store.getState().isUserConnected('user-david'), false);
  const profile = { ...initial.personas.find((p) => p.id === 'user-david'), fieldVisibility: { skills: 'CONNECTIONS_ONLY' } };
  assert.equal(canViewProfileField(profile, 'skills', 'user-sarah', store.getState().connections), false);

  store.getState().respondConnection(request.id, 'CONNECTED');
  assert.equal(store.getState().isUserConnected('user-david'), false, 'sender cannot accept their own request');
  store.getState().setActivePersona('user-maya');
  store.getState().respondConnection(request.id, 'CONNECTED');
  assert.equal(areConnected(store.getState().connections, 'user-sarah', 'user-david'), false, 'third party cannot accept');
  store.getState().setActivePersona('user-david');
  store.getState().respondConnection(request.id, 'CONNECTED');
  assert.equal(store.getState().isUserConnected('user-sarah'), true);
  assert.equal(canViewProfileField(profile, 'skills', 'user-sarah', store.getState().connections), true);
});

test('requests deduplicate across directions, can be declined, retried and cancelled', () => {
  store.getState().connectUser('user-sarah');
  store.getState().connectUser('unknown-user');
  assert.equal(store.getState().connections.length, 0);
  store.getState().connectUser('user-david');
  const request = store.getState().connections[0];
  store.getState().connectUser('user-david');
  store.getState().setActivePersona('user-david');
  store.getState().connectUser('user-sarah');
  assert.equal(store.getState().connections.length, 1);
  store.getState().respondConnection(request.id, 'REJECTED');
  store.getState().respondConnection(request.id, 'CONNECTED');
  assert.equal(store.getState().connections[0].status, 'REJECTED');
  store.getState().setActivePersona('user-sarah');
  store.getState().connectUser('user-david');
  assert.equal(store.getState().connections.length, 1);
  assert.equal(store.getState().connections[0].status, 'PENDING');
  store.getState().disconnectUser('user-david');
  assert.equal(store.getState().connections.length, 0);
});

test('following is directional, independent of a connection and persists on reload', async () => {
  store.getState().followUser('user-david');
  store.getState().followUser('user-david');
  assert.equal(store.getState().userFollows.length, 1);
  assert.equal(store.getState().isUserConnected('user-david'), false);
  store.getState().setActivePersona('user-david');
  assert.equal(store.getState().isUserFollowed('user-sarah'), false);
  const snapshot = saved.get('organice-storage-v1');
  store.setState({ userFollows: [] });
  saved.set('organice-storage-v1', snapshot);
  await store.persist.rehydrate();
  store.getState().setActivePersona('user-sarah');
  assert.equal(store.getState().isUserFollowed('user-david'), true);
});

test('private fields stay private after connection and email defaults to private', () => {
  const profile = { ...initial.personas[0], fieldVisibility: { skills: 'PRIVATE' } };
  const connections = [{ userId: 'other', targetUserId: profile.id, status: 'CONNECTED' }];
  assert.equal(canViewProfileField(profile, 'skills', 'other', connections), false);
  assert.equal(canViewProfileField(profile, 'email', 'other', connections), false);
  assert.equal(canViewProfileField(profile, 'skills', profile.id, []), true);
});

test('messages have sender identities, share the participant thread, and never mix a third persona', async () => {
  store.getState().sendDirectMessage('user-david', '  Hello David  ');
  const key = getDirectThreadKey('user-sarah', 'user-david');
  assert.equal(store.getState().directMessages[key][0].text, 'Hello David');
  assert.equal(store.getState().directMessages[key][0].senderId, 'user-sarah');
  store.getState().setActivePersona('user-david');
  store.getState().sendDirectMessage('user-sarah', 'Hello Sarah');
  assert.equal(store.getState().directMessages[key].length, 2);
  store.getState().setActivePersona('user-maya');
  store.getState().sendDirectMessage('user-david', 'Different conversation');
  assert.equal(store.getState().directMessages[getDirectThreadKey('user-maya', 'user-david')].length, 1);
  assert.equal(store.getState().directMessages[key].length, 2);
  const snapshot = saved.get('organice-storage-v1');
  store.setState({ directMessages: {} });
  saved.set('organice-storage-v1', snapshot);
  await store.persist.rehydrate();
  assert.equal(store.getState().directMessages[key][1].senderId, 'user-david');
});

test('invalid message targets, empty and oversized messages do not mutate conversations', () => {
  for (const [target, message] of [['user-sarah', 'self'], ['missing', 'hello'], ['user-david', ' '], ['user-david', 'x'.repeat(4001)]]) {
    store.getState().sendDirectMessage(target, message);
  }
  assert.deepEqual(store.getState().directMessages, {});
});

test('legacy messages are retained without exposing them as another persona’s conversation', async () => {
  const legacy = { 'user-david': [{ text: 'Unattributed legacy text', sender: 'me', time: '10:25' }] };
  saved.set('organice-storage-v1', JSON.stringify({ state: { directMessages: legacy }, version: 1 }));
  await store.persist.rehydrate();
  assert.deepEqual(store.getState().directMessages, {});
  assert.deepEqual(store.getState().legacyDirectMessages, legacy);
});

test('notification reads are persisted per persona and inbox unread counts come from received messages', async () => {
  store.getState().sendDirectMessage('user-david', 'A real saved message');
  assert.equal(getUnreadMessageCount(store.getState()), 0);
  store.getState().setActivePersona('user-david');
  assert.equal(getUnreadMessageCount(store.getState()), 1);
  const notification = buildNotifications(store.getState()).find((item) => item.type === 'MESSAGE');
  assert.ok(notification);
  assert.match(notification.description, /1 received message/);
  store.getState().markNotificationsRead([notification.id]);
  store.getState().markNotificationsRead([notification.id]);
  assert.equal(store.getState().readNotificationIds['user-david'].length, 1);
  store.getState().markThreadRead('user-sarah');
  assert.equal(getUnreadMessageCount(store.getState()), 0);
  const snapshot = saved.get('organice-storage-v1');
  store.setState({ readNotificationIds: {}, messageReadAt: {} });
  saved.set('organice-storage-v1', snapshot);
  await store.persist.rehydrate();
  assert.equal(getUnreadMessageCount(store.getState()), 0);
  assert.deepEqual(store.getState().readNotificationIds['user-david'], [notification.id]);
  store.getState().setActivePersona('user-maya');
  assert.equal(buildNotifications(store.getState()).some((item) => item.type === 'MESSAGE'), false);
});

test('donation validation rejects coerced, fractional, negative, nonfinite and oversized amounts', () => {
  for (const amount of ['100000', true, -1, 0, 1.5, Infinity, NaN, 1_000_000_001]) {
    assert.throws(() => validateDonationRequest({ campaignId: 'campaign', amount, method: 'QRIS_MANUAL' }));
  }
});

test('a manual contribution stays pending, retains anonymous audit identity, and cannot be reviewed twice', () => {
  store.setState({ campaigns: initial.campaigns.map((campaign) => ({ ...campaign, deadline: '2099-12-31' })), donations: [], financialRecords: [] });
  const campaign = store.getState().campaigns.find((item) => item.organizationId === 'org-tech-innovators');
  const beforeAmount = campaign.currentAmount;
  const donation = store.getState().submitDonation({ campaignId: campaign.id, amount: 100000, method: 'QRIS_MANUAL', donorName: 'Sarah Chen', donorEmail: 'sarah@example.test', isAnonymous: true });
  assert.equal(donation.status, 'PENDING_CONFIRMATION');
  assert.equal(donation.donorName, 'Sarah Chen', 'anonymity must preserve the internal audit identity');
  assert.equal(store.getState().campaigns.find((item) => item.id === campaign.id).currentAmount, beforeAmount);
  store.getState().reconcileDonation(donation.id, 'CONFIRMED');
  assert.equal(store.getState().donations[0].status, 'PENDING_CONFIRMATION', 'general user cannot reconcile');
  store.getState().setActivePersona('user-maya');
  store.getState().reconcileDonation(donation.id, 'CONFIRMED');
  store.getState().reconcileDonation(donation.id, 'CONFIRMED');
  assert.equal(store.getState().campaigns.find((item) => item.id === campaign.id).currentAmount, beforeAmount + 100000);
  assert.equal(store.getState().financialRecords.length, 1);
  assert.equal(store.getState().donations[0].reviewedBy, 'user-maya');
  assert.ok(store.getState().donations[0].reviewedAt);
});

test('gateway submissions never fabricate a confirmation', () => {
  assert.throws(() => store.getState().submitDonation({ campaignId: initial.campaigns[0].id, amount: 100000, method: 'GATEWAY_CARD', donorName: 'Sarah Chen', donorEmail: 'sarah@example.test' }), /unavailable/);
});

test('finance mutations reject other organizations and keep absent receipts absent', () => {
  const record = { organizationId: 'org-tech-innovators', type: 'EXPENSE', category: 'Supplies', amount: 100000, description: 'Breadboards', verifiedStatus: 'PENDING' };
  assert.throws(() => store.getState().addFinancialRecord(record), /cannot manage/);
  store.getState().setActivePersona('user-maya');
  assert.throws(() => store.getState().addFinancialRecord({ ...record, organizationId: 'org-green-earth' }), /cannot manage/);
  store.getState().addFinancialRecord(record);
  assert.equal(store.getState().financialRecords[0].receiptUrl, undefined);
  assert.equal(store.getState().financialRecords[0].verifiedStatus, 'PENDING');
});

test('CSV quoting neutralizes spreadsheet formulas and escapes embedded quotes and commas', () => {
  for (const formula of ['=SUM(A1)', '+1+1', '-1+1', '@SUM(A1)', '  =HYPERLINK("https://example.test")', '\t=1+1']) {
    assert.ok(escapeCsvCell(formula).startsWith('"\''));
  }
  assert.equal(escapeCsvCell('One, "two"'), '"One, ""two"""');
  assert.equal(escapeCsvCell(100000), '"100000"');
});

test('organization administration alone never grants private finance privileges', () => {
  const persona = { ...initial.personas.find((person) => person.id === 'user-maya'), role: 'ORG_ADMIN' };
  assert.equal(canManageOrganizationFinance(persona, [], 'org-tech-innovators'), false);
  const membership = { userId: persona.id, organizationId: 'org-tech-innovators', status: 'ACTIVE', role: 'Administrator' };
  assert.equal(canManageOrganizationFinance(persona, [membership], 'org-tech-innovators'), false);
  assert.equal(canManageOrganizationFinance(persona, [{ ...membership, role: 'TREASURER' }], 'org-tech-innovators'), true);
});

test('date-only campaign deadlines remain open through the final day in Jakarta', () => {
  assert.equal(hasCampaignDeadlinePassed('2026-11-08', Date.parse('2026-11-08T16:59:59Z')), false);
  assert.equal(hasCampaignDeadlinePassed('2026-11-08', Date.parse('2026-11-08T17:00:00Z')), true);
});
