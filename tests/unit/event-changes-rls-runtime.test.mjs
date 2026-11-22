import {before,after,beforeEach,afterEach,test} from 'node:test';
import assert from 'node:assert/strict';
import {createDatabase,actAs} from '../helpers/database.mjs';
import {loadTypescript} from '../helpers/load-typescript.mjs';
const {eventChangeSchema}=loadTypescript('src/lib/event-management.ts');
const users=Array.from({length:7},(_,i)=>`b1000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const org='b2000000-0000-4000-8000-000000000001',privateOrg='b2000000-0000-4000-8000-000000000002';
const event='b3000000-0000-4000-8000-000000000001',hidden='b3000000-0000-4000-8000-000000000002';
const document={title:'Updated workshop',description:'Current organizer details.',category:'WORKSHOP',date:'2099-01-02',time:'09:30',location:'Campus Lab',isOnline:false,registrationDeadline:'2099-01-01T12:00:00Z',fee:0,maxParticipants:10,registrationRoles:['PARTICIPANT'],posterUrl:''};
let db;
before(async()=>{
  db=await createDatabase();
  for(let i=0;i<users.length;i++){
    await db.query('INSERT INTO auth.users(id) VALUES($1)',[users[i]]);
    await db.query('INSERT INTO public.profiles(id,email,full_name,handle,role) VALUES($1,$2,$3,$4,$5)',[users[i],`change${i}@example.test`,`Person ${i}`,`change-${i}`,i===6?'PLATFORM_ADMIN':'GENERAL_USER']);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[users[6]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public) VALUES($1,'Event Society','event-changes','Academic',true),($2,'Private Society','event-private','Academic',false)",[org,privateOrg]);
  for(const [index,organization,role] of [[0,org,'ORG_OWNER'],[1,org,'ORG_ADMIN'],[2,org,'EVENT_MANAGER'],[3,org,'TREASURER'],[5,privateOrg,'ORG_OWNER']])await db.query('INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES($1,$2,$3)',[organization,users[index],role]);
  for(const [id,organization,slug] of [[event,org,'editable-workshop'],[hidden,privateOrg,'hidden-workshop']])await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,fee) VALUES($1,$2,'Original workshop',$3,'WORKSHOP','Original details','2099-01-02','09:30','Campus Lab','2099-01-01T12:00:00Z',10,0)",[id,organization,slug]);
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('BEGIN');});afterEach(async()=>{await db.exec('ROLLBACK');});
async function expectRejected(action,predicate) {
  await db.exec('SAVEPOINT rejected_change');
  try {await assert.rejects(action,predicate);} finally {await db.exec('ROLLBACK TO SAVEPOINT rejected_change; RELEASE SAVEPOINT rejected_change');}
}
const save=(overrides={},revision=1)=>db.query('SELECT * FROM public.save_event_details($1,$2,$3)',[event,{...document,...overrides},revision]);
const cancel=(reason='Venue unavailable.',revision=1)=>db.query('SELECT * FROM public.cancel_event($1,$2,$3)',[event,reason,revision]);
async function registration(index=4,status='UPCOMING') {return (await db.query('INSERT INTO public.event_registrations(event_id,user_id,status) VALUES($1,$2,$3) RETURNING *',[event,users[index],status])).rows[0];}

for(const [index,name] of [[0,'owner'],[1,'administrator'],[2,'event manager']])test(`${name} saves scoped details and keeps identity/address fixed`,async()=>{
  await actAs(db,users[index]);const row=(await save()).rows[0];
  assert.equal(row.title,document.title);assert.equal(row.revision,2);assert.equal(row.slug,'editable-workshop');assert.equal(row.organization_id,org);assert.equal(row.cancelled_at,null);
});
for(const [index,name] of [[3,'treasurer'],[4,'participant'],[5,'other organization owner'],[6,'platform admin without membership']])test(`${name} cannot edit or cancel this event`,async()=>{
  await actAs(db,users[index]);await expectRejected(()=>save(),e=>e.code==='42501');await expectRejected(()=>cancel(),e=>e.code==='42501');
});
test('anonymous callers cannot invoke mutation functions',async()=>{await actAs(db,null);await expectRejected(()=>save(),e=>e.code==='42501');await expectRejected(()=>cancel(),e=>e.code==='42501');});
test('direct manager updates and deletion cannot bypass revision or erase history',async()=>{
  await actAs(db,users[0]);
  assert.equal((await db.query("UPDATE public.events SET title='Bypass',cancelled_at=now() WHERE id=$1 RETURNING id",[event])).rows.length,0);
  assert.equal((await db.query('DELETE FROM public.events WHERE id=$1 RETURNING id',[event])).rows.length,0);
});
test('stale edits and stale cancellation cannot replace current details',async()=>{
  await actAs(db,users[0]);await save();await expectRejected(()=>save({title:'Stale'}),e=>e.code==='40001');await expectRejected(()=>cancel(),e=>e.code==='40001');
});
test('forged identity, cancellation actor and unknown document fields are rejected',async()=>{
  await actAs(db,users[0]);
  for(const overrides of [{organizationId:privateOrg},{slug:'moved-address'},{cancelledBy:users[4]},{revision:200}])await expectRejected(()=>save(overrides),e=>e.code==='22023');
});
test('invalid or oversized documents fail at the database boundary',async()=>{
  await actAs(db,users[0]);
  for(const doc of [null,[],{}, {...document,description:'a'.repeat(20000)}, {...document,isOnline:'false'}, {...document,registrationRoles:'PARTICIPANT'}, {...document,posterUrl:'javascript:alert(1)'}, {...document,registrationDeadline:'infinity'}, {...document,category:'FORGED'}])await expectRejected(()=>db.query('SELECT public.save_event_details($1,$2,1)',[event,doc]),e=>['22023','23514'].includes(e.code));
});
test('capacity cannot drop below existing active registrations',async()=>{
  await registration(3);await registration(4);await actAs(db,users[0]);await expectRejected(()=>save({maxParticipants:1}),e=>e.code==='23514');
  assert.equal((await save({maxParticipants:2})).rows[0].max_participants,2);
});
test('fee changes cannot rewrite active participant terms',async()=>{
  await registration();await actAs(db,users[0]);await expectRejected(()=>save({fee:50000}),e=>e.code==='23514');
});
test('withdrawn and cancelled records do not reserve capacity or lock fees',async()=>{
  await registration(3,'WITHDRAWN');await registration(4,'CANCELLED');await actAs(db,users[0]);assert.equal(Number((await save({fee:50000,maxParticipants:1})).rows[0].fee),50000);
});
test('registration deadline cannot follow the event start',async()=>{
  await actAs(db,users[0]);await expectRejected(()=>save({registrationDeadline:'2099-01-03T12:00:00Z'}),e=>e.code==='23514');
});
test('completed participation prevents schedule changes while allowing descriptive corrections',async()=>{
  await registration(4,'COMPLETED');await actAs(db,users[0]);await expectRejected(()=>save({date:'2099-01-03'}),e=>e.code==='23514');assert.equal((await save()).rows[0].title,document.title);
});
test('events that have started cannot be moved into the future',async()=>{
  await db.query("UPDATE public.events SET event_date='2000-01-01',registration_deadline='1999-12-31' WHERE id=$1",[event]);
  await actAs(db,users[0]);await expectRejected(()=>save({},2),e=>e.code==='23514');
});
test('removing a future registration role preserves roles already recorded',async()=>{
  await db.query("UPDATE public.events SET registration_roles=ARRAY['PARTICIPANT','VOLUNTEER'] WHERE id=$1",[event]);await registration();
  await actAs(db,users[0]);await save({registrationRoles:['VOLUNTEER']},2);
  assert.equal((await db.query('SELECT role FROM public.event_registrations WHERE event_id=$1',[event])).rows[0].role,'PARTICIPANT');
});
test('cancellation retains completed/withdrawn records and changes only active registrations',async()=>{
  const records=[];for(const [index,status] of [[0,'UPCOMING'],[1,'ONGOING'],[3,'WITHDRAWN'],[4,'COMPLETED']])records.push(await registration(index,status));
  await actAs(db,users[0]);const row=(await cancel()).rows[0];assert.equal(row.revision,2);assert.equal(row.cancelled_by,users[0]);assert.ok(row.cancelled_at);
  await db.exec('RESET ROLE');const rows=(await db.query('SELECT id,status,role,registered_at FROM public.event_registrations WHERE event_id=$1',[event])).rows;
  assert.equal(rows.length,4);for(const original of records){const current=rows.find(row=>row.id===original.id);assert.equal(current.status,['UPCOMING','ONGOING'].includes(original.status)?'CANCELLED':original.status);assert.equal(current.role,original.role);assert.equal(String(current.registered_at),String(original.registered_at));}
});
test('exact cancellation retries retain the original actor, revision and timestamp',async()=>{
  await actAs(db,users[0]);const first=(await cancel()).rows[0];await actAs(db,users[2]);const retry=(await cancel()).rows[0];
  assert.equal(retry.cancelled_by,users[0]);assert.equal(retry.revision,first.revision);assert.equal(String(retry.cancelled_at),String(first.cancelled_at));await expectRejected(()=>cancel('Changed reason.',2),e=>e.code==='23514');
});
test('cancelled events reject new registration, resurrection, attendance and edits',async()=>{
  const row=await registration();await actAs(db,users[0]);await cancel();await expectRejected(()=>save({},2),e=>e.code==='23514');
  await expectRejected(()=>db.query('SELECT public.complete_event_participation($1,$2)',[event,row.id]),e=>e.code==='23514');
  await actAs(db,users[4]);await expectRejected(()=>db.query('SELECT public.register_for_event($1)',[event]),e=>e.code==='23514');await expectRejected(()=>db.query('SELECT public.withdraw_from_event($1)',[event]),e=>e.code==='23514');
});
test('cancellation reasons must be present and bounded',async()=>{
  await actAs(db,users[0]);for(const reason of [null,'   ','x'.repeat(501)])await expectRejected(()=>cancel(reason),e=>e.code==='22023');
});
test('public lifecycle projection excludes the actor and all private event rows',async()=>{
  await actAs(db,users[0]);await cancel();await actAs(db,null);
  const rows=(await db.query('SELECT public.event_lifecycle($1) AS event',[[event,hidden]])).rows;assert.equal(rows.length,1);assert.equal(rows[0].event.cancellation_reason,'Venue unavailable.');assert.equal(rows[0].event.cancelled_by,undefined);assert.equal(rows[0].event.online_link,undefined);assert.equal(rows[0].event.user_id,undefined);assert.equal(rows[0].event.id,event);
});
test('lifecycle projection is bounded and handles an empty batch',async()=>{
  await actAs(db,null);assert.equal((await db.query('SELECT * FROM public.event_lifecycle($1)',[[]])).rows.length,0);await expectRejected(()=>db.query('SELECT * FROM public.event_lifecycle($1)',[Array(51).fill(event)]),e=>e.code==='22023');
});
test('event change model rejects extra identity, oversized cancellation and invalid drafts',()=>{
  assert.equal(eventChangeSchema.safeParse({action:'SAVE',expectedRevision:1,document}).success,true);
  for(const input of [{action:'SAVE',expectedRevision:1,document:{...document,organizationId:org}},{action:'CANCEL',expectedRevision:1,reason:'x'.repeat(501)},{action:'SAVE',expectedRevision:0,document},{action:'SAVE',expectedRevision:1,document:{...document,registrationRoles:[]}},{action:'SAVE',expectedRevision:1,document:{...document,posterUrl:'javascript:alert(1)'}}])assert.equal(eventChangeSchema.safeParse(input).success,false);
});

test('upcoming participants retain their records when the future schedule changes',async()=>{
  const row=await registration();await actAs(db,users[0]);const changed=(await save({date:'2099-01-03',time:'10:00'})).rows[0];
  assert.equal(changed.event_time,'10:00');assert.equal((await db.query('SELECT status FROM public.event_registrations WHERE id=$1',[row.id])).rows[0].status,'UPCOMING');
});
test('malformed calendar dates fail as invalid input without aborting a valid editor retry',async()=>{
  await actAs(db,users[0]);await expectRejected(()=>save({date:'2099-02-31'}),e=>e.code==='22023');assert.equal((await save()).rows[0].revision,2);
});
test('cancellation retains previously published reviews and journals',async()=>{
  await registration(4,'COMPLETED');await actAs(db,users[4]);
  await db.query('SELECT public.submit_event_review($1,$2)',[event,{rating:4,organizationScore:4,communicationScore:4,experienceScore:4,transparencyScore:4,comment:'Recorded participant feedback.'}]);
  await actAs(db,users[0]);
  const journal=(await db.query('SELECT * FROM public.save_event_journal($1,$2,0)',[event,{title:'Workshop record',summary:'Organizer retrospective.',content:'Retained narrative.',coverUrl:'',galleryUrls:[],metrics:[],milestones:[],sponsors:[],lessonsLearned:[],status:'PUBLISHED'}])).rows[0];
  await cancel('Venue unavailable.',2);await actAs(db,null);
  assert.equal((await db.query('SELECT public.visible_journal($1) AS journal',[journal.id])).rows[0].journal.title,'Workshop record');
  assert.equal((await db.query('SELECT public.event_reviews_page($1) AS page',[event])).rows[0].page.reviewCount,1);
});

test('final lifecycle details and revision agree and discovery descriptions stay bounded',async()=>{
  await actAs(db,users[0]);await save({description:'D'.repeat(6000)});
  const full=(await db.query('SELECT public.event_lifecycle($1,true) AS event',[[event]])).rows[0].event;
  const summary=(await db.query('SELECT public.event_lifecycle($1) AS event',[[event]])).rows[0].event;
  assert.equal(full.title,document.title);assert.equal(full.revision,2);assert.equal(full.description.length,6000);assert.equal(summary.description.length,300);assert.equal(summary.revision,2);
});
