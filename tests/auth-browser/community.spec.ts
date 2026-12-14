import {test,expect,type Page} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
const origin='http://127.0.0.1:3101',first='80000000-0000-4000-8000-000000000001',second='80000000-0000-4000-8000-000000000002';
const errorsByPage=new WeakMap<Page,string[]>();
const postDocument={content:'Robotics planning #robotics',audience:'CAMPUS',type:'GENERAL',organizationId:null as string|null,eventId:null as string|null,tags:['technology'],mediaUrls:[]};
function watch(page:Page,errors:string[]){page.on('pageerror',e=>errors.push(e.message));page.on('console',message=>{if(message.type()==='error'&&/hydration|tree hydrated|maximum update depth|getsnapshot should be cached|minified react error|same key/i.test(message.text()))errors.push(message.text());});}
test.beforeEach(async({page,request,context})=>{await request.post('http://127.0.0.1:54329/__test/reset-organizations');const errors:string[]=[];errorsByPage.set(page,errors);watch(page,errors);context.on('page',next=>watch(next,errors));await page.addInitScript(()=>localStorage.setItem('organice-storage-v1',JSON.stringify({version:1,state:{activePersona:{id:'forged',name:'Forged Demo Feed Owner',role:'PLATFORM_ADMIN'}}})));});
test.afterEach(async({page})=>expect(errorsByPage.get(page)||[]).toEqual([]));
async function signIn(page:Page,email='account@example.test',next='/feed'){await page.goto(`/login?next=${encodeURIComponent(next)}`,{waitUntil:'domcontentloaded'});await page.getByRole('textbox',{name:'Email address'}).fill(email);await page.getByLabel('Password',{exact:true}).fill('fixture-password');await page.getByRole('button',{name:'Sign in',exact:true}).click();await expect(page).toHaveURL(`${origin}${next}`);}
async function seed(page:Page,patch:Record<string,unknown>={}){const response=await page.request.post('/api/posts',{headers:{origin},data:{document:{...postDocument,...patch},expectedRevision:0,requestId:randomUUID()}});expect(response.status()).toBe(201);return (await response.json()).post;}
async function axe(page:Page){const result=await new AxeBuilder({page}).analyze();expect(result.violations.filter(issue=>issue.impact==='critical'||issue.impact==='serious')).toEqual([]);}

test('live composer restores account-scoped drafts, publishes actual posts and header hashtags filter the feed',async({page,browser})=>{
  test.setTimeout(120000);await signIn(page);
  await page.getByRole('textbox',{name:'Your update',exact:true}).fill('A campus robotics meetup #robotics');
  await page.getByLabel('Topic tags, separated by commas',{exact:true}).fill('Tech News, robotics');
  await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('textbox',{name:'Your update',exact:true})).toHaveValue('A campus robotics meetup #robotics');
  const downloadPromise=page.waitForEvent('download');await page.getByRole('button',{name:'Download post draft',exact:true}).click();const download=await downloadPromise;expect(JSON.parse(await readFile((await download.path())!,'utf8')).content).toBe('A campus robotics meetup #robotics');
  await page.getByRole('button',{name:'Publish post',exact:true}).click();await expect(page).toHaveURL(/\/posts\/[0-9a-f-]+$/);
  const path=new URL(page.url()).pathname;
  await expect(page.getByRole('article')).toContainText('A campus robotics meetup #robotics');await expect(page.getByRole('article')).toContainText('1 signed-in views');
  expect(await page.evaluate(()=>JSON.parse(localStorage.getItem('organice-storage-v1')!).state.activePersona.id)).toBe('forged');
  const anonymous=await browser.newContext({baseURL:origin});try{const response=await anonymous.request.get(path);expect(response.status()).toBe(200);expect(await response.text()).toContain('A campus robotics meetup #robotics');}finally{await anonymous.close();}
  const search=page.getByRole('search');await search.getByRole('searchbox').fill('#Tech News');await search.getByRole('button',{name:'Search',exact:true}).click();await expect(page).toHaveURL(/\/feed\?tag=tech-news$/);await expect(page.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toContainText('A campus robotics meetup');
  await page.getByRole('form',{name:'Filter feed by topic'}).getByRole('textbox',{name:'Topic tag',exact:true}).fill('#missing');await page.getByRole('button',{name:'Filter topic',exact:true}).click();await expect(page.getByRole('heading',{name:'No matching community updates yet',exact:true})).toBeVisible();await page.getByRole('link',{name:'Clear topic',exact:true}).click();await expect(page.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toBeVisible();
});

test('independent accounts persist likes, saves, copied shares and threaded comments without duplicate views',async({page,browser})=>{
  test.setTimeout(120000);await signIn(page);const post=await seed(page);
  const peerContext=await browser.newContext({baseURL:origin,permissions:['clipboard-read','clipboard-write']});try{
    const peer=await peerContext.newPage();watch(peer,errorsByPage.get(page)!);await signIn(peer,'other@example.test',`/posts/${post.id}`);
    await peer.getByRole('button',{name:'Like',exact:true}).click();await expect(peer.getByRole('article')).toContainText('1 likes');await peer.getByRole('button',{name:'Save post',exact:true}).click();await expect(peer.getByRole('button',{name:'Saved',exact:true})).toBeVisible();
    await peer.getByRole('button',{name:'Copy share link',exact:true}).click();await expect(peer.getByRole('article')).toContainText('1 shares');await peer.getByRole('button',{name:'Copy share link',exact:true}).click();await expect(peer.getByRole('article')).toContainText('1 shares');
    await peer.getByRole('textbox',{name:'Your comment',exact:true}).fill('A useful question from the other account.');await peer.getByRole('button',{name:'Publish comment',exact:true}).click();await expect(peer.getByRole('region',{name:'Comments',exact:true}).getByRole('list')).toContainText('A useful question');
    await page.goto(`/posts/${post.id}`,{waitUntil:'domcontentloaded'});await page.getByRole('button',{name:'Reply to Other Account Fixture',exact:true}).click();await page.getByRole('textbox',{name:'Your comment',exact:true}).fill('A reply from the organizer.');await page.getByRole('button',{name:'Publish reply',exact:true}).click();await expect(page.getByRole('region',{name:'Comments',exact:true}).getByRole('list')).toContainText('A reply from the organizer.');
    await peer.reload({waitUntil:'domcontentloaded'});await peer.getByRole('button',{name:'Remove your comment',exact:true}).click();await expect(peer.getByRole('region',{name:'Comments',exact:true})).toContainText('Comment removed');await expect(peer.getByRole('region',{name:'Comments',exact:true})).toContainText('A reply from the organizer.');
    await peer.goto('/feed?view=SAVED',{waitUntil:'domcontentloaded'});await expect(peer.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toBeVisible();await peer.getByRole('button',{name:'Saved',exact:true}).click();await expect(peer.getByRole('heading',{name:'No saved posts on this page',exact:true})).toBeVisible();
    await page.reload({waitUntil:'domcontentloaded'});await expect(page.getByRole('article')).toContainText('2 signed-in views');await axe(peer);
  }finally{await peerContext.close();}
});

test('consent and directional follows control live feed reads and saved-post access',async({page,browser})=>{
  test.setTimeout(120000);await signIn(page);const publicPost=await seed(page),privatePost=await seed(page,{audience:'CONNECTIONS',content:'Private connection marker #robotics'});
  const peerContext=await browser.newContext({baseURL:origin});const anonymous=await browser.newContext({baseURL:origin});try{
    const peer=await peerContext.newPage();watch(peer,errorsByPage.get(page)!);await signIn(peer,'other@example.test');expect((await peer.request.get(`/posts/${privatePost.id}`)).status()).toBe(404);expect((await anonymous.request.get(`/posts/${privatePost.id}`)).status()).toBe(404);
    expect((await peer.request.post('/api/follows',{headers:{origin},data:{targetId:first,kind:'PERSON',following:true}})).status()).toBe(200);
    await peer.goto('/feed?view=FOLLOWING',{waitUntil:'domcontentloaded'});await expect(peer.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toContainText(publicPost.content);await expect(peer.getByRole('region',{name:'Community feed',exact:true})).not.toContainText('Private connection marker');
    const requested=await page.request.post('/api/connections',{headers:{origin},data:{targetId:second,action:'REQUEST'}});expect(requested.status()).toBe(200);const relation=(await requested.json()).relationship;
    expect((await peer.request.post('/api/connections',{headers:{origin},data:{targetId:first,action:'ACCEPT',connectionId:relation.connectionId,expectedStatus:'PENDING'}})).status()).toBe(200);
    await peer.goto(`/posts/${privatePost.id}`,{waitUntil:'domcontentloaded'});await expect(peer.getByRole('article')).toContainText('Private connection marker');await peer.getByRole('button',{name:'Save post',exact:true}).click();
    expect((await peer.request.post('/api/connections',{headers:{origin},data:{targetId:first,action:'DISCONNECT',connectionId:relation.connectionId,expectedStatus:'CONNECTED'}})).status()).toBe(200);
    expect((await peer.request.get(`/posts/${privatePost.id}`)).status()).toBe(404);await peer.goto('/feed?view=SAVED',{waitUntil:'domcontentloaded'});await expect(peer.getByRole('heading',{name:'No saved posts on this page',exact:true})).toBeVisible();
  }finally{await peerContext.close();await anonymous.close();}
});

test('post edits retain stale drafts, guard APIs and require confirmation before removal',async({page,context,request})=>{
  test.setTimeout(120000);await signIn(page);const post=await seed(page);await page.goto(`/posts/${post.id}/edit`,{waitUntil:'domcontentloaded'});
  const stale=await context.newPage();await stale.goto(`/posts/${post.id}/edit`,{waitUntil:'domcontentloaded'});await expect(stale.getByRole('textbox',{name:'Your update',exact:true})).toHaveValue(post.content);
  await page.getByRole('textbox',{name:'Your update',exact:true}).fill('Newer saved update');await page.getByRole('button',{name:'Save post changes',exact:true}).click();await expect(page).toHaveURL(`${origin}/posts/${post.id}`);
  await stale.getByRole('textbox',{name:'Your update',exact:true}).fill('A stale draft to keep.');await stale.getByRole('button',{name:'Save post changes',exact:true}).click();await expect(stale.getByRole('main').getByRole('alert')).toContainText('Download your draft');await expect(stale.getByRole('textbox',{name:'Your update',exact:true})).toHaveValue('A stale draft to keep.');await stale.close();
  expect((await page.request.post(`/api/posts/${post.id}`,{data:{action:'LIKE',enabled:true}})).status()).toBe(403);expect((await page.request.post(`/api/posts/${post.id}`,{headers:{origin},data:{action:'LIKE',enabled:true,userId:second}})).status()).toBe(400);
  await page.getByRole('button',{name:'Delete post',exact:true}).click();await page.keyboard.press('Escape');await expect(page.getByRole('button',{name:'Delete post',exact:true})).toBeFocused();await page.getByRole('button',{name:'Delete post',exact:true}).click();await page.getByRole('dialog',{name:'Delete this post'}).getByRole('button',{name:'Confirm deletion',exact:true}).click();await expect(page).toHaveURL(`${origin}/feed`);expect((await page.request.get(`/posts/${post.id}`)).status()).toBe(404);
  const next=await seed(page);await request.post('http://127.0.0.1:54329/__test/revoke-auth-only');expect((await page.request.post(`/api/posts/${next.id}`,{headers:{origin},data:{action:'LIKE',enabled:true}})).status()).toBe(401);
});

test('live feed paging, automatic public highlights and fixed desktop opportunities stay accessible at five widths',async({page},testInfo)=>{
  test.setTimeout(120000);await signIn(page);for(let i=0;i<16;i++)await seed(page,{content:`Campus update ${i} ${'Long campus reading text. '.repeat(20)} #robotics`});await seed(page,{content:'Private hype marker',audience:'CONNECTIONS'});
  await page.goto('/feed',{waitUntil:'domcontentloaded'});const stream=page.getByRole('region',{name:'Community feed',exact:true});await expect(stream.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toHaveCount(12);await expect(page.getByRole('region',{name:'Community highlights'})).not.toContainText('Private hype marker');
  await page.getByRole('link',{name:'More posts',exact:true}).click();await expect(stream.getByRole('article',{name:'Post by Real Account Fixture',exact:true})).toHaveCount(5);
  await page.goto('/feed?tag=%23robotics',{waitUntil:'domcontentloaded'});for(const width of [360,390,768,1024,1440]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);if(width===390||width===1440){await page.evaluate(()=>window.scrollTo(0,0));await page.screenshot({path:testInfo.outputPath(`live-feed-${width}.png`),fullPage:width===390,caret:'initial'});}}
  const rail=page.getByRole('complementary',{name:'Community opportunities',exact:true}),before=await rail.boundingBox();await stream.evaluate(element=>{element.scrollTop=element.scrollHeight;});const after=await rail.boundingBox();expect(Math.round(before!.y)).toBe(Math.round(after!.y));expect(await page.evaluate(()=>window.scrollY)).toBe(0);
  await stream.evaluate(element=>{element.scrollTop=0;});await axe(page);await page.setViewportSize({width:390,height:844});await axe(page);
});
