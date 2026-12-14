import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const errorsByPage = new WeakMap<Page, string[]>();
test.beforeEach(async({page,request})=>{
  await request.post('http://127.0.0.1:54329/__test/reset-organizations');
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' && /hydration|tree hydrated|maximum update depth|cannot update a component|getsnapshot should be cached|minified react error/i.test(message.text())) errors.push(message.text());
  });
  await page.addInitScript(()=>localStorage.setItem('organice-storage-v1',JSON.stringify({version:1,state:{activePersona:{id:'forged',role:'PLATFORM_ADMIN',name:'Forged Demo Administrator'},personas:[]}})));
});

test('organization setup persists through the authorized endpoint and reload without elevating the platform role',async({page})=>{
  await page.goto('/login');
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  await page.getByRole('textbox',{name:'Organization name',exact:true}).fill('Campus Science Society');
  await page.getByRole('textbox',{name:'Organization address',exact:true}).fill('campus-science-society');
  await page.getByRole('combobox',{name:'Category',exact:true}).selectOption('Academic & Research');
  await page.getByRole('button',{name:'Create organization',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Organization created');
  const memberships=page.getByRole('list',{name:'Your organization memberships'});
  await expect(memberships).toContainText('Campus Science Society');
  await expect(memberships).toContainText('ORG OWNER');
  await expect(memberships).toContainText('Private');
  await expect(memberships).toContainText('NOT VERIFIED');
  await page.reload();
  await expect(memberships).toContainText('Campus Science Society');
  await expect(page.getByRole('main')).toContainText('GENERAL USER');
  await page.getByRole('textbox',{name:'Organization name',exact:true}).fill('Duplicate Society');
  await page.getByRole('textbox',{name:'Organization address',exact:true}).fill('campus-science-society');
  await page.getByRole('button',{name:'Create organization',exact:true}).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('address is already in use');
  await expect(memberships.getByRole('listitem')).toHaveCount(1);
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('textbox',{name:'Email address'}).fill('other@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText('Other Account Fixture',{exact:true})).toBeVisible();
  await expect(page.getByRole('list',{name:'Your organization memberships'})).toHaveCount(0);
  await expect(page.getByText('Campus Science Society',{exact:true})).toHaveCount(0);
});
test.afterEach(async({page})=>{expect(errorsByPage.get(page) || []).toEqual([]);});

test('live login uses the validated account and database role, ignoring demo identity and metadata',async({page})=>{
  await page.goto('/login?next=//attacker.test');
  await expect(page.getByRole('button',{name:'Continue with Google'})).toHaveCount(0);
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByRole('main')).toContainText('Real Account Fixture');
  await expect(page.getByRole('main')).toContainText('GENERAL USER');
  await expect(page.getByRole('main')).not.toContainText('PLATFORM ADMIN');
  await expect(page.getByRole('main')).not.toContainText('Forged Demo Administrator');
  const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('organice-storage-v1')!).state.activePersona);
  expect(saved.id).toBe('forged');
  await page.reload();await expect(page.getByRole('heading',{name:'Your account'})).toBeVisible();
  await page.getByRole('button',{name:'Sign out',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto('/account');await expect(page).toHaveURL(/\/login/);
});

test('invalid credentials show a useful failure and never enter the demo',async({page})=>{
  await page.goto('/login');
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('wrong-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page.getByRole('main').getByRole('alert')).toContainText('Unable to sign in');
  await expect(page).toHaveURL(/\/login$/);
  await expect(page.getByText('Nadia Rahma',{exact:true})).toHaveCount(0);
});

test('registration requests email confirmation without selecting a privileged role',async({page})=>{
  await page.goto('/register');
  await page.getByRole('button',{name:'Organization Lead',exact:true}).click();
  await expect(page.getByText(/institutional email does not grant a role/)).toBeVisible();
  await page.getByRole('textbox',{name:'Full name'}).fill('New Organizer');
  await page.getByRole('textbox',{name:'Email address'}).fill('new@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Create account',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Check your email');
  await expect(page).toHaveURL(/\/login\?notice=confirm-email$/);
});

test('live mutations require a session, same-origin requests and bounded validated bodies',async({page})=>{
  const endpoint='/api/events/70000000-0000-4000-8000-000000000001/registrations';
  const headers={origin:'http://127.0.0.1:3101'};
  expect((await page.request.post(endpoint,{headers,data:{role:'PARTICIPANT'}})).status()).toBe(401);
  expect((await page.request.post(endpoint,{headers:{origin:'https://attacker.test'},data:{role:'PARTICIPANT'}})).status()).toBe(403);
  await page.goto('/login');
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  expect((await page.request.post(endpoint,{headers,data:{role:'JUDGE'}})).status()).toBe(400);
  expect((await page.request.post(endpoint,{headers,data:{role:'PARTICIPANT',userId:'another-user'}})).status()).toBe(400);
  expect((await page.request.post(endpoint,{headers,data:{role:'PARTICIPANT',padding:'x'.repeat(9000)}})).status()).toBe(413);
  expect((await page.request.post(endpoint,{headers:{...headers,'content-type':'text/plain'},data:'not json'})).status()).toBe(415);
  expect((await page.request.post('/api/organizations',{headers,data:{name:'Society',slug:'society',category:'Academic',verifiedStatus:'VERIFIED'}})).status()).toBe(400);
});

test('removed demo routes return 404 and never hydrate local sample records',async({page,request})=>{
  for(const route of ['/dashboard/finance','/messages','/fundraising','/verification','/admin','/notifications','/search']){
    expect((await request.get(route)).status()).toBe(404);
  }
  await page.goto('/login');
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  await expect(page.getByText('Forged Demo Administrator',{exact:true})).toHaveCount(0);
  await expect(page.getByText('Nadia Rahma',{exact:true})).toHaveCount(0);
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('organice-storage-v1')!).state.activePersona.id)).toBe('forged');
});

test('revoked sessions are checked with the account service before rendering private account data',async({page,request})=>{
  await page.goto('/login');
  await page.getByRole('textbox',{name:'Email address'}).fill('account@example.test');
  await page.getByLabel('Password',{exact:true}).fill('fixture-password');
  await page.getByRole('button',{name:'Sign in',exact:true}).click();
  await expect(page).toHaveURL(/\/account$/);
  await request.post('http://127.0.0.1:54329/__test/revoke');
  await page.reload();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByText('Real Account Fixture',{exact:true})).toHaveCount(0);
});

test('failed confirmation gives a retry message and sign-in has no serious axe findings',async({page})=>{
  await page.goto('/auth/callback');
  await expect(page).toHaveURL(/\/login\?error=confirmation/);
  await expect(page.getByRole('main').getByRole('alert')).toContainText('confirmation link could not be completed');
  const result=await new AxeBuilder({page}).analyze();
  expect(result.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
});

test('public SSR landing page and live partner hub render cleanly without Insta Launch or axe issues',async({page,request})=>{
  expect((await request.get('/launch')).status()).toBe(404);
  expect((await request.get('/preview')).status()).toBe(404);
  for(const route of ['/','/partners']){
    await page.goto(route);
    await expect(page.getByText('Insta Launch',{exact:false})).toHaveCount(0);
    const axe=await new AxeBuilder({page}).analyze();
    expect(axe.violations.filter(v=>v.impact==='serious'||v.impact==='critical')).toEqual([]);
  }
});
