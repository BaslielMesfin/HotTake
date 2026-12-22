import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('only active admins see aggregate public participation',async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;
 assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const options={auth:{persistSession:false,autoRefreshToken:false}};
 const db=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,options);
 const viewer=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options);
 const handle='growth_'+Date.now(),email=handle+'@example.test',password=crypto.randomUUID();
 const created=await db.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{handle,name:'Growth Fixture'}});
 assert.ifError(created.error);
 const id=created.data.user!.id;
 try{
  assert.ok((await viewer.rpc('growth_summary')).error);
  assert.ifError((await viewer.auth.signInWithPassword({email,password})).error);
  assert.ok((await viewer.rpc('growth_summary')).error);
  assert.ifError((await db.from('profiles').update({role:'admin'}).eq('id',id)).error);
  const post=crypto.randomUUID();
  assert.ifError((await db.from('posts').insert({id:post,user_id:id,text:'Growth test content',category:'Tech'})).error);
  const result=await viewer.rpc('growth_summary');
  assert.ifError(result.error);
  assert.equal(result.data.daily.length,14);
  assert.ok(result.data.daily.at(-1).takes>0);
  assert.ok(result.data.topics.some((t:{category:string})=>t.category==='Tech'));
  for(const value of [handle,id,post,'Growth test content'])assert.ok(!JSON.stringify(result.data).includes(value));
  assert.ifError((await db.from('profiles').update({suspended:true}).eq('id',id)).error);
  assert.ok((await viewer.rpc('growth_summary')).error);
 }finally{assert.ifError((await db.auth.admin.deleteUser(id)).error)}
});
