import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
import {avatarGradient,avatarSource} from '../lib/avatar';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('avatars use trusted Google photos and deterministic soft gradients',()=>{
 assert.equal(avatarSource({googleAvatar:'https://lh3.googleusercontent.com/a/example'}),'https://lh3.googleusercontent.com/a/example');
 assert.equal(avatarSource({googleAvatar:'https://evil.example/photo'}),undefined);
 assert.equal(avatarSource({googleAvatar:'https://lh3.googleusercontent.com/a/photo=s96-c'},1200),'https://lh3.googleusercontent.com/a/photo=s1200-c');
 assert.equal(avatarSource({googleAvatar:'https://lh3.googleusercontent.com/a/photo=s96-c'}),'https://lh3.googleusercontent.com/a/photo=s96-c');
 assert.equal(avatarSource({googleAvatar:'https://evil.example/photo=s96-c'},1200),undefined);
 assert.equal(avatarSource({googleAvatar:'https://lh3.googleusercontent.com/a/photo=s96-c'},9999),'https://lh3.googleusercontent.com/a/photo=s1600-c');
 assert.equal(avatarSource({sample:true,googleAvatar:'https://lh3.googleusercontent.com/a/example'}),undefined);
 assert.equal(avatarSource({avatar:'https://i.pravatar.cc/150?img=47'}),undefined);
 assert.equal(avatarSource({id:'11111111-1111-4111-8111-111111111111',avatar:'22222222-2222-4222-8222-222222222222/33333333-3333-4333-8333-333333333333.webp'}),undefined);
 assert.equal(avatarGradient({id:'account-one',handle:'old'}),avatarGradient({id:'account-one',handle:'renamed'}));
 assert.notEqual(avatarGradient({id:'account-one'}),avatarGradient({id:'account-two'}));
});
test('Google profile onboarding and ordinary actions need no later policy acceptance',{skip:!process.env.NEXT_PUBLIC_SUPABASE_URL,timeout:30000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!;assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname));const opts={auth:{persistSession:false,autoRefreshToken:false}},admin=createClient(url,process.env.SUPABASE_SERVICE_ROLE_KEY!,opts),client=createClient(url,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,opts),suffix=Date.now().toString(36),email='google_'+suffix+'@example.test',password='Profile-identity-test-2026';let id='';
 try{
  const created=await admin.auth.admin.createUser({email,password,email_confirm:true,app_metadata:{provider:'google',providers:['google']},user_metadata:{handle:'google_'+suffix,name:'Google '+suffix,full_name:'Google '+suffix,avatar_url:'https://lh3.googleusercontent.com/a/example'}});assert.ifError(created.error);id=created.data.user!.id;
  // Admin API creates an email identity before applying provider metadata. Simulate the welcome state.
  assert.ifError((await admin.from('profiles').update({onboarding_required:true}).eq('id',id)).error);
  assert.ifError((await client.auth.signInWithPassword({email,password})).error);
  const snap=await client.rpc('app_snapshot',{options:{}});assert.ifError(snap.error);assert.equal(snap.data.needsConsent,false);assert.equal(snap.data.user.onboardingRequired,true);assert.equal(snap.data.user.googleAvatar,'https://lh3.googleusercontent.com/a/example');assert.ok(!snap.data.user.handle.startsWith('g_'));
  assert.ifError((await client.rpc('media_allow_upload')).error);
  assert.ifError((await client.rpc('app_action',{body:{type:'post',text:'No policy gate '+suffix,category:'Life'}})).error);
  const handle='chosen_'+suffix;assert.ifError((await client.rpc('app_action',{body:{type:'finish-profile',name:'Chosen name',handle}})).error);
  const after=await client.rpc('app_snapshot',{options:{}});assert.equal(after.data.user.handle,handle);assert.equal(after.data.user.onboardingRequired,false);
  assert.ifError((await client.auth.updateUser({data:{full_name:'Changed Google metadata'}})).error);assert.equal((await client.rpc('app_snapshot',{options:{}})).data.user.onboardingRequired,false);
  assert.ifError((await client.rpc('app_action',{body:{type:'finish-profile',skip:true}})).error);
 }finally{if(id)assert.ifError((await admin.auth.admin.deleteUser(id)).error)}
});
