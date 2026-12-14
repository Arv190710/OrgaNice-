import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const ids = Array.from(
  { length: 4 },
  (_, i) => `51000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`
);
const hostOrg = '61000000-0000-4000-8000-000000000001';
const partnerOrg = '61000000-0000-4000-8000-000000000002';
const hiddenOrg = '61000000-0000-4000-8000-000000000003';
const committeeEvent = '71000000-0000-4000-8000-000000000001';
const participantOnlyEvent = '71000000-0000-4000-8000-000000000002';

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
    await db.query('INSERT INTO auth.users(id) VALUES ($1)', [ids[i]]);
    await db.query(
      'INSERT INTO public.profiles(id,email,full_name,handle,role) VALUES ($1,$2,$3,$4,$5)',
      [
        ids[i],
        `partner${i}@example.test`,
        `Partner Fixture ${i}`,
        `partner${i}`,
        i === 3 ? 'PLATFORM_ADMIN' : 'GENERAL_USER',
      ]
    );
  }
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [ids[3]]);
  await db.query(
    "INSERT INTO public.organizations(id,name,slug,category,is_public,verified_status) VALUES ($1,'Host Collective','host-collective','Technology',true,'VERIFIED'),($2,'IndoStage Promoters','indostage-promoters','Event Promoter',true,'VERIFIED'),($3,'Private Collective','private-collective','Civic',false,'NOT_VERIFIED')",
    [hostOrg, partnerOrg, hiddenOrg]
  );
  await db.query(
    "INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORG_OWNER'),($3,$4,'ORG_OWNER')",
    [hostOrg, ids[0], partnerOrg, ids[1]]
  );
  await db.query(
    "INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) VALUES ($1,$2,'Civic AI Summit','civic-ai-summit','COMPETITION','Open for partners and committee crew',current_date+6,'09:00','Jakarta',now()+interval '5 days',20,ARRAY['PARTICIPANT','COMMITTEE_MEMBER']),($3,$2,'Members Talk','members-talk','ACADEMIC','Participant only',current_date+9,'10:00','Bandung',now()+interval '8 days',20,ARRAY['PARTICIPANT'])",
    [committeeEvent, hostOrg, participantOnlyEvent]
  );
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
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

test('COMMITTEE_MEMBER registration is allowed when offered and blocked when not offered', async () => {
  await actAs(db, ids[2]);
  const allowed = (
    await db.query("SELECT * FROM public.register_for_event($1, 'COMMITTEE_MEMBER')", [
      committeeEvent,
    ])
  ).rows[0];
  assert.equal(allowed.role, 'COMMITTEE_MEMBER');
  assert.equal(allowed.status, 'UPCOMING');

  await assertSqlRejected('22023', () =>
    db.query("SELECT * FROM public.register_for_event($1, 'COMMITTEE_MEMBER')", [
      participantOnlyEvent,
    ])
  );
  await assertSqlRejected('22023', () =>
    db.query("SELECT * FROM public.register_for_event($1, 'JUDGE')", [committeeEvent])
  );
});

test('invite_event_partner restricts invitations to host managers and blocks self-invites or duplicates', async () => {
  await actAs(db, ids[2]);
  await assertSqlRejected('42501', () =>
    db.query(
      "SELECT * FROM public.invite_event_partner($1, $2, 'IndoStage Promoters', 'EVENT_PROMOTER', 'Reach out', 'hello@indostage.id')",
      [committeeEvent, partnerOrg]
    )
  );

  await actAs(db, ids[0]);
  await assertSqlRejected('23514', () =>
    db.query(
      "SELECT * FROM public.invite_event_partner($1, $2, 'Host Collective', 'EVENT_PROMOTER', NULL, NULL)",
      [committeeEvent, hostOrg]
    )
  );

  const created = (
    await db.query(
      "SELECT * FROM public.invite_event_partner($1, $2, 'IndoStage Promoters', 'EVENT_PROMOTER', 'Stage promo deliverables', 'raka@indostage.id')",
      [committeeEvent, partnerOrg]
    )
  ).rows[0];
  assert.equal(created.status, 'UNCONFIRMED');
  assert.equal(created.organization_id, partnerOrg);

  await assertSqlRejected('23505', () =>
    db.query(
      "SELECT * FROM public.invite_event_partner($1, $2, 'IndoStage Promoters', 'SPONSOR', NULL, NULL)",
      [committeeEvent, partnerOrg]
    )
  );
});

test('invited partner responds with consent and visible_partners hides pending/private contact fields', async () => {
  await actAs(db, ids[0]);
  const created = (
    await db.query(
      "SELECT * FROM public.invite_event_partner($1, $2, 'IndoStage Promoters', 'MEDIA_PARTNER', 'Private partner notes', 'secret@indostage.id')",
      [committeeEvent, partnerOrg]
    )
  ).rows[0];

  // Unconfirmed invitation is not visible publicly yet.
  await actAs(db, null);
  assert.equal(
    (await db.query('SELECT * FROM public.visible_partners($1)', [committeeEvent])).rows.length,
    0
  );

  // Host cannot accept on partner's behalf.
  await actAs(db, ids[0]);
  await assertSqlRejected('42501', () =>
    db.query("SELECT * FROM public.respond_to_partner($1, 'CONFIRMED')", [created.id])
  );

  // Outsider cannot read host or partner management queues.
  await actAs(db, ids[2]);
  await assertSqlRejected('42501', () =>
    db.query('SELECT * FROM public.event_partner_invitations($1)', [committeeEvent])
  );
  await assertSqlRejected('42501', () =>
    db.query('SELECT * FROM public.organization_partner_invitations($1)', [partnerOrg])
  );

  // Partner manager sees incoming invite and accepts it.
  await actAs(db, ids[1]);
  const incoming = (
    await db.query('SELECT * FROM public.organization_partner_invitations($1)', [partnerOrg])
  ).rows;
  assert.equal(incoming.length, 1);
  assert.equal(incoming[0].event_title, 'Civic AI Summit');

  const confirmed = (
    await db.query("SELECT * FROM public.respond_to_partner($1, 'CONFIRMED')", [created.id])
  ).rows[0];
  assert.equal(confirmed.status, 'CONFIRMED');

  // Public discovery shows confirmed partner without leaking contact email or notes.
  await actAs(db, null);
  const publicRows = (
    await db.query('SELECT * FROM public.visible_partners($1)', [committeeEvent])
  ).rows;
  assert.equal(publicRows.length, 1);
  assert.equal(publicRows[0].promoter_name, 'IndoStage Promoters');
  assert.equal(publicRows[0].contact_email, undefined);
  assert.equal(publicRows[0].notes, undefined);

  const allOpp = (
    await db.query("SELECT * FROM public.visible_partner_opportunities('', 'ALL', false, 20)")
  ).rows;
  assert.equal(allOpp.length, 2);

  const committeeOpp = (
    await db.query("SELECT * FROM public.visible_partner_opportunities('', 'ALL', true, 20)")
  ).rows;
  assert.equal(committeeOpp.length, 1);
  assert.equal(committeeOpp[0].event_id, committeeEvent);
  assert.equal(Number(committeeOpp[0].confirmed_partner_count), 1);
  assert.deepEqual(committeeOpp[0].confirmed_partner_types, ['MEDIA_PARTNER']);
});
