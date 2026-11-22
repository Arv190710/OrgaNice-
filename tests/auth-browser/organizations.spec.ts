import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { profileVisibilityDefaults } from '../../src/lib/profiles';

const origin='http://127.0.0.1:3101';
const errorsByPage=new WeakMap<Page,string[]>();
function watch(page:Page,errors:string[]){page.on('pageerror',error=>errors.push(error.message));page.on('console',message=>{if(message.type()==='error'&&/hydration|tree hydrated|maximum update depth|minified react error|same key|encountered two children/i.test(message.text()))errors.push(message.text());});}
test.beforeEach(async({page,request,context})=>{
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors:string[]=[];errorsByPage.set(page,errors);watch(page,errors);context.on('page',next=>watch(next,errors));
  await page.addInitScript(()=>localStorage.setItem('organice-storage-v1',JSON.stringify({version:1,state:{activePersona:{id:'forged',name:'Forged Demo Organization Owner',role:'ORG_OWNER'}}})));
});
test.afterEach(async({page})=>expect(errorsByPage.get(page)||[]).toEqual([]));
async function signIn(page:Page,email='account@example.test',next='/account'){
  await page.goto(`/login?next=${encodeURIComponent(next)}`);await page.getByRole('textbox',{name:'Email address'}).fill(email);await page.getByLabel('Password',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(`${origin}${next}`);
}
const documentFor=(name='Campus Field Club')=>({name,category:'Technology & Engineering',mission:'Robotics field practice',vision:'A connected campus',description:'Real projects and shared learning.',institutionAffiliation:'Campus University',logoUrl:`${origin}/images/event-unavailable.svg`,coverUrl:`${origin}/images/event-unavailable.svg`,websiteUrl:'https://campus.example',openRecruitment:true});
async function createOrganization(page:Page,name='Campus Field Club',slug='campus-field-club',makePublic=true){
  const response=await page.request.post('/api/organizations',{headers:{origin},data:{name,slug,category:'Technology & Engineering'}});expect(response.status()).toBe(201);const org=(await response.json()).organization;
  const saved=await page.request.post(`/api/organizations/${org.id}/profile`,{headers:{origin},data:{document:documentFor(name),expectedRevision:1}});expect(saved.status()).toBe(200);
  if(makePublic)expect((await page.request.patch(`/api/organizations/${org.id}`,{headers:{origin},data:{isPublic:true}})).status()).toBe(200);
  return {...org,revision:makePublic?3:2};
}
async function join(page:Page,orgId:string){
  await page.goto(`/org/${orgId}`);const response=page.waitForResponse(response=>response.url().endsWith(`/api/organizations/${orgId}/membership`)&&response.request().method()==='POST');await page.getByRole('button',{name:'Request to join',exact:true}).click();const membership=(await (await response).json()).membership;await expect(page.getByRole('main').getByRole('status')).toContainText('pending approval');return membership;
}
async function approve(page:Page,reference:string){
  const row=page.getByRole('list',{name:'Organization membership roster'}).getByRole('listitem').filter({hasText:reference});await row.getByRole('button',{name:'Approve membership',exact:true}).click();await page.getByRole('dialog',{name:'Confirm membership change'}).getByRole('button',{name:'Confirm change',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('Membership updated');return row;
}

test('organization profile editing, explicit visibility, discovery filters and scoped events persist without exposing private records',async({page,browser})=>{
  await signIn(page);const org=await createOrganization(page,'Initial Field Club','initial-field-club',false);
  const other=await createOrganization(page,'Private Other Workspace','private-other-workspace',false);
  await page.goto(`/org/${org.id}/manage`);
  await page.getByRole('textbox',{name:'Organization name',exact:true}).fill('Campus Robotics Club');
  await page.getByRole('textbox',{name:'Category',exact:true}).fill('Campus Robotics');
  await page.getByRole('textbox',{name:'Mission',exact:true}).fill('Robotics workshops and campus projects.');
  await page.getByRole('button',{name:'Save organization profile',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('settings saved');
  await page.reload();await expect(page.getByRole('textbox',{name:'Organization name',exact:true})).toHaveValue('Campus Robotics Club');
  const event=await page.request.post('/api/events',{headers:{origin},data:{organizationId:org.id,title:'Club Robotics Workshop',slug:'club-robotics-workshop',description:'Build a campus robot.',category:'WORKSHOP',date:'2099-01-02',time:'09:00',location:'Campus Lab',isOnline:false,registrationDeadline:'2099-01-01T12:00:00Z',fee:0,maxParticipants:20,registrationRoles:['PARTICIPANT']}});expect(event.status()).toBe(201);
  const anonymous=await browser.newContext();
  try{
    const visitor=await anonymous.newPage();watch(visitor,errorsByPage.get(page)!);
    expect((await visitor.request.get(`${origin}/org/${org.id}`)).status()).toBe(404);
    await page.getByRole('link',{name:'Manage public visibility',exact:true}).click();
    const own=page.getByRole('list',{name:'Your organization memberships'}).getByRole('listitem').filter({hasText:'Campus Robotics Club'});await own.getByRole('button',{name:'Make public',exact:true}).click();await expect(own.getByRole('button',{name:'Make private',exact:true})).toBeVisible();
    await visitor.goto(`${origin}/organizations`);await visitor.getByRole('searchbox',{name:'Search organizations',exact:true}).fill('Robotics');await visitor.getByRole('combobox',{name:'Category',exact:true}).selectOption('Campus Robotics');await visitor.getByRole('combobox',{name:'Recruitment',exact:true}).selectOption('OPEN');await visitor.getByRole('button',{name:'Apply organization filters',exact:true}).click();
    await expect(visitor).toHaveURL(/q=Robotics/);await expect(visitor.getByRole('heading',{name:'Campus Robotics Club',exact:true})).toBeVisible();await expect(visitor.getByText('Private Other Workspace',{exact:true})).toHaveCount(0);
    const response=await visitor.goto(`${origin}/org/${org.id}`);expect(response?.status()).toBe(200);await expect(visitor).toHaveTitle('Campus Robotics Club | OrgaNice');await expect(visitor.locator('meta[property="og:image"]')).toHaveAttribute('content',`${origin}/images/event-unavailable.svg`);
    await expect(visitor.getByRole('link',{name:'Sign in to join',exact:true})).toBeVisible();await expect(visitor.getByRole('link',{name:'Manage organization',exact:true})).toHaveCount(0);await expect(visitor.getByRole('heading',{name:'Club Robotics Workshop',exact:true})).toBeVisible();
    const html=await (await visitor.request.get(`${origin}/org/${org.id}`)).text();expect(html).not.toContain('account@example.test');expect(html).not.toContain('created_by');
    expect((await visitor.request.get(`${origin}/org/${other.id}`)).status()).toBe(404);
  }finally{await anonymous.close();}
});

test('private applicant references, recipient approval, scoped roles and audited ownership handoff work across accounts',async({page,browser})=>{
  await signIn(page);const org=await createOrganization(page);const peerContext=await browser.newContext();
  try{
    const peer=await peerContext.newPage();watch(peer,errorsByPage.get(page)!);await signIn(peer,'other@example.test');
    const privateProfile={fullName:'Private Applicant Marker',handle:'private-applicant',headline:'',bio:'',institutionAffiliation:'',academicYear:'',avatarUrl:'',coverPhotoUrl:'',skills:[],eventPreferences:[],socialLinks:{github:'',linkedin:'',instagram:'',x:'',website:''},emailNotifications:true,isDiscoverable:false,fieldVisibility:{...profileVisibilityDefaults}};
    expect((await peer.request.post('/api/profile',{headers:{origin},data:{document:privateProfile,expectedRevision:1}})).status()).toBe(200);
    const membership=await join(peer,org.id);await peer.reload();await expect(peer.getByRole('button',{name:'Withdraw request',exact:true})).toBeVisible();
    await page.goto(`/org/${org.id}/manage`);let row=page.getByRole('list',{name:'Organization membership roster'}).getByRole('listitem').filter({hasText:membership.id});await expect(row.getByRole('heading',{name:'Private member',exact:true})).toBeVisible();await expect(page.getByText('Private Applicant Marker',{exact:true})).toHaveCount(0);await expect(page.getByText('other@example.test',{exact:true})).toHaveCount(0);
    await row.getByRole('button',{name:'Approve membership',exact:true}).click();await page.keyboard.press('Escape');await expect(row.getByRole('button',{name:'Approve membership',exact:true})).toBeFocused();
    row=await approve(page,membership.id);await expect(row).toContainText('ACTIVE');await peer.reload();await expect(peer.getByRole('main')).toContainText('Regular member');
    await row.getByRole('combobox').selectOption('ORG_ADMIN');await row.getByRole('button',{name:'Save organization role',exact:true}).click();await page.getByRole('dialog',{name:'Confirm membership change'}).getByRole('button',{name:'Confirm change',exact:true}).click();await expect(row).toContainText('Organization administrator');
    await peer.goto(`/org/${org.id}/manage`);await expect(peer.getByRole('heading',{name:`Manage ${org.name}`,exact:true})).toBeVisible();await expect(peer.getByRole('button',{name:'Save organization role',exact:true})).toHaveCount(0);
    expect((await peer.request.patch(`/api/organizations/${org.id}/membership`,{headers:{origin},data:{membershipId:membership.id,expectedRevision:3,action:'CHANGE_ROLE',role:'ORG_OWNER'}})).status()).toBe(403);
    await row.getByRole('combobox').selectOption('ORG_OWNER');await row.getByRole('button',{name:'Save organization role',exact:true}).click();await page.getByRole('dialog',{name:'Confirm membership change'}).getByRole('button',{name:'Confirm change',exact:true}).click();await expect(row).toContainText('Organization owner');
    await page.goto(`/org/${org.id}`);await page.getByRole('button',{name:'Leave organization',exact:true}).click();await page.getByRole('dialog',{name:'Leave organization',exact:true}).getByRole('button',{name:'Confirm',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('left the organization');
    expect((await page.request.post(`/api/organizations/${org.id}/profile`,{headers:{origin},data:{document:documentFor(),expectedRevision:3}})).status()).toBe(403);
    await page.getByRole('button',{name:'Request to join',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('pending approval');
    await peer.goto('/account');await expect(peer.getByRole('main')).toContainText('GENERAL USER');await peer.goto(`/org/${org.id}/manage`);await expect(peer.getByRole('heading',{name:'Membership history',exact:true})).toBeVisible();await expect(peer.getByRole('main')).toContainText('Membership updated');
  }finally{await peerContext.close();}
});

test('stale organization edits and membership decisions retain drafts and reject overwrites',async({page,context,browser})=>{
  await signIn(page);const org=await createOrganization(page);await page.goto(`/org/${org.id}/manage`);const stale=await context.newPage();await stale.goto(`${origin}/org/${org.id}/manage`);
  await page.getByRole('textbox',{name:'Mission',exact:true}).fill('The saved first revision');await page.getByRole('button',{name:'Save organization profile',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('settings saved');
  await stale.getByRole('textbox',{name:'Description',exact:true}).fill('An unsaved organization draft');await stale.getByRole('button',{name:'Save organization profile',exact:true}).click();await expect(stale.getByRole('main').getByRole('alert')).toContainText('another tab');await expect(stale.getByRole('textbox',{name:'Description',exact:true})).toHaveValue('An unsaved organization draft');
  const downloaded=stale.waitForEvent('download');await stale.getByRole('button',{name:'Download organization draft',exact:true}).click();const file=await downloaded;expect(JSON.parse(await readFile((await file.path())!,'utf8')).description).toBe('An unsaved organization draft');await stale.getByRole('button',{name:'Reload latest organization',exact:true}).click();await expect(stale.getByRole('textbox',{name:'Mission',exact:true})).toHaveValue('The saved first revision');
  const peerContext=await browser.newContext();try{
    const peer=await peerContext.newPage();watch(peer,errorsByPage.get(page)!);await signIn(peer,'other@example.test');const membership=await join(peer,org.id);await page.reload();await stale.reload();
    const oldRow=stale.getByRole('list',{name:'Organization membership roster'}).getByRole('listitem').filter({hasText:membership.id});await oldRow.getByRole('button',{name:'Approve membership',exact:true}).click();await approve(page,membership.id);
    const dialog=stale.getByRole('dialog',{name:'Confirm membership change'});await dialog.getByRole('button',{name:'Confirm change',exact:true}).click();await expect(dialog.getByRole('alert')).toContainText('membership changed');await dialog.getByRole('button',{name:'Cancel',exact:true}).click();
  }finally{await peerContext.close();await stale.close();}
});

test('workspace selection, closed recruitment, withdrawal and last-owner protection are functional and scope checked',async({page,browser})=>{
  await signIn(page);const first=await createOrganization(page,'First Workspace','first-workspace'),second=await createOrganization(page,'Second Workspace','second-workspace',false);
  await page.goto('/dashboard/org');await page.getByRole('combobox',{name:'Organization workspace',exact:true}).selectOption(second.id);await page.getByRole('button',{name:'Open workspace',exact:true}).click();await expect(page).toHaveURL(`${origin}/org/${second.id}/manage`);await expect(page.getByRole('heading',{name:'Manage Second Workspace',exact:true})).toBeVisible();await expect(page.getByRole('textbox',{name:'Organization name',exact:true})).toHaveValue('Second Workspace');
  await page.goto(`/org/${first.id}`);await expect(page.getByRole('button',{name:'Leave organization',exact:true})).toBeDisabled();expect((await page.request.post(`/api/organizations/${first.id}/membership`,{headers:{origin},data:{action:'LEAVE'}})).status()).toBe(409);
  const peerContext=await browser.newContext();try{
    const peer=await peerContext.newPage();watch(peer,errorsByPage.get(page)!);await signIn(peer,'other@example.test');
    expect((await peer.request.get(`/dashboard/org?organization=${first.id}`)).status()).toBe(404);expect((await peer.request.get(`/org/${first.id}/manage`)).status()).toBe(404);
    const membership=await join(peer,first.id);await peer.getByRole('button',{name:'Withdraw request',exact:true}).click();await peer.getByRole('dialog',{name:'Withdraw membership request',exact:true}).getByRole('button',{name:'Confirm',exact:true}).click();await expect(peer.getByRole('main').getByRole('status')).toContainText('withdrawn');await peer.reload();await expect(peer.getByRole('button',{name:'Request to join',exact:true})).toBeVisible();
    await page.goto(`/org/${first.id}/manage`);await page.getByRole('checkbox',{name:/^Open recruitment/}).uncheck();await page.getByRole('button',{name:'Save organization profile',exact:true}).click();await expect(page.getByRole('main').getByRole('status')).toContainText('settings saved');await peer.reload();await expect(peer.getByText('Recruitment is currently closed.',{exact:false})).toBeVisible();
    expect((await peer.request.post(`/api/organizations/${first.id}/membership`,{headers:{origin},data:{action:'REQUEST'}})).status()).toBe(409);expect(membership.role).toBe('ORG_MEMBER');
  }finally{await peerContext.close();}
});

test('organization directory paging and long profile/management content stay readable and accessible at five widths',async({page,browser},testInfo)=>{
  test.setTimeout(120000);await signIn(page);const organizations=[];for(let i=0;i<14;i++)organizations.push(await createOrganization(page,`Field Club ${String(i).padStart(2,'0')}`,`field-club-${i}`));
  const anonymous=await browser.newContext();try{const visitor=await anonymous.newPage();watch(visitor,errorsByPage.get(page)!);await visitor.goto(`${origin}/organizations`);const firstIds=await visitor.getByRole('link',{name:'View organization',exact:true}).evaluateAll(links=>links.map(link=>link.getAttribute('href')));expect(firstIds.length).toBe(12);await visitor.getByRole('link',{name:'Next organizations',exact:true}).click();await expect(visitor.getByRole('link',{name:'View organization',exact:true})).toHaveCount(2);const nextIds=await visitor.getByRole('link',{name:'View organization',exact:true}).evaluateAll(links=>links.map(link=>link.getAttribute('href')));expect(new Set([...firstIds,...nextIds]).size).toBe(14);}finally{await anonymous.close();}
  const org=organizations[0],document={...documentFor('N'.repeat(100)),mission:'M'.repeat(2000),vision:'V'.repeat(2000),description:'D'.repeat(6000)};expect((await page.request.post(`/api/organizations/${org.id}/profile`,{headers:{origin},data:{document,expectedRevision:3}})).status()).toBe(200);
  for(const route of ['/organizations',`/org/${org.id}`,`/org/${org.id}/manage`]){
    await page.goto(route);for(const width of [360,390,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>window.document.documentElement.scrollWidth<=innerWidth),`${route} at ${width}px`).toBe(true);if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`${route==='/organizations'?'organization-directory':route.endsWith('/manage')?'organization-management':'organization-profile'}-${width}.png`),fullPage:true});}
    const axe=await new AxeBuilder({page}).analyze();expect(axe.violations.filter(item=>item.impact==='serious'||item.impact==='critical')).toEqual([]);
  }
});

test('organization endpoints reject spoofed input and revoked sessions cannot retain private workspace access',async({page,request})=>{
  await signIn(page);const org=await createOrganization(page,'Private Workspace Marker','private-workspace-marker',false);
  for(const change of [{verifiedStatus:'VERIFIED'},{createdBy:'forged'},{isPublic:true},{logoUrl:'javascript:alert(1)'}])expect((await page.request.post(`/api/organizations/${org.id}/profile`,{headers:{origin},data:{document:{...documentFor(),...change},expectedRevision:2}})).status()).toBe(400);
  expect((await page.request.post(`/api/organizations/${org.id}/profile`,{headers:{origin:'https://attacker.test'},data:{document:documentFor(),expectedRevision:2}})).status()).toBe(403);
  expect((await page.request.post(`/api/organizations/${org.id}/membership`,{headers:{origin},data:{action:'REQUEST',role:'ORG_OWNER'}})).status()).toBe(400);
  await page.goto(`/org/${org.id}`);await expect(page.getByRole('heading',{name:'Private Workspace Marker',exact:true})).toBeVisible();await request.post('http://127.0.0.1:54329/__test/revoke-auth-only');
  expect((await page.request.get(`/org/${org.id}`)).status()).toBe(404);await page.goto(`/org/${org.id}/manage`);await expect(page).toHaveURL(/\/login/);expect((await page.request.post(`/api/organizations/${org.id}/membership`,{headers:{origin},data:{action:'REQUEST'}})).status()).toBe(401);
  await page.goto('/organizations');await expect(page.getByText('Private Workspace Marker',{exact:true})).toHaveCount(0);expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('organice-storage-v1')!).state.activePersona.id)).toBe('forged');
});

test('roster/history paging preserves both cursors and decline/removal controls perform recorded changes',async({page,request})=>{
  test.setTimeout(120000);await signIn(page);const org=await createOrganization(page);
  expect((await request.post('http://127.0.0.1:54329/__test/seed-memberships',{data:{organizationId:org.id}})).status()).toBe(200);
  await page.goto(`/org/${org.id}/manage`);
  const filter=page.getByRole('combobox',{name:'Membership status',exact:true});
  await filter.selectOption('PENDING');await page.getByRole('button',{name:'Filter memberships',exact:true}).click();
  const members=page.getByRole('list',{name:'Organization membership roster'}).getByRole('listitem');await expect(members).toHaveCount(50);
  const firstReferences=await members.locator('p.font-mono').allTextContents();
  await page.getByRole('link',{name:'Next memberships',exact:true}).click();await expect(members).toHaveCount(3);const nextReferences=await members.locator('p.font-mono').allTextContents();expect(new Set([...firstReferences,...nextReferences]).size).toBe(53);
  const history=page.getByRole('region',{name:'Membership history',exact:true}).getByRole('listitem');await expect(history).toHaveCount(20);const firstHistory=await history.allTextContents();
  await page.getByRole('link',{name:'Earlier membership history',exact:true}).click();await expect.poll(()=>history.allTextContents()).not.toEqual(firstHistory);await expect(members).toHaveCount(3);await expect(page).toHaveURL(/after=.*history=/);
  await approve(page,nextReferences[0]);
  await filter.selectOption('ACTIVE');await page.getByRole('button',{name:'Filter memberships',exact:true}).click();const active=members.filter({hasText:nextReferences[0]});await expect(active).toBeVisible();
  await active.getByRole('button',{name:'Remove membership',exact:true}).click();await page.getByRole('dialog',{name:'Confirm membership change'}).getByRole('button',{name:'Confirm change',exact:true}).click();await expect(active).toHaveCount(0);
  await filter.selectOption('PENDING');await page.getByRole('button',{name:'Filter memberships',exact:true}).click();const declinedReference=await members.first().locator('p.font-mono').innerText();
  await members.first().getByRole('button',{name:'Decline request',exact:true}).click();await page.getByRole('dialog',{name:'Confirm membership change'}).getByRole('button',{name:'Confirm change',exact:true}).click();
  await filter.selectOption('INACTIVE');await page.getByRole('button',{name:'Filter memberships',exact:true}).click();await expect(members).toHaveCount(2);await expect(members.filter({hasText:declinedReference})).toBeVisible();await expect(members.filter({hasText:nextReferences[0]})).toBeVisible();
});
