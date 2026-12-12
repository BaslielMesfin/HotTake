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
 return {joins:()=>joins,reconnect:()=>socket!.send(JSON.stringify([joinRef,null,topic,'phx_error',{}]))};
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
