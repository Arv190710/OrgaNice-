import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const ids = Array.from({length:5},(_,i)=>`50000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const org = '60000000-0000-4000-8000-000000000001';
const partnerOrg = '60000000-0000-4000-8000-000000000002';
const hiddenOrg = '60000000-0000-4000-8000-000000000003';
const event = '70000000-0000-4000-8000-000000000001';
let db;
before(async()=>{
  db = await createDatabase();
  for (let i=0;i<ids.length;i++) {
    await db.query('INSERT INTO auth.users(id) VALUES ($1)',[ids[i]]);
    await db.query('INSERT INTO public.profiles(id,email,full_name,handle,role) VALUES ($1,$2,$3,$4,$5)',[ids[i],`transition${i}@example.test`,`Transition ${i}`,`transition${i}`,i===3?'PLATFORM_ADMIN':'GENERAL_USER']);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[ids[3]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public) VALUES ($1,'Organizer','organizer','Technology',true),($2,'Partner','partner','Academic',true),($3,'Hidden','hidden','Academic',false)",[org,partnerOrg,hiddenOrg]);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES ($1,$2,'ORG_OWNER'),($3,$4,'ORG_OWNER')",[org,ids[0],partnerOrg,ids[1]]);
  await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) VALUES ($1,$2,'Event','event','COMPETITION','An actual event',current_date+5,'09:00','Campus',now()+interval '4 days',1,ARRAY['PARTICIPANT','VOLUNTEER'])",[event,org]);
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('BEGIN');});
afterEach(async()=>{await db.exec('ROLLBACK');});
const denied = (code)=>(error)=>error.code===code;

test('organization creation atomically adds its owner without granting verification or a platform role',async()=>{
  await actAs(db,ids[2]);
  const row=(await db.query("SELECT * FROM public.create_organization('New Society','new-society','Academic')")).rows[0];
  assert.equal(row.created_by,ids[2]); assert.equal(row.verified_status,'NOT_VERIFIED'); assert.equal(row.is_public,false);
  const membership=(await db.query('SELECT * FROM public.org_memberships WHERE organization_id=$1',[row.id])).rows[0];
  assert.equal(membership.user_id,ids[2]); assert.equal(membership.role,'ORG_OWNER'); assert.equal(membership.status,'ACTIVE');
  assert.equal((await db.query('SELECT role FROM public.profiles WHERE id=$1',[ids[2]])).rows[0].role,'GENERAL_USER');
});

test('direct organization inserts cannot bypass atomic ownership setup',async()=>{
  await actAs(db,ids[2]);
  await assert.rejects(db.query("INSERT INTO public.organizations(name,slug,category,created_by) VALUES ('Orphan','orphan','Academic',$1)",[ids[2]]),denied('42501'));
});

test('registration retries are idempotent and never exceed capacity',async()=>{
  await actAs(db,ids[2]);
  const first=(await db.query('SELECT * FROM public.register_for_event($1)',[event])).rows[0];
  const retry=(await db.query('SELECT * FROM public.register_for_event($1)',[event])).rows[0];
  assert.equal(first.id,retry.id); assert.equal(first.user_id,ids[2]); assert.equal(first.status,'UPCOMING');
  await actAs(db,ids[4]);
  await assert.rejects(db.query('SELECT * FROM public.register_for_event($1)',[event]),denied('23514'));
});

test('withdrawing releases capacity and repeated withdrawal is safe',async()=>{
  await actAs(db,ids[2]);
  await db.query('SELECT * FROM public.register_for_event($1)',[event]);
  const first=(await db.query('SELECT * FROM public.withdraw_from_event($1)',[event])).rows[0];
  const retry=(await db.query('SELECT * FROM public.withdraw_from_event($1)',[event])).rows[0];
  assert.equal(first.id,retry.id); assert.equal(first.status,'WITHDRAWN');
  await actAs(db,ids[4]);
  assert.equal((await db.query('SELECT * FROM public.register_for_event($1)',[event])).rows[0].user_id,ids[4]);
});

for (const role of ['JUDGE','EVENT_ORGANIZER','PROMOTER','COMPETITOR']) {
  test(`public registration cannot claim an unoffered role: ${role}`,async()=>{
    await actAs(db,ids[2]);
    await assert.rejects(db.query('SELECT * FROM public.register_for_event($1,$2)',[event,role]),denied('22023'));
  });
}

test('closed deadlines are enforced inside the database',async()=>{
  await db.query("UPDATE public.events SET registration_deadline=now()-interval '1 minute' WHERE id=$1",[event]);
  await actAs(db,ids[2]);
  await assert.rejects(db.query('SELECT * FROM public.register_for_event($1)',[event]),denied('23514'));
});

test('direct registrations cannot impersonate another attendee or bypass capacity',async()=>{
  await actAs(db,ids[2]);
  await assert.rejects(db.query('INSERT INTO public.event_registrations(event_id,user_id) VALUES ($1,$2)',[event,ids[4]]),denied('42501'));
});

test('hidden organization events cannot be registered by outsiders',async()=>{
  const hiddenEvent='70000000-0000-4000-8000-000000000002';
  await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline) VALUES ($1,$2,'Private Event','private-event','ACADEMIC','Private',current_date+5,'09:00','Campus',now()+interval '4 days')",[hiddenEvent,hiddenOrg]);
  await actAs(db,ids[2]);
  await assert.rejects(db.query('SELECT * FROM public.register_for_event($1)',[hiddenEvent]),denied('P0002'));
});

async function invite(){
  await actAs(db,ids[0]);
  return (await db.query("INSERT INTO public.promoter_invitations(event_id,organization_id,promoter_name,promoter_type,contact_email,notes) VALUES ($1,$2,'Partner','MEDIA_PARTNER','private@example.test','Internal note') RETURNING id",[event,partnerOrg])).rows[0].id;
}

test('an organizer cannot confirm an invited partner on its behalf',async()=>{
  const id=await invite();
  await assert.rejects(db.query("SELECT * FROM public.respond_to_partner($1,'CONFIRMED')",[id]),denied('42501'));
});

test('the invited organization can confirm once; public attribution excludes contact details',async()=>{
  const id=await invite(); await actAs(db,ids[1]);
  const first=(await db.query("SELECT * FROM public.respond_to_partner($1,'CONFIRMED')",[id])).rows[0];
  const retry=(await db.query("SELECT * FROM public.respond_to_partner($1,'CONFIRMED')",[id])).rows[0];
  assert.equal(first.id,retry.id); assert.ok(first.responded_at);
  await actAs(db,null);
  assert.equal((await db.query('SELECT * FROM public.promoter_invitations')).rows.length,0);
  const row=(await db.query('SELECT * FROM public.visible_partners($1)',[event])).rows[0];
  assert.equal(row.promoter_name,'Partner'); assert.equal(row.contact_email,undefined); assert.equal(row.notes,undefined);
});

async function application(){
  await actAs(db,ids[0]);
  return (await db.query("INSERT INTO public.verification_applications(organization_id,representative_name,representative_role,official_email,official_phone,letterhead_document_url) VALUES ($1,'Owner','President','owner@example.test','12345','private/object.pdf') RETURNING id",[org])).rows[0].id;
}

test('organization representatives cannot review their own verification',async()=>{
  const id=await application();
  await assert.rejects(db.query("SELECT * FROM public.review_verification($1,'VERIFIED','Self approved')",[id]),denied('42501'));
});

test('reviewer decision, badge and append-only audit are updated in one idempotent transaction',async()=>{
  const id=await application(); await actAs(db,ids[3]);
  const first=(await db.query("SELECT * FROM public.review_verification($1,'VERIFIED','Official representation checked')",[id])).rows[0];
  await db.query("SELECT * FROM public.review_verification($1,'VERIFIED','Retry')",[id]);
  assert.equal(first.reviewed_by,ids[3]); assert.ok(first.reviewed_at);
  assert.equal((await db.query('SELECT * FROM public.verification_decisions WHERE application_id=$1',[id])).rows.length,1);
  assert.equal((await db.query('SELECT verified_status FROM public.organizations WHERE id=$1',[org])).rows[0].verified_status,'VERIFIED');
  assert.equal((await db.query('DELETE FROM public.verification_decisions WHERE application_id=$1 RETURNING id',[id])).rows.length,0);
});

test('direct review updates cannot replace audited transitions, even as platform reviewer',async()=>{
  const id=await application(); await actAs(db,ids[3]);
  assert.equal((await db.query("UPDATE public.verification_applications SET status='VERIFIED' WHERE id=$1 RETURNING id",[id])).rows.length,0);
});

test('draft journals are private and public publishing records the actual author',async()=>{
  await actAs(db,ids[0]);
  const row=(await db.query("INSERT INTO public.event_journals(event_id,organization_id,author_id,title,summary,content) VALUES ($1,$2,$3,'Journal','Summary','Content') RETURNING *",[event,org,ids[4]])).rows[0];
  assert.equal(row.author_id,ids[0]);
  await actAs(db,null);
  assert.equal((await db.query('SELECT * FROM public.event_journals WHERE id=$1',[row.id])).rows.length,0);
  await actAs(db,ids[0]);
  await db.query("UPDATE public.event_journals SET status='PUBLISHED' WHERE id=$1",[row.id]);
  await actAs(db,null);
  assert.ok((await db.query('SELECT * FROM public.event_journals WHERE id=$1',[row.id])).rows[0].published_at);
});

test('journal content cannot be attached to an event owned by another organization',async()=>{
  await actAs(db,ids[1]);
  await assert.rejects(db.query("INSERT INTO public.event_journals(event_id,organization_id,title,summary,content) VALUES ($1,$2,'Journal','Summary','Content')",[event,partnerOrg]),denied('23514'));
});

test('registration alone does not authorize a verified participant review',async()=>{
  await actAs(db,ids[2]);
  await db.query('SELECT * FROM public.register_for_event($1)',[event]);
  await assert.rejects(db.query("INSERT INTO public.event_reviews(event_id,organization_id,user_id,rating,organization_score,communication_score,experience_score,transparency_score,comment,is_verified_participant) VALUES ($1,$2,$3,5,5,5,5,5,'Premature review',true)",[event,org,ids[2]]),denied('42501'));
});

test('completed participation allows a scored review with database-derived verification',async()=>{
  await db.query("INSERT INTO public.event_registrations(event_id,user_id,status) VALUES ($1,$2,'COMPLETED')",[event,ids[2]]);
  await actAs(db,ids[2]);
  const row=(await db.query("INSERT INTO public.event_reviews(event_id,organization_id,user_id,rating,organization_score,communication_score,experience_score,transparency_score,comment,is_verified_participant) VALUES ($1,$2,$3,4,4,4,4,4,'Actual review',false) RETURNING *",[event,org,ids[2]])).rows[0];
  assert.equal(row.is_verified_participant,true);
});

test('reviews reject scores outside the allowed scale',async()=>{
  await db.query("INSERT INTO public.event_registrations(event_id,user_id,status) VALUES ($1,$2,'COMPLETED')",[event,ids[2]]);
  await actAs(db,ids[2]);
  await assert.rejects(db.query("INSERT INTO public.event_reviews(event_id,organization_id,user_id,rating,organization_score,communication_score,experience_score,transparency_score,comment) VALUES ($1,$2,$3,9,9,9,9,9,'Invalid scores')",[event,org,ids[2]]),denied('23514'));
});
