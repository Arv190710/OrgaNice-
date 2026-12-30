import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';
import { loadTypescript } from '../helpers/load-typescript.mjs';

const { encodeQrMatrix, qrMatrixToSvgPath } = loadTypescript('src/lib/qr.ts');
const { detectArchiveFileSignature, sanitizeArchiveFilename } = loadTypescript('src/lib/archives.ts');
const { buildStructuredNotulaFallback } = loadTypescript('src/lib/notula.ts');

const users = Array.from({ length: 4 }, (_, i) => `b1000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const orgId = 'b2000000-0000-4000-8000-000000000001';
const promoOrgId = 'b2000000-0000-4000-8000-000000000002';
const pastEventId = 'b3000000-0000-4000-8000-000000000001';
const futureEventId = 'b3000000-0000-4000-8000-000000000002';
let db;

test('QR encoder generates valid square matrix with finder patterns and SVG path', () => {
  const matrix = encodeQrMatrix('https://organice.app/events/b3000000-0000-4000-8000-000000000001?checkin=A7K9M2');
  assert.ok(matrix.length >= 29);
  assert.equal(matrix.length, matrix[0].length);
  // Top-left finder corners are dark
  assert.equal(matrix[0][0], true);
  assert.equal(matrix[0][6], true);
  assert.equal(matrix[6][0], true);
  assert.equal(matrix[1][1], false);
  const svg = qrMatrixToSvgPath(matrix, 2);
  assert.equal(svg.viewBoxSize, matrix.length + 4);
  assert.ok(svg.path.startsWith('M'));
});

test('archive file signature verification detects real headers and rejects spoofed executables', () => {
  assert.equal(detectArchiveFileSignature(new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]), '', 'doc.pdf'), 'application/pdf');
  assert.equal(
    detectArchiveFileSignature(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14]), '', 'notes.docx'),
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  );
  assert.equal(
    detectArchiveFileSignature(new TextEncoder().encode('# Meeting Notes\n- Point 1'), 'text/markdown', 'minutes.md'),
    'text/markdown'
  );
  // Spoofed binary MZ executable renamed to .txt or .pdf
  assert.equal(detectArchiveFileSignature(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 'application/pdf', 'fake.pdf'), null);
  assert.equal(detectArchiveFileSignature(new Uint8Array([0x4d, 0x5a, 0x00, 0x00]), 'text/plain', 'fake.txt'), null);
  assert.equal(sanitizeArchiveFilename('../../etc/passwd'), 'passwd');
});

test('structured Notula fallback parses decisions and action items without inventing data', () => {
  const draft = buildStructuredNotulaFallback({
    title: 'Rapat Koordinasi',
    rawNotes: [
      'Pembahasan jadwal lomba pekan depan.',
      'Keputusan: Lomba dimulai pukul 08.00 WIB di aula utama.',
      'Todo: Siapkan daftar presensi QR sebelum acara.',
    ].join('\n'),
    language: 'id',
  });
  assert.equal(draft.generatedBy, 'TEMPLATE');
  assert.equal(draft.modelName, null);
  assert.ok(draft.summary.includes('Pembahasan jadwal lomba pekan depan.'));
  assert.deepEqual(draft.decisions, ['Lomba dimulai pukul 08.00 WIB di aula utama.']);
  assert.equal(draft.actionItems[0].task, 'Siapkan daftar presensi QR sebelum acara.');
});

before(async () => {
  db = await createDatabase();
  for (let i = 0; i < users.length; i++) {
    await db.query('INSERT INTO auth.users(id, email) VALUES($1, $2)', [users[i], `user${i}@example.test`]);
    await db.query(
      'INSERT INTO public.profiles(id, email, full_name, handle, role, is_discoverable) VALUES($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, handle = EXCLUDED.handle, role = EXCLUDED.role, is_discoverable = EXCLUDED.is_discoverable',
      [users[i], `user${i}@example.test`, `User ${i}`, `user-${i}`, i === 0 ? 'PLATFORM_ADMIN' : 'GENERAL_USER', i !== 2]
    );
  }
  await db.query("SELECT set_config('request.jwt.claim.sub', $1, false)", [users[0]]);
  await db.query(
    "INSERT INTO public.organizations(id, name, slug, category, org_type, is_public) VALUES($1, 'Community Org', 'community-org', 'Technology', 'COMMUNITY', true), ($2, 'Promo Org', 'promo-org', 'Media', 'PROMOTION', true)",
    [orgId, promoOrgId]
  );
  await db.query(
    "INSERT INTO public.org_memberships(organization_id, user_id, role, status) VALUES($1, $2, 'ORG_OWNER', 'ACTIVE')",
    [orgId, users[1]]
  );
  await db.query(
    "INSERT INTO public.events(id, organization_id, title, slug, category, description, event_date, event_time, location, registration_deadline, max_participants) VALUES($1, $2, 'Started Event', 'started-event', 'WORKSHOP', 'Details', current_date - 1, '09:00', 'Hall A', now() + interval '2 days', 20), ($3, $2, 'Future Event', 'future-event', 'WORKSHOP', 'Future details', current_date + 5, '09:00', 'Hall B', now() + interval '2 days', 20)",
    [pastEventId, orgId, futureEventId]
  );
  await db.query(
    "INSERT INTO public.event_registrations(event_id, user_id, role, status) VALUES($1, $2, 'PARTICIPANT', 'UPCOMING'), ($3, $2, 'PARTICIPANT', 'UPCOMING')",
    [pastEventId, users[2], futureEventId]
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

async function expectSqlError(code, fn) {
  await db.exec('SAVEPOINT test_sp');
  try {
    await assert.rejects(fn(), (e) => e.code === code);
  } finally {
    await db.exec('ROLLBACK TO SAVEPOINT test_sp');
    await db.exec('RELEASE SAVEPOINT test_sp');
  }
}

test('Presensi Daring: organizer rotates check-in code, participant verifies after start, private participant stays masked in search', async () => {
  await actAs(db, users[2]);
  await expectSqlError('42501', () => db.query('SELECT public.rotate_event_checkin_code($1, true)', [pastEventId]));

  await actAs(db, users[1]);
  const sess = (await db.query('SELECT public.rotate_event_checkin_code($1, true) AS sess', [pastEventId])).rows[0].sess;
  assert.match(sess.checkinCode, /^[A-Z0-9]{6}$/);
  assert.equal(sess.isOpen, true);

  // Search attendance hides private profile name
  const searchRows = (await db.query("SELECT * FROM public.search_event_attendance($1, '')", [pastEventId])).rows;
  assert.equal(searchRows[0].participant_name, 'Private participant');

  // Wrong code fails
  await actAs(db, users[2]);
  await expectSqlError('22023', () => db.query("SELECT public.self_checkin_event($1, 'ZZZZZZ')", [pastEventId]));

  // Future event check-in fails even with open code
  await actAs(db, users[1]);
  const futureSess = (await db.query('SELECT public.rotate_event_checkin_code($1, true) AS sess', [futureEventId])).rows[0].sess;
  await actAs(db, users[2]);
  await expectSqlError('23514', () => db.query('SELECT public.self_checkin_event($1, $2)', [futureEventId, futureSess.checkinCode]));

  // Valid check-in on started event completes attendance
  const completed = (await db.query('SELECT public.self_checkin_event($1, $2) AS res', [pastEventId, sess.checkinCode])).rows[0].res;
  assert.equal(completed.status, 'COMPLETED');
});

test('Arsip Dokumen: non-admin upload stays pending until PLATFORM_ADMIN approves', async () => {
  const b64 = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\n').toString('base64');
  await actAs(db, users[1]);
  const uploaded = (
    await db.query(
      "SELECT public.upload_archive_document($1, 'Annual Proposal', 'Proposal text', 'PROPOSAL', 'PUBLIC', 'proposal.pdf', 'application/pdf', 24, $2, 'abc123') AS doc",
      [orgId, b64]
    )
  ).rows[0].doc;
  assert.equal(uploaded.approvalStatus, 'PENDING');

  // Anonymous user cannot see or download pending document
  await actAs(db, null);
  const anonList = (await db.query('SELECT * FROM public.visible_archive_documents()')).rows;
  assert.equal(anonList.length, 0);
  await expectSqlError('P0002', () => db.query('SELECT public.download_archive_document($1)', [uploaded.id]));

  // Non-admin org owner cannot approve PUBLIC document
  await actAs(db, users[1]);
  await expectSqlError('42501', () =>
    db.query("SELECT public.review_archive_document($1, 'APPROVED', 'Self approve', 1)", [uploaded.id])
  );

  // PLATFORM_ADMIN approves -> visible to everyone
  await actAs(db, users[0]);
  const approved = (
    await db.query("SELECT public.review_archive_document($1, 'APPROVED', 'Verified by admin', 1) AS doc", [uploaded.id])
  ).rows[0].doc;
  assert.equal(approved.approvalStatus, 'APPROVED');

  await actAs(db, null);
  const publicList = (await db.query('SELECT * FROM public.visible_archive_documents()')).rows;
  assert.equal(publicList.length, 1);
  const dl = (await db.query('SELECT public.download_archive_document($1) AS dl', [uploaded.id])).rows[0].dl;
  assert.equal(dl.fileName, 'proposal.pdf');
});

test('Notula & Admin Role Assignment: minutes stay org-scoped and admin grants Promoter + Org Leader to others', async () => {
  await actAs(db, users[1]);
  const saved = (
    await db.query(
      'SELECT public.save_meeting_minutes($1, $2::jsonb, 0) AS m',
      [
        orgId,
        JSON.stringify({
          title: 'Kickoff Meeting',
          meetingDate: '2026-12-29',
          rawNotes: 'Discussion items',
          summary: 'Agreed on schedule',
          decisions: ['Hold event in Hall A'],
          actionItems: [{ task: 'Prepare QR', owner: 'User 1', dueDate: '2026-12-30' }],
          generatedBy: 'GEMINI_AI',
          status: 'DRAFT',
        }),
      ]
    )
  ).rows[0].m;
  assert.equal(saved.revision, 1);

  // Stale revision rejected
  await expectSqlError('40001', () =>
    db.query('SELECT public.save_meeting_minutes($1, $2::jsonb, 0, $3)', [
      orgId,
      JSON.stringify({ title: 'Stale', meetingDate: '2026-12-29', summary: 'x' }),
      saved.id,
    ])
  );

  // Non-member cannot list org minutes
  await actAs(db, users[3]);
  const outsiderMinutes = (await db.query('SELECT * FROM public.list_meeting_minutes($1)', [orgId])).rows;
  assert.equal(outsiderMinutes.length, 0);

  // Non-admin cannot assign roles
  await expectSqlError('42501', () =>
    db.query('SELECT public.platform_assign_user_roles($1, true, $2, $3, true, null)', [users[3], promoOrgId, orgId])
  );

  // PLATFORM_ADMIN grants Promoter + Promotion Org + Org Leader (ORG_OWNER) to user[3]
  await actAs(db, users[0]);
  const assigned = (
    await db.query('SELECT public.platform_assign_user_roles($1, true, $2, $3, true, null) AS u', [
      users[3],
      promoOrgId,
      orgId,
    ])
  ).rows[0].u;
  assert.equal(assigned.isPromoter, true);
  assert.equal(assigned.promotionOrgId, promoOrgId);

  const memberships = (
    await db.query("SELECT organization_id, role, status FROM public.org_memberships WHERE user_id = $1 AND status = 'ACTIVE'", [
      users[3],
    ])
  ).rows;
  assert.ok(memberships.some((m) => m.organization_id === orgId && m.role === 'ORG_OWNER'));
  assert.ok(memberships.some((m) => m.organization_id === promoOrgId && m.role === 'ORG_OWNER'));

  // Last PLATFORM_ADMIN cannot demote themselves
  await expectSqlError('23514', () =>
    db.query("SELECT public.platform_assign_user_roles($1, null, null, null, null, 'GENERAL_USER')", [users[0]])
  );

  // Org owner submits organization verification -> admin overview reads organizationName & category cleanly
  await actAs(db, users[1]);
  const submittedVerif = (
    await db.query(
      "SELECT public.submit_org_verification($1, 'Ketua Himatif', 'President', 'ketua@campus.edu', '+628123456789', 'https://example.test/letterhead.pdf', 'letterhead.pdf') AS v",
      [orgId]
    )
  ).rows[0].v;
  assert.equal(submittedVerif.status, 'PENDING');

  await actAs(db, users[0]);
  const overview = (await db.query('SELECT public.platform_admin_overview() AS ov')).rows[0].ov;
  assert.ok(overview.users.length >= 4);
  assert.ok(
    overview.orgVerifications.some(
      (v) => v.id === submittedVerif.id && v.organizationName === 'Community Org' && v.letterheadFileName === 'letterhead.pdf'
    )
  );
});
