import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('account HTTP flows: immediate signup, recovery, legacy migration, and transactional erasure',{timeout:120000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,service=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 assert.ok(['127.0.0.1','localhost'].includes(new URL(url).hostname),'Only local Supabase is allowed.');
 assert.ok(key&&service);assert.ok(fs.existsSync('.next/standalone/server.js'),'Run npm run build first.');
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),base='http://127.0.0.1:4185',suffix=Date.now().toString(36),handle='phase_'+suffix,email=handle+'@example.test',password='Phase-one-password-2026',nextPassword='Phase-one-new-password-2026';
 const ids:string[]=[];const server=spawn(process.execPath,['.next/standalone/server.js'],{env:{...process.env,HOSTNAME:'127.0.0.1',PORT:'4185'},stdio:'ignore',windowsHide:true});
 const cookies=new Map<string,string>();
 async function api(op:string,body:Record<string,unknown>={},expected=200){
  const response=await fetch(base+'/api/'+(op==='state'||op==='action'||op==='logout'?op:'account/'+op),{method:op==='state'?'GET':'POST',headers:{'Content-Type':'application/json',Origin:base,Cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')},body:op==='state'?undefined:JSON.stringify(body)});
  for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(';')[0],eq=pair.indexOf('=');cookies.set(pair.slice(0,eq),pair.slice(eq+1))}
  const data=await response.json();assert.equal(response.status,expected,op+': '+JSON.stringify(data.error||''));return data;
 }
 const used=new Set<string>();
 async function codeFor(address:string){
  for(let i=0;i<35;i++){
   const messages=await fetch('http://127.0.0.1:54324/api/v1/messages').then(r=>r.json());
   const found=messages.messages?.find((m:{ID:string;To:{Address:string}[]})=>!used.has(m.ID)&&m.To.some(to=>to.Address===address));
   if(found){const full=await fetch('http://127.0.0.1:54324/api/v1/message/'+found.ID).then(r=>r.json());const code=(full.Text+' '+full.HTML).match(/\b\d{6}\b/)?.[0];if(code){used.add(found.ID);return code}}
   await new Promise(r=>setTimeout(r,200));
  }
  throw Error('No local confirmation email received.');
 }
 try{
  let ready=false;for(let i=0;i<60;i++){try{const r=await fetch(base);if(r.ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready,'Test server started.');
  await api('details',{},401);await api('delete',{confirmation:handle},401);
  const cross=await fetch(base+'/api/account/signup',{method:'POST',headers:{Origin:'https://evil.example','Content-Type':'application/json'},body:'{}'});assert.equal(cross.status,403);
  await api('signup',{email,handle,name:'Phase One',password,acceptPolicies:true,policyVersion:'2026-11-27'});
  const {data:profiles}=await admin.from('profiles').select('id').eq('handle',handle);assert.ok(profiles?.length);const id=profiles![0].id;ids.push(id);
  assert.equal((await api('state')).user.id,id,'Signup immediately creates an authenticated session.');
  assert.equal((await api('state')).needsConsent,false,'Signup retains policy acceptance.');
  const messages=await fetch('http://127.0.0.1:54324/api/v1/messages').then(r=>r.json());
  assert.equal(messages.messages.some((m:{To:{Address:string}[]})=>m.To.some(to=>to.Address===email)),false,'Signup does not send a verification email.');
  await api('logout');await api('login',{identifier:email,password});
  const details=await api('details');assert.equal(details.email,email);assert.equal(details.legacy,false);
  await api('action',{type:'post',category:'Life',text:'Phase one '+suffix});const post=(await api('state')).posts.find((p:{text:string})=>p.text==='Phase one '+suffix);assert.ok(post);
  const neighborHandle='neighbor_'+suffix,neighbor=await admin.auth.admin.createUser({email:neighborHandle+'@example.test',password,email_confirm:true,user_metadata:{policy_version:'2026-11-27',handle:neighborHandle,name:'Neighbor'}});assert.ifError(neighbor.error);const neighborId=neighbor.data.user!.id;ids.push(neighborId);
  await api('action',{type:'vote',postId:post.id,side:'agree'});
  await api('action',{type:'reply',postId:post.id,text:'My argument.'});
  await api('action',{type:'challenge',postId:post.id,handle:neighborHandle});
  const neighborReply=await admin.from('replies').insert({post_id:post.id,user_id:neighborId,side:'disagree',text:'A reply on the deleted take.'}).select('id').single();assert.ifError(neighborReply.error);
  assert.ifError((await admin.from('likes').insert({user_id:id,reply_id:neighborReply.data!.id})).error);
  assert.ifError((await admin.from('follows').insert([{user_id:id,target_id:neighborId},{user_id:neighborId,target_id:id}])).error);
  assert.ifError((await admin.from('reports').insert({user_id:neighborId,post_id:post.id,reply_id:neighborReply.data!.id,reason:'Test cleanup'})).error);
  await api('logout');await api('login',{identifier:handle,password});assert.equal((await api('state')).user.id,id);
  await new Promise(r=>setTimeout(r,1100));await api('recover',{email});const resetCode=await codeFor(email);
  await api('reset',{email,code:'000000',password:nextPassword},400);
  await api('reset',{email,code:resetCode,password:nextPassword});assert.equal((await api('state')).user,null);
  await api('login',{identifier:email,password},400);await api('login',{identifier:email,password:nextPassword});
  await api('delete',{confirmation:handle,code:'000000'},400);
  await new Promise(r=>setTimeout(r,1100));await api('delete-code');const deletionCode=await codeFor(email);
  await api('delete',{confirmation:'wrong-user',code:deletionCode},400);
  await api('delete',{confirmation:handle,code:deletionCode});assert.equal((await api('state')).user,null);
  assert.equal((await admin.from('profiles').select('id').eq('id',id)).data?.length,0);
  assert.equal((await admin.from('posts').select('id').eq('id',post.id)).data?.length,0);
  for(const table of ['replies','votes','challenges','reports'])assert.equal((await admin.from(table).select('*').eq('post_id',post.id)).data?.length,0,table+' erased');
  assert.equal((await admin.from('likes').select('*').eq('reply_id',neighborReply.data!.id)).data?.length,0);
  assert.equal((await admin.from('profiles').select('id').eq('id',neighborId)).data?.length,1,'Other profiles are preserved.');
  await api('login',{identifier:email,password:nextPassword},400);

  // Simulate an account created before real-email signup; preserve its Auth ID.
  const legacyHandle='legacy_'+suffix,legacyAddress=legacyHandle+'@accounts.hottakes.test',recoveryEmail=legacyHandle+'@example.test';
  const created=await admin.auth.admin.createUser({email:recoveryEmail,password,email_confirm:true,user_metadata:{policy_version:'2026-11-27',handle:legacyHandle,name:'Legacy'}});assert.ifError(created.error);const legacyId=created.data.user!.id;ids.push(legacyId);
  assert.ifError((await admin.auth.admin.updateUserById(legacyId,{email:legacyAddress,email_confirm:true})).error);
  await api('login',{identifier:legacyHandle,password});assert.equal((await api('details')).legacy,true);
  await api('attach-email',{email:recoveryEmail,password:'wrong-password'},400);
  await api('attach-email',{email:recoveryEmail,password});await api('verify-email',{email:recoveryEmail,code:await codeFor(recoveryEmail)});
  assert.equal((await api('details')).email,recoveryEmail);assert.equal((await api('state')).user.id,legacyId);
  await api('logout');await api('login',{identifier:legacyHandle,password});assert.equal((await api('state')).user.id,legacyId);
  await new Promise(r=>setTimeout(r,1100));await api('delete-code');await api('delete',{confirmation:legacyHandle,code:await codeFor(recoveryEmail)});
  const oldHandle='old_'+suffix,old=await admin.auth.admin.createUser({email:oldHandle+'@example.test',password,email_confirm:true,user_metadata:{policy_version:'2026-11-27',handle:oldHandle,name:'Old account'}});assert.ifError(old.error);const oldId=old.data.user!.id;ids.push(oldId);
  assert.ifError((await admin.auth.admin.updateUserById(oldId,{email:oldHandle+'@accounts.hottakes.test',email_confirm:true})).error);
  await api('login',{identifier:oldHandle,password});
  await api('delete',{confirmation:oldHandle,password:'wrong-password'},400);
  await api('delete',{confirmation:oldHandle,password});assert.equal((await api('state')).user,null);
 }finally{
  for(const id of ids){const existing=await admin.auth.admin.getUserById(id);if(existing.data.user)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
  server.kill();
 }
});
