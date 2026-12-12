import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('profile connection lists paginate and hide blocked or suspended accounts',{timeout:60000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,options),guest=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options),viewer=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options),suffix=Date.now().toString(36),password='Connections-test-password-2026',ids:string[]=[];
 try{
  for(let i=0;i<3;i++){const created=await admin.auth.admin.createUser({email:'lists_'+suffix+'_'+i+'@example.test',password,email_confirm:true,user_metadata:{handle:'lists_'+suffix+'_'+i,name:'List fixture '+i}});assert.ifError(created.error);ids.push(created.data.user!.id)}
  assert.ifError((await viewer.auth.signInWithPassword({email:'lists_'+suffix+'_0@example.test',password})).error);
  assert.ifError((await admin.from('follows').insert([{user_id:ids[1],target_id:ids[0]},{user_id:ids[0],target_id:ids[2]}])).error);
  const feedOptions={scope:'feed',sort:'For you'};
  const publicFeed=await guest.rpc('app_snapshot',{options:feedOptions});assert.ifError(publicFeed.error);
  const category=publicFeed.data.daily?.category||'Dating';
  const interests=[category==='Tech'?'Food':'Tech'];
  const preferences={type:'preferences',interests,muted:[category],quiet:['follow']};
  assert.ifError((await viewer.rpc('app_action',{body:preferences})).error);
  assert.ok((await guest.rpc('app_action',{body:preferences})).error);
  assert.ok((await viewer.rpc('app_action',{body:{...preferences,muted:interests}})).error);
  const custom=await viewer.rpc('app_snapshot',{options:feedOptions});assert.ifError(custom.error);
  assert.deepEqual(custom.data.preferences.interests,interests);
  assert.equal(custom.data.daily,null);
  assert.ok(custom.data.posts.every((p:{category:string})=>p.category!==category));
  assert.deepEqual((await guest.rpc('app_snapshot',{options:feedOptions})).data.preferences.interests,[]);
  assert.ok((await viewer.from('push_signing').select('pair')).error);
  assert.ok((await guest.from('push_devices').select('*')).error);
  const notices=await admin.from('notifications').insert(['follow','reply'].map(kind=>({kind,user_id:ids[0],actor_id:ids[1],text:'Alert fixture'}))).select('kind');
  assert.ifError(notices.error);assert.deepEqual(notices.data,[{kind:'reply'}]);
  const handle='lists_'+suffix+'_0';const followers=await guest.rpc('profile_connections',{profile_handle:handle,direction:'followers'});assert.ifError(followers.error);assert.equal(followers.data.people[0].id,ids[1]);assert.equal(followers.data.total,1);assert.equal(followers.data.hasMore,false);assert.deepEqual(Object.keys(followers.data.people[0]).sort(),['avatar','googleAvatar','handle','id','name','sample']);
  const following=await guest.rpc('profile_connections',{profile_handle:handle,direction:'following'});assert.ifError(following.error);assert.equal(following.data.people[0].id,ids[2]);
  assert.ifError((await viewer.rpc('app_action',{body:{type:'block',handle:'lists_'+suffix+'_1',enabled:true}})).error);assert.equal((await viewer.rpc('profile_connections',{profile_handle:handle,direction:'followers'})).data.people.length,0);
  assert.ifError((await admin.from('profiles').update({suspended:true}).eq('id',ids[2])).error);assert.equal((await guest.rpc('profile_connections',{profile_handle:handle,direction:'following'})).data.people.length,0);
  assert.ok((await guest.rpc('profile_connections',{profile_handle:handle,direction:'invalid'})).error);
  const visible=await viewer.rpc('search_people',{term:'lists_'+suffix});
  assert.ifError(visible.error);assert.deepEqual(visible.data.people.map((u:{id:string})=>u.id),[ids[0]]);
  const samples=Array.from({length:55},(_,i)=>({id:crypto.randomUUID(),handle:'list_sample_'+suffix+'_'+i,name:'Sample list '+i,sample:true}));ids.push(...samples.map(p=>p.id));assert.ifError((await admin.from('profiles').insert(samples)).error);assert.ifError((await admin.from('follows').insert(samples.map(p=>({user_id:p.id,target_id:ids[0]})))).error);
  const term='list_sample_'+suffix;
  const page=await guest.rpc('search_people',{term});assert.ifError(page.error);assert.equal(page.data.people.length,20);
  const more=await guest.rpc('search_people',{term,after_id:page.data.people.at(-1).id});
  assert.equal(new Set([...page.data.people,...more.data.people].map(p=>p.id)).size,40);
  const first=await guest.rpc('profile_connections',{profile_handle:handle,direction:'followers'});assert.ifError(first.error);assert.equal(first.data.people.length,50);assert.equal(first.data.hasMore,true);const next=await guest.rpc('profile_connections',{profile_handle:handle,direction:'followers',after_id:first.data.nextCursor});assert.ifError(next.error);assert.equal(next.data.hasMore,false);assert.equal(new Set([...first.data.people,...next.data.people].map(p=>p.id)).size,55);
 }finally{for(const id of ids.slice(0,3))await admin.auth.admin.deleteUser(id);if(ids.length>3)assert.ifError((await admin.from('profiles').delete().in('id',ids.slice(3))).error)}
});
