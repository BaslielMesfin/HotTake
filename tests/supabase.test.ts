import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import type {AppState} from '../lib/types';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,service=process.env.SUPABASE_SERVICE_ROLE_KEY;
test('Supabase auth, RLS, transactional actions, hidden challenge picks, and realtime', {skip:!url||!key||!service},async()=>{
 assert.ok(url!.includes('127.0.0.1')||url!.includes('localhost'),'Integration test requires local Supabase.');
 const admin=createClient(url!,service!,{auth:{persistSession:false,autoRefreshToken:false}}),a=createClient(url!,key!,{auth:{persistSession:false,autoRefreshToken:false}}),b=createClient(url!,key!,{auth:{persistSession:false,autoRefreshToken:false}}),guest=createClient(url!,key!,{auth:{persistSession:false,autoRefreshToken:false}});const suffix=Date.now().toString(36),ha='alice_'+suffix,hb='bob_'+suffix;let aid='',bid='',postId='';
 async function state(client=guest){const r=await client.rpc('app_snapshot',{options:{query:'Integration '+suffix,limit:40}});assert.ifError(r.error);return r.data as AppState}
 async function act(client:typeof a,body:Record<string,unknown>,fail=false){const r=await client.rpc('app_action',{body});if(!fail)assert.ifError(r.error);else assert.ok(r.error);return r}
 try{
 for(const[c,h,name]of [[a,ha,'Alice'],[b,hb,'Bob']]as const){const email=h+'@example.test',password='test-only-password-2026';const created=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{policy_version:'2026-11-27',handle:h,name}});assert.ifError(created.error);if(c===a)aid=created.data.user!.id;else bid=created.data.user!.id;const r=await c.auth.signInWithPassword({email,password});assert.ifError(r.error);assert.ok(r.data.session)}
 await act(guest,{type:'vote',postId:'t1',side:'agree'},true);
 const tamper=await a.from('profiles').update({role:'admin'}).eq('id',aid);assert.ok(tamper.error);
 await act(a,{type:'moderate',decision:'hide',targetId:'t1'},true);
 await act(a,{type:'post',text:'Integration '+suffix,category:'Life'});postId=(await state()).posts.find(p=>p.text==='Integration '+suffix)!.id;assert.ok(postId);
 await act(b,{type:'delete',postId},true);await act(b,{type:'reply',postId,text:'Before voting'},true);
 await act(a,{type:'vote',postId,side:'agree'});await act(a,{type:'vote',postId,side:'agree'});assert.equal((await state()).posts.find(p=>p.id===postId)!.a,1);
 await act(a,{type:'challenge',postId,handle:hb});let s=await state(b);assert.equal(s.challenges[0].sender_side,null);
 const raw=await b.from('challenges').select('*').eq('post_id',postId);assert.ifError(raw.error);assert.equal(raw.data![0].sender_side,undefined);
 const privateRead=await b.schema('private').from('challenge_picks').select('*');assert.ok(privateRead.error);
 await act(b,{type:'vote',postId,side:'disagree'});s=await state(b);assert.equal(s.challenges[0].sender_side,'agree');assert.equal(s.challenges[0].recipient_side,'disagree');
 await act(b,{type:'reply',postId,text:'A persuasive argument.'});const rid=(await state(a)).posts.find(p=>p.id===postId)!.replies[0].id;
 await act(a,{type:'vote',postId,side:'disagree',replyId:rid});assert.equal((await state(a)).posts.find(p=>p.id===postId)!.flips,1);assert.ok((await state(b)).notifications.some(n=>n.kind==='mind_changed'));
 await act(b,{type:'follow',handle:ha,enabled:true});assert.ok((await state(a)).notifications.some(n=>n.kind==='follow'));
 await act(b,{type:'report',postId,reason:'Spam'});assert.ifError((await admin.from('profiles').update({role:'admin'}).eq('id',aid)).error);
 s=await state(a);const report=s.moderation!.reports.find(r=>r.post_id===postId)!;
 await act(a,{type:'moderate',decision:'hide',targetId:postId,reportId:report.id,note:'Reviewed test report.'});assert.ok(!(await state()).posts.some(p=>p.id===postId));
 await act(a,{type:'moderate',decision:'restore',targetId:postId});assert.ok((await state()).posts.some(p=>p.id===postId));
 await act(b,{type:'block',handle:ha,enabled:true});assert.ok(!(await state(b)).posts.some(p=>p.id===postId));await act(a,{type:'challenge',postId:'t1',handle:hb},true);await act(b,{type:'block',handle:ha,enabled:false});
 const visible=await b.from('posts').select('id').eq('id',postId);assert.ifError(visible.error);assert.equal(visible.data?.length,1,'RLS allows this post after unblock');
 await b.realtime.setAuth((await b.auth.getSession()).data.session!.access_token);
 const channel=b.channel('test-'+suffix);let received=false;channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'posts',filter:'id=eq.'+postId},()=>{received=true});await new Promise<void>((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('Realtime database subscription timed out')),10000);channel.on('system',{},payload=>{if(payload.extension==='postgres_changes'&&payload.status==='ok'){clearTimeout(timer);resolve()}});channel.subscribe(status=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){clearTimeout(timer);reject(Error('Realtime connection failed: '+status))}})});
 await act(a,{type:'vote',postId,side:'agree'});const deadline=Date.now()+8000;while(!received&&Date.now()<deadline)await new Promise(r=>setTimeout(r,100));assert.ok(received,'A vote invalidates the public post through Realtime');await b.removeChannel(channel);
 await act(a,{type:'moderate',decision:'suspend',targetId:bid});await act(b,{type:'vote',postId,side:'agree'},true);const suspended=await b.from('posts').select('id');assert.equal(suspended.data?.length,0);
 await act(a,{type:'moderate',decision:'unsuspend',targetId:bid});await act(b,{type:'read'});assert.ok((await state(b)).notifications.every(n=>n.seen));
 }finally{
 await a.removeAllChannels();await b.removeAllChannels();
 // These are test-created rows in the local development database only.
 if(postId){await admin.from('notifications').delete().eq('post_id',postId);await admin.from('mind_changes').delete().eq('post_id',postId);await admin.from('reports').delete().eq('post_id',postId);const{data:rs}=await admin.from('replies').select('id').eq('post_id',postId);if(rs?.length)await admin.from('likes').delete().in('reply_id',rs.map(r=>r.id));await admin.from('replies').delete().eq('post_id',postId);await admin.from('votes').delete().eq('post_id',postId);await admin.from('posts').update({status:'deleted'}).eq('id',postId)}
 for(const id of [aid,bid])if(id){await admin.from('profiles').update({suspended:true,role:'user'}).eq('id',id);await admin.auth.admin.deleteUser(id)}
 }
});
