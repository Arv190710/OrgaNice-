import { before,after,beforeEach,afterEach,test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase,actAs } from '../helpers/database.mjs';

const student='b1000000-0000-4000-8000-000000000001',peer='b1000000-0000-4000-8000-000000000002',manager='b1000000-0000-4000-8000-000000000003';
const publicOrg='b2000000-0000-4000-8000-000000000001',privateOrg='b2000000-0000-4000-8000-000000000002';
const eventIds=Array.from({length:18},(_,i)=>`b3000000-0000-4000-8000-${String(i+1).padStart(12,'0')}`);
let db;
before(async()=>{
  db=await createDatabase();
  for(const [id,name] of [[student,'Activity Student'],[peer,'Activity Peer'],[manager,'Activity Manager']])await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)',[id,`${id.slice(-1)}@activity.example.test`,{full_name:name}]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)",[manager]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public,created_by) VALUES($1,'Public Activity Club','public-activity-club','Campus',true,$3),($2,'Private Activity Marker','private-activity-club','Campus',false,$3)",[publicOrg,privateOrg,manager]);
  for(const org of [publicOrg,privateOrg])await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES($1,$2,'ORG_OWNER','ACTIVE')",[org,manager]);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES($1,$2,'ORG_MEMBER','ACTIVE')",[privateOrg,student]);
  const statuses=['UPCOMING','ONGOING','COMPLETED','WITHDRAWN','CANCELLED','UPCOMING','COMPLETED','WITHDRAWN'];
  const roles=['PARTICIPANT','VOLUNTEER','COMPETITOR','PARTICIPANT','PARTICIPANT','JUDGE','COMMITTEE_MEMBER','PROMOTER'];
  for(let i=0;i<eventIds.length;i++){
    await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,fee,max_participants) VALUES($1,$2,$3,$4,'WORKSHOP','Activity projection event','2099-01-02','09:00','Campus','2099-01-01T12:00:00Z',0,100)",[eventIds[i],i>=5&&i<=7?privateOrg:publicOrg,`Profile Activity ${i+1}`,`profile-activity-${i+1}`]);
    await db.query('INSERT INTO public.event_registrations(event_id,user_id,role,status,registered_at,completed_at,completed_by) VALUES($1,$2,$3,$4,$5,$6,$7)',[eventIds[i],student,roles[i]||'EVENT_ORGANIZER',statuses[i]||'UPCOMING',`2026-01-${String(i+1).padStart(2,'0')}T12:00:00Z`,[2,6].includes(i)?'2026-02-01T12:00:00Z':null,[2,6].includes(i)?manager:null]);
  }
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('BEGIN');await actAs(db,student);});
afterEach(async()=>{await db.exec('ROLLBACK');});
const read=async({key=student,status='ALL',before=null,event=null,size=25,undated=false}={})=>(await db.query('SELECT public.visible_profile_participation($1,$2,$3,$4,$5,$6) AS value',[key,status,before,event,size,undated])).rows[0].value;
const share=async(choice='PUBLIC')=>db.query("UPDATE public.profiles SET field_visibility=jsonb_set(field_visibility,'{registeredEvents}',to_jsonb($2::text)) WHERE id=$1",[student,choice]);
async function connect(){await actAs(db,peer);const sent=(await db.query("SELECT public.change_network_connection($1,'REQUEST') AS value",[student])).rows[0].value;await actAs(db,student);await db.query("SELECT public.change_network_connection($1,'ACCEPT',$2,'PENDING')",[peer,sent.connectionId]);return sent;}

test('owner sees all personal statuses/roles even when event history is private',async()=>{
  await share('PRIVATE');const page=await read();assert.equal(page.entries.length,18);assert.equal(page.visibility,'PRIVATE');assert.ok(page.entries.some(row=>row.status==='ONGOING'));assert.ok(page.entries.some(row=>row.role==='JUDGE'));assert.ok(page.entries.some(row=>row.status==='WITHDRAWN'));assert.ok(!JSON.stringify(page).includes('completed_by'));assert.ok(!JSON.stringify(page).includes(manager));
});
test('anonymous private history denies NULL-valued ownership predicates',async()=>{
  await share('PRIVATE');await actAs(db,null);assert.equal(await read(),null);
});
test('anonymous and stranger readers cannot see the default connections-only history',async()=>{
  await actAs(db,null);assert.equal(await read(),null);await actAs(db,peer);assert.equal(await read(),null);
});
test('pending requests do not unlock participation',async()=>{
  await actAs(db,peer);await db.query("SELECT public.change_network_connection($1,'REQUEST')",[student]);assert.equal(await read(),null);
});
test('approved connections unlock shared history but do not expose private organization events',async()=>{
  await connect();await actAs(db,peer);const page=await read();assert.equal(page.entries.length,13);assert.equal(page.visibility,null);assert.ok(!JSON.stringify(page).includes('Private Activity Marker'));assert.ok(!page.entries.some(row=>['WITHDRAWN','CANCELLED'].includes(row.status)));assert.ok(!page.entries.some(row=>[eventIds[5],eventIds[6]].includes(row.eventId)));
});
test('disconnect immediately revokes a connections-only history projection',async()=>{
  await connect();await actAs(db,peer);const relation=(await db.query('SELECT public.network_relationship($1) AS value',[student])).rows[0].value;await db.query("SELECT public.change_network_connection($1,'DISCONNECT',$2,'CONNECTED')",[student,relation.connectionId]);assert.equal(await read(),null);
});
test('public sharing exposes only visible active/completed events, with safe roles and no attendee identifiers',async()=>{
  await share();await actAs(db,null);const page=await read();assert.equal(page.entries.length,13);assert.equal(page.entries.find(row=>row.eventId===eventIds[2]).role,'COMPETITOR');assert.equal(page.entries.find(row=>row.eventId===eventIds[1]).status,'ONGOING');assert.equal(page.visibility,null);const payload=JSON.stringify(page);for(const marker of [student,peer,manager,'user_id','completed_by','@activity.example.test','Private Activity Marker'])assert.ok(!payload.includes(marker),marker);
});
test('private sharing remains hidden even from approved connections and scoped organizers',async()=>{
  await connect();await share('PRIVATE');await actAs(db,peer);assert.equal(await read(),null);await actAs(db,manager);assert.equal(await read(),null);
});
test('organization membership unlocks that event only after profile history visibility allows it',async()=>{
  await share();await actAs(db,manager);assert.equal((await read()).entries.length,15);await actAs(db,student);await share('PRIVATE');await actAs(db,manager);assert.equal(await read(),null);
});
test('unlisted profiles deny public activity even when the field itself is public',async()=>{
  await share();await db.query('UPDATE public.profiles SET is_discoverable=false WHERE id=$1',[student]);await actAs(db,null);assert.equal(await read(),null);await actAs(db,peer);assert.equal(await read(),null);
});
test('unknown profiles never fall back to the requesting account',async()=>{assert.equal(await read({key:'b1000000-0000-4000-8000-000000000099'}),null);});
test('a departed owner retains their participation reference without retaining private event metadata',async()=>{
  await db.query("SELECT public.change_own_membership($1,'LEAVE')",[privateOrg]);const entries=(await read()).entries;const privateEntry=entries.find(row=>row.eventId===eventIds[5]);assert.equal(privateEntry.available,false);assert.equal(privateEntry.title,'Private event');assert.equal(privateEntry.eventDate,null);assert.equal(privateEntry.organizationName,null);assert.equal(privateEntry.role,'JUDGE');assert.ok(!JSON.stringify(entries).includes('Private Activity Marker'));
});
test('withdrawn/cancelled filters are owner-only and never expose inactive public registrations to visitors',async()=>{
  await share();assert.equal((await read({status:'WITHDRAWN'})).entries.length,2);await actAs(db,null);assert.deepEqual((await read({status:'WITHDRAWN'})).entries,[]);assert.deepEqual((await read({status:'CANCELLED'})).entries,[]);
});
test('visibility and status filters precede keyset limits without skips or duplicates',async()=>{
  await share();await actAs(db,null);const ids=[];let cursor;
  for(let i=0;i<10;i++){const page=await read({size:3,before:cursor?.registeredAt,event:cursor?.eventId});if(!page.entries.length)break;ids.push(...page.entries.map(row=>row.eventId));cursor=page.entries.at(-1);}
  assert.equal(ids.length,13);assert.equal(new Set(ids).size,13);assert.deepEqual(ids,(await read()).entries.map(row=>row.eventId));const completed=await read({status:'COMPLETED',size:1});assert.equal(completed.entries[0].eventId,eventIds[2]);
});
test('pages handle equal registration timestamps by event UUID',async()=>{
  await db.exec('RESET ROLE');await db.query("UPDATE public.event_registrations SET registered_at='2026-01-01T12:00:00Z' WHERE user_id=$1",[student]);await actAs(db,student);const first=(await read({size:2})).entries,next=(await read({size:2,before:first[1].registeredAt,event:first[1].eventId})).entries;assert.equal(new Set([...first,...next].map(row=>row.eventId)).size,4);assert.ok(next[0].eventId<first[1].eventId);
});
for(const args of [{status:'UNKNOWN'},{before:'2026-01-01T00:00:00Z'},{event:eventIds[0]},{before:'infinity',event:eventIds[0]}])test(`reject malformed participation filters ${JSON.stringify(args)}`,async()=>{await assert.rejects(read(args),e=>e.code==='22023');});
test('owner query is bounded and an empty profile has a meaningful empty projection',async()=>{assert.equal((await read({size:0})).entries.length,1);await actAs(db,peer);assert.deepEqual((await read({key:peer})).entries,[]);});
test('direct RPC page sizes are capped even when a profile has many registrations',async()=>{
  await db.exec('RESET ROLE');
  await db.query("INSERT INTO public.events(id,organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,fee,max_participants) SELECT md5('participation-page:'||n::text)::uuid,$1,'Page event '||n,'page-event-'||n,'WORKSHOP','Bounded profile pages','2099-01-02','09:00','Campus','2099-01-01T12:00:00Z',0,100 FROM generate_series(1,30) n",[publicOrg]);
  await db.query("INSERT INTO public.event_registrations(event_id,user_id) SELECT id,$1 FROM public.events WHERE slug LIKE 'page-event-%'",[student]);await actAs(db,student);assert.equal((await read({size:100000})).entries.length,25);
});
test('missing registration timestamps remain visible after dated entries without fabricated dates',async()=>{
  await db.exec('RESET ROLE');await db.query('UPDATE public.event_registrations SET registered_at=NULL WHERE event_id=ANY($1::uuid[])',[eventIds.slice(0,2)]);await actAs(db,student);const rows=(await read()).entries;assert.equal(rows.length,18);assert.ok(rows.slice(0,16).every(row=>row.registeredAt));assert.ok(rows.slice(16).every(row=>row.registeredAt===null));
});
test('undated cursors page legacy records without skips and follow the end of dated history',async()=>{
  await db.exec('RESET ROLE');await db.query('UPDATE public.event_registrations SET registered_at=NULL WHERE user_id=$1',[student]);await actAs(db,student);const ids=[];let last;
  for(let i=0;i<8;i++){const rows=(await read({size:3,event:last?.eventId,undated:Boolean(last)})).entries;if(!rows.length)break;ids.push(...rows.map(row=>row.eventId));last=rows.at(-1);}
  assert.equal(ids.length,18);assert.equal(new Set(ids).size,18);assert.equal((await read({size:25,before:'2026-01-01T00:00:00Z',event:eventIds[0]})).entries.length,18);
});
test('non-finite legacy registration, completion and event dates never reach date renderers',async()=>{
  await db.exec('RESET ROLE');await db.query("UPDATE public.event_registrations SET registered_at='infinity',completed_at='-infinity' WHERE event_id=$1",[eventIds[0]]);await db.query("UPDATE public.events SET event_date='infinity' WHERE id=$1",[eventIds[0]]);await actAs(db,student);const row=(await read()).entries.find(row=>row.eventId===eventIds[0]);assert.equal(row.registeredAt,null);assert.equal(row.completedAt,null);assert.equal(row.eventDate,null);
});
for(const args of [{undated:true},{undated:true,event:eventIds[0],before:'2026-01-01T00:00:00Z'}])test(`undated cursors reject ambiguous date/id combinations ${JSON.stringify(args)}`,async()=>{await assert.rejects(read(args),e=>e.code==='22023');});
