import {test,expect,type Page} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
import sharp from 'sharp';

const suffix=Date.now().toString(36),password='Community-browser-test-2026';
let admin:ReturnType<typeof createClient<any>>;
const people:Array<{id:string;handle:string;name:string}>=[];
test.beforeAll(async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;expect(['localhost','127.0.0.1']).toContain(new URL(url).hostname);
 admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 for(let i=0;i<3;i++){
  const handle='comm_'+suffix+'_'+i,name=['Alex Fixture','Robin Fixture','Jordan Fixture'][i];
  const result=await admin.auth.admin.createUser({email:handle+'@example.test',password,email_confirm:true,user_metadata:{handle,name}});expect(result.error).toBeNull();people.push({id:result.data.user!.id,handle,name});
 }
 expect((await admin.from('follows').insert([{user_id:people[0].id,target_id:people[1].id},{user_id:people[1].id,target_id:people[0].id}])).error).toBeNull();
});
test.afterAll(async()=>{for(const p of people){const files=await admin.storage.from('media').list(p.id);if(files.data?.length)await admin.storage.from('media').remove(files.data.map(f=>p.id+'/'+f.name));await admin.auth.admin.deleteUser(p.id)}});
async function login(page:Page,index:number){const r=await page.request.post('/api/account/login',{data:{identifier:people[index].handle,password}});expect(r.ok(),await r.text()).toBeTruthy();await page.goto('/');await expect(page.getByRole('heading',{name:'Hot takes',exact:true})).toBeVisible()}

test('welcome choice, JPEG posting and personal gradient without policy prompts',async({page},info)=>{
 expect((await admin.from('profiles').update({onboarding_required:true}).eq('id',people[0].id)).error).toBeNull();
 await login(page,0);await expect(page.getByRole('heading',{name:'Make it yours'})).toBeVisible();
 await page.getByRole('dialog').getByRole('button',{name:'Music',exact:true}).click();
 await page.getByLabel('Display name',{exact:true}).fill('Alex Fixture');await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
 await page.getByRole('button',{name:'Profile',exact:true}).click();await expect(page.locator('.profile-identity-avatar .gradient-avatar')).toBeVisible();expect(await page.locator('.photo-profile img').count()).toBe(0);
 await page.screenshot({path:'outputs/profile-'+info.project.name+'.png',fullPage:true});
 const nav=page.locator(info.project.name==='mobile'?'.mobile-nav':'.sidebar');
 if(info.project.name==='mobile')expect(await nav.locator('button').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')))).toEqual(['Home','Chats','Post a take','Explore','Profile']);
 await nav.getByRole('button',{name:'Post a take',exact:true}).click();const opinion='JPEG opinion '+suffix+' '+info.project.name;await page.getByLabel('Your take',{exact:true}).fill(opinion);
 const jpeg=await sharp({create:{width:48,height:48,channels:3,background:'#803c54'}}).jpeg().toBuffer();
 await page.locator('input[type=file]').setInputFiles({name:'phone.jpg',mimeType:'image/jpeg',buffer:jpeg});await expect(page.getByText('Uploading…',{exact:true})).not.toBeVisible();await expect(page.locator('.image-upload img')).toBeVisible();
 await page.getByRole('button',{name:'Post take',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();const card=page.locator('.take-card').filter({hasText:opinion});await expect(card).toBeVisible();await expect(card.locator('img.take-cover')).toBeVisible();await expect(card.locator('.card-header .gradient-avatar')).toBeVisible();
 const state=await(await page.request.get('/api/state?view='+encodeURIComponent(JSON.stringify({scope:'explore',query:opinion})))).json(),posted=state.posts.find((p:{text:string})=>p.text===opinion);expect(posted.authorId).toBe(people[0].id);expect(posted.pic).toBeUndefined();
 await card.getByRole('button',{name:'Share take',exact:true}).click();const canvas=page.locator('.share-canvas-wrap canvas');await expect(canvas).toHaveAttribute('data-photo-included','true');
 const pixel=await canvas.evaluate((el:HTMLCanvasElement)=>Array.from(el.getContext('2d')!.getImageData(100,600,1,1).data));expect(pixel[0]).toBeGreaterThan(pixel[1]*1.5);
 const download=page.waitForEvent('download');await page.getByRole('button',{name:'Save image',exact:true}).click();const saved=await download;const path=info.outputPath('shared-photo.png');await saved.saveAs(path);expect((await sharp(path).metadata()).width).toBe(1080);
 // Check each printed module against the intended public URL at export resolution.
 const {create}=await import('qrcode');
 const {modules}=create(new URL('/take/'+encodeURIComponent(posted.id),page.url()).href,{errorCorrectionLevel:'M'});
 const qr=await sharp(path).extract({left:856,top:52,width:148,height:148}).greyscale().raw().toBuffer();
 const center=(i:number)=>Math.floor((i+4.5)*148/(modules.size+8));
 let mismatches=0;
 for(let y=0;y<modules.size;y++)for(let x=0;x<modules.size;x++){
  if((qr[center(y)*148+center(x)]<128)!==Boolean(modules.get(y,x)))mismatches++;
 }
 expect(mismatches).toBe(0);
 await page.getByRole('button',{name:'Story',exact:true}).click();await expect(canvas).toHaveAttribute('height','1920');await expect(canvas).toHaveAttribute('data-photo-included','true');
 for(const [format,width,height] of [['Portrait',1080,1350],['Wide',1920,1080],['Sticker',1080,1080]] as const){
  await page.getByRole('button',{name:format,exact:true}).click();
  await expect(canvas).toHaveAttribute('width',String(width));await expect(canvas).toHaveAttribute('height',String(height));
  await expect(canvas).toHaveAttribute('data-photo-included','true');
  await canvas.screenshot({path:'outputs/'+format+'-'+info.project.name+'.png'});
 }
 const metadata=await page.request.get('/take/'+posted.id,{headers:{'User-Agent':'facebookexternalhit/1.1'}});expect(await metadata.text()).toContain('property="og:image"');const social=await page.request.get('/take/'+posted.id+'/image');expect(social.status()).toBe(200);const socialBytes=await social.body();expect((await sharp(socialBytes).metadata()).width).toBe(1200);const socialPixel=await sharp(socialBytes).extract({left:900,top:300,width:1,height:1}).raw().toBuffer();expect(socialPixel[0]).toBeGreaterThan(socialPixel[1]*1.5);
 const plain=await page.request.get('/take/t1/image');expect(plain.status()).toBe(200);expect((await sharp(await plain.body()).metadata()).height).toBe(630);
 await page.getByRole('button',{name:'Send in chat',exact:true}).click();await expect(page.getByRole('heading',{name:'Chats',exact:true})).toBeVisible();await page.getByRole('button',{name:'Message Robin Fixture',exact:true}).click();await expect(page.locator('.chat-shared-take').filter({hasText:opinion})).toBeVisible();await expect(page.getByAltText('Shared take photo',{exact:true})).toBeVisible();
 let releaseSend!:()=>void;const sendGate=new Promise<void>(resolve=>{releaseSend=resolve});await page.route('**/api/conversations',async route=>{if(route.request().method()==='POST'&&route.request().postDataJSON()?.type==='send')await sendGate;await route.continue()});
 await page.getByLabel('Message',{exact:true}).fill('The take is worth a debate.');await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.getByText('Sending…',{exact:true})).toBeVisible();await expect(page.getByText('The take is worth a debate.',{exact:true})).toBeVisible();releaseSend();await expect(page.getByText('The take is worth a debate.',{exact:true})).toBeVisible();await expect(page.locator('.chat-message.mine').filter({hasText:'The take is worth a debate.'})).toHaveCSS('flex-direction','row-reverse');await expect(page.locator('.chat-message.mine time').last()).toHaveText(/\d{1,2}:\d{2}\s*[ap]m/i);await expect(page.getByLabel('Message',{exact:true})).toHaveValue('');await expect(page.getByText('Sending…',{exact:true})).toHaveCount(0);
 const otherClient=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});expect((await otherClient.auth.signInWithPassword({email:people[1].handle+'@example.test',password})).error).toBeNull();const rooms=await otherClient.rpc('conversation_snapshot');const room=rooms.data.rooms.find((r:{kind:string})=>r.kind==='direct');await page.getByLabel('Message',{exact:true}).fill('Keep my draft');expect((await otherClient.rpc('conversation_action',{body:{type:'send',conversationId:room.id,text:'A realtime reply'}})).error).toBeNull();await expect(page.getByText('A realtime reply',{exact:true})).toBeVisible({timeout:10000});await expect(page.getByLabel('Message',{exact:true})).toHaveValue('Keep my draft');
 await page.locator('.chat-shared-take').filter({hasText:opinion}).click();await expect(page.getByRole('heading',{name:opinion,exact:true})).toBeVisible();
 expect((await admin.from('posts').update({status:'hidden'}).eq('id',posted.id)).error).toBeNull();expect((await page.request.get('/take/'+posted.id+'/image')).status()).toBe(404);
});

test('private group invite, message, voting and creator controls',async({page,browser},info)=>{
 await login(page,0);await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Create group',exact:true}).click();
 const groupName='Private '+suffix+' '+info.project.name;await page.getByLabel('Group name',{exact:true}).fill(groupName);await page.locator('.chat-member-choice').filter({hasText:'Robin Fixture'}).getByRole('checkbox').check();await page.getByRole('button',{name:'Create private group',exact:true}).click();await expect(page.getByRole('heading',{name:groupName,exact:true})).toBeVisible();
 const privateTake='Private opinion '+suffix+' '+info.project.name;await page.getByRole('button',{name:'Private take',exact:true}).click();await page.getByLabel('Private group take',{exact:true}).fill(privateTake);await page.getByRole('button',{name:'Post private take',exact:true}).click();const poll=page.locator('.chat-message').filter({hasText:privateTake});await expect(poll).toBeVisible();await expect(poll).toHaveCSS('flex-direction','row-reverse');await poll.getByRole('button',{name:'Agree 0%',exact:true}).click();await expect(poll.getByRole('button',{name:'Agree 100%',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'outputs/group-'+info.project.name+'.png',fullPage:true});
 await poll.getByRole('button',{name:'Pin',exact:true}).click();
 await expect(page.locator('.board summary')).toContainText(privateTake);
 await page.getByRole('button',{name:'Search messages'}).click();
 await page.getByLabel('Search loaded messages').fill('No matching text here');
 await expect(poll).toHaveCount(0);
 await page.getByRole('button',{name:'Search messages'}).click();
 await expect(poll).toBeVisible();
 await page.getByRole('button',{name:'Group settings'}).click();
 await page.getByLabel('Group rules').fill('Be kind');
 await page.getByRole('button',{name:'Save rules'}).click();
 await expect(page.getByRole('button',{name:'Save rules'})).toBeDisabled();await page.getByRole('button',{name:'Make admin Robin Fixture',exact:true}).click();await expect(page.getByRole('button',{name:'Remove admin from Robin Fixture',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Create invite link',exact:true}).click();const invite=await page.getByLabel('Group invite link',{exact:true}).inputValue();expect(invite).toMatch(/\/#join\/[a-f0-9]{64}$/);
 const outsider=await browser.newContext(),joiner=await outsider.newPage();
 try{
  const r=await joiner.request.post('http://127.0.0.1:4187/api/account/login',{data:{identifier:people[2].handle,password}});expect(r.ok()).toBeTruthy();await joiner.goto(invite);await expect(joiner.getByRole('button',{name:'Join group',exact:true})).toBeEnabled();await expect(joiner.getByText(privateTake,{exact:true})).toHaveCount(0);await joiner.getByRole('button',{name:'Join group',exact:true}).click();await expect(joiner.getByRole('heading',{name:privateTake,exact:true})).toBeVisible();await expect(joiner.locator('.chat-message').filter({hasText:privateTake})).toHaveCSS('flex-direction','row');await joiner.locator('.chat-message').filter({hasText:privateTake}).getByRole('button',{name:'Disagree 0%',exact:true}).click();await expect(joiner.locator('.chat-poll-total')).toContainText('2 votes');
  const publicState=await(await page.request.get('/api/state?view='+encodeURIComponent(JSON.stringify({scope:'explore',query:privateTake})))).json();expect(publicState.posts).toHaveLength(0);
  await page.getByRole('button',{name:'Remove Jordan Fixture',exact:true}).click();await joiner.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(joiner.getByText(privateTake,{exact:true})).toHaveCount(0);
 }finally{await outsider.close()}
 await page.getByRole('button',{name:'Revoke invite link',exact:true}).click();await page.getByLabel('Group name',{exact:true}).fill(groupName+' renamed');await page.getByRole('button',{name:'Save group name',exact:true}).click();await expect(page.getByRole('heading',{name:groupName+' renamed',exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete group',exact:true}).click();await expect(page.getByRole('heading',{name:'Chats',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Open '+groupName+' renamed',exact:true})).toHaveCount(0);
});

test('follower activity opens the current profile and supports follow back',async({page},info)=>{
 await login(page,2);const follower=await page.request.post('/api/action',{data:{type:'follow',handle:people[0].handle,enabled:true}});expect(follower.ok()).toBeTruthy();await login(page,0);await page.getByRole('button',{name:'Profile',exact:true}).click();if(info.project.name==='mobile')await page.getByRole('button',{name:'Activity',exact:true}).click();else await page.locator('.account-bar').getByRole('button',{name:/^Activity/}).click();await page.getByRole('button',{name:'Unread',exact:true}).click();const row=page.locator('.notification-row').filter({hasText:'Jordan Fixture'});await expect(row).toBeVisible();await row.getByRole('button',{name:'Follow back',exact:true}).click();await expect(row.getByRole('button',{name:'Following',exact:true})).toBeVisible();await row.locator('.notification-target').click();await expect(page.locator('.profile-name h1')).toHaveText('Jordan Fixture');
});

test('saved drafts, stable account loading and reference-style profile photo',async({page},info)=>{
 await login(page,0);const nav=page.locator(info.project.name==='mobile'?'.mobile-nav':'.sidebar');await nav.getByRole('button',{name:'Post a take',exact:true}).click();await page.getByLabel('Your take',{exact:true}).fill('Keep my unfinished opinion');await page.getByLabel('Topic',{exact:true}).selectOption('Culture');const draftJpeg=await sharp({create:{width:40,height:40,channels:3,background:'#744355'}}).jpeg().toBuffer();await page.locator('input[type=file]').setInputFiles({name:'draft.jpg',mimeType:'image/jpeg',buffer:draftJpeg});await expect(page.locator('.image-upload img')).toBeVisible();await page.getByRole('button',{name:'Close',exact:true}).click();await nav.getByRole('button',{name:'Post a take',exact:true}).click();await expect(page.getByLabel('Your take',{exact:true})).toHaveValue('Keep my unfinished opinion');await expect(page.getByLabel('Topic',{exact:true})).toHaveValue('Culture');await expect(page.locator('.image-upload img')).toBeVisible();await expect.poll(()=>page.locator('.image-upload img').evaluate((img:HTMLImageElement)=>img.complete&&img.naturalWidth>0)).toBeTruthy();await page.getByRole('button',{name:'Discard draft',exact:true}).click();await expect(page.getByLabel('Your take',{exact:true})).toHaveValue('');await page.getByRole('button',{name:'Close',exact:true}).click();
 const jpeg=await sharp({create:{width:600,height:800,channels:3,background:'#774455'}}).jpeg().toBuffer();const photo=await page.request.post('/api/media',{multipart:{image:{name:'my-photo.jpg',mimeType:'image/jpeg',buffer:jpeg}}});expect(photo.ok()).toBeTruthy();const {path}=await photo.json();expect((await page.request.post('/api/action',{data:{type:'profile',name:people[0].name,handle:people[0].handle,avatar:path}})).ok()).toBeTruthy();await nav.getByRole('button',{name:'Profile',exact:true}).click();await expect(page.locator('.photo-profile')).toHaveClass(/has-profile-photo/);await expect(page.locator('.profile-photo')).toHaveCSS('filter','none');await expect(page.locator('.profile-photo')).toHaveCSS('opacity','1');await expect(page.locator('.profile-identity-avatar')).not.toBeVisible();await expect(page.locator('.account-shortcuts').getByRole('button',{name:'Activity',exact:true}).locator('svg').first()).toBeVisible();await page.screenshot({path:'outputs/polished-profile-'+info.project.name+'.png',fullPage:true});
 let releaseDetails!:()=>void;const detailsGate=new Promise<void>(resolve=>{releaseDetails=resolve});await page.route('**/api/account/details',async route=>{await detailsGate;await route.continue()});await page.locator('.account-shortcuts').getByRole('button',{name:'Account',exact:true}).click();await expect(page.getByRole('status',{name:'Loading account details',exact:true})).toBeVisible();await page.locator('.account-settings').evaluate(el=>Promise.all(el.getAnimations({subtree:true}).map(a=>a.finished.catch(()=>{}))));const before=await page.locator('.account-actions').boundingBox();releaseDetails();await expect(page.getByRole('status',{name:'Loading account details',exact:true})).toHaveCount(0);const after=await page.locator('.account-actions').boundingBox();expect(Math.abs(before!.y-after!.y)).toBeLessThan(3);await expect(page.locator('.settings-identity .avatar')).toBeVisible();await expect(page.getByRole('heading',{name:'Your account',exact:true})).toBeVisible();await expect(page.getByText('Updating…',{exact:true})).toHaveCount(0);await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.locator('.profile-name h1')).toHaveText(people[0].name);
 const direct=await page.request.post('/api/conversations',{data:{type:'start-direct',userId:people[1].id}});expect(direct.ok()).toBeTruthy();await nav.getByRole('button',{name:'Chats',exact:true}).click();if(await page.getByRole('button',{name:'Back to chats',exact:true}).isVisible())await page.getByRole('button',{name:'Back to chats',exact:true}).click();await page.getByRole('button',{name:'Open Robin Fixture',exact:true}).click();await page.getByLabel('Message',{exact:true}).fill('An unfinished chat draft');await nav.getByRole('button',{name:'Explore',exact:true}).click();await nav.getByRole('button',{name:'Chats',exact:true}).click();await expect(page.getByLabel('Message',{exact:true})).toHaveValue('An unfinished chat draft');
});

test('new messages wait while reading history and keep date separators',async({page})=>{
 await login(page,0);const created=await page.request.post('/api/conversations',{data:{type:'create-group',name:'History reading',members:[people[1].id]}});expect(created.ok()).toBeTruthy();const {conversationId}=await created.json();expect((await admin.from('conversation_messages').insert(Array.from({length:45},(_,i)=>({conversation_id:conversationId,user_id:people[1].id,kind:'text',body:'Older conversation '+i,created_at:new Date(Date.now()-86400000+i*1000).toISOString()})))).error).toBeNull();await page.getByRole('button',{name:'Chats',exact:true}).click();if(await page.getByRole('button',{name:'Back to chats',exact:true}).isVisible())await page.getByRole('button',{name:'Back to chats',exact:true}).click();await page.getByRole('button',{name:'Open History reading',exact:true}).click();await expect(page.locator('.chat-day').filter({hasText:'Yesterday'})).toBeVisible();await page.locator('.chat-messages').evaluate(el=>{el.scrollTop=0;el.dispatchEvent(new Event('scroll'))});const other=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});expect((await other.auth.signInWithPassword({email:people[1].handle+'@example.test',password})).error).toBeNull();expect((await other.rpc('conversation_action',{body:{type:'send',conversationId,text:'Fresh message while reading'}})).error).toBeNull();await expect(page.getByRole('button',{name:'New messages',exact:true})).toBeVisible({timeout:10000});expect(await page.locator('.chat-messages').evaluate(el=>el.scrollTop)).toBeLessThan(50);await page.getByRole('button',{name:'New messages',exact:true}).click();await expect(page.getByText('Fresh message while reading',{exact:true})).toBeVisible();await expect(page.locator('.chat-day').filter({hasText:'Today'})).toBeVisible();expect((await page.request.post('/api/conversations',{data:{type:'delete-group',conversationId}})).ok()).toBeTruthy();
});

test('profile connections, shorter centered photo and compact safe navigation',async({page},info)=>{
 await login(page,0);const png=await sharp({create:{width:600,height:800,channels:3,background:'#673c54'}}).png().toBuffer();const photo=await page.request.post('/api/media',{multipart:{image:{name:'own-photo.png',mimeType:'image/png',buffer:png}}});expect(photo.ok()).toBeTruthy();const {path}=await photo.json();expect((await page.request.post('/api/action',{data:{type:'profile',name:people[0].name,handle:people[0].handle,avatar:path}})).ok()).toBeTruthy();await page.getByRole('button',{name:'Profile',exact:true}).click();const stats=page.locator('.profile-stats');await expect(stats.locator('button>span')).toHaveText(['Takes','Followers','Following']);await expect(page.getByText('Votes received',{exact:true})).toHaveCount(0);await stats.getByRole('button',{name:'View followers',exact:true}).click();await expect(page.getByRole('dialog').getByRole('heading',{name:'Followers',exact:true})).toBeVisible();await expect(page.locator('.connection-person').filter({hasText:'Robin Fixture'})).toBeVisible();await page.locator('.connection-person').filter({hasText:'Robin Fixture'}).click();await expect(page.locator('.profile-name h1')).toHaveText('Robin Fixture');await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.locator('.profile-name h1')).toHaveText('Alex Fixture');await stats.getByRole('button',{name:'View following',exact:true}).click();await expect(page.getByRole('dialog').getByRole('heading',{name:'Following',exact:true})).toBeVisible();await expect(page.locator('.connection-person').filter({hasText:'Robin Fixture'})).toBeVisible();await page.getByRole('button',{name:'Unfollow Robin Fixture',exact:true}).click();await expect(page.locator('.connection-person').filter({hasText:'Robin Fixture'})).toHaveCount(0);expect((await page.request.post('/api/action',{data:{type:'follow',handle:people[1].handle,enabled:true}})).ok()).toBeTruthy();await page.getByRole('button',{name:'Close',exact:true}).click();
 const caption=await page.locator('.profile-photo-caption').boundingBox(),image=await page.locator('.profile-photo').boundingBox(),actions=await page.locator('.profile-actions').boundingBox();expect(Math.abs(image!.y+image!.height-(actions!.y+actions!.height))).toBeLessThan(3);expect(image!.height).toBeLessThan(470);await expect(page.locator('.profile-photo')).toHaveCSS('object-position','50% 50%');if(info.project.name==='mobile'){const nav=await page.locator('.mobile-nav').boundingBox(),height=await page.evaluate(()=>innerHeight);expect(nav!.height).toBe(54);expect(height-nav!.y-nav!.height).toBeGreaterThanOrEqual(5);expect(height-nav!.y-nav!.height).toBeLessThan(15);await page.getByRole('button',{name:'Explore',exact:true}).click();await expect(page.locator('.mobile-nav [data-page=explore]')).toHaveAttribute('aria-current','page');await page.getByRole('button',{name:'Profile',exact:true}).click()}await page.screenshot({path:'outputs/compact-profile-'+info.project.name+'.png',fullPage:true});
});

test('daily debate and private topic preferences persist and can be reversed',async({page},info)=>{
 await login(page,1);
 const daily=page.locator('.daily-debate');
 await expect(daily).toBeVisible();
 const headline=await daily.locator('strong').innerText();
 await daily.click();
 await expect(page.locator('.take-card h2')).toHaveText(headline);
 await page.getByRole('button',{name:'Back',exact:true}).click();
 async function settings(){
  await page.getByRole('button',{name:'Explore',exact:true}).click();
  await page.getByRole('button',{name:'Manage topics'}).click();
 }
 await settings();
 await page.getByLabel('Food preference').selectOption('Mute');
 await page.getByLabel('Tech preference').selectOption('Follow');
 await page.getByText('Activity alerts',{exact:true}).click();
 await page.getByLabel('New followers',{exact:true}).uncheck();
 await page.getByRole('button',{name:'Save preferences'}).click();
 await expect(page.getByText('Preferences saved.')).toBeVisible();
 await page.goto('/');
 await expect(page.locator('.chips')).toBeVisible();
 await expect(page.locator('.chips')).not.toContainText('Food');
 await settings();
 await expect(page.getByLabel('Tech preference')).toHaveValue('Follow');
 await page.getByText('Activity alerts',{exact:true}).click();
 await expect(page.getByLabel('New followers',{exact:true})).not.toBeChecked();
 await page.getByLabel('New followers',{exact:true}).check();
 await page.getByLabel('Tech preference').selectOption('Default');
 await page.getByLabel('Food preference').selectOption('Default');
 await page.getByRole('button',{name:'Save preferences'}).click();
 await expect(page.getByText('Preferences saved.')).toBeVisible();
});

test('play a prediction, export Wrapped and publish a linked countertake',async({page},info)=>{
 await login(page,1);
 const dialog=page.getByRole('dialog');
 await page.getByRole('button',{name:'Predict the Split'}).click();
 const slider=dialog.getByRole('slider');
 await expect(slider).toBeVisible();
 const question=await dialog.locator('h3').innerText();
 await dialog.getByRole('button',{name:'Skip this take'}).click();
 await expect(dialog.locator('h3')).toBeVisible();await expect(dialog.locator('h3')).not.toHaveText(question);
 await slider.focus();await slider.press('ArrowRight');
 await expect(dialog.getByText('51% Agree')).toBeVisible();
 await page.screenshot({path:'outputs/play-'+info.project.name+'.png'});
 await dialog.getByRole('button',{name:'Disagree',exact:true}).click();
 await expect(dialog.getByText('Actual split before you voted')).toBeVisible();
 await dialog.getByRole('button',{name:'My prediction stats'}).click();
 await expect(dialog.locator('.stat-grid')).toBeVisible();
 await page.screenshot({path:'outputs/wrapped-'+info.project.name+'.png'});
 const download=page.waitForEvent('download');
 await dialog.getByRole('button',{name:'Save highlights image'}).click();
 expect((await download).suggestedFilename()).toBe('my-hottakes-wrapped.png');
 await dialog.getByRole('button',{name:'Close'}).click();
 await page.locator('.take-title').first().click();
 const original=await page.locator('.take-card h2').innerText();
 await page.getByRole('button',{name:'Countertake',exact:true}).click();
 const title='Opposite view '+suffix+info.project.name;
 await dialog.getByLabel('Your countertake').fill(title);
 await dialog.getByRole('button',{name:'Post countertake'}).click();
 await expect(page.locator('.take-card h2')).toHaveText(title);
 await expect(page.locator('.counter-parent')).toContainText(original);
 await page.locator('.counter-parent').click();
 await expect(page.locator('.take-card h2')).toHaveText(original);
 await page.locator('.counter-list summary').click();
 await expect(page.locator('.counter-list')).toContainText(title);
 await page.getByRole('button',{name:'Debate battles',exact:true}).click();
 await dialog.getByLabel('Opponent username').fill('@'+people[0].handle);
 await dialog.getByRole('button',{name:'Send invitation'}).click();
 await expect(dialog.getByText('Cancel invitation')).toBeVisible();
 await dialog.getByText('Cancel invitation').click();
 await expect(dialog.getByText('Cancel invitation')).toHaveCount(0);
 await dialog.getByRole('button',{name:'Close'}).click();
 await page.getByRole('button',{name:'Profile',exact:true}).click();
 await expect(page.getByRole('button',{name:'My Wrapped'})).toBeVisible();
 await page.getByRole('button',{name:'View followers'}).click();
 await dialog.getByText('@'+people[0].handle,{exact:true}).click();
 await page.getByRole('button',{name:'Compare opinions'}).click();
 await dialog.getByRole('button',{name:'Invite to compare'}).click();
 await expect(dialog.getByRole('button',{name:'Stop comparing'})).toBeVisible();
});

test('topic membership, public spotlight and creator feature',async({page},info)=>{
 const id=crypto.randomUUID(),text='A featured take '+suffix;
 expect((await admin.from('posts').insert({id,text,user_id:people[0].id,category:'Music'})).error).toBeNull();
 await login(page,0);
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 await button('Explore').click();
 await button('Music community').click();
 await button('Join').click();
 await page.locator('.club-detail select').selectOption(id);
 await expect(page.locator('.club-post')).toContainText(text);
 await page.screenshot({path:'outputs/communities-'+info.project.name+'.png'});
 await button('Leave').click();
 await expect(button('Join')).toBeVisible();
 await button('Profile').click();
 await button('Feature a take').click();
 await page.getByLabel('Featured take',{exact:true}).selectOption(id);
 await expect(page.locator('.creator-strip .club-post')).toContainText(text);
 await page.locator('.creator-strip .club-post').click();
 await expect(page.getByRole('heading',{name:text})).toBeVisible();
});

test('pin, archive and restore a conversation',async({page})=>{
 await login(page,0);
 const r=await page.request.post('/api/conversations',{data:{type:'start-direct',userId:people[1].id}});
 expect(r.ok(),await r.text()).toBeTruthy();
 await page.getByRole('button',{name:'Chats',exact:true}).click();
 const select=page.getByLabel('Organize Robin Fixture');
 await select.selectOption('pinned');
 await expect(select).toHaveValue('pinned');
 await select.selectOption('archived');
 await expect(select).toHaveCount(0);
 await page.getByRole('button',{name:'Archived',exact:true}).click();
 await expect(select).toHaveValue('archived');
 await select.selectOption('clear');
 await expect(select).toHaveCount(0);
 await page.getByRole('button',{name:'All',exact:true}).click();
 await expect(select).toHaveValue('clear');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
});

test('reply and edit keep chat context and update the quote',async({page},info)=>{
 await login(page,0);
 const result=await page.request.post('/api/conversations',{data:{type:'start-direct',userId:people[1].id}});
 expect(result.ok()).toBeTruthy();
 const button=(name:string)=>page.getByRole('button',{name,exact:true});
 await button('Chats').click();await button('Open Robin Fixture').click();
 const field=page.getByLabel('Message',{exact:true});
 await field.fill('First thought');await button('Send message').click();
 const first=page.locator('.chat-message').filter({hasText:'First thought'}).first();
 await first.getByLabel('Message options').click();
 await button('Reply').click();
 await field.fill('Second thought');await button('Send message').click();
 await expect(page.locator('.chat-quote')).toContainText('First thought');
 await first.getByLabel('Message options').click();
 await button('Edit').click();
 await page.getByLabel('Edit text').fill('Revised thought');await button('Save edit').click();
 await expect(page.locator('.chat-quote')).toContainText('Revised thought');
 await page.reload();
 await button('Chats').click();
 await expect(page.locator('.chat-quote')).toContainText('Revised thought');
 await page.screenshot({path:'outputs/chat-context-'+info.project.name+'.png'});
});

test('back navigation restores profile shortcuts, forward history and the feed',async({page})=>{
 await login(page,0);
 const back=page.getByRole('button',{name:'Back',exact:true});
 await expect(back).toHaveCount(0);
 await page.getByRole('button',{name:'Profile',exact:true}).click();
 const shortcuts=page.locator('.profile-glass nav.account-shortcuts');
 const wrapped=page.getByRole('button',{name:'My Wrapped'});
 await expect(wrapped).toBeVisible();
 await expect(back).toHaveCount(0);
 expect((await wrapped.boundingBox())!.y).toBeGreaterThanOrEqual(await shortcuts.evaluate(el=>el.getBoundingClientRect().bottom));
 await shortcuts.getByRole('button',{name:'Activity',exact:true}).click();
 await expect(page.getByRole('heading',{name:'Activity'})).toBeVisible();
 await page.goBack();
 await expect(shortcuts).toBeVisible();
 await page.goForward();
 await expect(page.getByRole('heading',{name:'Activity'})).toBeVisible();
 await back.click();
 await expect(shortcuts).toBeVisible();
 for(const name of ['People','Challenges','Saved takes','Account']){
  await shortcuts.getByRole('button',{name,exact:true}).click();
  await expect(page.getByRole('heading',{name:name==='Account'?'Your account':name,exact:true})).toBeVisible();
  await back.click();
  await expect(shortcuts).toBeVisible();
 }
 await page.goBack();
 await expect(page.locator('.feed-heading')).toBeVisible();
 await expect(back).toHaveCount(0);
 for(const name of ['Explore','Chats']){
  await page.getByRole('button',{name,exact:true}).click();
  await expect(page.getByRole('heading',{name,exact:true})).toBeVisible();
  await expect(back).toHaveCount(0);
 }
});
