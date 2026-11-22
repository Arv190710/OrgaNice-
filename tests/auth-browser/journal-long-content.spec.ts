import { test,expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('large journals and long unbroken contributor names stay readable in the reader and editor',async({page,request})=>{
  test.setTimeout(90000);
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors:string[]=[];page.on('pageerror',error=>errors.push(error.message));
  page.on('console',message=>{if(message.type()==='error'&&/hydration|tree hydrated|maximum update depth|cannot update a component|getsnapshot should be cached|minified react error/i.test(message.text()))errors.push(message.text());});
  await page.goto('/login');await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');await page.getByLabel('Password',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(/\/account$/);
  const headers={origin:'http://127.0.0.1:3101'};
  const orgResponse=await page.request.post('/api/organizations',{headers,data:{name:'Long Content Society',slug:'long-content-society',category:'Academic'}});
  expect(orgResponse.status()).toBe(201);const organization=(await orgResponse.json()).organization;
  expect((await page.request.patch(`/api/organizations/${organization.id}`,{headers,data:{isPublic:true}})).status()).toBe(200);
  const eventResponse=await page.request.post('/api/events',{headers,data:{organizationId:organization.id,title:'Campus Workshop',slug:'long-content-workshop',description:'Details',category:'WORKSHOP',date:'2099-01-02',time:'09:30',location:'Campus',isOnline:false,registrationDeadline:'2099-01-01T11:00:00Z',fee:0,maxParticipants:10,registrationRoles:['PARTICIPANT']}});
  expect(eventResponse.status()).toBe(201);const event=(await eventResponse.json()).event;
  const saved=await page.request.post(`/api/events/${event.id}/journal`,{headers,data:{expectedRevision:0,document:{title:'J'.repeat(150),summary:'S'.repeat(1000),content:'Narrative '.repeat(2000),coverUrl:'',galleryUrls:[],metrics:[{label:'L'.repeat(80),value:'V'.repeat(120)}],milestones:[],sponsors:[{name:'C'.repeat(120),websiteUrl:'https://campus.test'}],lessonsLearned:['Lesson '.repeat(70)],status:'PUBLISHED'}}});
  expect(saved.status()).toBe(200);const journal=(await saved.json()).journal;
  await page.goto(`/journals/${journal.id}`);
  for(const width of [360,390,768,1024,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    const contributor=await page.getByRole('link',{name:/^C{120}/}).boundingBox();
    const article=await page.getByRole('article').boundingBox();
    expect(contributor!.x+contributor!.width).toBeLessThanOrEqual(article!.x+article!.width);
  }
  await page.goto(`/events/${event.id}/journal`);
  for(const width of [360,390,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
  const axe=await new AxeBuilder({page}).analyze();expect(axe.violations.filter(issue=>issue.impact==='serious'||issue.impact==='critical')).toEqual([]);
  expect(errors).toEqual([]);
});
