import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {readFile} from 'node:fs/promises';

const origin='http://127.0.0.1:3101';
const eventDocument={title:'Organizer workshop',description:'A practical workshop for campus teams.',category:'WORKSHOP',date:'2099-01-02',time:'09:30',location:'Campus Lab',isOnline:false,registrationDeadline:'2099-01-01T12:00:00Z',fee:0,maxParticipants:10,registrationRoles:['PARTICIPANT'],posterUrl:''};
test.beforeEach(async({request})=>{await request.post('http://127.0.0.1:54329/__test/reset-organizations');});
async function signIn(page:Page,email='account@example.test',next='/account') {
  await page.goto(`/login?next=${encodeURIComponent(next)}`,{waitUntil:'domcontentloaded'});
  await page.getByRole('textbox',{name:'Email address'}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}
async function seed(page:Page,isPublic=true) {
  const response=await page.request.post('/api/organizations',{headers:{origin},data:{name:'Workshop Society',slug:'event-change-society',category:'Academic'}});
  expect(response.status()).toBe(201);const organization=(await response.json()).organization;
  if(isPublic)expect((await page.request.patch(`/api/organizations/${organization.id}`,{headers:{origin},data:{isPublic:true}})).status()).toBe(200);
  const eventResponse=await page.request.post('/api/events',{headers:{origin},data:{...eventDocument,posterUrl:undefined,organizationId:organization.id,slug:'editable-workshop'}});
  expect(eventResponse.status()).toBe(201);const event=(await eventResponse.json()).event;
  return {eventPath:`/events/${event.id}`,apiPath:`/api/events/${event.id}`,organizationId:organization.id,eventId:event.id};
}
async function axe(page:Page) {const result=await new AxeBuilder({page}).analyze();expect(result.violations.filter(issue=>issue.impact==='critical'||issue.impact==='serious')).toEqual([]);}

test('event edits persist, update public detail and preserve stale drafts for recovery',async({page,context,browser},testInfo)=>{
  test.setTimeout(120000);const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  await signIn(page);const {eventPath}=await seed(page);
  await page.goto(`${eventPath}/manage`,{waitUntil:'domcontentloaded'});
  await expect(page.getByRole('form',{name:'Edit event details'})).toBeVisible();
  const stale=await context.newPage();await stale.goto(`${eventPath}/manage`,{waitUntil:'domcontentloaded'});
  await expect(stale.getByLabel('Event title',{exact:true})).toHaveValue('Organizer workshop');
  await page.getByLabel('Event title',{exact:true}).fill('Updated campus workshop');
  await page.getByLabel('Location',{exact:true}).fill('Innovation Lab');
  await page.getByLabel('Start time (WIB)',{exact:true}).fill('10:15');
  await page.getByLabel('Registration deadline (WIB)',{exact:true}).fill('2099-01-01T18:30');
  await page.getByRole('button',{name:'Save event details',exact:true}).click();
  await expect(page.getByRole('region',{name:'Event details',exact:true}).getByRole('status')).toContainText('Event details saved.');
  await page.reload({waitUntil:'domcontentloaded'});
  await expect(page.getByLabel('Event title',{exact:true})).toHaveValue('Updated campus workshop');
  await expect(page.getByLabel('Registration deadline (WIB)',{exact:true})).toHaveValue('2099-01-01T18:30');
  const anonymous=await browser.newContext({baseURL:origin});
  try {const response=await anonymous.request.get(eventPath);const html=await response.text();expect(html).toContain('<title>Updated campus workshop | OrgaNice</title>');expect(html).toContain('Innovation Lab');}finally{await anonymous.close();}
  await stale.getByRole('textbox',{name:'Description',exact:true}).fill('Keep this local stale draft.');
  await stale.getByRole('button',{name:'Save event details',exact:true}).click();
  await expect(stale.getByRole('main').getByRole('alert')).toContainText('Download your draft');
  await expect(stale.getByRole('textbox',{name:'Description',exact:true})).toHaveValue('Keep this local stale draft.');
  const downloadPromise=stale.waitForEvent('download');await stale.getByRole('button',{name:'Download event draft',exact:true}).click();
  const download=await downloadPromise;const draft=JSON.parse(await readFile((await download.path())!,'utf8'));
  expect(draft.document.description).toBe('Keep this local stale draft.');expect(draft.expectedRevision).toBe(1);
  await stale.getByRole('button',{name:'Reload saved event',exact:true}).click();
  await expect(stale.getByLabel('Event title',{exact:true})).toHaveValue('Updated campus workshop');await stale.close();
  await page.getByLabel('Event title',{exact:true}).fill('T'.repeat(150));
  await page.getByLabel('Location',{exact:true}).fill('L'.repeat(300));
  await page.getByRole('button',{name:'Save event details',exact:true}).click();await expect(page.getByRole('region',{name:'Event details',exact:true}).getByRole('status')).toContainText('Event details saved.');
  await page.reload({waitUntil:'domcontentloaded'});
  for(const width of [360,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    await page.evaluate(()=>{if(document.activeElement instanceof HTMLElement)document.activeElement.blur();window.scrollTo(0,0);});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    if(width===390||width===1440)await page.screenshot({path:testInfo.outputPath(`event-editor-${width}.png`),fullPage:true,caret:'initial'});
  }
  await axe(page);expect(errors).toEqual([]);
});

test('confirmed cancellation closes participation, retains history and exports a cancelled calendar entry',async({page,browser},testInfo)=>{
  test.setTimeout(120000);await signIn(page);const {eventPath,apiPath}=await seed(page);
  const participantContext=await browser.newContext({baseURL:origin});const anonymous=await browser.newContext({baseURL:origin});
  try {
    const participant=await participantContext.newPage();await signIn(participant,'other@example.test',eventPath);
    await participant.getByRole('button',{name:'Register for event',exact:true}).click();await expect(participant.getByText('Registered as PARTICIPANT · UPCOMING',{exact:true})).toBeVisible();
    await page.goto(`${eventPath}/manage`,{waitUntil:'domcontentloaded'});
    await page.getByLabel('Fee (IDR)',{exact:true}).fill('50000');await page.getByRole('button',{name:'Save event details',exact:true}).click();
    await expect(page.getByRole('main').getByRole('alert')).toContainText('fees cannot change');
    await page.getByLabel('Fee (IDR)',{exact:true}).fill('0');
    await page.getByRole('button',{name:'Cancel event',exact:true}).click();const dialog=page.getByRole('dialog',{name:'Cancel this event'});
    await expect(dialog.getByRole('button',{name:'Confirm cancellation',exact:true})).toBeDisabled();
    await page.keyboard.press('Escape');await expect(dialog).not.toBeVisible();await expect(page.getByRole('button',{name:'Cancel event',exact:true})).toBeFocused();
    await page.getByRole('button',{name:'Cancel event',exact:true}).click();
    await dialog.getByLabel('Public cancellation reason',{exact:true}).fill('The campus venue is unavailable.');
    await dialog.getByRole('checkbox',{name:'I understand this cancels active registrations.'}).check();
    await page.setViewportSize({width:390,height:844});await axe(page);
    await page.screenshot({path:testInfo.outputPath('event-cancellation-390.png'),caret:'initial'});
    await dialog.getByRole('button',{name:'Confirm cancellation',exact:true}).click();
    await expect(page.getByRole('region',{name:'Event details',exact:true}).getByRole('status')).toContainText('Event cancelled.');await expect(page.getByRole('form',{name:'Edit event details'})).toHaveCount(0);
    await expect(page.getByRole('button',{name:'Confirm attendance',exact:true})).toHaveCount(0);await expect(page.getByRole('list',{name:'Event registrations'})).toContainText('CANCELLED');
    await participant.reload({waitUntil:'domcontentloaded'});await expect(participant.getByRole('region',{name:'Event cancellation'})).toContainText('The campus venue is unavailable.');
    await expect(participant.getByText('Your recorded participation: PARTICIPANT · CANCELLED',{exact:true})).toBeVisible();await expect(participant.getByRole('button',{name:'Register for event',exact:true})).toHaveCount(0);
    expect((await participant.request.post(`${apiPath}/registrations`,{headers:{origin},data:{role:'PARTICIPANT'}})).status()).toBe(409);
    const html=await anonymous.request.get(eventPath);expect(await html.text()).toContain('The campus venue is unavailable.');
    const calendar=await anonymous.request.get(`${apiPath}/calendar`);expect(calendar.status()).toBe(200);expect(await calendar.text()).toContain('STATUS:CANCELLED');expect(await calendar.text()).toContain('SEQUENCE:1');
    const visitor=await anonymous.newPage();await visitor.goto('/events',{waitUntil:'domcontentloaded'});await expect(visitor.getByRole('article').filter({hasText:'Organizer workshop'})).toContainText('Cancelled');
    await axe(participant);
  }finally{await participantContext.close();await anonymous.close();}
});

test('event change APIs enforce origin, identity, scope, bounded input and revoked sessions',async({page,browser,request})=>{
  await signIn(page);const {eventPath,apiPath}=await seed(page,false);
  const payload={action:'SAVE',expectedRevision:1,document:eventDocument};
  expect((await page.request.patch(apiPath,{data:payload})).status()).toBe(403);
  expect((await page.request.patch(apiPath,{headers:{origin},data:{...payload,userId:'forged'}})).status()).toBe(400);
  expect((await page.request.patch(apiPath,{headers:{origin},data:{...payload,document:{...eventDocument,organizationId:'forged'}}})).status()).toBe(400);
  expect((await page.request.patch(apiPath,{headers:{origin},data:{...payload,document:{...eventDocument,description:'x'.repeat(20000)}}})).status()).toBe(413);
  const other=await browser.newContext({baseURL:origin});const anonymous=await browser.newContext({baseURL:origin});
  try {
    const outsider=await other.newPage();await signIn(outsider,'other@example.test');
    expect((await outsider.request.patch(apiPath,{headers:{origin},data:payload})).status()).toBe(403);
    expect((await outsider.request.patch(apiPath,{headers:{origin},data:{action:'CANCEL',expectedRevision:1,reason:'Unauthorized cancellation.'}})).status()).toBe(403);
    expect((await outsider.request.get(`${eventPath}/manage`)).status()).toBe(404);
    expect((await anonymous.request.patch(apiPath,{headers:{origin},data:payload})).status()).toBe(401);
    expect((await anonymous.request.get(eventPath)).status()).toBe(404);
    await request.post('http://127.0.0.1:54329/__test/revoke-auth-only');
    expect((await page.request.patch(apiPath,{headers:{origin},data:payload})).status()).toBe(401);
    expect((await page.request.patch(apiPath,{headers:{origin},data:{action:'CANCEL',expectedRevision:1,reason:'Revoked session.'}})).status()).toBe(401);
  }finally{await other.close();await anonymous.close();}
});
