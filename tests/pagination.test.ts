import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import type {PageCursor} from '../lib/types';
import {pageCursor,viewOptions} from '../lib/view-options';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('page options reject oversized queries, invalid cursors and unbounded pages',()=>{
 for(const v of [{limit:0},{limit:100000},{limit:1.5},{scope:'admin'},{sort:'sql'},{query:'x'.repeat(101)},{cursor:{score:Infinity,id:'id',time:'2026-11-27'}}])assert.throws(()=>viewOptions(v));
 assert.equal(pageCursor(null),null);assert.deepEqual(viewOptions({limit:2,scope:'detail',postId:'t1'}),{limit:2,scope:'detail',postId:'t1'});
});
test('keyset pagination, bounded replies, report review and policy consent',{skip:!process.env.NEXT_PUBLIC_SUPABASE_URL,timeout:60000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,secret=process.env.SUPABASE_SERVICE_ROLE_KEY!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const admin=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false}}),a=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),b=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),guest=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}}),suffix=Date.now().toString(36),password='pagination-test-password';const ids:string[]=[];
 async function snapshot(client=guest,options:Record<string,unknown>={}){const r=await client.rpc('app_snapshot',{options});assert.ifError(r.error);return r.data}
 async function act(client:typeof a,body:Record<string,unknown>,failure=false){const r=await client.rpc('app_action',{body});if(failure)assert.ok(r.error);else assert.ifError(r.error);return r}
 try{
  for(const [index,client]of [a,b].entries()){const handle=(index?'reviewer_':'pager_')+suffix,email=handle+'@example.test';const r=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{handle,name:'Pagination '+index,policy_version:'2026-11-27'}});assert.ifError(r.error);ids.push(r.data.user!.id);assert.ifError((await client.auth.signInWithPassword({email,password})).error)}
  const sameTime=new Date().toISOString(),postRows=Array.from({length:32},(_,n)=>({id:'page_'+suffix+'_'+String(n).padStart(2,'0'),user_id:ids[0],text:'Pagination '+suffix+' '+n,category:'Tech',created_at:sameTime}));assert.ifError((await admin.from('posts').insert(postRows)).error);
  let cursor:PageCursor|null=null;const collected:string[]=[];for(let i=0;i<10;i++){const page=await snapshot(guest,{scope:'profile',handle:'pager_'+suffix,sort:'Newest',limit:7,cursor});assert.ok(page.posts.length<=7);collected.push(...page.posts.map((p:{id:string})=>p.id));if(!page.pageInfo.hasMore)break;cursor=page.pageInfo.nextCursor}assert.equal(collected.length,32);assert.equal(new Set(collected).size,32,'Tied timestamps neither skip nor duplicate rows.');assert.equal((await snapshot(guest,{scope:'profile',handle:'pager_'+suffix,limit:1})).profileStats.takes,32);
  const postId=postRows[0].id;assert.ifError((await admin.from('replies').insert(Array.from({length:90},(_,n)=>({id:'reply_'+suffix+'_'+String(n).padStart(2,'0'),user_id:ids[n%2],post_id:postId,side:n<45?'agree':'disagree',text:'Argument '+n,created_at:sameTime})))).error);
  const feed=await snapshot(guest,{scope:'feed',query:'Pagination '+suffix,sort:'Newest',limit:40});assert.ok(feed.posts.every((p:{replies:unknown[]})=>p.replies.length<=2));
  const detail=await snapshot(guest,{scope:'detail',postId});assert.equal(detail.posts[0].replies.length,40);assert.deepEqual(detail.posts[0].replyCounts,{agree:45,disagree:45});
  const replyIds:string[]=[];let replyCursor:PageCursor|null=null;for(let i=0;i<5;i++){const r:{data:{replies:{id:string}[];hasMore:boolean;nextCursor:PageCursor}|null;error:unknown}=await guest.rpc('app_replies',{pid:postId,camp:'agree',cursor:replyCursor,page_size:13});assert.ifError(r.error);assert.ok(r.data);assert.ok(r.data.replies.length<=13);replyIds.push(...r.data.replies.map((r:{id:string})=>r.id));if(!r.data.hasMore)break;replyCursor=r.data.nextCursor}assert.equal(replyIds.length,45);assert.equal(new Set(replyIds).size,45);
  await act(a,{type:'vote',postId,side:'agree'});await act(a,{type:'vote',postId,side:'disagree'});const counter=await admin.from('posts').select('vote_a,vote_d,reply_count').eq('id',postId).single();assert.deepEqual(counter.data,{vote_a:0,vote_d:1,reply_count:90});assert.ok((await b.from('posts').update({vote_a:999}).eq('id',postId)).error);
  await act(b,{type:'report',postId,reason:'Spam'});let own=await snapshot(b);const report=own.myReports.find((r:{post_id:string})=>r.post_id===postId);assert.ok(report);assert.equal((await snapshot(a)).myReports.length,0);
  assert.ifError((await admin.from('profiles').update({role:'admin'}).eq('id',ids[0])).error);
  await act(a,{type:'moderate',decision:'hide',reportId:report.id,targetId:postRows[1].id,note:'Review reason'},true);
  await act(a,{type:'moderate',decision:'dismiss',reportId:report.id,note:''},true);
  await act(a,{type:'moderate',decision:'dismiss',reportId:report.id,note:'Reviewed; no guideline violation.'});own=await snapshot(b);assert.equal(own.myReports[0].resolution_note,'Reviewed; no guideline violation.');assert.equal(own.myReports[0].status,'dismissed');
  await act(a,{type:'appeal',reportId:report.id,reason:'Not my report'},true);await act(b,{type:'appeal',reportId:report.id,reason:'Please check the spam pattern.'});assert.equal((await snapshot(b)).myReports[0].status,'open');
  await act(a,{type:'moderate',decision:'hide',reportId:report.id,targetId:postId,note:'Spam pattern confirmed on review.'});assert.equal((await snapshot(guest,{scope:'detail',postId})).posts.length,0);assert.ok((await guest.rpc('app_replies',{pid:postId,camp:'agree'})).error);await act(b,{type:'appeal',reportId:report.id,reason:'Again'},true);
  const legacy=await admin.auth.admin.createUser({email:'consent_'+suffix+'@example.test',password,email_confirm:true,user_metadata:{handle:'consent_'+suffix,name:'Consent'}});assert.ifError(legacy.error);ids.push(legacy.data.user!.id);await b.auth.signInWithPassword({email:'consent_'+suffix+'@example.test',password});assert.equal((await snapshot(b)).needsConsent,true);await act(b,{type:'post',text:'Consent test '+suffix,category:'Life'},true);await act(b,{type:'accept-policies',version:'wrong'},true);await act(b,{type:'accept-policies',version:'2026-11-27'});assert.equal((await snapshot(b)).needsConsent,false);await act(b,{type:'post',text:'Consent test '+suffix,category:'Life'});
 }finally{await a.removeAllChannels();await b.removeAllChannels();for(const id of ids)await admin.auth.admin.deleteUser(id)}
});
