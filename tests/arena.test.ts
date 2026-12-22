import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');

test('predictions, compatibility consent, moderation, battles and private history',{timeout:90000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));
 const options={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,options),suffix=Date.now().toString(36),ids:string[]=[],people:Array<{id:string;client:ReturnType<typeof createClient<any>>}>=[];
 const guest=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options),password='Conversation-test-password-2026';
 async function action(who:number,body:Record<string,unknown>,fails=false){const result=await people[who].client.rpc('arena',{body});if(fails)assert.ok(result.error,'Expected forbidden action '+body.op);else assert.ifError(result.error);return result.data}
 async function follow(a:number,b:number,enabled=true){const result=await people[a].client.rpc('app_action',{body:{type:'follow',handle:'arena_'+suffix+'_'+b,enabled}});assert.ifError(result.error)}
 try{
  for(let i=0;i<4;i++){const handle='arena_'+suffix+'_'+i,email=handle+'@example.test',created=await admin.auth.admin.createUser({email,password,email_confirm:true,user_metadata:{handle,name:'Conversation '+i}});assert.ifError(created.error);const id=created.data.user!.id;ids.push(id);const client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,options);assert.ifError((await client.auth.signInWithPassword({email,password})).error);people.push({id,client})}

  const handle='arena_'+suffix+'_1',other='arena_'+suffix+'_0';
  await follow(0,1);await follow(1,0);
  const authored=Array.from({length:6},(_,i)=>({id:crypto.randomUUID(),user_id:ids[3],category:i===5?'Dating':'Food',text:'Fixture '+i,base_a:7,base_d:3}));
  const postId=authored[0].id;
  assert.ifError((await admin.from('posts').insert(authored)).error);
  assert.ok((await guest.rpc('arena',{body:{op:'wrapped'}})).error);
  const play=await action(0,{op:'play'});assert.ok(play.id);assert.equal(play.actual,undefined);assert.notEqual((await action(0,{op:'play',skip:[play.id]})).id,play.id);
  const pick={op:'predict',postId,guess:65,side:'agree'};
  await action(0,{...pick,guess:106},true);
  assert.deepEqual(await action(0,pick),{actual:70,guess:65,points:95});
  await action(0,pick,true);
  for(let i=0;i<6;i++)for(const who of [0,1]){
   if(!i&&!who)continue;
   const vote=await people[who].client.rpc('app_action',{body:{type:'vote',postId:authored[i].id,side:i===5&&who?'disagree':'agree'}});
   assert.ifError(vote.error);
  }
  const invite={op:'consent',handle,enabled:true};
  assert.equal((await action(0,invite)).score,null);
  await action(2,invite,true);
  const match=await action(1,{...invite,handle:other});
  assert.equal(match.total,5);assert.equal(match.score,100);
  await action(0,{...invite,enabled:false});assert.equal((await action(1,{op:'match',handle:other})).score,null);
  const counter=await action(1,{op:'counter',postId,text:'A different view '+suffix});
  const detail=async(id:string)=>{const s=await guest.rpc('app_snapshot',{options:{scope:'detail',postId:id}});assert.ifError(s.error);return s.data};
  assert.equal((await detail(counter.id)).posts[0].parent.id,postId);
  assert.equal((await detail(postId)).counters[0].id,counter.id);
  const {id}=await action(0,{op:'invite',handle,postId,side:'agree'});
  const list=async()=> (await action(2,{op:'battles',postId})).battles;
  assert.equal((await list()).length,0);
  await action(2,{op:'accept',id},true);
  await action(1,{op:'accept',id});
  await action(1,{op:'argue',turn:0,id,text:'Out of turn'},true);
  await action(2,{op:'judge',id,winner:'host'},true);
  for(let turn=0;turn<6;turn++)await action(turn%2,{op:'argue',turn,id,text:'Point '+turn});
  await action(1,{op:'judge',id,winner:'guest'},true);
  await action(2,{op:'judge',id,winner:'host'});
  const battle=(await list())[0];assert.equal(battle.host_votes,1);assert.equal(battle.rounds.length,6);
  const change=await people[0].client.rpc('app_action',{body:{type:'vote',postId,side:'disagree',replyId:battle.rounds[1].id}});
  assert.ifError(change.error);
  assert.equal((await action(0,{op:'wrapped'})).flips,1);
  assert.equal((await action(1,{op:'wrapped'})).persuaded,1);
  await action(0,invite);await follow(1,0,false);await action(0,{op:'match',handle},true);
  await follow(1,0);assert.equal((await action(0,{op:'match',handle})).mine,false);
  assert.ifError((await admin.from('posts').update({status:'hidden'}).eq('id',postId)).error);
  assert.equal((await list()).length,0);
  assert.equal((await detail(counter.id)).posts[0].parent,undefined);
 }finally{for(const id of ids)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
});
