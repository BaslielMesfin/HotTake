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
async function login(page:Page,index:number){const r=await page.request.post('/api/account/login',{data:{identifier:people[index].handle,password}});expect(r.ok(),await r.text()).toBeTruthy();await page.goto('/');await expect(page.getByRole('heading',{name:'Hot takes.',exact:true})).toBeVisible()}

test('welcome choice, JPEG posting and personal gradient without policy prompts',async({page},info)=>{
 expect((await admin.from('profiles').update({onboarding_required:true}).eq('id',people[0].id)).error).toBeNull();
 await login(page,0);await expect(page.getByRole('heading',{name:'Make it yours'})).toBeVisible();
 await page.getByLabel('Display name',{exact:true}).fill('Alex Fixture');await page.getByRole('button',{name:'Continue',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
 await page.getByRole('button',{name:'Profile',exact:true}).click();await expect(page.locator('.profile-identity-avatar .gradient-avatar')).toBeVisible();expect(await page.locator('.photo-profile img').count()).toBe(0);
 await page.screenshot({path:'outputs/profile-'+info.project.name+'.png',fullPage:true});
 const nav=page.locator(info.project.name==='mobile'?'.mobile-nav':'.sidebar');
 if(info.project.name==='mobile')expect(await nav.locator('button').evaluateAll(els=>els.map(e=>e.getAttribute('aria-label')))).toEqual(['Home','Chats','Explore','Post a take','Profile']);
 await nav.getByRole('button',{name:'Post a take',exact:true}).click();const opinion='JPEG opinion '+suffix+' '+info.project.name;await page.getByLabel('Your take',{exact:true}).fill(opinion);
 const jpeg=await sharp({create:{width:48,height:48,channels:3,background:'#803c54'}}).jpeg().toBuffer();
 await page.locator('input[type=file]').setInputFiles({name:'phone.jpg',mimeType:'image/jpeg',buffer:jpeg});await expect(page.getByText('Uploading…',{exact:true})).not.toBeVisible();await expect(page.locator('.image-upload img')).toBeVisible();
 await page.getByRole('button',{name:'Post take',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();const card=page.locator('.take-card').filter({hasText:opinion});await expect(card).toBeVisible();await expect(card.locator('img.take-cover')).toBeVisible();
 await card.getByRole('button',{name:'Share take',exact:true}).click();await page.getByRole('button',{name:'Send in chat',exact:true}).click();await expect(page.getByRole('heading',{name:'Chats',exact:true})).toBeVisible();await page.getByRole('button',{name:'Message Robin Fixture',exact:true}).click();await expect(page.locator('.chat-shared-take').filter({hasText:opinion})).toBeVisible();
 await page.getByLabel('Message',{exact:true}).fill('The take is worth a debate.');await page.getByRole('button',{name:'Send message',exact:true}).click();await expect(page.getByText('The take is worth a debate.',{exact:true})).toBeVisible();await expect(page.getByLabel('Message',{exact:true})).toHaveValue('');
 await page.locator('.chat-shared-take').filter({hasText:opinion}).click();await expect(page.getByRole('heading',{name:opinion,exact:true})).toBeVisible();
});

test('private group invite, message, voting and creator controls',async({page,browser},info)=>{
 await login(page,0);await page.getByRole('button',{name:'Chats',exact:true}).click();await page.getByRole('button',{name:'Create group',exact:true}).click();
 const groupName='Private '+suffix+' '+info.project.name;await page.getByLabel('Group name',{exact:true}).fill(groupName);await page.locator('.chat-member-choice').filter({hasText:'Robin Fixture'}).getByRole('checkbox').check();await page.getByRole('button',{name:'Create private group',exact:true}).click();await expect(page.getByRole('heading',{name:groupName,exact:true})).toBeVisible();
 const privateTake='Private opinion '+suffix+' '+info.project.name;await page.getByRole('button',{name:'Private take',exact:true}).click();await page.getByLabel('Private group take',{exact:true}).fill(privateTake);await page.getByRole('button',{name:'Post private take',exact:true}).click();const poll=page.locator('.chat-message').filter({hasText:privateTake});await expect(poll).toBeVisible();await poll.getByRole('button',{name:'Agree 0%',exact:true}).click();await expect(poll.getByRole('button',{name:'Agree 100%',exact:true})).toHaveAttribute('aria-pressed','true');
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();await page.screenshot({path:'outputs/group-'+info.project.name+'.png',fullPage:true});
 await page.getByRole('button',{name:'Group settings'}).click();await page.getByRole('button',{name:'Make admin Robin Fixture',exact:true}).click();await expect(page.getByRole('button',{name:'Remove admin from Robin Fixture',exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Create invite link',exact:true}).click();const invite=await page.getByLabel('Group invite link',{exact:true}).inputValue();expect(invite).toMatch(/\/#join\/[a-f0-9]{64}$/);
 const outsider=await browser.newContext(),joiner=await outsider.newPage();
 try{
  const r=await joiner.request.post('http://127.0.0.1:4187/api/account/login',{data:{identifier:people[2].handle,password}});expect(r.ok()).toBeTruthy();await joiner.goto(invite);await expect(joiner.getByRole('button',{name:'Join group',exact:true})).toBeEnabled();await expect(joiner.getByText(privateTake,{exact:true})).toHaveCount(0);await joiner.getByRole('button',{name:'Join group',exact:true}).click();await expect(joiner.getByText(privateTake,{exact:true})).toBeVisible();await joiner.locator('.chat-message').filter({hasText:privateTake}).getByRole('button',{name:'Disagree 0%',exact:true}).click();await expect(joiner.locator('.chat-poll-total')).toContainText('2 votes');
  const publicState=await(await page.request.get('/api/state?view='+encodeURIComponent(JSON.stringify({scope:'explore',query:privateTake})))).json();expect(publicState.posts).toHaveLength(0);
  await page.getByRole('button',{name:'Remove Jordan Fixture',exact:true}).click();await joiner.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(joiner.getByText(privateTake,{exact:true})).toHaveCount(0);
 }finally{await outsider.close()}
 await page.getByRole('button',{name:'Revoke invite link',exact:true}).click();await page.getByLabel('Group name',{exact:true}).fill(groupName+' renamed');await page.getByRole('button',{name:'Save group name',exact:true}).click();await expect(page.getByRole('heading',{name:groupName+' renamed',exact:true})).toBeVisible();
 page.once('dialog',d=>d.accept());await page.getByRole('button',{name:'Delete group',exact:true}).click();await expect(page.getByRole('heading',{name:'Chats',exact:true})).toBeVisible();await expect(page.getByRole('button',{name:'Open '+groupName+' renamed',exact:true})).toHaveCount(0);
});
