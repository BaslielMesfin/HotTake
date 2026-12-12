import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {spawn} from 'node:child_process';import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('compact send acknowledgments are authoritative, retry-safe and compatible with old clients',{timeout:60000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}}),base='http://127.0.0.1:4192',ids:string[]=[],suffix=Date.now().toString(36),password='Chat-http-local-2026';
 const server=spawn(process.execPath,['.next/standalone/server.js'],{env:{...process.env,HOSTNAME:'127.0.0.1',PORT:'4192'},stdio:'ignore',windowsHide:true}),cookies=new Map<string,string>();
 async function api(path:string,body:Record<string,unknown>,status=200){const r=await fetch(base+path,{method:'POST',headers:{Origin:base,'Content-Type':'application/json',Cookie:[...cookies].map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify(body)});for(const cookie of r.headers.getSetCookie()){const pair=cookie.split(';')[0],eq=pair.indexOf('=');cookies.set(pair.slice(0,eq),pair.slice(eq+1))}const value=await r.json();assert.equal(r.status,status,JSON.stringify(value));return value}
 try{
  for(let i=0;i<60;i++){if(await fetch(base).then(r=>r.ok).catch(()=>false))break;await new Promise(r=>setTimeout(r,150))}
  for(let i=0;i<2;i++){const handle='httpchat_'+suffix+'_'+i,r=await admin.auth.admin.createUser({email:handle+'@example.test',password,email_confirm:true,user_metadata:{handle,name:'HTTP chat '+i}});assert.ifError(r.error);ids.push(r.data.user!.id)}
  assert.ifError((await admin.from('follows').insert([{user_id:ids[0],target_id:ids[1]},{user_id:ids[1],target_id:ids[0]}])).error);
  await api('/api/account/login',{identifier:'httpchat_'+suffix+'_0',password});
  const signing=await api('/api/push',{op:'key'});
  assert.deepEqual(Object.keys(signing),['key']);assert.equal(signing.key.length,87);
  await api('/api/push',{op:'enable',endpoint:'https://example.invalid/placeholder'},400);
  const endpoint='https://fcm.googleapis.com/fcm/send/fixture-'+suffix;
  assert.equal((await api('/api/push',{op:'enable',endpoint,keys:{auth:'a'.repeat(22),p256dh:'B'.repeat(87)}})).enabled,true);
  assert.equal((await api('/api/push',{op:'status',endpoint})).enabled,true);
  assert.equal((await api('/api/push',{op:'disable',endpoint})).enabled,false);
  const {conversationId}=await api('/api/conversations',{type:'start-direct',userId:ids[1]}),id=crypto.randomUUID();
  const setting={type:'mute',conversationId,enabled:true};
  const muted=await api('/api/conversations',setting);
  assert.equal(muted.snapshot.selected.muted,true);
  assert.equal(muted.snapshot.rooms[0].muted,true);
  assert.equal((await api('/api/conversations',{...setting,enabled:false})).snapshot.selected.muted,false);
  await api('/api/conversations',{...setting,conversationId:crypto.randomUUID()},403);
  const body={type:'send',conversationId,text:'Compact message',clientId:id,response:'message'};
  const first=await api('/api/conversations',body),retry=await api('/api/conversations',body);
  assert.equal(first.snapshot,undefined);assert.equal(first.message.id,id);assert.equal(first.message.text,body.text);assert.equal(first.message.userId,ids[0]);assert.equal(retry.message.createdAt,first.message.createdAt);
  assert.equal((await admin.from('conversation_messages').select('id').eq('id',id)).data?.length,1);
  const legacy=await api('/api/conversations',{type:'send',conversationId,text:'Legacy response',clientId:crypto.randomUUID()});assert.equal(legacy.snapshot.selected.id,conversationId);
  await api('/api/conversations',{...body,clientId:'bad-id'},400);
  await api('/api/conversations',{...body,text:'An ID cannot be reused for different content'},400);
 }finally{server.kill();for(const id of ids)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
});
