import { test,expect,type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';

const origin='http://127.0.0.1:3101';
const errorsByPage=new WeakMap<Page,string[]>();
function watchPage(page:Page,errors:string[]){
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&/hydration|tree hydrated|maximum update depth|cannot update a component|getsnapshot should be cached|minified react error/i.test(message.text()))errors.push(message.text());});
}
test.beforeEach(async({page,request})=>{
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors:string[]=[];errorsByPage.set(page,errors);
  watchPage(page,errors);
  page.context().on('page',newPage=>watchPage(newPage,errors));
});
test.afterEach(async({page})=>{expect(errorsByPage.get(page)||[]).toEqual([]);});

async function signIn(page:Page,email='account@example.test',next='/account'){
  await page.goto(`/login?next=${encodeURIComponent(next)}`);
  await page.getByRole('textbox',{name:'Email address'}).fill(email);
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(`${origin}${next}`);
}
async function seedEvent(page:Page,isPublic=false){
  const orgResponse=await page.request.post('/api/organizations',{headers:{origin},data:{name:'Campus Robotics Society',slug:'management-society',category:'Academic & Research'}});
  expect(orgResponse.status()).toBe(201);
  const organization=(await orgResponse.json()).organization;
  if(isPublic)expect((await page.request.patch(`/api/organizations/${organization.id}`,{headers:{origin},data:{isPublic:true}})).status()).toBe(200);
  const response=await page.request.post('/api/events',{headers:{origin},data:{organizationId:organization.id,title:'Campus Robotics Workshop',slug:'management-workshop',description:'A practical campus workshop.',category:'WORKSHOP',date:'2099-01-02',time:'09:30',location:'Campus Lab',isOnline:false,registrationDeadline:'2099-01-01T11:00:00Z',fee:0,maxParticipants:10,registrationRoles:['PARTICIPANT']}});
  expect(response.status()).toBe(201);
  const event=(await response.json()).event;
  return {organization,event,eventPath:`/events/${event.id}`};
}
async function assertAxe(page:Page){
  const result=await new AxeBuilder({page}).analyze();
  expect(result.violations.filter(issue=>issue.impact==='serious'||issue.impact==='critical')).toEqual([]);
}

test('organizer journals persist sections, preview/download drafts, enforce privacy and reject stale edits',async({page,browser,context},testInfo)=>{
  test.setTimeout(120000);
  await signIn(page);
  const {organization,eventPath}=await seedEvent(page);
  await page.goto(`${eventPath}/manage`);
  await page.getByRole('link',{name:'Edit event journal',exact:true}).click();
  await page.getByLabel('Journal title',{exact:true}).fill('Robotics in Practice');
  await page.getByLabel('Summary',{exact:true}).fill('An organizer-reported workshop retrospective.');
  await page.getByLabel('Narrative',{exact:true}).fill('Teams shared their projects and recorded lessons for the next workshop.');
  await page.getByLabel('Cover image URL (optional)',{exact:true}).fill(`${origin}/images/event-unavailable.svg`);
  await page.getByRole('button',{name:'Add gallery image',exact:true}).click();
  await page.getByLabel('Gallery URL 1',{exact:true}).fill(`${origin}/images/event-unavailable.svg`);
  await page.getByRole('button',{name:'Add impact metric',exact:true}).click();
  await page.getByLabel('Metric label',{exact:true}).fill('Projects presented');
  await page.getByLabel('Metric value',{exact:true}).fill('12');
  await page.getByRole('button',{name:'Add milestone',exact:true}).click();
  await page.getByLabel('Milestone title',{exact:true}).fill('Team presentations');
  await page.getByLabel('Milestone description',{exact:true}).fill('Each team demonstrated its prototype.');
  await page.getByLabel('Milestone completed',{exact:true}).check();
  await page.getByRole('button',{name:'Add acknowledgement',exact:true}).click();
  await page.getByLabel('Contributor name',{exact:true}).fill('Campus Lab');
  await page.getByRole('button',{name:'Add lesson',exact:true}).click();
  await page.getByLabel('Lesson 1',{exact:true}).fill('Share the schedule earlier.');
  await page.getByRole('button',{name:'Build recap outline',exact:true}).click();
  await expect(page.getByRole('textbox',{name:'Local recap outline',exact:true})).toHaveValue(/Projects presented: 12/);
  await assertAxe(page);
  await page.getByRole('button',{name:'Preview journal',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Robotics in Practice',exact:true})).toBeVisible();
  await expect(page.getByText('Unsaved preview',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Edit journal',exact:true}).click();
  const downloadPromise=page.waitForEvent('download');
  await page.getByRole('button',{name:'Download draft',exact:true}).click();
  const download=await downloadPromise;
  const draft=JSON.parse(await readFile((await download.path())!,'utf8'));
  expect(draft.title).toBe('Robotics in Practice');expect(draft.metrics[0].value).toBe('12');
  await page.getByRole('button',{name:'Save draft',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Draft saved.');
  const journalPath=new URL((await page.getByRole('link',{name:'View saved journal',exact:true}).getAttribute('href'))!,origin).pathname;
  await page.reload();
  await expect(page.getByRole('textbox',{name:'Summary',exact:true})).toHaveValue('An organizer-reported workshop retrospective.');
  await page.goto(journalPath);
  await page.getByRole('link',{name:'Edit journal',exact:true}).click();
  await expect(page).toHaveURL(`${origin}${eventPath}/journal?journal=${journalPath.split('/').at(-1)}`);
  const anonymous=await browser.newContext({baseURL:origin});
  try{
    expect((await anonymous.request.get(journalPath)).status()).toBe(404);
    await page.getByRole('button',{name:'Publish journal',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Journal published.');
    expect((await anonymous.request.get(journalPath)).status()).toBe(404);
    expect((await page.request.patch(`/api/organizations/${organization.id}`,{headers:{origin},data:{isPublic:true}})).status()).toBe(200);
    const html=await anonymous.request.get(journalPath);
    expect(html.status()).toBe(200);expect(await html.text()).toContain('<title>Robotics in Practice | OrgaNice</title>');
    const visitor=await anonymous.newPage();watchPage(visitor,errorsByPage.get(page)!);await visitor.goto(journalPath);
    await expect(visitor.getByRole('heading',{name:'Reported impact',exact:true})).toBeVisible();
    await expect(visitor.getByText('Campus Lab',{exact:true})).toBeVisible();
    await assertAxe(visitor);
    for(const width of [360,390,768,1024,1440]){
      await visitor.setViewportSize({width,height:900});
      expect(await visitor.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
      if(width===390||width===1440)await visitor.screenshot({path:testInfo.outputPath(`journal-${width}.png`),fullPage:true,caret:'initial'});
    }
    const keyboardSave=page.waitForResponse(response=>response.url().endsWith('/journal')&&response.request().method()==='POST');
    await page.getByRole('textbox',{name:'Journal title',exact:true}).press('Enter');
    expect((await (await keyboardSave).json()).journal.status).toBe('PUBLISHED');
    expect((await anonymous.request.get(journalPath)).status()).toBe(200);
    const stale=await context.newPage();
    await stale.goto(`${eventPath}/journal`);
    await expect(stale.getByRole('textbox',{name:'Summary',exact:true})).toHaveValue('An organizer-reported workshop retrospective.');
    await page.getByRole('textbox',{name:'Summary',exact:true}).fill('A newer owner summary.');
    await page.getByRole('button',{name:'Unpublish to draft',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Draft saved.');
    await stale.getByRole('textbox',{name:'Summary',exact:true}).fill('A stale summary that must not overwrite.');
    await stale.getByRole('button',{name:'Publish changes',exact:true}).click();
    await expect(stale.getByRole('main').getByRole('alert')).toContainText('Download your draft before reloading');
    await expect(stale.getByRole('textbox',{name:'Summary',exact:true})).toHaveValue('A stale summary that must not overwrite.');
    await stale.close();
    await page.reload();await expect(page.getByRole('textbox',{name:'Summary',exact:true})).toHaveValue('A newer owner summary.');
    await page.getByRole('button',{name:'Publish journal',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Journal published.');
    await page.getByRole('button',{name:'Archive journal',exact:true}).click();
    await expect(page.getByRole('status')).toContainText('Journal archived.');
    expect((await anonymous.request.get(journalPath)).status()).toBe(404);
  }finally{await anonymous.close();}
});

test('scoped attendance confirmation opens participant reviews without exposing contact information',async({page,browser,request},testInfo)=>{
  test.setTimeout(120000);
  await signIn(page);const {event,eventPath}=await seedEvent(page,true);
  const otherContext=await browser.newContext({baseURL:origin});
  try{
    const participant=await otherContext.newPage();watchPage(participant,errorsByPage.get(page)!);await signIn(participant,'other@example.test',eventPath);
    await participant.getByRole('button',{name:'Register for event',exact:true}).click();
    await expect(participant.getByText('Registered as PARTICIPANT · UPCOMING',{exact:true})).toBeVisible();
    const reference=await participant.getByText(/Your registration reference:/).locator('code').textContent();
    await expect(participant.getByRole('form',{name:'Write a participant review'})).toHaveCount(0);
    await page.goto(`${eventPath}/manage`);
    await expect(page.getByRole('button',{name:'Confirm attendance',exact:true})).toBeDisabled();
    await request.post('http://127.0.0.1:54329/__test/finish-event',{data:{id:event.id}});
    await page.reload();await expect(page.getByText('Other Account Fixture',{exact:true})).toBeVisible();
    await expect(page.getByText(`Registration ${reference}`,{exact:true})).toBeVisible();
    await expect(page.getByRole('main')).not.toContainText('other@example.test');
    const completed=page.waitForResponse(response=>response.url().endsWith('/attendance')&&response.request().method()==='POST');
    await page.getByRole('button',{name:'Confirm attendance',exact:true}).click();
    const registration=(await (await completed).json()).registration;
    await expect(page.getByRole('region',{name:'Attendance',exact:true}).getByRole('status')).toContainText('Attendance confirmed');
    await page.setViewportSize({width:390,height:844});await assertAxe(page);
    await page.screenshot({path:testInfo.outputPath('attendance-390.png'),fullPage:true,caret:'initial'});
    expect((await participant.request.post(`${eventPath.replace('/events','/api/events')}/attendance`,{headers:{origin},data:{registrationId:registration.id}})).status()).toBe(403);
    expect((await participant.request.get(`${eventPath}/manage`)).status()).toBe(404);
    await participant.reload();
    await expect(participant.getByText('Registered as PARTICIPANT · COMPLETED',{exact:true})).toBeVisible();
    await participant.getByRole('combobox',{name:'Overall rating',exact:true}).selectOption('4');
    await participant.getByLabel('Your feedback',{exact:true}).fill('A useful workshop with thoughtful project feedback.');
    await assertAxe(participant);
    await participant.getByRole('button',{name:'Submit participant review',exact:true}).click();
    await expect(participant.getByText('You have reviewed this event.',{exact:true})).toBeVisible();
    await participant.reload();await expect(participant.getByText('A useful workshop with thoughtful project feedback.',{exact:true})).toBeVisible();
    await expect(participant.getByRole('form',{name:'Write a participant review'})).toHaveCount(0);
  }finally{await otherContext.close();}
});

test('Auth-revoked sessions cannot read private events through a still-valid database token',async({page,request})=>{
  await signIn(page);const {eventPath}=await seedEvent(page);
  await page.goto(eventPath);await expect(page.getByRole('heading',{name:'Campus Robotics Workshop',exact:true})).toBeVisible();
  await request.post('http://127.0.0.1:54329/__test/revoke-auth-only');
  const response=await page.reload();expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading',{name:'Campus Robotics Workshop',exact:true})).toHaveCount(0);
  expect((await page.request.get(`/api${eventPath}/calendar`)).status()).toBe(404);
});
