import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('mutual-only chats, private group polls, invites, admin boundaries and history',{timeout:90000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,options),suffix=Date.now().toString(36),ids:string[]=[],people:Array<{id:string;client:ReturnType<typeof createClient<any>>}>=[];
 const guest=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options),password='Conversation-test-password-2026';
 async function action(who:number,body:Record<string,unknown>,fails=false){const result=await people[who].client.rpc('conversation_action',{body});if(fails)assert.ok(result.error,'Expected forbidden action '+body.type);else assert.ifError(result.error);return result.data}
 async function snapshot(who:number,id?:string,cursor?:unknown){const result=await people[who].client.rpc('conversation_snapshot',{selected:id||null,before_cursor:cursor||null});assert.ifError(result.error);return result.data}
 async function follow(a:number,b:number,enabled=true){const result=await people[a].client.rpc('app_action',{body:{type:'follow',handle:'convo_'+suffix+'_'+b,enabled}});assert.ifError(result.error)}
 try{
  for(let i=0;i<4;i++){const handle='convo_'+suffix+'_'+i,email=handle+'@example.test',created=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{handle,name:'Conversation '+i}});assert.ifError(created.error);const id=created.data.user!.id;ids.push(id);const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options);assert.ifError((await client.auth.signInWithPassword({email,password})).error);people.push({id,client})}
  const rooms=Array.from({length:53},()=>({id:crypto.randomUUID(),kind:'group',name:'Paging fixture',created_by:ids[0]}));
  try{
   assert.ifError((await admin.from('conversations').insert(rooms)).error);
   assert.ifError((await admin.from('conversation_members').insert(rooms.flatMap((r,i)=>(i?[ids[0]]:ids.slice(0,2)).map(user_id=>({conversation_id:r.id,user_id}))))).error);
   const args={room_id:rooms[0].id,enabled:true};
   assert.ifError((await people[0].client.rpc('mute_conversation',args)).error);
   assert.ok((await people[2].client.rpc('mute_conversation',args)).error);
   const first=await people[0].client.rpc('conversation_snapshot',{});assert.ifError(first.error);
   assert.equal(first.data.rooms.length,50);
   const next=await people[0].client.rpc('conversation_snapshot',{before_cursor:first.data.inboxCursor});
   assert.ifError(next.error);assert.equal(next.data.rooms.length,3);assert.ok(!next.data.inboxCursor);
   const all=[...first.data.rooms,...next.data.rooms];
   assert.equal(new Set(all.map(r=>r.id)).size,53);
   assert.equal(all.filter(r=>r.muted).length,1);
   assert.equal((await people[1].client.rpc('conversation_snapshot',{})).data.rooms[0].muted,false);
  }finally{assert.ifError((await admin.from('conversations').delete().in('id',rooms.map(r=>r.id))).error)}
  await follow(0,1);await follow(1,0);
  const activity=await people[0].client.rpc('app_snapshot',{options:{}});assert.ifError(activity.error);const notice=activity.data.notifications.find((n:{kind:string})=>n.kind==='follow');assert.ok(notice);assert.equal(notice.actor.id,people[1].id);assert.ifError((await people[2].client.rpc('app_action',{body:{type:'read-notification',targetId:notice.id}})).error);assert.equal((await admin.from('notifications').select('seen').eq('id',notice.id).single()).data?.seen,false);assert.ifError((await people[0].client.rpc('app_action',{body:{type:'read-notification',targetId:notice.id}})).error);assert.equal((await admin.from('notifications').select('seen').eq('id',notice.id).single()).data?.seen,true);
  await action(0,{type:'start-direct',userId:ids[2]},true);
  const direct=(await action(0,{type:'start-direct',userId:ids[1]})).conversationId;assert.equal((await action(1,{type:'start-direct',userId:ids[0]})).conversationId,direct);
  await action(0,{type:'send',conversationId:direct,text:'Only our mutual chat.',userId:ids[2]});let thread=(await snapshot(1,direct)).selected;assert.equal(thread.messages[0].userId,ids[0]);
  assert.equal((await people[2].client.from('conversation_messages').select('id').eq('conversation_id',direct)).data?.length,0);
  assert.ok((await people[2].client.rpc('conversation_snapshot',{selected:direct})).error);
  await action(2,{type:'send',conversationId:direct,text:'Intrusion'},true);
  assert.ok((await people[0].client.from('conversation_messages').insert({conversation_id:direct,user_id:ids[0],kind:'text',body:'Bypass'})).error);
  assert.ok((await guest.from('conversation_messages').select('id')).error);
  const retryId=crypto.randomUUID();await action(0,{type:'send',conversationId:direct,text:'Retry safe',clientId:retryId});await action(0,{type:'send',conversationId:direct,text:'Retry safe',clientId:retryId});assert.equal((await snapshot(0,direct)).selected.messages.filter((m:{id:string})=>m.id===retryId).length,1);
  await follow(0,1,false);await action(0,{type:'send',conversationId:direct,text:'Not mutual anymore'},true);assert.equal((await snapshot(0,direct)).selected.canSend,false);await follow(0,1);
  const posted=await people[0].client.rpc('app_action',{body:{type:'post',text:'Public share '+suffix,category:'Life'}});assert.ifError(posted.error);
  const posts=await people[0].client.rpc('app_snapshot',{options:{query:'Public share '+suffix}});assert.ifError(posts.error);const publicId=posts.data.posts[0].id;
  await action(0,{type:'share',conversationId:direct,postId:publicId});assert.equal((await snapshot(1,direct)).selected.messages.at(-1).sharedTake.id,publicId);
  await action(1,{type:'delete-message',conversationId:direct,messageId:thread.messages[0].id},true);await action(0,{type:'delete-message',conversationId:direct,messageId:thread.messages[0].id});assert.equal((await snapshot(1,direct)).selected.messages[0].deleted,true);
  const group=(await action(0,{type:'create-group',name:'Private debate '+suffix,members:[ids[1]]})).conversationId;
  await action(0,{type:'send',conversationId:group,replyTo:retryId,text:'Cross-room quote'},true);
  const msgId=crypto.randomUUID();
  await action(0,{type:'send',conversationId:group,clientId:msgId,text:'Before'});
  await action(1,{type:'send',conversationId:group,replyTo:msgId,text:'A reply'});
  await action(1,{type:'edit-message',conversationId:group,messageId:msgId,text:'Not mine'},true);
  await action(0,{type:'edit-message',conversationId:group,messageId:msgId,text:'After'});
  const edited=(await snapshot(1,group)).selected.messages;
  assert.equal(edited.at(-1).replyTo,msgId);assert.equal(edited[0].text,'After');assert.ok(edited[0].editedAt);
  assert.ifError((await admin.from('conversation_messages').update({created_at:new Date(Date.now()-960000).toISOString()}).eq('id',msgId)).error);
  await action(0,{type:'edit-message',conversationId:group,messageId:msgId,text:'Too late'},true);
  await action(0,{type:'delete-message',conversationId:group,messageId:msgId});
  await action(1,{type:'send',conversationId:group,replyTo:msgId,text:'Deleted'},true);
  const privateText='Group-only opinion '+suffix;await action(0,{type:'poll',conversationId:group,text:privateText});thread=(await snapshot(1,group)).selected;const poll=thread.messages.at(-1).poll;
  await action(0,{type:'vote',conversationId:group,pollId:poll.id,side:'agree'});await action(0,{type:'vote',conversationId:group,pollId:poll.id,side:'disagree'});await action(1,{type:'vote',conversationId:group,pollId:poll.id,side:'agree'});
  const voted=(await snapshot(1,group)).selected.messages.at(-1).poll;assert.deepEqual({a:voted.agree,d:voted.disagree},{a:1,d:1});assert.equal(voted.side,'agree');
  await action(3,{type:'vote',conversationId:group,pollId:poll.id,side:'agree'},true);
  const publicSearch=await guest.rpc('app_snapshot',{options:{query:privateText}});assert.ifError(publicSearch.error);assert.equal(publicSearch.data.posts.length,0);
  assert.equal((await admin.from('posts').select('id').eq('text',privateText)).data?.length,0,'Private takes never enter the public posts table.');
  await action(0,{type:'share',conversationId:direct,postId:poll.id},true);
  assert.equal((await people[1].client.from('conversation_votes').select('user_id').eq('poll_id',poll.id)).data?.length,1,'Other people’s individual votes remain private.');
  await action(1,{type:'rename-group',conversationId:group,name:'Not an admin'},true);await action(0,{type:'add-member',conversationId:group,userId:ids[2]},true);
  const invite=(await action(0,{type:'invite-link',conversationId:group})).inviteToken;assert.match(invite,/^[a-f0-9]{64}$/);
  const preview=await people[2].client.rpc('conversation_invite',{token:invite});assert.ifError(preview.error);assert.deepEqual(Object.keys(preview.data).sort(),['id','memberCount','name']);
  assert.equal((await people[2].client.from('conversation_messages').select('id').eq('conversation_id',group)).data?.length,0);
  await action(2,{type:'join-group',token:invite});assert.equal((await snapshot(2,group)).selected.messages.at(-1).text,privateText);
  await action(0,{type:'set-admin',conversationId:group,userId:ids[1],enabled:true});await action(1,{type:'rename-group',conversationId:group,name:'Renamed group'});assert.equal((await snapshot(0,group)).selected.name,'Renamed group');
  await action(1,{type:'set-admin',conversationId:group,userId:ids[2],enabled:true},true);await action(1,{type:'delete-group',conversationId:group},true);
  await action(1,{type:'remove-member',conversationId:group,userId:ids[2]});assert.ok((await people[2].client.rpc('conversation_snapshot',{selected:group})).error);await action(2,{type:'join-group',token:invite},true);
  await follow(0,2);await follow(2,0);await action(0,{type:'add-member',conversationId:group,userId:ids[2]});
  const nextInvite=(await action(0,{type:'invite-link',conversationId:group})).inviteToken;assert.notEqual(nextInvite,invite);assert.ok((await people[3].client.rpc('conversation_invite',{token:invite})).error);await action(0,{type:'revoke-invite',conversationId:group});assert.ok((await people[3].client.rpc('conversation_invite',{token:nextInvite})).error);
  assert.ifError((await admin.from('conversation_messages').insert(Array.from({length:45},(_,i)=>({conversation_id:group,user_id:ids[1],kind:'text',body:'History '+i})))).error);
  const first=(await snapshot(0,group)).selected;assert.equal(first.messages.length,40);assert.equal(first.hasMore,true);const older=(await snapshot(0,group,first.nextCursor)).selected;
  assert.equal(new Set([...first.messages,...older.messages].map(m=>m.id)).size,48);assert.equal(older.hasMore,false);
  await action(0,{type:'leave-group',conversationId:group});assert.equal((await snapshot(1,group)).selected.createdBy,ids[1]);await action(1,{type:'delete-group',conversationId:group});assert.equal((await admin.from('conversation_messages').select('id').eq('conversation_id',group)).data?.length,0);
  const orphanGroup=(await action(2,{type:'create-group',name:'Creator deletion '+suffix,members:[ids[0]]})).conversationId;
  await action(2,{type:'poll',conversationId:orphanGroup,text:'Creator-owned private poll'});
  assert.ifError((await admin.auth.admin.deleteUser(people[2].id)).error);ids.splice(ids.indexOf(people[2].id),1);
  const inherited=(await snapshot(0,orphanGroup)).selected;assert.equal(inherited.createdBy,people[0].id);assert.equal(inherited.admin,true);assert.equal(inherited.messages.length,0);await action(0,{type:'delete-group',conversationId:orphanGroup});
  assert.ifError((await people[1].client.rpc('app_action',{body:{type:'block',handle:'convo_'+suffix+'_0',enabled:true}})).error);assert.ok((await people[0].client.rpc('conversation_snapshot',{selected:direct})).error);
 }finally{for(const id of ids)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
});
