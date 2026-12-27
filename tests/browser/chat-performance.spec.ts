import {test,expect,type Page} from '@playwright/test';
const me={id:'10000000-0000-4000-8000-000000000001',name:'Me',handle:'me_user',role:'user',bio:'',sample:false},other={...me,id:'10000000-0000-4000-8000-000000000002',name:'Jamie',handle:'jamie_user'};
const cid='20000000-0000-4000-8000-000000000001';
const app={user:me,users:[me,other],posts:[],votes:{},likes:[],saved:[],following:[other.handle],blocked:[],bio:'',featuredId:null,featuredCounts:{},followerCounts:{},notifications:[],challenges:[],moderation:null};
const room={id:cid,kind:'direct',name:other.name,person:other,updatedAt:'2026-01-01T00:00:00Z',unread:0};
const thread={id:cid,kind:'direct',name:'',createdBy:me.id,admin:false,canSend:true,members:[me,other],messages:[],hasMore:false};

async function setup(page:Page,onSend:(body:any)=>Promise<{status?:number;json:unknown}>){
 const streams=new Map<string,{ws:any;join:string;filters:any[]}>();let reads=0;
 await page.routeWebSocket(/\/realtime\/v1\/websocket/,ws=>ws.onMessage(raw=>{
  const [join,ref,topic,event,payload]=JSON.parse(String(raw));
  if(event==='phx_join'){
   const filters=(payload.config?.postgres_changes||[]).map((v:object,index:number)=>({...v,id:index+1}));streams.set(topic,{ws,join,filters});
   ws.send(JSON.stringify([join,ref,topic,'phx_reply',{status:'ok',response:{postgres_changes:filters}}]));
  }else if(event==='heartbeat'||event==='phx_leave')ws.send(JSON.stringify([join,ref,topic,'phx_reply',{status:'ok',response:{}}]));
 }));
 await page.route('**/api/state?**',route=>route.fulfill({json:app}));
 await page.route('**/api/conversations**',async route=>{
  const request=route.request();if(request.method()==='GET'){
   reads++;return route.fulfill({json:{snapshot:{rooms:[room],mutuals:[],selected:new URL(request.url()).searchParams.has('conversationId')?thread:null}}});
  }
  const body=request.postDataJSON();if(body.type==='read')return route.fulfill({json:{ok:true}});
  if(body.type==='send'){const result=await onSend(body);return route.fulfill(result)}
  throw Error('Unexpected action: '+body.type);
 });
 await page.goto('/');await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Open Jamie',exact:true}).click();
 await expect(page.getByRole('textbox',{name:'Message',exact:true})).toBeVisible();
 await expect.poll(()=>[...streams.keys()].some(k=>k.includes('private-chats-'))).toBeTruthy();
 return {reads:()=>reads,emit:(table:string,type:string,row:Record<string,unknown>)=>{
  const [topic,stream]=[...streams].find(([topic])=>topic.includes('private-chats-'))!;
  const ids=stream.filters.filter(f=>f.table===table&&(f.event===type||f.event==='*')).map(f=>f.id);
  stream.ws.send(JSON.stringify([stream.join,null,topic,'postgres_changes',{ids,data:{schema:'public',table,type,commit_timestamp:new Date().toISOString(),columns:[],record:row,old_record:{}}}]));
 }};
}
const ack=(body:any)=>({conversationId:cid,message:{id:body.clientId,kind:'text',text:body.text,deleted:false,userId:me.id,createdAt:new Date().toISOString()}});

test('rapid sends queue while incoming texts and room updates avoid snapshot reloads',async({page})=>{
 const sent:any[]=[];let release!:()=>void;const gate=new Promise<void>(resolve=>release=resolve);
 const live=await setup(page,async body=>{sent.push(body);if(sent.length===1)await gate;return{json:ack(body)}});
 const input=page.getByRole('textbox',{name:'Message',exact:true}),send=page.getByRole('button',{name:'Send message',exact:true}),before=live.reads();
 await input.fill('First queued text');await send.click();await expect.poll(()=>sent.length).toBe(1);
 await input.fill('Second queued text');await expect(send).toBeEnabled();await send.click();
 await expect(page.locator('.outbox-message')).toHaveCount(2);expect(sent.length).toBe(1);await expect(input).toHaveValue('');
 const incoming={id:'30000000-0000-4000-8000-000000000001',conversation_id:cid,user_id:other.id,kind:'text',body:'Incoming without a reload',deleted:false,created_at:new Date().toISOString()};
 live.emit('conversation_messages','INSERT',incoming);live.emit('conversations','UPDATE',{id:cid,kind:'direct',name:'',created_by:me.id,updated_at:new Date().toISOString()});
 await expect(page.getByText(incoming.body,{exact:true})).toBeVisible();expect(live.reads()).toBe(before);
 release();await expect.poll(()=>sent.length).toBe(2);await expect(page.locator('.outbox-message')).toHaveCount(0);
 await expect(page.getByText('First queued text',{exact:true})).toHaveCount(1);await expect(page.getByText('Second queued text',{exact:true})).toHaveCount(1);expect(live.reads()).toBe(before);
 expect(sent.every(body=>body.response==='message')).toBeTruthy();
});

test('failed sends keep their text and retry with the same id',async({page})=>{
 const sent:any[]=[];await setup(page,async body=>{sent.push(body);return sent.length===1?{status:503,json:{error:'Temporary failure'}}:{json:ack(body)}});
 await page.getByRole('textbox',{name:'Message',exact:true}).fill('Retry this text');await page.getByRole('button',{name:'Send message',exact:true}).click();
 await expect(page.getByRole('button',{name:'Retry',exact:true})).toBeVisible();await expect(page.getByText('Retry this text',{exact:true})).toHaveCount(1);
 await page.getByRole('button',{name:'Retry',exact:true}).click();await expect(page.locator('.outbox-message')).toHaveCount(0);
 expect(sent.length).toBe(2);expect(sent[0].clientId).toBe(sent[1].clientId);await expect(page.getByText('Retry this text',{exact:true})).toHaveCount(1);
 await expect(page.locator('.chat-error')).toHaveCount(0);
});

test('room events during a pending mute trigger a catch-up read',async({page})=>{
 const live=await setup(page,async body=>({json:ack(body)}));
 let release!:()=>void;
 const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/conversations**',async route=>{
  if(route.request().method()!=='POST'||route.request().postDataJSON().type!=='mute')return route.fallback();
  await gate;
  await route.fulfill({json:{conversationId:cid,snapshot:{rooms:[{...room,muted:true}],mutuals:[],selected:{...thread,muted:true}}}});
 });
 const before=live.reads();
 await page.getByRole('button',{name:'Mute conversation',exact:true}).click();
 try{
  live.emit('conversation_events','INSERT',{user_id:me.id});
  await page.waitForTimeout(230);
  expect(live.reads()).toBe(before);
 }finally{release()}
 await expect.poll(live.reads).toBeGreaterThan(before);
});

test('chat grows for multiline drafts and supports keyboard sending and swipe replies',async({page,isMobile})=>{
 const sent:any[]=[];
 const live=await setup(page,async body=>{sent.push(body);return {json:ack(body)}});
 const input=page.getByRole('textbox',{name:'Message',exact:true});
 const initial=(await input.boundingBox())!.height;
 await input.fill('Line one');
 await input.press('Shift+Enter');
 await input.pressSequentially('Line two');
 expect((await input.boundingBox())!.height).toBeGreaterThan(initial);
 expect(sent).toHaveLength(0);
 const record={id:'30000000-0000-4000-8000-000000000009',conversation_id:cid,user_id:other.id,kind:'text',body:'Swipe to answer',deleted:false,created_at:new Date().toISOString()};
 live.emit('conversation_messages','INSERT',record);
 const text=page.getByText(record.body,{exact:true});
 await expect(text).toBeVisible();
 if(isMobile){
  const rect=(await text.boundingBox())!;
  const x=rect.x+12,y=rect.y+6;
  const client=await page.context().newCDPSession(page);
  const swipe=async(dx:number,dy:number)=>{
   await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
   await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+dx,y:y+dy}]});
   await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await swipe(3,54);
  await expect(page.locator('.reply-bar')).toHaveCount(0);
  await swipe(68,1);
  await expect(page.locator('.reply-bar')).toContainText(record.body);
  await input.press('Escape');
  await expect(page.locator('.reply-bar')).toHaveCount(0);
  await input.press('Enter');
  expect(sent).toHaveLength(0);
  await input.press('Control+Enter');
 }else await input.press('Enter');
 await expect.poll(()=>sent.length).toBe(1);
 expect(sent[0].text).toBe('Line one\nLine two');
 await expect(input).toHaveValue('');
 await expect.poll(async()=>(await input.boundingBox())!.height).toBe(initial);
});
