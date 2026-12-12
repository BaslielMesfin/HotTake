import {test,expect} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';
const suffix=Date.now().toString(36),author='web_'+suffix,tag='Browser_'+suffix,password='Browser-test-password-2026';
let admin:ReturnType<typeof createClient<any>>,authorId='';const registered=new Set<string>();
test.beforeAll(async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;expect(['localhost','127.0.0.1']).toContain(new URL(url).hostname);
 admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const result=await admin.auth.admin.createUser({email:author+'@example.test',password,email_confirm:true,user_metadata:{handle:author,name:'Browser fixture',policy_version:'2026-11-27'}});expect(result.error).toBeNull();authorId=result.data.user!.id;
 expect((await admin.from('posts').insert(Array.from({length:25},(_,i)=>({user_id:authorId,text:tag+' take '+i,category:'Tech'})))).error).toBeNull();
});
test.afterAll(async()=>{for(const handle of registered){const p=await admin.from('profiles').select('id').eq('handle',handle).maybeSingle();if(p.data)await admin.auth.admin.deleteUser(p.data.id)}if(authorId)await admin.auth.admin.deleteUser(authorId)});
test('flat cards, readable heading, signed-out profile and policies',async({page})=>{
 await page.goto('/');await expect(page.getByRole('heading',{name:'Hot takes.',exact:true})).toBeVisible();
 await expect(page.locator('.take-card').first()).toHaveCSS('background-image','none');await expect(page.locator('.vote.agree').first()).toHaveCSS('box-shadow','none');await expect(page.locator('.vote.disagree').first()).toHaveCSS('box-shadow','none');
 await expect(page.getByRole('heading',{name:'Hot takes.',exact:true})).toHaveCSS('background-image',/185, 102, 130/);
 await page.getByRole('button',{name:'Profile',exact:true}).click();await expect(page.getByRole('heading',{name:'Your profile'})).toBeVisible();await page.locator('.guest-profile').getByRole('button',{name:'Sign in',exact:true}).click();await expect(page.getByRole('heading',{name:'Welcome back'})).toBeVisible();await page.getByRole('button',{name:'Close',exact:true}).click();
 await page.getByRole('link',{name:'Community guidelines',exact:true}).click();await expect(page.getByRole('heading',{name:'Community guidelines',exact:true})).toBeVisible();await expect(page.getByRole('heading',{name:'Report and block'})).toBeVisible();
});
test('server-paginated search loads additional takes once',async({page})=>{
 const first=page.waitForResponse(r=>r.url().includes('/api/state?'));
 await page.goto('/');
 const data=await (await first).json();
 expect(data.posts).toHaveLength(20);
 // The daily debate has its own entry, so it never appears twice.
 const dailyOnPage=data.posts.some((p:{id:string})=>p.id===data.daily?.id);
 await expect(page.locator('.take-card')).toHaveCount(dailyOnPage?19:20);
 if(data.daily)await expect(page.locator('.daily-debate strong')).toHaveText(data.daily.text);
 // Hold a background refresh while loading page two, then let its stale response arrive.
 let held=false,release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});
 await page.route('**/api/state?**',async route=>{const view=JSON.parse(new URL(route.request().url()).searchParams.get('view')||'{}');if(!held&&!view.cursor){held=true;await gate}await route.continue()});
 await page.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect.poll(()=>held).toBe(true);
 try{await page.getByRole('button',{name:'Load more takes'}).click();await expect.poll(()=>page.locator('.take-card').count()).toBeGreaterThan(20)}finally{release()}
 await page.getByRole('button',{name:'Explore',exact:true}).click();await page.getByRole('textbox',{name:'Search all takes'}).fill(tag);
 await expect(page.locator('.take-card')).toHaveCount(20);await page.getByRole('button',{name:'Load more takes'}).click();await expect(page.locator('.take-card')).toHaveCount(25);await expect(page.getByRole('button',{name:'Load more takes'})).toHaveCount(0);
 // Observe a real updated fixture so the assertion runs after the refresh is applied.
 const changed=tag+' refreshed take';expect((await admin.from('posts').update({text:changed}).eq('user_id',authorId).eq('text',tag+' take 0')).error).toBeNull();
 await page.evaluate(()=>{(document.activeElement as HTMLElement)?.blur();window.dispatchEvent(new Event('focus'))});await expect(page.getByText(changed,{exact:true})).toBeVisible();await expect(page.locator('.take-card')).toHaveCount(25);
});
test('immediate signup, posting, voting, arguments and report tracking',async({page},testInfo)=>{
 const handle='join_'+suffix+'_'+(testInfo.project.name==='mobile'?'m':'d'),email=handle+'@example.test';registered.add(handle);
 await page.goto('/');await page.getByRole('button',{name:'Profile',exact:true}).click();await page.getByRole('button',{name:'Create account',exact:true}).click();
 await page.getByLabel('Display name',{exact:true}).fill('Browser tester');await page.getByLabel('Username',{exact:true}).fill(handle);await page.getByLabel('Email',{exact:true}).fill(email);await page.getByLabel('Password',{exact:true}).fill(password);await page.getByLabel('Confirm password',{exact:true}).fill(password);await page.locator('input[name="acceptPolicies"]').check();await page.getByRole('dialog').getByRole('button',{name:'Create account',exact:true}).click();await expect(page.getByRole('dialog')).not.toBeVisible();await expect(page.getByRole('button',{name:'Verify email',exact:true})).toHaveCount(0);
 await page.locator(testInfo.project.name==='mobile'?'.mobile-nav':'.sidebar').getByRole('button',{name:'Post a take',exact:true}).click();const text='Browser opinion '+handle;await page.getByLabel('Your take',{exact:true}).fill(text);await page.getByLabel('Topic',{exact:true}).selectOption('Life');await page.getByRole('button',{name:'Post take',exact:true}).click();
 const card=page.locator('.take-card').filter({hasText:text});await expect(card).toHaveCount(1);await card.getByRole('button',{name:/^Agree/}).click();await expect(card.getByRole('button',{name:/^Agree/})).toHaveAttribute('aria-pressed','true');await expect(card.getByRole('button',{name:/^Agree/})).toContainText('100%');await expect(card.getByRole('button',{name:/^Agree/})).toHaveCSS('box-shadow','none');
 await card.getByRole('button',{name:/replies$/}).click();await page.getByLabel('Your argument for agree',{exact:true}).fill('Here is my argument.');await page.getByRole('button',{name:'Add your argument'}).click();await expect(page.getByText('Here is my argument.',{exact:true})).toBeVisible();
 await page.getByRole('button',{name:'Options for take'}).click();await page.getByRole('button',{name:'Report take',exact:true}).click();await page.getByLabel('Reason',{exact:true}).selectOption('Spam');await page.getByRole('button',{name:'Send report'}).click();await expect(page.getByRole('dialog')).not.toBeVisible();
 await page.getByRole('button',{name:'Profile',exact:true}).click();if(testInfo.project.name==='mobile')await page.getByRole('button',{name:'Account',exact:true}).click();else await page.locator('.account-bar').getByRole('button',{name:handle,exact:true}).click();await expect(page.getByRole('heading',{name:'Your reports'})).toBeVisible();await expect(page.getByText('Under review',{exact:true})).toBeVisible();
});

test('typing search retains focus, header and content while a request waits',async({page})=>{
 await page.goto('/');await page.getByRole('button',{name:'Explore',exact:true}).click();const input=page.getByRole('textbox',{name:'Search all takes'});await expect(input).toBeVisible();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});await page.route('**/api/state?**',async route=>{const view=JSON.parse(new URL(route.request().url()).searchParams.get('view')||'{}');if(view.query)await gate;await route.continue()});await input.pressSequentially('dating',{delay:20});await expect(input).toBeFocused();await expect(input).toHaveValue('dating');await expect(page.getByRole('status',{name:'Updating content',exact:true})).toHaveCSS('width','24px');await expect(page.getByRole('status',{name:'Updating content',exact:true})).toHaveCSS('height','24px');await expect(page.getByRole('heading',{name:'Explore',exact:true})).toBeVisible();await expect(page.locator('.loading-shell')).toHaveCount(0);release();await expect(input).toBeFocused();
});

test('Back restores the feed position and filters',async({page})=>{
 await page.goto('/');await page.getByRole('tab',{name:'Newest',exact:true}).click();await expect(page.locator('.take-card')).toHaveCount(20);const card=page.locator('.take-card').nth(5);await card.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);await card.getByRole('button',{name:/replies$/}).click();await page.getByRole('button',{name:'Back',exact:true}).click();await expect(page.getByRole('tab',{name:'Newest',exact:true})).toHaveAttribute('aria-selected','true');await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(y-120);
});
