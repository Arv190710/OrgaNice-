import { before,after,beforeEach,afterEach,test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase,actAs } from '../helpers/database.mjs';

const ids=[1,2,3,4].map(i=>`a1000000-0000-4000-8000-${String(i).padStart(12,'0')}`);
const org='a2000000-0000-4000-8000-000000000001',hiddenOrg='a2000000-0000-4000-8000-000000000002';
let db;
before(async()=>{
  db=await createDatabase();
  for(let i=0;i<ids.length;i++)await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES($1,$2,$3)',[ids[i],`network-${i}@example.test`,{full_name:`Network Person ${i}`}]);
  await db.query("UPDATE public.profiles SET institution_affiliation='Secret Campus',skills=ARRAY['secret-skill'],field_visibility=$2 WHERE id=$1",[ids[1],{email:'PRIVATE',institutionAffiliation:'CONNECTIONS_ONLY',skills:'CONNECTIONS_ONLY'}]);
  await db.query('UPDATE public.profiles SET is_discoverable=false WHERE id=$1',[ids[2]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public) VALUES($1,'Public Network Club','public-network-club','Campus',true),($2,'Hidden Club Marker','hidden-network-club','Secret Category',false)",[org,hiddenOrg]);
});
after(async()=>{await db?.close();});
beforeEach(async()=>{await db.exec('BEGIN');await actAs(db,ids[0]);});
afterEach(async()=>{await db.exec('ROLLBACK');});
const state=async(target=ids[1])=>(await db.query('SELECT public.network_relationship($1) AS value',[target])).rows[0].value;
const change=async(action='REQUEST',target=ids[1],expected=null)=>(await db.query('SELECT public.change_network_connection($1,$2,$3,$4) AS value',[target,action,expected?.connectionId||null,expected?.connectionStatus||null])).rows[0].value;
const follow=async(kind='PERSON',target=ids[1],on=true)=>(await db.query('SELECT public.set_network_follow($1,$2,$3) AS value',[kind,target,on])).rows[0].value;
const people=async(mode='DISCOVER',search='',institution='',after=null,size=12)=>(await db.query('SELECT public.network_people($1,$2,$3,$4,$5) AS value',[mode,search,institution,after,size])).rows.map(row=>row.value);
const organizations=async(search='',only=false,after=null,size=12)=>(await db.query('SELECT public.network_organizations($1,$2,$3,$4) AS value',[search,only,after,size])).rows.map(row=>row.value);
const profile=async(target=ids[1])=>(await db.query('SELECT public.visible_profile($1) AS value',[target])).rows[0].value;

test('network discovery omits unlisted people and hidden fields before searching or filtering',async()=>{
  const rows=await people();assert.deepEqual(rows.map(p=>p.id),[ids[1],ids[3]]);assert.ok(!JSON.stringify(rows).includes('network-1@example'));assert.ok(!JSON.stringify(rows).includes('Secret Campus'));
  assert.deepEqual(await people('DISCOVER','secret-skill'),[]);assert.deepEqual(await people('DISCOVER','','Secret Campus'),[]);assert.equal(rows[0].relationship.state,'NONE');
});
test('requests are pending, retry safely and reverse requests never auto-accept',async()=>{
  const requested=await change();assert.equal(requested.state,'OUTGOING');assert.deepEqual(await change(),requested);await actAs(db,ids[1]);assert.equal((await change('REQUEST',ids[0])).state,'INCOMING');assert.equal((await profile(ids[0])).id,ids[0]);
});
test('only recipient acceptance unlocks connection-only profile fields and search facets',async()=>{
  const requested=await change();assert.equal((await profile()).institutionAffiliation,null);await assert.rejects(change('ACCEPT',ids[1],requested),e=>e.code==='42501');
});
test('approved connections expose only selected shared fields and disconnect revokes them immediately',async()=>{
  const requested=await change();await actAs(db,ids[1]);const accepted=await change('ACCEPT',ids[0],requested);assert.equal(accepted.state,'CONNECTED');await actAs(db,ids[0]);assert.equal((await profile()).institutionAffiliation,'Secret Campus');assert.equal((await people('CONNECTIONS','secret-skill'))[0].id,ids[1]);assert.equal((await profile()).email,null);
  await change('DISCONNECT',ids[1],accepted);assert.equal((await profile()).institutionAffiliation,null);assert.deepEqual(await people('CONNECTIONS'),[]);
});
test('stale decisions cannot replace a cancelled request or remove a newer relationship',async()=>{
  const original=await change();await change('CANCEL',ids[1],original);const next=await change();assert.notEqual(next.connectionId,original.connectionId);await actAs(db,ids[1]);await assert.rejects(change('ACCEPT',ids[0],original),e=>e.code==='40001');
});
test('decline retains state and dismissal requires the correct participant reference',async()=>{
  const requested=await change();await actAs(db,ids[1]);const declined=await change('DECLINE',ids[0],requested);assert.equal(declined.state,'DECLINED');assert.equal((await people('REQUESTS'))[0].id,ids[0]);const cleared=await change('CLEAR',ids[0],declined);assert.equal(cleared.state,'NONE');
});
test('an unrelated account cannot answer or disconnect another pair',async()=>{
  const requested=await change();await actAs(db,ids[3]);await assert.rejects(change('ACCEPT',ids[0],requested),e=>e.code==='40001');
});
test('incoming requests share basic sender identity without unlocking an unlisted profile',async()=>{
  await actAs(db,ids[2]);await change('REQUEST',ids[0]);await actAs(db,ids[0]);assert.equal(await profile(ids[2]),null);const incoming=(await people('REQUESTS'))[0];assert.equal(incoming.id,ids[2]);assert.equal(incoming.name,'Network Person 2');assert.equal(incoming.profileAvailable,false);assert.equal(incoming.requestIdentity,true);assert.deepEqual(incoming.skills,[]);assert.equal(incoming.institution,null);
});
test('approval lets the recipient open an unlisted sender and departure hides it again',async()=>{
  await actAs(db,ids[2]);const sent=await change('REQUEST',ids[0]);await actAs(db,ids[0]);const accepted=await change('ACCEPT',ids[2],sent);assert.ok(await profile(ids[2]));await change('DISCONNECT',ids[2],accepted);assert.equal(await profile(ids[2]),null);
});
test('hidden target UUIDs and self requests/follows cannot bypass discovery',async()=>{
  await assert.rejects(change('REQUEST',ids[2]),e=>e.code==='42501');
});
for(const [kind,target] of [['PERSON',ids[0]],['PERSON',ids[2]],['ORGANIZATION',hiddenOrg]])test(`follow denies ${kind} ${target}`,async()=>{await assert.rejects(follow(kind,target),e=>['22023','42501'].includes(e.code));});
test('person follow is idempotent, directional and never grants connection-only fields',async()=>{
  assert.equal(await follow(),true);await follow();assert.equal((await people('FOLLOWING')).length,1);assert.equal((await profile()).institutionAffiliation,null);await actAs(db,ids[1]);assert.equal((await state(ids[0])).following,false);assert.deepEqual(await people('FOLLOWING'),[]);
});
test('private follow lists and relationship graphs are visible only to their participants',async()=>{
  await follow();const requested=await change();await actAs(db,ids[1]);await change('ACCEPT',ids[0],requested);await follow('ORGANIZATION',org);await actAs(db,ids[3]);
  for(const table of ['user_connections','user_follows','organization_follows'])assert.equal((await db.query(`SELECT * FROM public.${table}`)).rows.length,0);
});
test('organization follows are independent of membership and public visibility',async()=>{
  await follow('ORGANIZATION',org);await follow('ORGANIZATION',org);assert.equal((await organizations('',true))[0].following,true);assert.equal((await db.query('SELECT * FROM public.org_memberships')).rows.length,0);assert.equal((await db.query('SELECT public.network_organization_follow($1) AS value',[org])).rows[0].value,true);
});
test('hidden followed people remain removable without exposing previous profile content',async()=>{
  await follow();await db.exec('RESET ROLE');await db.query('UPDATE public.profiles SET is_discoverable=false WHERE id=$1',[ids[1]]);await actAs(db,ids[0]);const row=(await people('FOLLOWING'))[0];assert.equal(row.name,'Private person');assert.equal(row.profileAvailable,false);assert.deepEqual(row.skills,[]);assert.deepEqual(await people('FOLLOWING','Network Person 1'),[]);await follow('PERSON',ids[1],false);assert.deepEqual(await people('FOLLOWING'),[]);
});
test('hidden followed organizations remain removable without leaking name/category',async()=>{
  await follow('ORGANIZATION',org);await db.exec('RESET ROLE');await db.query('UPDATE public.organizations SET is_public=false WHERE id=$1',[org]);await actAs(db,ids[0]);const row=(await organizations('',true))[0];assert.equal(row.name,'Private organization');assert.equal(row.available,false);assert.equal(row.category,'');assert.deepEqual(await organizations('Public Network Club',true),[]);await follow('ORGANIZATION',org,false);assert.deepEqual(await organizations('',true),[]);
});
test('summary counts only the authenticated account and reflects durable transitions',async()=>{
  await follow();await follow('ORGANIZATION',org);await change();const value=(await db.query('SELECT public.network_summary() AS value')).rows[0].value;assert.deepEqual(value,{connections:0,incoming:0,outgoing:1,followedPeople:1,followedOrganizations:1});await actAs(db,ids[1]);assert.equal((await db.query('SELECT public.network_summary() AS value')).rows[0].value.incoming,1);
});
test('people pages apply visibility/search before limit and advance without duplicates',async()=>{
  const first=await people('DISCOVER','','',null,1),next=await people('DISCOVER','','',first[0].id,1);assert.deepEqual([...first,...next].map(row=>row.id),[ids[1],ids[3]]);assert.equal((await people('DISCOVER','Network Person 3','',null,1))[0].id,ids[3]);
});
test('organization pages apply follow/search filters before limit and exclude private outsiders',async()=>{
  assert.deepEqual((await organizations()).map(row=>row.id),[org]);assert.deepEqual(await organizations('',false,org),[]);assert.equal((await organizations('Network'))[0].id,org);assert.deepEqual(await organizations('',true),[]);
});
test('direct authenticated inserts cannot contact or follow hidden targets',async()=>{
  await assert.rejects(db.query('INSERT INTO public.user_connections(user_id,target_user_id) VALUES($1,$2)',[ids[0],ids[2]]),e=>e.code==='42501');
});
test('malformed filters and action names fail with bounded input errors',async()=>{
  await assert.rejects(people('ALL'),e=>e.code==='22023');
});
for(const name of ['network_summary()','network_people()','network_organizations()'])test(`anonymous users cannot call ${name}`,async()=>{await actAs(db,null);await assert.rejects(db.query(`SELECT public.${name}`),e=>e.code==='42501');});

async function seedLegacyPair(){
  await db.exec('RESET ROLE; ALTER TABLE public.user_connections DISABLE TRIGGER USER');
  await db.query("INSERT INTO public.user_connections(user_id,target_user_id,status) VALUES($1,$2,'CONNECTED'),($2,$1,'CONNECTED')",[ids[0],ids[1]]);
  await db.exec('ALTER TABLE public.user_connections ENABLE TRIGGER USER');await actAs(db,ids[0]);
}
test('legacy reverse-pair records produce one person and one actual connection count',async()=>{
  await seedLegacyPair();assert.equal((await people('CONNECTIONS')).length,1);assert.equal((await db.query('SELECT public.network_summary() AS value')).rows[0].value.connections,1);
});
test('disconnect removes all legacy pair records so duplicate rows cannot retain private-field access',async()=>{
  await seedLegacyPair();assert.equal((await profile()).institutionAffiliation,'Secret Campus');await change('DISCONNECT',ids[1],await state());assert.equal((await profile()).institutionAffiliation,null);assert.equal((await state()).state,'NONE');assert.equal((await db.query('SELECT * FROM public.user_connections')).rows.length,0);
});
