import { before, after, beforeEach, afterEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, actAs } from '../helpers/database.mjs';

const roles = ['ORG_OWNER','ORG_ADMIN','TREASURER','EVENT_MANAGER','ORG_MEMBER','GENERAL_USER','INSTITUTION_ADMIN','PLATFORM_ADMIN'];
const ids = roles.map((_, i) => `92000000-0000-4000-8000-${String(i + 1).padStart(12, '0')}`);
const org = '93000000-0000-4000-8000-000000000001', otherOrg = '93000000-0000-4000-8000-000000000002';
const document = { name:'Campus Builders',category:'Technology & Engineering',mission:'Build useful projects',vision:'A stronger campus',description:'Public organization description',institutionAffiliation:'Campus University',logoUrl:'https://media.example/logo.png',coverUrl:'https://media.example/cover.png',websiteUrl:'https://campus.example',openRecruitment:true };
let db;
before(async () => {
  db = await createDatabase();
  for (let i = 0; i < ids.length; i++) await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,$2,$3)', [ids[i],`org-role-${i}@example.test`,{full_name:`Organization Person ${i}`}]);
  await db.query("UPDATE public.profiles SET role='PLATFORM_ADMIN' WHERE id=$1", [ids[7]]);
  await db.query("UPDATE public.profiles SET is_discoverable=false WHERE id=$1", [ids[5]]);
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false)", [ids[7]]);
  await db.query("INSERT INTO public.organizations(id,name,slug,category,is_public,open_recruitment,created_by) VALUES ($1,'Campus Builders','campus-builders','Technology & Engineering',true,true,$3),($2,'Private Club','private-club','General & Campus Life',false,false,$4)", [org,otherOrg,ids[0],ids[6]]);
  for (let i = 0; i < roles.length; i++) if (!['GENERAL_USER','PLATFORM_ADMIN'].includes(roles[i])) await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES ($1,$2,$3,'ACTIVE')", [org,ids[i],roles[i]]);
  await db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'ORG_OWNER','ACTIVE')", [otherOrg,ids[6]]);
  await db.query("SELECT set_config('request.jwt.claim.sub','',false)");
});
after(async () => { await db?.close(); });
beforeEach(async () => { await db.exec('BEGIN'); await actAs(db,ids[0]); });
afterEach(async () => { await db.exec('ROLLBACK'); });
const browse = async (key) => (await db.query('SELECT * FROM public.visible_organizations(organization_key=>$1)', [key || null])).rows.map(row => row.visible_organizations);
const save = async (data=document,revision=1) => (await db.query('SELECT * FROM public.save_organization_profile($1,$2,$3)', [org,data,revision])).rows[0];
const change = async (action='REQUEST',target=org) => (await db.query('SELECT * FROM public.change_own_membership($1,$2)', [target,action])).rows[0];
const review = async (membership,action='APPROVE',revision=1,role=null,target=org) => (await db.query('SELECT * FROM public.review_organization_membership($1,$2,$3,$4,$5)', [target,membership,action,revision,role])).rows[0];
const roster = async () => (await db.query('SELECT * FROM public.organization_members($1)', [org])).rows.map(row => row.organization_members);
const history = async (before=null) => (await db.query('SELECT * FROM public.organization_membership_history($1,$2,100)', [org,before])).rows.map(row => row.organization_membership_history);
async function request() { await actAs(db,ids[5]); return change(); }

test('anonymous organization discovery returns public summaries/counts without raw membership identities or private organizations', async () => {
  await actAs(db,null);
  const rows = await browse(); assert.deepEqual(rows.map(row=>row.id),[org]);
  assert.equal(rows[0].memberCount,6); assert.equal(rows[0].canManage,false); assert.equal(rows[0].revision,null);
  const payload=JSON.stringify(rows); for (const id of ids) assert.ok(!payload.includes(id));
  assert.ok(!payload.includes('org-role-')); assert.equal((await db.query('SELECT * FROM public.org_memberships')).rows.length,0);
});

test('only active scoped members see private organizations and viewer membership fields describe only the requesting account', async () => {
  assert.equal((await browse(otherOrg)).length,0);
  await actAs(db,ids[6]);
  const own=(await browse(otherOrg))[0]; assert.equal(own.viewerRole,'ORG_OWNER'); assert.equal(own.isPublic,false);
  assert.equal((await browse(org))[0].viewerRole,'INSTITUTION_ADMIN');
});

for (const role of roles) test(`${role} organization profile edits require active owner/admin membership`, async () => {
  const index=roles.indexOf(role); await actAs(db,ids[index]);
  if (['ORG_OWNER','ORG_ADMIN'].includes(role)) {
    const result=await save(); assert.equal(result.revision,2); assert.equal(result.slug,'campus-builders'); assert.equal(result.verified_status,'NOT_VERIFIED'); assert.equal(result.created_by,ids[0]);
  } else await assert.rejects(save(), error=>error.code==='42501');
});

test('organization save preserves verification/visibility and stale editors reject the whole update after visibility changes', async () => {
  await db.query('SELECT public.set_organization_visibility($1,false)', [org]);
  await assert.rejects(save(), error=>error.code==='40001');
});
for (const key of ['id','createdBy','slug','isPublic','verifiedStatus','revision']) test(`organization document cannot spoof ${key}`, async () => {
  await assert.rejects(save({...document,[key]:'forged'}),error=>error.code==='22023');
});
for (const [label,patch] of [['script website',{websiteUrl:'javascript:alert(1)'}],['credential logo',{logoUrl:'https://user:pass@example.test/a'}],['invalid recruitment',{openRecruitment:'yes'}],['oversized description',{description:'a'.repeat(6001)}]]) test(`organization settings reject ${label}`, async()=>{
  await assert.rejects(save({...document,...patch}),error=>error.code==='22023');
});

test('organization filters apply names, category, recruitment, verified state and paired cursor validation', async()=>{
  const byTopic=(await db.query("SELECT * FROM public.visible_organizations(search_text=>'Builders',recruiting_only=>true,category_filter=>'Technology & Engineering')")).rows;
  assert.equal(byTopic.length,1);
  assert.equal((await db.query('SELECT * FROM public.visible_organizations(verified_only=>true)')).rows.length,0);
  await assert.rejects(db.query("SELECT * FROM public.visible_organizations(after_name=>'Campus')"),error=>error.code==='22023');
});

test('directory name/UUID cursors preserve duplicate names without duplicating or skipping records', async()=>{
  await db.exec('RESET ROLE');
  for(let i=0;i<4;i++) await db.query("INSERT INTO public.organizations(name,slug,category,is_public) VALUES ('Same Public Name',$1,'General',true)",[`same-public-${i}`]);
  await actAs(db,null);
  const first=(await db.query("SELECT * FROM public.visible_organizations(search_text=>'Same Public Name',page_size=>2)")).rows.map(row=>row.visible_organizations);
  const last=first.at(-1);
  const second=(await db.query("SELECT * FROM public.visible_organizations(search_text=>'Same Public Name',after_name=>$1,after_id=>$2,page_size=>2)",[last.name,last.id])).rows.map(row=>row.visible_organizations);
  assert.equal(new Set([...first,...second].map(row=>row.id)).size,4);
});

test('UUID organization keys cannot be shadowed by another organization slug', async()=>{
  await db.exec('RESET ROLE'); await db.query("INSERT INTO public.organizations(name,slug,category,is_public) VALUES ('Slug Shadow',$1,'General',true)",[org]);
  await actAs(db,null); assert.equal((await browse(org))[0].name,'Campus Builders');
});

test('requests are actor-derived pending regular memberships and repeated requests do not duplicate the record or audit', async()=>{
  const first=await request(),second=await change();
  assert.equal(first.user_id,ids[5]); assert.equal(first.status,'PENDING'); assert.equal(first.role,'ORG_MEMBER'); assert.equal(first.id,second.id); assert.equal(first.revision,second.revision);
  await actAs(db,ids[0]); assert.equal((await history()).filter(row=>row.memberName==='Private member'&&row.action==='INSERT').length,1);
});

test('closed recruitment prevents requests even through direct table insert', async()=>{
  await db.query('UPDATE public.organizations SET open_recruitment=false WHERE id=$1',[org]); await actAs(db,ids[5]);
  await assert.rejects(db.query("INSERT INTO public.org_memberships(organization_id,user_id,role,status) VALUES ($1,$2,'ORG_MEMBER','PENDING')",[org,ids[5]]),error=>error.code==='23514');
});
test('private organizations cannot be joined by guessing their UUID', async()=>{ await actAs(db,ids[5]); await assert.rejects(change('REQUEST',otherOrg),error=>error.code==='23514'); });
test('anonymous callers cannot request membership', async()=>{ await actAs(db,null); await assert.rejects(change(),error=>error.code==='42501'); });

test('pending requests withdraw idempotently and re-request without gaining a role or a new identity', async()=>{
  const first=await request(); const withdrawn=await change('WITHDRAW'),again=await change('WITHDRAW'); assert.equal(withdrawn.status,'INACTIVE'); assert.equal(withdrawn.revision,again.revision);
  const next=await change(); assert.equal(next.id,first.id); assert.equal(next.role,'ORG_MEMBER'); assert.equal(next.status,'PENDING');
});

test('approval is scoped to managers, grants only regular membership and retains the account platform role', async()=>{
  const pending=await request(); await actAs(db,ids[1]); const approved=await review(pending.id);
  assert.equal(approved.status,'ACTIVE'); assert.equal(approved.role,'ORG_MEMBER'); assert.equal(approved.revision,2);
  await actAs(db,ids[5]); assert.equal((await db.query('SELECT role FROM public.profiles')).rows[0].role,'GENERAL_USER');
});
test('members and event managers cannot self-approve', async()=>{ const pending=await request(); await assert.rejects(review(pending.id),error=>error.code==='42501'); });
test('membership records cannot be reviewed through another organization endpoint', async()=>{
  const pending=await request(); await actAs(db,ids[6]); await assert.rejects(review(pending.id,'APPROVE',1,null,otherOrg),error=>error.code==='P0002');
});
test('stale membership decisions are rejected instead of overwriting an already approved request', async()=>{
  const pending=await request(); await actAs(db,ids[0]); await review(pending.id); await assert.rejects(review(pending.id,'DECLINE'),error=>error.code==='40001');
});
test('admins cannot assign privileged roles by bypassing the review endpoint', async()=>{
  await actAs(db,ids[1]); await assert.rejects(db.query("UPDATE public.org_memberships SET role='TREASURER' WHERE organization_id=$1 AND user_id=$2",[org,ids[1]]),error=>error.code==='42501');
});
test('admins cannot delete privileged memberships through raw table permissions', async()=>{
  await actAs(db,ids[1]); await assert.rejects(db.query('DELETE FROM public.org_memberships WHERE organization_id=$1 AND user_id=$2',[org,ids[2]]),error=>error.code==='42501');
});
test('admins cannot remove other privileged members through the review function', async()=>{
  await actAs(db,ids[1]); const member=(await roster()).find(row=>row.role==='TREASURER'); await assert.rejects(review(member.id,'REMOVE',member.revision),error=>error.code==='42501');
});

test('the last active owner cannot leave or demote themselves', async()=>{
  await assert.rejects(change('LEAVE'),error=>error.code==='23514');
});
test('ownership can be handed to an approved member; former creators lose private visibility and management rights after leaving', async()=>{
  const pending=await request(); await actAs(db,ids[0]); const approved=await review(pending.id); const promoted=await review(pending.id,'CHANGE_ROLE',approved.revision,'ORG_OWNER');
  assert.equal(promoted.role,'ORG_OWNER'); await db.query('SELECT public.set_organization_visibility($1,false)',[org]); await change('LEAVE');
  assert.equal((await browse(org)).length,0); assert.equal((await db.query('SELECT id FROM public.organizations WHERE id=$1',[org])).rows.length,0);
  await actAs(db,ids[5]); assert.equal((await browse(org))[0].canManage,true);
});

test('manager roster/history omit contacts and hidden identities while preserving exact request references', async()=>{
  const pending=await request(); await actAs(db,ids[0]); const rows=await roster(),audit=await history();
  assert.equal(rows.find(row=>row.id===pending.id).name,'Private member');
  for(const payload of [JSON.stringify(rows),JSON.stringify(audit)]) { assert.ok(!payload.includes('org-role-')); for(const id of ids) assert.ok(!payload.includes(id)); }
  assert.equal(audit[0].memberName,'Private member'); assert.equal(audit[0].actorName,'Private account');
});
for(const index of [2,3,4,5,6,7]) test(`${roles[index]} without manager scope cannot read the roster`, async()=>{
  await actAs(db,ids[index]); await assert.rejects(roster(),error=>error.code==='42501');
});
test('membership history uses exact bigint cursors and cannot be edited or fabricated', async()=>{
  const rows=await history(); const older=await history(rows[0].id); assert.ok(older.every(row=>BigInt(row.id)<BigInt(rows[0].id)));
  assert.equal((await db.query("UPDATE public.membership_audit SET action='FORGED' RETURNING id")).rows.length,0);
  await assert.rejects(db.query("INSERT INTO public.membership_audit(organization_id,membership_id,member_id,action) VALUES ($1,$2,$3,'FORGED')",[org,org,ids[0]]),error=>error.code==='42501');
});

test('organization event reads apply the organization restriction before paging and preserve safe event projections',async()=>{
  await db.exec('RESET ROLE');
  await db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,fee,max_participants,online_link) VALUES ($1,'Public Workshop','public-workshop','WORKSHOP',$2,'2099-01-02','09:00','Lab','2099-01-01',0,30,'https://private-meeting.example')",[org,'Public description '.repeat(30)]);
  await db.query("INSERT INTO public.events(organization_id,title,slug,category,description,event_date,event_time,location,registration_deadline,fee,max_participants) VALUES ($1,'Private Workshop','private-workshop','WORKSHOP','Private event notes','2099-01-01','09:00','Private Lab','2098-12-31',0,30)",[otherOrg]);
  await actAs(db,null);
  const rows=(await db.query('SELECT * FROM public.visible_organization_events($1)',[org])).rows.map(row=>row.visible_organization_events);
  assert.equal(rows.length,1);assert.equal(rows[0].title,'Public Workshop');assert.equal(rows[0].description.length,300);
  assert.ok(!JSON.stringify(rows).includes('private-meeting'));assert.equal((await db.query('SELECT * FROM public.visible_organization_events($1)',[otherOrg])).rows.length,0);
});
test('organization event cursors must include date and UUID together',async()=>{
  await assert.rejects(db.query("SELECT * FROM public.visible_organization_events($1,after_date=>'2099-01-01')",[org]),error=>error.code==='22023');
});
test('custom organization categories follow saved profiles while hidden private categories stay out of public facets',async()=>{
  await save({...document,category:'Custom Robotics'});
  await db.exec('RESET ROLE');await db.query("UPDATE public.organizations SET category='Private Category Marker' WHERE id=$1",[otherOrg]);
  await actAs(db,null);const categories=(await db.query('SELECT * FROM public.visible_organization_categories()')).rows.map(row=>row.visible_organization_categories);
  assert.ok(categories.includes('Custom Robotics'));assert.ok(!categories.includes('Private Category Marker'));
});
test('former owners can reapply only as pending regular members after a valid handoff and departure',async()=>{
  const pending=await request();await actAs(db,ids[0]);const approved=await review(pending.id);await review(pending.id,'CHANGE_ROLE',approved.revision,'ORG_OWNER');
  const departed=await change('LEAVE');const reapplied=await change('REQUEST');assert.equal(reapplied.id,departed.id);assert.equal(reapplied.role,'ORG_MEMBER');assert.equal(reapplied.status,'PENDING');
  assert.equal((await browse(org))[0].canManage,false);
});
test('declined and removed memberships retain identity/history and require approval again on reapplication',async()=>{
  const pending=await request();await actAs(db,ids[0]);const declined=await review(pending.id,'DECLINE');assert.equal(declined.status,'INACTIVE');
  await actAs(db,ids[5]);const reapplied=await change();await actAs(db,ids[0]);const approved=await review(pending.id,'APPROVE',reapplied.revision);const removed=await review(pending.id,'REMOVE',approved.revision);assert.equal(removed.status,'INACTIVE');
  await actAs(db,ids[5]);const again=await change();assert.equal(again.id,pending.id);assert.equal(again.role,'ORG_MEMBER');assert.equal(again.status,'PENDING');
});
test('roster and history pages are bounded, scope filtered and advance independently without losing records',async()=>{
  for(let index=0;index<53;index++){
    await db.exec('RESET ROLE');const person=`95000000-0000-4000-8000-${String(index+1).padStart(12,'0')}`;
    await db.query('INSERT INTO auth.users(id,email,raw_user_meta_data) VALUES ($1,$2,$3)',[person,`roster-${index}@example.test`,{full_name:`Roster person ${index}`}]);await actAs(db,person);await change('REQUEST');
  }
  await actAs(db,ids[0]);
  const first=(await db.query("SELECT * FROM public.organization_members($1,status_filter=>'PENDING',page_size=>50)",[org])).rows.map(row=>row.organization_members);
  const second=(await db.query("SELECT * FROM public.organization_members($1,status_filter=>'PENDING',after_id=>$2,page_size=>50)",[org,first.at(-1).id])).rows.map(row=>row.organization_members);
  assert.equal(first.length,50);assert.equal(second.length,3);assert.equal(new Set([...first,...second].map(row=>row.id)).size,53);
  assert.ok([...first,...second].every(row=>row.status==='PENDING'));
  const recent=(await db.query('SELECT * FROM public.organization_membership_history($1,page_size=>20)',[org])).rows.map(row=>row.organization_membership_history);
  const older=(await db.query('SELECT * FROM public.organization_membership_history($1,before_id=>$2,page_size=>20)',[org,recent.at(-1).id])).rows.map(row=>row.organization_membership_history);
  assert.equal(recent.length,20);assert.equal(older.length,20);assert.equal(new Set([...recent,...older].map(row=>row.id)).size,40);
});
