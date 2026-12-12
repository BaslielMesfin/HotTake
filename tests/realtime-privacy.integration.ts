import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient,type RealtimeChannel} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('membership signals are private; removed members lose future message access',{timeout:60000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
 assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname),'Use isolated local fixtures.');
 const admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,{auth:{persistSession:false,autoRefreshToken:false}});
 const clients:ReturnType<typeof createClient<any>>[]=[],ids:string[]=[],suffix=Date.now().toString(36),channels:RealtimeChannel[]=[];
 async function act(i:number,body:Record<string,unknown>){const r=await clients[i].rpc('conversation_action',{body});assert.ifError(r.error);return r.data}
 async function ready(channel:RealtimeChannel){channels.push(channel);await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Subscription timed out.')),12000);channel.subscribe(status=>{if(status==='SUBSCRIBED'){clearTimeout(timer);resolve()}else if(status==='CHANNEL_ERROR'){clearTimeout(timer);reject(Error('Subscription failed.'))}})})}
 async function until(check:()=>boolean){for(let i=0;i<100;i++){if(check())return;await new Promise(r=>setTimeout(r,50))}assert.ok(check(),'Expected authorized control event.');}
 try{
  for(let i=0;i<3;i++){
   const handle='privacy_'+suffix+'_'+i,password='Local-privacy-test-2026';
   const r=await admin.auth.admin.createUser({email:handle+'@example.test',password,email_confirm:true,user_metadata:{handle,name:'Privacy fixture '+i}});assert.ifError(r.error);ids.push(r.data.user!.id);
   const client=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),session=await client.auth.signInWithPassword({email:handle+'@example.test',password});assert.ifError(session.error);await client.realtime.setAuth(session.data.session!.access_token);clients.push(client);
  }
  const room=(await act(0,{type:'create-group',name:'Private fixture'})).conversationId;
  const {inviteToken}=await act(0,{type:'invite-link',conversationId:room});await act(1,{type:'join-group',token:inviteToken});
  const memberMessages:string[]=[],outsiderMessages:string[]=[],memberSignals:unknown[]=[],outsiderSignals:unknown[]=[],rawMembership:unknown[]=[];
  await ready(clients[1].channel('member-'+suffix)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'conversation_messages'},p=>memberMessages.push(String(p.new.id)))
   .on('postgres_changes',{event:'*',schema:'public',table:'conversation_events'},p=>memberSignals.push(p)));
  await ready(clients[2].channel('outsider-'+suffix)
   .on('postgres_changes',{event:'INSERT',schema:'public',table:'conversation_messages'},p=>outsiderMessages.push(String(p.new.id)))
   .on('postgres_changes',{event:'*',schema:'public',table:'conversation_events'},p=>outsiderSignals.push(p))
   .on('postgres_changes',{event:'DELETE',schema:'public',table:'conversation_members'},p=>rawMembership.push(p)));
  const first=crypto.randomUUID();await act(0,{type:'send',conversationId:room,text:'Authorized control',clientId:first});await until(()=>memberMessages.includes(first));
  assert.equal(outsiderMessages.length,0);
  await act(0,{type:'set-admin',conversationId:room,userId:ids[1],enabled:true});await until(()=>memberSignals.length>0);
  assert.equal(outsiderSignals.length,0);
  const hidden=await clients[2].from('conversation_events').select('id').eq('user_id',ids[1]);assert.ifError(hidden.error);assert.deepEqual(hidden.data,[]);
  assert.ok((await clients[2].rpc('conversation_snapshot',{selected:room})).error);
  const signalsBefore=memberSignals.length;await act(0,{type:'remove-member',conversationId:room,userId:ids[1]});await until(()=>memberSignals.length>signalsBefore);
  assert.ok((await clients[1].rpc('conversation_snapshot',{selected:room})).error);
  const later=crypto.randomUUID();await act(0,{type:'send',conversationId:room,text:'After removal',clientId:later});await new Promise(r=>setTimeout(r,700));
  assert.ok(!memberMessages.includes(later));assert.equal(outsiderMessages.length,0);assert.equal(outsiderSignals.length,0);assert.equal(rawMembership.length,0);
 }finally{
  await Promise.all(channels.map(c=>c.unsubscribe()));
  for(const id of ids)assert.ifError((await admin.auth.admin.deleteUser(id)).error);
  for(const client of clients)await client.removeAllChannels();
 }
});
