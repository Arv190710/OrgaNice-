import { before,after,beforeEach,afterEach,test } from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase,actAs} from '../helpers/database.mjs';
import {loadTypescript} from '../helpers/load-typescript.mjs';
const {reviewCursorSchema}=loadTypescript('src/lib/event-management.ts');

const users=Array.from({length:6},(_,i)=>`a1000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const org='a2000000-0000-4000-8000-000000000001';
const otherOrg='a2000000-0000-4000-8000-000000000002';
const past='a3000000-0000-4000-8000-000000000001';
const future='a3000000-0000-4000-8000-000000000002';
const privateEvent='a3000000-0000-4000-8000-000000000003';
const registration='a4000000-0000-4000-8000-000000000001';
const review={rating:4,organizationScore:4,communicationScore:4,experienceScore:4,transparencyScore:4,comment:'An informative event.'};
const document={title:'Campus retrospective',summary:'Results reported by the society.',content:'The team recorded its results and lessons.',coverUrl:'',galleryUrls:[],metrics:[{label:'Projects',value:'12'}],milestones:[{title:'Presentations',description:'Teams shared their projects.',date:'2026-01-01',achieved:true}],sponsors:[],lessonsLearned:['Share the schedule earlier.'],status:'DRAFT'};
let db;
before(async()=>{
  db=await createDatabase();
  for(let i=0;i<users.length;i++){
    await db.query('INSERT INTO auth.users(id) VALUES($1)',[users[i]]);
    await db.query('INSERT INTO public.profiles(id,email,full_name,handle,role,is_discoverable) VALUES($1,$2,$3,$4,$5,$6)',[users[i],`manager${i}@example.test`,`Manager ${i}`,`manager-${i}`,i===5?'PLATFORM_ADMIN':'GENERAL_USER',i!==3]);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[users[5]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public) VALUES($1,'Public Society','management-public','Academic',true),($2,'Private Society','management-private','Academic',false)",[org,otherOrg]);
  for(const [user,organization,role] of [[users[0],org,'ORG_OWNER'],[users[1],org,'EVENT_MANAGER'],[users[2],org,'TREASURER'],[users[4],otherOrg,'ORG_OWNER']])await db.query('INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES($1,$2,$3)',[organization,user,role]);
  for(const [id,organization,offset] of [[past,org,-1],[future,org,5],[privateEvent,otherOrg,-1]])await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,fee) VALUES($1,$2,'Test event',$3,'ACADEMIC','Details',current_date+$4::integer,'09:00','Campus',now()+interval '3 days',10,0)",[id,organization,`management-${id.slice(-1)}`,offset]);
  await db.query("INSERT INTO public.event_registrations(id,event_id,user_id,status) VALUES($1,$2,$3,'UPCOMING')",[registration,past,users[3]]);
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('BEGIN');});afterEach(async()=>{await db.exec('ROLLBACK');});

for(const [index,name] of [[0,'owner'],[1,'event manager']])test(`${name} confirms attendance with immutable retry attribution`,async()=>{
  await actAs(db,users[index]);
  const first=(await db.query('SELECT * FROM public.complete_event_participation($1,$2)',[past,registration])).rows[0];
  const retry=(await db.query('SELECT * FROM public.complete_event_participation($1,$2)',[past,registration])).rows[0];
  assert.equal(first.status,'COMPLETED');assert.equal(first.completed_by,users[index]);assert.ok(first.completed_at);
  assert.equal(String(first.completed_at),String(retry.completed_at));
});
for(const [index,name] of [[2,'treasurer'],[3,'registrant'],[4,'another organization owner'],[5,'platform administrator without membership']])test(`${name} cannot confirm this event attendance`,async()=>{
  await actAs(db,users[index]);
  await assert.rejects(db.query('SELECT * FROM public.complete_event_participation($1,$2)',[past,registration]),error=>error.code==='42501');
});
test('future attendance cannot be completed early',async()=>{
  await db.query("INSERT INTO public.event_registrations(event_id,user_id) VALUES($1,$2)",[future,users[3]]);
  const row=(await db.query('SELECT id FROM public.event_registrations WHERE event_id=$1',[future])).rows[0];
  await actAs(db,users[0]);
  await assert.rejects(db.query('SELECT * FROM public.complete_event_participation($1,$2)',[future,row.id]),error=>error.code==='23514');
});
test('withdrawn registrations cannot be resurrected through completion',async()=>{
  await db.query("UPDATE public.event_registrations SET status='WITHDRAWN' WHERE id=$1",[registration]);
  await actAs(db,users[0]);
  await assert.rejects(db.query('SELECT * FROM public.complete_event_participation($1,$2)',[past,registration]),error=>error.code==='23514');
});
test('attendance rosters respect profile discoverability and omit private contact fields',async()=>{
  await actAs(db,users[1]);
  const row=(await db.query('SELECT * FROM public.event_attendance($1)',[past])).rows[0];
  assert.equal(row.participant_name,'Private participant');assert.equal(row.email,undefined);assert.equal(row.user_id,undefined);
});
test('roster queries cannot be made by a participant',async()=>{
  await actAs(db,users[3]);await assert.rejects(db.query('SELECT * FROM public.event_attendance($1)',[past]),error=>error.code==='42501');
});
test('participant review submission requires actual organizer completion',async()=>{
  await actAs(db,users[3]);await assert.rejects(db.query('SELECT * FROM public.submit_event_review($1,$2)',[past,review]),error=>error.code==='42501');
});
test('completed reviews are idempotent, derive identity and are public without attendee identifiers',async()=>{
  await actAs(db,users[0]);await db.query('SELECT public.complete_event_participation($1,$2)',[past,registration]);
  await actAs(db,users[3]);
  const first=(await db.query('SELECT * FROM public.submit_event_review($1,$2)',[past,review])).rows[0];
  const retry=(await db.query('SELECT * FROM public.submit_event_review($1,$2)',[past,review])).rows[0];
  assert.equal(first.id,retry.id);assert.equal(first.user_id,users[3]);assert.equal(first.is_verified_participant,true);
  await actAs(db,null);
  const result=(await db.query('SELECT public.event_reviews_page($1) AS page',[past])).rows[0].page;
  assert.equal(result.reviewCount,1);assert.equal(result.averageRating,4);assert.equal(result.canReview,false);
  assert.equal(result.reviews[0].userId,undefined);assert.equal(result.reviews[0].isOwn,false);
});
test('private event review summaries do not leak event existence',async()=>{
  await actAs(db,null);assert.equal((await db.query('SELECT public.event_reviews_page($1) AS page',[privateEvent])).rows[0].page,null);
});

test('completed participants cannot forge another reviewer identity in the RPC',async()=>{
  await actAs(db,users[0]);await db.query('SELECT public.complete_event_participation($1,$2)',[past,registration]);
  await actAs(db,users[3]);
  await assert.rejects(db.query('SELECT public.submit_event_review($1,$2)',[past,{...review,userId:users[0]}]),error=>error.code==='22023');
});
test('a changed review retry cannot replace the participant original feedback',async()=>{
  await actAs(db,users[0]);await db.query('SELECT public.complete_event_participation($1,$2)',[past,registration]);
  await actAs(db,users[3]);await db.query('SELECT public.submit_event_review($1,$2)',[past,review]);
  await assert.rejects(db.query('SELECT public.submit_event_review($1,$2)',[past,{...review,comment:'A different review'}]),error=>error.code==='23505');
});
test('authorized attendance reads still enforce bounded pages',async()=>{
  await actAs(db,users[0]);
  await assert.rejects(db.query('SELECT public.event_attendance($1,page_size=>100000)',[past]),error=>error.code==='22023');
});

test('direct participant review publication times come from the database clock',async()=>{
  await actAs(db,users[0]);await db.query('SELECT public.complete_event_participation($1,$2)',[past,registration]);
  await actAs(db,users[3]);
  const row=(await db.query("INSERT INTO public.event_reviews(event_id,organization_id,user_id,rating,organization_score,communication_score,experience_score,transparency_score,comment,created_at) VALUES($1,$2,$3,4,4,4,4,4,'A real review','2000-01-01') RETURNING created_at",[past,org,users[3]])).rows[0];
  const clock=(await db.query('SELECT now() AS moment')).rows[0].moment;
  assert.equal(new Date(row.created_at).toISOString(),new Date(clock).toISOString());
});
test('review cursors paginate equal timestamps without losing rows or changing the aggregate',async()=>{
  for(const user of users.slice(0,3))await db.query("INSERT INTO public.event_registrations(event_id,user_id,status) VALUES($1,$2,'COMPLETED')",[past,user]);
  for(const user of users.slice(0,3)){await actAs(db,user);await db.query('SELECT public.submit_event_review($1,$2)',[past,review]);}
  await actAs(db,null);
  const first=(await db.query('SELECT public.event_reviews_page($1,page_size=>1) AS page',[past])).rows[0].page;
  const cursor=reviewCursorSchema.parse({createdAt:first.reviews[0].createdAt,id:first.reviews[0].id});
  const next=(await db.query('SELECT public.event_reviews_page($1,$2,$3,10) AS page',[past,cursor.createdAt,cursor.id])).rows[0].page;
  assert.equal(first.reviewCount,3);assert.equal(next.reviewCount,3);assert.equal(next.reviews.length,2);
  assert.equal(new Set([...first.reviews,...next.reviews].map(row=>row.id)).size,3);assert.equal(next.averageRating,4);
});

async function saveJournal(overrides={}) {
  return (await db.query('SELECT * FROM public.save_event_journal($1,$2,0)',[past,{...document,...overrides}])).rows[0];
}
test('journal drafts stay private and publication links the correct parent event atomically',async()=>{
  await actAs(db,users[0]);const draft=await saveJournal();
  assert.equal(draft.author_id,users[0]);assert.ok(draft.revision>0);
  await actAs(db,null);assert.equal((await db.query('SELECT public.visible_journal($1) AS journal',[draft.id])).rows[0].journal,null);
  await actAs(db,users[0]);
  const published=(await db.query('SELECT * FROM public.save_event_journal($1,$2,$3,$4)',[past,{...document,status:'PUBLISHED'},draft.revision,draft.id])).rows[0];
  assert.ok(published.published_at);assert.ok(published.revision>draft.revision);
  assert.equal((await db.query('SELECT journal_id FROM public.events WHERE id=$1',[past])).rows[0].journal_id,draft.id);
  await actAs(db,null);
  const visible=(await db.query('SELECT public.visible_journal($1) AS journal',[draft.id])).rows[0].journal;
  assert.equal(visible.title,document.title);assert.equal(visible.canManage,false);assert.equal(visible.authorId,undefined);assert.equal(visible.aiRecap,undefined);
});
test('stale journal edits cannot overwrite a newer revision',async()=>{
  await actAs(db,users[0]);const draft=await saveJournal();
  await db.query('SELECT * FROM public.save_event_journal($1,$2,$3,$4)',[past,{...document,summary:'A newer summary'},draft.revision,draft.id]);
  await assert.rejects(db.query('SELECT * FROM public.save_event_journal($1,$2,$3,$4)',[past,document,draft.revision,draft.id]),error=>error.code==='40001');
});
test('journal creation retries cannot silently create a second event journal',async()=>{
  await actAs(db,users[0]);await saveJournal();
  await assert.rejects(saveJournal(),error=>error.code==='23505');
});
test('an event manager may edit the journal without replacing its original author',async()=>{
  await actAs(db,users[0]);const draft=await saveJournal();
  await actAs(db,users[1]);const changed=(await db.query('SELECT * FROM public.save_event_journal($1,$2,$3,$4)',[past,{...document,content:'An edited narrative.'},draft.revision,draft.id])).rows[0];
  assert.equal(changed.author_id,users[0]);
});
test('another organization owner cannot save this event journal',async()=>{
  await actAs(db,users[4]);await assert.rejects(saveJournal(),error=>error.code==='42501');
});
test('journal payloads cannot select a forged author or verification claim',async()=>{
  await actAs(db,users[0]);await assert.rejects(saveJournal({authorId:users[5]}),error=>error.code==='22023');
});
test('journal media cannot use executable URL schemes',async()=>{
  await actAs(db,users[0]);await assert.rejects(saveJournal({coverUrl:'javascript:alert(1)'}),error=>error.code==='23514');
});
test('published journals in private organizations stay hidden from outsiders',async()=>{
  await actAs(db,users[4]);const journal=(await db.query('SELECT * FROM public.save_event_journal($1,$2,0)',[privateEvent,{...document,status:'PUBLISHED'}])).rows[0];
  await actAs(db,users[0]);assert.equal((await db.query('SELECT public.visible_journal($1) AS journal',[journal.id])).rows[0].journal,null);
});
test('archiving a published journal removes public visibility without deleting its history',async()=>{
  await actAs(db,users[0]);const published=await saveJournal({status:'PUBLISHED'});
  const archived=(await db.query('SELECT * FROM public.save_event_journal($1,$2,$3,$4)',[past,{...document,status:'ARCHIVED'},published.revision,published.id])).rows[0];
  assert.ok(archived.published_at);assert.equal(archived.id,published.id);
  await actAs(db,null);assert.equal((await db.query('SELECT public.visible_journal($1) AS journal',[published.id])).rows[0].journal,null);
});
