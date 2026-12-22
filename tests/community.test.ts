import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('community boundaries, moderation, private group boards and inbox preferences',{timeout:90000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,options),suffix=Date.now().toString(36),ids:string[]=[],people:Array<{id:string;client:ReturnType<typeof createClient<any>>}>=[];
 const guest=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options),password='Conversation-test-password-2026';
 async function action(who:number,body:Record<string,unknown>,fails=false){const result=await people[who].client.rpc('community',{body});if(fails)assert.ok(result.error,'Expected forbidden action '+body.op);else assert.ifError(result.error);return result.data}
 async function follow(a:number,b:number,enabled=true){const result=await people[a].client.rpc('app_action',{body:{type:'follow',handle:'p5_'+suffix+'_'+b,enabled}});assert.ifError(result.error)}
 try{
  for(let i=0;i<4;i++){const handle='p5_'+suffix+'_'+i,email=handle+'@example.test',created=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{handle,name:'Conversation '+i}});assert.ifError(created.error);const id=created.data.user!.id;ids.push(id);const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options);assert.ifError((await client.auth.signInWithPassword({email,password})).error);people.push({id,client})}


  const room=crypto.randomUUID(), message=crypto.randomUUID(), post=crypto.randomUUID(),handle='p5_'+suffix+'_0';
  assert.ok((await guest.rpc('community',{body:{op:'topics'}})).error);
  assert.ifError((await admin.from('posts').insert({id:post,user_id:ids[0],category:'Food',text:'A public take'})).error);
  const topic='Food';
  await action(0,{op:'join',topic});
  await action(1,{op:'join',topic});
  await action(1,{op:'spotlight',topic,post},true);
  await action(0,{op:'spotlight',topic,post});
  assert.equal((await action(1,{op:'topics',topic})).posts[0].id,post);
  await action(1,{op:'feature',handle,post},true);
  await action(0,{op:'feature',handle,post});
  assert.equal((await action(1,{op:'creator',handle})).pin.id,post);
  assert.ifError((await admin.from('posts').update({status:'hidden'}).eq('id',post)).error);
  assert.equal((await action(1,{op:'creator',handle})).pin,null);
  assert.equal((await action(1,{op:'topics',topic})).posts,null);
  await action(0,{op:'leave',topic});
  assert.ifError((await admin.from('conversations').insert({id:room,kind:'group',name:'Group',created_by:ids[0]})).error);
  assert.ifError((await admin.from('conversation_members').insert(ids.slice(0,2).map((user_id,i)=>({user_id,conversation_id:room,role:i?'member':'admin'})))).error);
  assert.ifError((await admin.from('conversation_messages').insert({id:message,user_id:ids[1],conversation_id:room,kind:'text',body:'Only members'})).error);
  await action(0,{op:'rules',room,rules:'Be kind'});
  await action(1,{op:'rules',room,rules:'Override'},true);
  await action(1,{op:'pin',room,message},true);
  await action(0,{op:'pin',room,message});
  const board=await action(1,{op:'board',room});
  assert.equal(board.text,'Only members');assert.equal(board.rules,'Be kind');
  await action(2,{op:'board',room},true);
  await action(0,{op:'spotlight',topic,post:message},true);
  assert.equal((await action(1,{op:'flag',room,flag:'archived'})).flags[room],'archived');
  assert.deepEqual((await action(0,{op:'inbox'})).flags,{});
  assert.ifError((await admin.from('conversation_messages').update({deleted:true}).eq('id',message)).error);
  assert.equal((await action(0,{op:'board',room})).text,null);
  assert.ifError((await admin.from('conversation_members').delete().eq('user_id',ids[1]).eq('conversation_id',room)).error);
  await action(1,{op:'board',room},true);
  assert.deepEqual((await action(1,{op:'inbox'})).flags,{});
 }finally{for(const id of ids)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
});
