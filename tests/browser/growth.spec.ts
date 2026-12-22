import {test,expect} from '@playwright/test';
import {createClient} from '@supabase/supabase-js';

test('install manifest, shortcuts and offline fallback without cached user data',async({page,context})=>{
 await page.goto('/#explore');
 await expect(page.getByRole('heading',{name:'Communities'})).toBeVisible();
 const manifest=await (await page.request.get('/manifest.webmanifest')).json();
 expect(manifest.display).toBe('standalone');
 expect(manifest.icons.map((icon:{sizes:string})=>icon.sizes)).toContain('512x512');
 await page.evaluate(async()=>{await navigator.serviceWorker.ready});
 await expect.poll(()=>page.evaluate(()=>!!navigator.serviceWorker.controller)).toBe(true);
 const paths=await page.evaluate(async()=>{const keys=await (await caches.open('hottakes-shell-v5')).keys();return keys.map(key=>new URL(key.url).pathname).sort()});
 expect(paths).toEqual(['/fonts/IBMPlexSans-Variable.woff2','/hot-192.png','/hot-512.png','/offline.html']);
 await context.setOffline(true);
 try{
  await page.goto('/take/t1');
  await expect(page.getByRole('heading',{name:'You’re offline'})).toBeVisible();
 }finally{await context.setOffline(false)}
 await page.goto('/#chats');
 await expect(page.getByRole('heading',{name:'Chats'})).toBeVisible();
});

test('admin dashboard, installation guide and Amharic core controls',async({page},info)=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
 expect(['localhost','127.0.0.1']).toContain(new URL(url).hostname);
 const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const handle='growth_'+Date.now(),password=crypto.randomUUID();
 const result=await db.auth.admin.createUser({email:handle+'@example.test',password,email_confirm:true,user_metadata:{name:'Test Admin',handle}});
 expect(result.error).toBeNull();
 const id=result.data.user!.id;
 try{
  expect((await page.request.get('/api/growth')).status()).toBe(401);
  expect((await page.request.post('/api/account/login',{data:{identifier:handle,password}})).ok()).toBeTruthy();
  expect((await page.request.get('/api/growth')).status()).toBe(403);
  expect((await db.from('profiles').update({role:'admin'}).eq('id',id)).error).toBeNull();
  await page.goto('/');
  await page.getByRole('button',{name:'Profile',exact:true}).click();
  await page.getByRole('button',{name:'Profile options'}).click();
  await page.getByText('Growth dashboard',{exact:true}).click();
  await expect(page.locator('.growth-chart button')).toHaveCount(14);
  await page.locator('.growth-metrics button').last().click();
  await expect(page.locator('.growth-chart button').first()).toHaveAccessibleName(/Replies/);
  await expect(page.getByRole('button',{name:'Install HotTakes'})).toBeVisible();
  await page.getByLabel('Language for core controls').selectOption('am');
  await page.getByRole('button',{name:'ዋና ገጽ',exact:true}).click();
  await page.reload();
  await expect(page.getByRole('tab',{name:'ለእርስዎ'})).toBeVisible();
  await expect(page.locator('.take-card').first()).toContainText('እስማማለሁ');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.screenshot({path:'outputs/amharic-'+info.project.name+'.png'});
 }finally{await db.auth.admin.deleteUser(id)}
});
