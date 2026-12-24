import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createDatabase, actAs } from '../helpers/database.mjs';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const require = createRequire(import.meta.url);
const serverOnlyPath = require.resolve('server-only');
require.cache[serverOnlyPath] = {
  id: serverOnlyPath,
  filename: serverOnlyPath,
  loaded: true,
  exports: {},
};

const personalVerificationLib = loadTypescript('src/lib/personal-verification.ts');
const organizationsLib = loadTypescript('src/lib/organizations.ts');
const partnersLib = loadTypescript('src/lib/partners.ts');

// Five fixture users: ownerA, adminA, memberA, promoterB, platformAdmin
const ids = Array.from(
  { length: 5 },
  (_, i) => `a1000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`
);
const [ownerId, adminId, memberId, promoterId, platformAdminId] = ids;

const communityOrg = 'b1000000-0000-4000-8000-000000000001';
const privateOrg = 'b1000000-0000-4000-8000-000000000002';

let db;

async function assertSqlRejected(code, fn) {
  await db.exec('SAVEPOINT sql_check');
  try {
    await fn();
    assert.fail(`Expected SQL error code ${code}`);
  } catch (error) {
    assert.equal(error?.code, code);
  } finally {
    await db.exec('ROLLBACK TO SAVEPOINT sql_check; RELEASE SAVEPOINT sql_check');
  }
}

before(async () => {
  db = await createDatabase();
  for (let i = 0; i < ids.length; i++) {
    await db.query('INSERT INTO auth.users(id, email, raw_user_meta_data) VALUES ($1,$2,$3)', [
      ids[i],
      `role-suite-${i}@example.test`,
      { full_name: `Suite Person ${i}` },
    ]);
  }
  await db.query("UPDATE public.profiles SET role = 'PLATFORM_ADMIN' WHERE id = $1", [platformAdminId]);

  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [platformAdminId]);
  await db.query(
    `INSERT INTO public.organizations(id, name, slug, category, is_public, open_recruitment, created_by, org_type)
     VALUES ($1, 'Civic Makers', 'civic-makers', 'Technology & Engineering', true, true, $3, 'COMMUNITY'),
            ($2, 'Hidden Lab', 'hidden-lab', 'Academic & Research', false, false, $4, 'COMMUNITY')`,
    [communityOrg, privateOrg, ownerId, adminId]
  );
  await db.query(
    `INSERT INTO public.org_memberships(organization_id, user_id, role, status)
     VALUES ($1, $2, 'ORG_OWNER', 'ACTIVE'),
            ($1, $3, 'ORG_ADMIN', 'ACTIVE'),
            ($1, $4, 'ORG_MEMBER', 'ACTIVE'),
            ($5, $3, 'ORG_OWNER', 'ACTIVE')`,
    [communityOrg, ownerId, adminId, memberId, privateOrg]
  );
  await db.query(
    `INSERT INTO public.financial_records(organization_id, type, category, amount, description, recorded_by)
     VALUES ($1, 'EXPENSE', 'Equipment', 250000, 'Workshop components', 'Owner')`,
    [communityOrg]
  );
  await db.query("SELECT set_config('request.jwt.claim.sub', '', false)");
});

after(async () => {
  await db?.close();
});

beforeEach(async () => {
  await db.exec('BEGIN');
});

afterEach(async () => {
  await db.exec('ROLLBACK');
});

test('capabilities stack independently: one account can hold General User, multi-org roles, and Promoter', async () => {
  await actAs(db, memberId);
  const promoOrg = (
    await db.query(
      "SELECT * FROM public.create_promotion_organization('Campus Stage Media', 'campus-stage-media', 'Event Promotion & Media')"
    )
  ).rows[0];
  assert.equal(promoOrg.org_type, 'PROMOTION');

  // Same user is still GENERAL_USER platform role, ORG_MEMBER in communityOrg, ORG_OWNER in promoOrg, and Promoter
  const profile = (await db.query('SELECT role, is_promoter, promotion_org_id FROM public.profiles WHERE id = $1', [memberId])).rows[0];
  assert.equal(profile.role, 'GENERAL_USER');
  assert.equal(profile.is_promoter, true);
  assert.equal(profile.promotion_org_id, promoOrg.id);

  const visible = (await db.query('SELECT public.visible_profile($1) AS p', [memberId])).rows[0].p;
  assert.equal(visible.isPromoter, true);
  assert.equal(visible.promotionOrganization.name, 'Campus Stage Media');
  assert.equal(visible.role, undefined);

  const orgs = (await db.query('SELECT * FROM public.visible_organizations()')).rows.map((r) => r.visible_organizations);
  const civic = orgs.find((o) => o.id === communityOrg);
  const stage = orgs.find((o) => o.id === promoOrg.id);
  assert.equal(civic.viewerRole, 'ORG_MEMBER');
  assert.equal(civic.viewerPermissions.publishEventsAndPosts, false);
  assert.equal(stage.viewerRole, 'ORG_OWNER');
  assert.equal(stage.viewerPermissions.publishEventsAndPosts, true);
});

test('organization leader configures built-in role permission toggles and boundary enforces them', async () => {
  // By default, ORG_MEMBER cannot publish posts or view finance, and ORG_ADMIN cannot view finance
  await actAs(db, memberId);
  await assertSqlRejected('42501', () =>
    db.query(
      "SELECT * FROM public.save_community_post($1::jsonb, 0, gen_random_uuid())",
      [JSON.stringify({ content: 'Unauthorized org post', audience: 'CAMPUS', type: 'GENERAL', organizationId: communityOrg, eventId: null, tags: [], mediaUrls: [] })]
    )
  );
  assert.equal((await db.query('SELECT * FROM public.financial_records WHERE organization_id = $1', [communityOrg])).rows.length, 0);

  // ORG_ADMIN cannot modify role permissions (leader/owner-only)
  await actAs(db, adminId);
  await assertSqlRejected('42501', () =>
    db.query('SELECT * FROM public.set_org_role_permission($1, $2, true, true, true, true)', [communityOrg, 'ORG_ADMIN'])
  );

  // Owner cannot strip ORG_OWNER permissions
  await actAs(db, ownerId);
  await assertSqlRejected('23514', () =>
    db.query('SELECT * FROM public.set_org_role_permission($1, $2, false, false, false, false)', [communityOrg, 'ORG_OWNER'])
  );

  // Owner grants publish_events_and_posts and view_finance to ORG_MEMBER, and revokes edit_organization from ORG_ADMIN
  await db.query('SELECT * FROM public.set_org_role_permission($1, $2, false, false, true, true)', [communityOrg, 'ORG_MEMBER']);
  await db.query('SELECT * FROM public.set_org_role_permission($1, $2, true, false, true, false)', [communityOrg, 'ORG_ADMIN']);

  // ORG_MEMBER now can publish org posts and view finance, while still barred from editing org or managing members
  await actAs(db, memberId);
  const createdPost = (
    await db.query(
      "SELECT * FROM public.save_community_post($1::jsonb, 0, gen_random_uuid())",
      [JSON.stringify({ content: 'Member allowed org post #civic', audience: 'CAMPUS', type: 'GENERAL', organizationId: communityOrg, eventId: null, tags: [], mediaUrls: [] })]
    )
  ).rows[0].save_community_post;
  assert.equal(createdPost.organizationId, communityOrg);
  assert.equal((await db.query('SELECT * FROM public.financial_records WHERE organization_id = $1', [communityOrg])).rows.length, 1);

  await assertSqlRejected('42501', () =>
    db.query('SELECT * FROM public.save_organization_profile($1, $2::jsonb, 1)', [
      communityOrg,
      JSON.stringify({ name: 'Hijacked', category: 'Tech', mission: '', vision: '', description: '', institutionAffiliation: '', logoUrl: '', coverUrl: '', websiteUrl: '', openRecruitment: true }),
    ])
  );

  // ORG_ADMIN with edit_organization toggled OFF is now denied edit_organization
  await actAs(db, adminId);
  await assertSqlRejected('42501', () =>
    db.query('SELECT * FROM public.save_organization_profile($1, $2::jsonb, 1)', [
      communityOrg,
      JSON.stringify({ name: 'Civic Makers', category: 'Tech', mission: 'Blocked', vision: '', description: '', institutionAffiliation: '', logoUrl: '', coverUrl: '', websiteUrl: '', openRecruitment: true }),
    ])
  );
});

test('promoter creates or joins promotion org, sends collaboration requests, and transitions states safely', async () => {
  // Non-promoter cannot send collaboration requests
  await actAs(db, promoterId);
  await assertSqlRejected('42501', () =>
    db.query(
      "SELECT * FROM public.send_collaboration_request($1, $2, 'Spring Promo', 'EVENT_PROMOTION', 'Let us promote your flagship event.')",
      [communityOrg, adminId]
    )
  );

  // Enable promoter and create a promotion organization
  const promoOrg = (
    await db.query("SELECT * FROM public.create_promotion_organization('Metro Promoters', 'metro-promoters', 'Media')")
  ).rows[0];
  assert.equal(promoOrg.org_type, 'PROMOTION');

  // Cannot target private organization
  await assertSqlRejected('P0002', () =>
    db.query(
      "SELECT * FROM public.send_collaboration_request($1, NULL, 'Hidden Promo', 'EVENT_PROMOTION', 'Trying to reach a hidden organization.')",
      [privateOrg]
    )
  );

  // Cannot target a regular member as a high-ranking leader
  await assertSqlRejected('22023', () =>
    db.query(
      "SELECT * FROM public.send_collaboration_request($1, $2, 'Wrong Leader', 'EVENT_PROMOTION', 'Trying to target non-leader member.')",
      [communityOrg, memberId]
    )
  );

  // Send request to high-ranking ORG_ADMIN; promoter can withdraw, then resend
  const req1 = (
    await db.query(
      "SELECT * FROM public.send_collaboration_request($1, $2, 'Campus Expo Media', 'MEDIA_PARTNERSHIP', 'We can run campus posters and live coverage.')",
      [communityOrg, adminId]
    )
  ).rows[0];
  assert.equal(req1.status, 'PENDING');
  assert.equal(req1.promoter_org_id, promoOrg.id);

  // Unrelated member cannot accept or view organization collaboration inbox
  await actAs(db, memberId);
  await assertSqlRejected('42501', () => db.query('SELECT * FROM public.organization_collaboration_requests($1)', [communityOrg]));
  await assertSqlRejected('42501', () =>
    db.query("SELECT * FROM public.review_collaboration_request($1, 'ACCEPTED', 'Unauthorized', 1)", [req1.id])
  );

  // Promoter withdraws first request
  await actAs(db, promoterId);
  const withdrawn = (await db.query('SELECT * FROM public.withdraw_collaboration_request($1, 1)', [req1.id])).rows[0];
  assert.equal(withdrawn.status, 'WITHDRAWN');

  // Resend and let org leader accept
  const req2 = (
    await db.query(
      "SELECT * FROM public.send_collaboration_request($1, $2, 'Campus Expo Media v2', 'MEDIA_PARTNERSHIP', 'Updated collaboration scope for the expo.')",
      [communityOrg, ownerId]
    )
  ).rows[0];

  await actAs(db, adminId);
  const inbox = (await db.query('SELECT * FROM public.organization_collaboration_requests($1)', [communityOrg])).rows.map((r) => r.organization_collaboration_requests);
  assert.equal(inbox.length, 2);
  assert.equal(inbox[0].promoterOrgName, 'Metro Promoters');
  assert.ok(!JSON.stringify(inbox).includes('role-suite-'));

  const accepted = (
    await db.query("SELECT * FROM public.review_collaboration_request($1, 'ACCEPTED', 'Approved for media deliverables', 1)", [req2.id])
  ).rows[0];
  assert.equal(accepted.status, 'ACCEPTED');

  // Accepting collaboration never grants membership or private org access
  await actAs(db, promoterId);
  const myRequests = (await db.query('SELECT * FROM public.promoter_collaboration_requests()')).rows.map((r) => r.promoter_collaboration_requests);
  const acceptedItem = myRequests.find((r) => r.id === req2.id);
  assert.equal(acceptedItem.status, 'ACCEPTED');
  assert.equal(acceptedItem.reviewNotes, 'Approved for media deliverables');
  assert.equal((await db.query('SELECT * FROM public.org_memberships WHERE organization_id = $1 AND user_id = $2', [communityOrg, promoterId])).rows.length, 0);
  assert.equal((await db.query('SELECT * FROM public.financial_records WHERE organization_id = $1', [communityOrg])).rows.length, 0);

  // Another user requests to join promoOrg -> leader approves -> user activates promotion org tag
  await actAs(db, memberId);
  const joinReq = (await db.query("SELECT * FROM public.change_own_membership($1, 'REQUEST')", [promoOrg.id])).rows[0];
  await actAs(db, promoterId);
  await db.query("SELECT * FROM public.review_organization_membership($1, $2, 'APPROVE', 1, NULL)", [promoOrg.id, joinReq.id]);
  await actAs(db, memberId);
  const tagState = (await db.query('SELECT public.set_active_promotion_organization($1) AS state', [promoOrg.id])).rows[0].state;
  assert.equal(tagState.promotionOrgName, 'Metro Promoters');
  assert.equal(tagState.isPromoter, true);
});

test('personal verification protects private evidence and restricts review strictly to assigned platform admins', async () => {
  const sampleDoc = [
    {
      fileName: 'student-id.png',
      mimeType: 'image/png',
      sizeBytes: 128,
      contentBase64: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
      sha256Hex: 'a'.repeat(64),
    },
  ];

  // Applicant submits personal verification
  await actAs(db, memberId);
  const submitted = (
    await db.query(
      'SELECT public.submit_personal_verification($1, $2, $3, $4, $5::jsonb) AS s',
      ['Suite Member Legal Name', 'Campus University', 'Student Organizer', 'Student card attached', JSON.stringify(sampleDoc)]
    )
  ).rows[0].s;
  assert.equal(submitted.application.status, 'PENDING');
  assert.equal(submitted.documents.length, 1);
  assert.equal(submitted.history.length, 1);
  const docId = submitted.documents[0].id;
  const appId = submitted.application.id;

  // Anonymous, unrelated users, and org owners cannot read documents, queue, or review
  await actAs(db, null);
  assert.equal((await db.query('SELECT * FROM public.personal_verification_documents')).rows.length, 0);
  await assertSqlRejected('42501', () => db.query('SELECT * FROM public.personal_verification_document($1)', [docId]));
  const anonProfile = (await db.query('SELECT public.visible_profile($1) AS p', [memberId])).rows[0].p;
  assert.equal(anonProfile.isPersonalVerified, false);
  assert.ok(!JSON.stringify(anonProfile).includes('student-id.png'));
  assert.ok(!JSON.stringify(anonProfile).includes('Suite Member Legal Name'));

  await actAs(db, ownerId);
  assert.equal((await db.query('SELECT * FROM public.personal_verification_documents')).rows.length, 0);
  await assertSqlRejected('42501', () => db.query('SELECT * FROM public.personal_verification_document($1)', [docId]));
  await assertSqlRejected('42501', () => db.query('SELECT * FROM public.platform_personal_verification_queue()'));
  await assertSqlRejected('42501', () => db.query("SELECT * FROM public.review_personal_verification($1, 'VERIFIED', 'Self-approved', 1)", [appId]));

  // Applicant cannot self-verify or escalate is_personal_verified
  await actAs(db, memberId);
  await assertSqlRejected('42501', () => db.query('UPDATE public.profiles SET is_personal_verified = true WHERE id = $1', [memberId]));
  await assertSqlRejected('42501', () => db.query("SELECT * FROM public.review_personal_verification($1, 'VERIFIED', 'Self-approved', 1)", [appId]));

  // Assigned PLATFORM_ADMIN requests more info -> applicant resubmits -> PLATFORM_ADMIN approves
  await actAs(db, platformAdminId);
  const queue = (await db.query("SELECT * FROM public.platform_personal_verification_queue('PENDING')")).rows.map((r) => r.platform_personal_verification_queue);
  assert.equal(queue.length, 1);
  const downloaded = (await db.query('SELECT public.personal_verification_document($1) AS doc', [docId])).rows[0].doc;
  assert.equal(downloaded.fileName, 'student-id.png');

  await db.query("SELECT * FROM public.review_personal_verification($1, 'NEEDS_INFO', 'Upload clearer front photo', 1)", [appId]);

  await actAs(db, memberId);
  const resubmitted = (
    await db.query(
      'SELECT public.submit_personal_verification($1, $2, $3, $4, $5::jsonb) AS s',
      ['Suite Member Legal Name', 'Campus University', 'Student Organizer', 'Clearer ID uploaded', JSON.stringify(sampleDoc)]
    )
  ).rows[0].s;
  assert.equal(resubmitted.application.status, 'PENDING');
  assert.equal(resubmitted.application.revision, 3);

  await actAs(db, platformAdminId);
  const approved = (
    await db.query("SELECT * FROM public.review_personal_verification($1, 'VERIFIED', 'Identity and affiliation confirmed', 3)", [appId])
  ).rows[0].review_personal_verification;
  assert.equal(approved.status, 'VERIFIED');

  // Decision history is immutable (RLS blocks delete so 0 rows affected and rows remain intact)
  const delAttempt = await db.query(
    'DELETE FROM public.personal_verification_decisions WHERE application_id = $1 RETURNING id',
    [appId]
  );
  assert.equal(delAttempt.rows.length, 0);
  const remainingDecisions = await db.query(
    'SELECT count(*)::int AS cnt FROM public.personal_verification_decisions WHERE application_id = $1',
    [appId]
  );
  assert.equal(remainingDecisions.rows[0].cnt, 4);

  // Visible profile shows green verified check flag, while org verification remains independent
  await actAs(db, null);
  const verifiedProfile = (await db.query('SELECT public.visible_profile($1) AS p', [memberId])).rows[0].p;
  assert.equal(verifiedProfile.isPersonalVerified, true);
  assert.equal(verifiedProfile.isInstitutionVerified, false);

  const orgProj = (await db.query('SELECT * FROM public.visible_organizations(organization_key => $1)', [communityOrg])).rows[0].visible_organizations;
  assert.equal(orgProj.verifiedStatus, 'NOT_VERIFIED');
});

test('validation helpers verify file magic bytes, sanitize names, and validate permission/collaboration payloads', () => {
  assert.equal(
    personalVerificationLib.detectVerificationFileSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])),
    'application/pdf'
  );
  assert.equal(
    personalVerificationLib.detectVerificationFileSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
    'image/png'
  );
  assert.equal(
    personalVerificationLib.detectVerificationFileSignature(new Uint8Array([0x4d, 0x5a, 0x90, 0x00])),
    null
  );
  assert.equal(
    personalVerificationLib.sanitizeVerificationFilename('../../secret/id card?.png'),
    'id_card_.png'
  );

  assert.equal(
    organizationsLib.setOrgRolePermissionSchema.safeParse({
      role: 'ORG_OWNER',
      manageMembersAndRoles: false,
      editOrganization: false,
      publishEventsAndPosts: false,
      viewFinance: false,
    }).success,
    false
  );

  assert.equal(
    partnersLib.collaborationRequestSchema.safeParse({
      targetOrganizationId: communityOrg,
      targetMemberUserId: null,
      title: 'Co-host Workshop',
      proposalType: 'EVENT_PROMOTION',
      message: 'We would like to promote your upcoming workshop across campus.',
    }).success,
    true
  );
});
