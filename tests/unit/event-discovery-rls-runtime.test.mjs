import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const users = Array.from({length:4},(_,i)=>`91000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
const orgs = ['92000000-0000-4000-8000-000000000001','92000000-0000-4000-8000-000000000002'];
const events = Array.from({length:4},(_,i)=>`93000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
let db;
before(async()=>{
  db=await createDatabase();
  for(let i=0;i<users.length;i++){
    await db.query('INSERT INTO auth.users(id) VALUES($1)',[users[i]]);
    await db.query('INSERT INTO public.profiles(id,email,full_name,handle,role) VALUES($1,$2,$3,$4,$5)',[users[i],`event${i}@example.test`,`Event User ${i}`,`event-user-${i}`,i===3?'PLATFORM_ADMIN':'GENERAL_USER']);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[users[3]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public) VALUES($1,'Public Science Society','public-science','Academic',true),($2,'Private Society','private-society','Academic',false)",orgs);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role) VALUES($1,$2,'ORG_OWNER'),($3,$2,'ORG_OWNER')",[orgs[0],users[0],orgs[1]]);
  for(let i=0;i<events.length;i++){
    await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles,fee,is_online) VALUES($1,$2,$3,$4,$5,$6,current_date+$7::int,'09:00','Campus',now()+interval '2 days',2,ARRAY['PARTICIPANT','VOLUNTEER'],$8,$9)",
      [events[i],i===3?orgs[1]:orgs[0],['Robotics Workshop','Student Concert','Past Symposium','Private Robotics'][i],`discovery-${i}`,i===1?'CONCERT':'ACADEMIC',`Event details ${'content '.repeat(80)}`,i===2?-10:5,i===1?10000:0,i===1]);
  }
  await db.query("INSERT INTO public.event_registrations(event_id,user_id,role,status) VALUES($1,$2,'PARTICIPANT','UPCOMING'),($1,$3,'VOLUNTEER','WITHDRAWN')",[events[0],users[1],users[2]]);
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async()=>{await db?.close();});beforeEach(async()=>{await db.exec('BEGIN');});afterEach(async()=>{await db.exec('ROLLBACK');});

test('anonymous discovery excludes private organizations and other attendees identities',async()=>{
  await actAs(db,null);
  assert.equal((await db.query('SELECT * FROM public.events')).rows.length,0,'raw events are not a public read surface');
  const rows=(await db.query('SELECT * FROM public.visible_events()')).rows;
  assert.deepEqual(rows.map(row=>row.id),events.slice(0,2));
  const robotics=rows.find(row=>row.id===events[0]);
  assert.equal(Number(robotics.registered_count),1);
  assert.equal(robotics.viewer_role,null);assert.equal(robotics.viewer_status,null);assert.equal(robotics.can_manage,false);
  assert.equal(robotics.user_id,undefined);assert.equal(robotics.email,undefined);assert.ok(robotics.description.length<=300);
});

test('private event detail is invisible to outsiders, visible to active members',async()=>{
  await actAs(db,users[1]);
  const query='SELECT * FROM public.visible_events(event_key=>$1,period_filter=>\'ALL\')';
  assert.equal((await db.query(query,[events[3]])).rows.length,0);
  await actAs(db,users[0]);
  const row=(await db.query(query,[events[3]])).rows[0];
  assert.equal(row.can_manage,true);assert.ok(row.description.length>300);
});

test('UUID lookups cannot be shadowed by another events slug',async()=>{
  await actAs(db,users[0]);
  await db.query('UPDATE public.events SET slug=$1 WHERE id=$2',[events[3],events[0]]);
  await actAs(db,null);
  assert.equal((await db.query('SELECT id FROM public.visible_events(event_key=>$1)',[events[3]])).rows.length,0);
  assert.equal((await db.query('SELECT id FROM public.visible_events(event_key=>$1)',[events[0]])).rows[0].id,events[0]);
});

test('the viewer sees only their own participation, including after withdrawal',async()=>{
  await actAs(db,users[1]);
  const row=(await db.query('SELECT * FROM public.visible_events(event_key=>$1)',[events[0]])).rows[0];
  assert.equal(row.viewer_role,'PARTICIPANT');assert.equal(row.viewer_status,'UPCOMING');
  await db.query('SELECT public.withdraw_from_event($1)',[events[0]]);
  const withdrawn=(await db.query('SELECT * FROM public.visible_events(event_key=>$1)',[events[0]])).rows[0];
  assert.equal(withdrawn.viewer_status,'WITHDRAWN');assert.equal(Number(withdrawn.registered_count),0);
});

test('full text, category, fee, format and history filters operate on the actual SQL',async()=>{
  await actAs(db,null);
  assert.deepEqual((await db.query("SELECT id FROM public.visible_events(search_text=>'robotics')")).rows.map(row=>row.id),[events[0]]);
  assert.deepEqual((await db.query("SELECT id FROM public.visible_events(category_filter=>'CONCERT',format_filter=>'ONLINE',fee_filter=>'PAID')")).rows.map(row=>row.id),[events[1]]);
  assert.deepEqual((await db.query("SELECT id FROM public.visible_events(period_filter=>'PAST')")).rows.map(row=>row.id),[events[2]]);
});

test('date and UUID cursors do not skip or duplicate events on the same date',async()=>{
  await actAs(db,null);
  const first=(await db.query('SELECT * FROM public.visible_events(page_size=>1)')).rows[0];
  const next=(await db.query('SELECT * FROM public.visible_events(after_date=>$1,after_id=>$2,page_size=>1)',[first.event_date,first.id])).rows[0];
  assert.equal(first.id,events[0]);assert.equal(next.id,events[1]);
  assert.equal((await db.query('SELECT * FROM public.visible_events(after_date=>$1,after_id=>$2)',[next.event_date,next.id])).rows.length,0);
});

test('unsupported filters and unbounded page sizes are rejected by the database',async()=>{
  await actAs(db,null);
  await assert.rejects(db.query('SELECT * FROM public.visible_events(page_size=>100000)'),error=>error.code==='22023');
});

test('the event boundary rejects negative capacity even for an authorized organizer',async()=>{
  await actAs(db,users[0]);
  await assert.rejects(db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) SELECT organization_id,title,slug||'-invalid',category,description,event_date,event_time,location,registration_deadline,-1,registration_roles FROM public.events WHERE id=$1",[events[0]]),error=>error.code==='23514');
});

test('public registration roles cannot include organizer or judge privileges',async()=>{
  await actAs(db,users[0]);
  await assert.rejects(db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) SELECT organization_id,title,slug||'-invalid',category,description,event_date,event_time,location,registration_deadline,max_participants,ARRAY['JUDGE'] FROM public.events WHERE id=$1",[events[0]]),error=>error.code==='23514');
});

test('an owner can explicitly publish or hide their organization and its events',async()=>{
  await actAs(db,users[0]);
  await db.query('SELECT public.set_organization_visibility($1,true)',[orgs[1]]);
  await actAs(db,null);
  assert.equal((await db.query('SELECT * FROM public.visible_events(event_key=>$1)',[events[3]])).rows[0].is_public,true);
  await actAs(db,users[0]);
  await db.query('SELECT public.set_organization_visibility($1,false)',[orgs[1]]);
  await actAs(db,null);
  assert.equal((await db.query('SELECT * FROM public.visible_events(event_key=>$1)',[events[3]])).rows.length,0);
});

test('an unrelated account cannot publish a private organization',async()=>{
  await actAs(db,users[1]);
  await assert.rejects(db.query('SELECT public.set_organization_visibility($1,true)',[orgs[1]]),error=>error.code==='42501');
});

test('the visibility RPC requires scoped membership even for platform administrators',async()=>{
  await actAs(db,users[3]);
  await assert.rejects(db.query('SELECT public.set_organization_visibility($1,true)',[orgs[1]]),error=>error.code==='42501');
});

test('a private organization published journal is not readable by an anonymous visitor',async()=>{
  await actAs(db,users[0]);
  await db.query("INSERT INTO public.event_journals(event_id,organization_id,author_id,title,summary,content,status) VALUES($1,$2,$3,'Private retrospective','Summary','Members only','PUBLISHED')",[events[3],orgs[1],users[0]]);
  await actAs(db,null);
  assert.equal((await db.query('SELECT id FROM public.event_journals WHERE event_id=$1',[events[3]])).rows.length,0);
});

test('registration role arrays cannot create nested public choices',async()=>{
  await actAs(db,users[0]);
  await assert.rejects(db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) SELECT organization_id,title,slug||'-invalid',category,description,event_date,event_time,location,registration_deadline,max_participants,ARRAY[['PARTICIPANT'],['VOLUNTEER']] FROM public.events WHERE id=$1",[events[0]]),error=>error.code==='23514');
});

test('registration role arrays cannot create duplicate public choices',async()=>{
  await actAs(db,users[0]);
  await assert.rejects(db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,max_participants,registration_roles) SELECT organization_id,title,slug||'-invalid',category,description,event_date,event_time,location,registration_deadline,max_participants,ARRAY['PARTICIPANT','PARTICIPANT'] FROM public.events WHERE id=$1",[events[0]]),error=>error.code==='23514');
});

test('verified representation remains public even if the old visibility flag is false',async()=>{
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,true)",[users[3]]);
  await db.query("UPDATE public.organizations SET verified_status='VERIFIED' WHERE id=$1",[orgs[1]]);
  await actAs(db,null);
  const row=(await db.query('SELECT * FROM public.visible_events(event_key=>$1)',[events[3]])).rows[0];
  assert.equal(row.is_public,true);assert.equal(row.organizer_verified,true);
  await actAs(db,users[0]);
  await assert.rejects(db.query('SELECT public.set_organization_visibility($1,false)',[orgs[1]]),error=>error.code==='23514');
});
