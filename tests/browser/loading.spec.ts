import {test,expect,type Page,type WebSocketRoute} from '@playwright/test';

const person={id:'00000000-0000-4000-8000-000000000001',handle:'preview_user',name:'Preview user',bio:'',role:'user',sample:true};
const take={id:'loading-fixture',handle:person.handle,name:person.name,text:'A test debate',category:'Life',created:1,time:'Now',sample:true,a:10,d:10,viral:false,replies:[],flips:0};
const snapshot={user:null,users:[person],posts:[take],votes:{},likes:[],saved:[],following:[],blocked:[],bio:'',featuredId:null,featuredCounts:{},followerCounts:{},notifications:[],challenges:[],moderation:null,pageInfo:{hasMore:false,nextCursor:null}};

async function realtime(page:Page){
 let socket:WebSocketRoute|undefined,topic='',joinRef:string|null=null,joins=0;
 await page.routeWebSocket(/\/realtime\/v1\/websocket/,ws=>{
  socket=ws;
  ws.onMessage(raw=>{
   const [jr,ref,t,event,payload]=JSON.parse(String(raw));
   if(event==='phx_join'){
    topic=t;joinRef=jr;joins++;
    ws.send(JSON.stringify([jr,ref,t,'phx_reply',{status:'ok',response:{postgres_changes:(payload.config?.postgres_changes||[]).map((filter:object,index:number)=>({...filter,id:index+1}))}}]));
   }else if(event==='heartbeat'||event==='phx_leave')ws.send(JSON.stringify([jr,ref,t,'phx_reply',{status:'ok',response:{}}]));
  });
 });
 return {joins:()=>joins,insert:()=>socket!.send(JSON.stringify([joinRef,null,topic,'postgres_changes',{ids:[1],data:{schema:'public',table:'posts',type:'INSERT',commit_timestamp:new Date().toISOString(),columns:[],record:{id:'new-post',category:'Life'},old_record:{}}}])),reconnect:()=>socket!.send(JSON.stringify([joinRef,null,topic,'phx_error',{}]))};
}

test('first subscription does not reload the feed; reconnect still catches up',async({page})=>{
 const live=await realtime(page);let calls=0;
 await page.route('**/api/state?**',route=>{calls++;return route.fulfill({json:snapshot})});
 await page.goto('/');await expect(page.locator('.take-card')).toHaveCount(1);
 await expect.poll(live.joins).toBe(1);
 // Allow the subscription refresh debounce window to settle.
 await page.waitForTimeout(350);expect(calls).toBe(1);
 live.reconnect();await expect.poll(live.joins).toBe(2);await expect.poll(()=>calls).toBe(2);
 await expect(page.locator('.take-card')).toHaveCount(1);
});

test('Chats avoids a feed fetch and deferred Profile and sign-in still open',async({page})=>{
 await realtime(page);let calls=0;
 await page.route('**/api/state?**',route=>{calls++;return route.fulfill({json:snapshot})});
 await page.goto('/');await expect(page.locator('.take-card')).toHaveCount(1);
 await page.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.locator('.chat-guest')).toBeVisible();
 expect(calls).toBe(1);
 await page.getByRole('button',{name:'Profile',exact:true}).click();await expect(page.locator('.guest-profile')).toBeVisible();
 await page.locator('.guest-profile').getByRole('button',{name:'Sign in',exact:true}).click();
 await expect(page.getByRole('dialog').getByRole('heading',{name:'Welcome back'})).toBeVisible();
 await page.getByRole('button',{name:'Close',exact:true}).click();await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('focus refreshes are coalesced while keeping the existing screen visible',async({page})=>{
 await realtime(page);let calls=0,release!:()=>void;
 const gate=new Promise<void>(resolve=>release=resolve);
 await page.route('**/api/state?**',async route=>{calls++;if(calls===2)await gate;await route.fulfill({json:snapshot})});
 await page.goto('/');await expect(page.locator('.take-card')).toHaveCount(1);
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect.poll(()=>calls).toBe(2);
 await page.evaluate(()=>{window.dispatchEvent(new Event('focus'));window.dispatchEvent(new Event('focus'))});
 await expect(page.locator('.take-card')).toHaveCount(1);await expect(page.locator('.loading-shell')).toHaveCount(0);
 expect(calls).toBe(2);release();
});

test('glass lens stays aligned on navigation and resize without an entrance animation',async({page,isMobile})=>{
 test.skip(!isMobile,'Mobile navigation is hidden on desktop.');
 await realtime(page);await page.route('**/api/state?**',route=>route.fulfill({json:snapshot}));
 await page.goto('/');await expect(page.locator('.take-card')).toHaveCount(1);
 const lens=page.locator('.nav-lens');
 await expect(page.locator('.mobile-nav')).toHaveCSS('backdrop-filter','blur(7px)');
 expect(await lens.evaluate(el=>el.getAnimations().length)).toBe(0);
 for(const label of ['Home','Chats','Explore','Profile']){
  await page.getByRole('button',{name:label,exact:true}).click();
  await expect.poll(()=>lens.evaluate(el=>el.getAnimations().filter(a=>a.playState==='running').length)).toBe(0);
  const selected=await page.locator('.mobile-nav [aria-current="page"]').boundingBox(),glass=await lens.boundingBox();
  expect(Math.abs(selected!.x-glass!.x)).toBeLessThan(1);expect(Math.abs(selected!.width-glass!.width)).toBeLessThan(1);
 }
 await page.setViewportSize({width:360,height:800});
 const selected=await page.locator('.mobile-nav [aria-current="page"]').boundingBox(),glass=await lens.boundingBox();
 expect(Math.abs(selected!.x-glass!.x)).toBeLessThan(1);expect(Math.abs(selected!.width-glass!.width)).toBeLessThan(1);
});

test('WOFF2 preserves the original font metrics across weights and scripts',async({page})=>{
 await realtime(page);await page.route('**/api/state?**',route=>route.fulfill({json:snapshot}));
 await page.goto('/');await expect(page.locator('.take-card')).toHaveCount(1);
 const metrics=await page.evaluate(async()=>{
  await document.fonts.ready;
  const fonts=performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.woff2'));
  if(!fonts.some(e=>e.name.includes('HotTakesUI-Latin'))||fonts.some(e=>e.name.includes('IBMPlexSans-Variable')))throw Error('Unexpected initial font download');
  await document.fonts.load("400 32px 'IBM Plex Sans'",'Ελληνικά Привет');
  const original=new FontFace('AuditOriginal',"url('/fonts/IBMPlexSans-Variable.ttf')",{weight:'100 700',stretch:'75% 100%'});
  document.fonts.add(await original.load());
  const ctx=document.createElement('canvas').getContext('2d')!;
  return [100,400,600,700].flatMap(weight=>['Hot takes. Agree Disagree','Café déjà vu — Ελληνικά — Привет','1234567890 @user'].map(text=>{
   ctx.font=`${weight} 32px 'IBM Plex Sans'`;const next=ctx.measureText(text).width;
   ctx.font=`${weight} 32px AuditOriginal`;return Math.abs(next-ctx.measureText(text).width);
  }));
 });
 expect(Math.max(...metrics)).toBeLessThan(.01);
});

test('vote updates before server completion and rolls back on failure',async({page})=>{
 await realtime(page);
 await page.route('**/api/state?**',route=>route.fulfill({json:{...snapshot,user:person}}));
 let finish!:()=>void;
 const gate=new Promise<void>(resolve=>{finish=resolve});
 await page.route('**/api/action',async route=>{await gate;await route.fulfill({status:503,json:{error:'Vote failed'}})});
 await page.goto('/');
 const button=page.locator('.vote.agree').first();
 await button.click();
 await expect(button).toHaveAttribute('aria-pressed','true');
 await expect(button).toContainText('52%');
 finish();
 await expect(button).toHaveAttribute('aria-pressed','false');
 await expect(button).toContainText('50%');
 await expect(page.locator('#toast')).toContainText('Vote failed');
});

test('independent votes survive reverse response order',async({page})=>{
 await realtime(page);
 const posts=[take,{...take,id:'second',text:'Second debate'}];
 await page.route('**/api/state?**',route=>route.fulfill({json:{...snapshot,user:person,posts}}));
 let finish!:()=>void;
 const gate=new Promise<void>(resolve=>{finish=resolve});
 await page.route('**/api/action',async route=>{
  const {postId,side}=route.request().postDataJSON();
  if(postId===take.id)await gate;
  await route.fulfill({json:{...snapshot,user:person,posts:posts.filter(p=>p.id===postId),votes:{[postId]:side}}});
 });
 await page.goto('/');
 const first=page.locator('.vote.agree').first(),second=page.locator('.vote.disagree').last();
 await first.click();await second.click();
 await expect(second).toHaveAttribute('aria-busy','false');
 await expect(second).toHaveAttribute('aria-pressed','true');
 finish();
 await expect(first).toHaveAttribute('aria-busy','false');
 await expect(first).toHaveAttribute('aria-pressed','true');
 await expect(second).toHaveAttribute('aria-pressed','true');
});

test('feed holds incoming takes while reading, and titles open the debate',async({page,isMobile})=>{
 const live=await realtime(page);
 let calls=0;
 const posts=Array.from({length:10},(_,i)=>({...take,id:'demo-'+i,text:'A debate about music '+i,
  replies:[{id:'r'+i,name:'Avery',text:'This argument should have room to breathe.',side:'agree',userId:person.id,likes:7,convinced:0}]}));
 await page.route('**/api/state?**',route=>{
  calls++;
  return route.fulfill({json:{...snapshot,posts:calls===1?posts:[{...take,text:'A new debate'},...posts]}});
 });
 await page.goto('/');
 await expect.poll(live.joins).toBe(1);
 const previews=page.locator('.argument-previews').first();
 await expect(previews).toBeVisible();
 expect(await previews.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length)).toBe(isMobile?1:2);
 await page.evaluate(()=>window.scrollTo(0,600));
 live.insert();
 const show=page.getByRole('button',{name:'New takes'});
 await expect(show).toBeVisible();
 expect(calls).toBe(1);
 expect(await page.evaluate(()=>scrollY)).toBeGreaterThan(500);
 await show.click();
 const title=page.locator('.take-title').first();
 await expect(title).toHaveText('A new debate');
 await title.click();
 await expect(page.getByRole('heading',{name:'The debate'})).toBeVisible();
 await page.getByRole('button',{name:'Back',exact:true}).click();
 const first=page.getByRole('tab',{name:'For you'});
 await first.focus();await first.press('ArrowRight');
 await expect(page.getByRole('tab',{name:'Following'})).toHaveAttribute('aria-selected','true');
});

test('retry restores a failed feed without a document reload',async({page})=>{
 await realtime(page);
 let calls=0;
 await page.route('**/api/state?**',route=>route.fulfill(++calls===1?{status:503,json:{error:'Temporary error'}}:{json:snapshot}));
 await page.goto('/');
 await expect(page.getByRole('main').getByRole('alert')).toHaveText('Temporary error');
 await page.evaluate(()=>document.body.dataset.probe='mounted');
 await page.getByRole('button',{name:'Try again'}).click();
 await expect(page.locator('.take-title')).toHaveText(take.text);
 await expect(page.locator('body')).toHaveAttribute('data-probe','mounted');
});

test('For you refresh favors unread takes and supports undo',async({page})=>{
 await realtime(page);
 const demo={...snapshot,user:{...person,handle:'reader',sample:false},posts:[take,{...take,id:'second',text:'Another opinion'}]};
 await page.route('**/api/state?**',route=>route.fulfill({json:demo}));
 await page.goto('/');
 await expect(page.locator('.take-card').first()).toContainText('A test debate');
 await page.evaluate(()=>localStorage.setItem('hottakes:discover:00000000-0000-4000-8000-000000000001',JSON.stringify([{id:'loading-fixture',topic:'Life',kind:'read',at:Date.now()}])));
 let finish!:()=>void;
 const pending=new Promise<void>(resolve=>{finish=resolve});
 await page.route('**/api/state?**',async route=>{await pending;await route.fulfill({json:demo})},{times:1});
 const refresh=page.getByRole('button',{name:'Refresh feed'});
 await refresh.click();
 try{
  await expect(refresh).toBeDisabled();
  await expect(page.getByRole('status',{name:'Updating content'})).toHaveCSS('clip-path','inset(50%)');
 }finally{finish()}
 await expect(refresh).toBeEnabled();
 await expect(page.locator('.take-card').first()).toContainText('Another opinion');
 await page.getByRole('button',{name:'Options for take'}).first().click();
 await page.getByRole('button',{name:'Not interested'}).click();
 await expect(page.locator('.take-card')).toHaveCount(1);
 await page.getByRole('button',{name:'Undo',exact:true}).click();
 await expect(page.locator('.take-card')).toHaveCount(2);
});

test('failed refresh keeps the visible For you order until a successful retry',async({page})=>{
 await realtime(page);
 const demo={...snapshot,user:person,posts:[take,{...take,id:'second',text:'Second take'}]};
 let fail=false;
 await page.route('**/api/state?**',route=>fail?route.fulfill({status:503,json:{error:'Refresh unavailable'}}):route.fulfill({json:demo}));
 await page.goto('/');
 const first=page.locator('.take-card').first();
 await expect(first).toContainText(take.text);
 await page.evaluate(id=>localStorage.setItem('hottakes:discover:'+id,JSON.stringify([{id:'loading-fixture',topic:'Life',kind:'save',at:Date.now()}])),person.id);
 fail=true;
 const refresh=page.getByRole('button',{name:'Refresh feed'});
 await refresh.click();
 await expect(page.getByText('Refresh unavailable')).toBeVisible();
 await expect(first).toContainText(take.text);
 fail=false;
 await refresh.click();
 await expect(first).toContainText('Second take');
});

test('Explore shortcut skips the speculative home request',async({page})=>{
 await realtime(page);
 const scopes:string[]=[];
 await page.route('**/api/state?**',route=>{
  scopes.push(JSON.parse(new URL(route.request().url()).searchParams.get('view')!).scope);
  return route.fulfill({json:snapshot});
 });
 await page.goto('/#explore');
 await expect(page.getByRole('heading',{name:'Explore',exact:true})).toBeVisible();
 expect(scopes).toEqual(['explore']);
});

test('offline shell uses the small font and stores no private responses with fixture data',async({page,context})=>{
 await realtime(page);
 await page.route('**/api/state?**',route=>route.fulfill({json:{...snapshot,user:person}}));
 await page.goto('/');
 await expect(page.locator('.take-card')).toHaveCount(1);
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 const urls=await page.evaluate(async()=>{const cache=await caches.open('hottakes-shell-v10');return (await cache.keys()).map(r=>new URL(r.url).pathname).sort()});
 expect(urls).toEqual(['/fonts/HotTakesUI-Latin.woff2','/hot-192.png','/hot-512.png','/offline.html']);
 await context.setOffline(true);
 try{
  await page.goto('/take/t1');
  await expect(page.getByRole('heading',{name:'You\u2019re offline'})).toBeVisible();
 }finally{await context.setOffline(false)}
});

test('Explore search clears from keyboard and touch while retaining focus',async({page})=>{
 await realtime(page);
 await page.route('**/api/state?**',route=>route.fulfill({json:snapshot}));
 await page.route('**/api/people?**',route=>route.fulfill({json:{people:[],hasMore:false}}));
 await page.goto('/#explore');
 const input=page.getByRole('textbox',{name:'Search all takes'});
 await input.fill('jazz');
 await input.press('Escape');
 await expect(input).toHaveValue('');
 await input.fill('text');
 await page.getByRole('button',{name:'Clear search',exact:true}).click();
 await expect(input).toBeFocused();
 await expect(input).toHaveValue('');
});

test('failed take photos can be retried without losing the post',async({page})=>{
 await realtime(page);
 await page.route('**/api/state?**',route=>route.fulfill({json:{...snapshot,posts:[{...take,background:'demo.jpg'}]}}));
 let requests=0;
 await page.route('**/media/demo.jpg',route=>++requests===1?route.abort():route.fulfill({path:'public/hot-192.png',contentType:'image/png'}));
 await page.goto('/');
 await page.getByRole('button',{name:'Retry photo'}).click({timeout:6000});
 await expect.poll(()=>page.locator('.take-cover').evaluate((el:HTMLImageElement)=>el.naturalWidth)).toBe(192);
 await expect(page.locator('.take-title')).toHaveText(take.text);
});
