import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from './supabase-server';
import {supabaseAdmin} from './supabase-admin';
import {accountCode,accountPassword,emailAddress,isLegacyEmail,signupProfile} from './account-validation';
import {POLICY_VERSION} from './policies';

const attempts=new Map<string,{count:number;until:number}>();
const reply=(data:Record<string,unknown>,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store'}});
const sent={message:'If this address can receive an account email, a code is on its way.'};
export async function accountApi(req:NextRequest,operation:string){
 try{
  if(req.method!=='POST')return reply({error:'Method not allowed.'},405);
  const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return reply({error:'Origin not allowed.'},403);
  if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({error:'JSON required.'},415);
  const raw=await req.text();if(raw.length>4000)return reply({error:'Request too large.'},413);
  let body:Record<string,unknown>;try{body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return reply({error:'Invalid request.'},400)}
  // Supabase enforces shared Auth limits too; this is an additional per-process bound.
  const now=Date.now(),ip=req.headers.get('x-real-ip')||'local';
  for(const[k,v]of attempts)if(v.until<now)attempts.delete(k);
  const bucket=attempts.get(ip)||{count:0,until:now+600000};bucket.count++;attempts.set(ip,bucket);
  if(bucket.count>60)return reply({error:'Too many attempts. Try again in ten minutes.'},429);
  const db=await supabaseServer();
  if(operation==='login'){
   const identifier=String(body.identifier||body.handle||'').trim().toLowerCase(),password=accountPassword(body.password);
   let email:string;
   if(identifier.includes('@'))email=emailAddress(identifier);
   else{
    if(!/^[a-z][a-z0-9_]{2,23}$/.test(identifier))throw Error('Enter your email or username.');
    const admin=supabaseAdmin(),profile=await admin.from('profiles').select('id').eq('handle',identifier).maybeSingle();
    if(profile.error)throw Error('Sign-in is unavailable. Try again.');
    const identity=profile.data?await admin.auth.admin.getUserById(profile.data.id):null;
    email=identity?.data.user?.email||identifier+'@accounts.hottakes.test';
   }
   const {error}=await db.auth.signInWithPassword({email,password});
   if(error)return reply({error:'Email, username or password is incorrect.'},400);
   const state=await db.rpc('app_state');if(state.error||!state.data.user){await db.auth.signOut({scope:'local'});return reply({error:state.error?.message||'Account unavailable.'},403)}
   return reply(state.data);
  }
  if(operation==='signup'){
   if(body.acceptPolicies!==true||body.policyVersion!==POLICY_VERSION)throw Error('Review the terms, privacy notice and community guidelines before joining.');
   const email=emailAddress(body.email),password=accountPassword(body.password),data=signupProfile(body);
   const result=await db.auth.signUp({email,password,options:{data:{...data,policy_version:POLICY_VERSION}}});
   if(result.error)throw Error('Could not create this account. Check your details or try signing in.');
   if(!result.data.session)throw Error('Could not sign you in. Please try again later.');
   const state=await db.rpc('app_state');if(state.error||!state.data.user){await db.auth.signOut({scope:'local'});throw Error('Account unavailable.');}
   return reply({message:'Account created.'});
  }
  if(operation==='recover'){
   const email=emailAddress(body.email);
   const result=await db.auth.resetPasswordForEmail(email);
   if(result.error&&result.error.status===429)return reply({error:'Please wait before requesting another code.'},429);
   // Do not reveal whether an email is registered.
   return reply(sent);
  }
  if(operation==='reset'){
   const email=emailAddress(body.email),token=accountCode(body.code),password=accountPassword(body.password);
   const verified=await db.auth.verifyOtp({email,token,type:'recovery'});
   if(verified.error)throw Error('That code is invalid or expired. Request a new code.');
   const {error}=await db.auth.updateUser({password});
   if(error){await db.auth.signOut({scope:'local'});throw Error('Could not update the password. Request a new code and try a different password.');}
   await db.auth.signOut({scope:'global'});
   return reply({message:'Password updated. Sign in again.'});
  }
  const {data:{user}}=await db.auth.getUser();if(!user)return reply({error:'Sign in to continue.'},401);
  const legacy=isLegacyEmail(user.email||'');
  if(operation==='details')return reply({email:legacy?'':user.email||'',legacy,pendingEmail:user.new_email||''});
  if(operation==='attach-email'){
   if(!legacy)throw Error('Your account already has an email address.');
   const email=emailAddress(body.email),password=accountPassword(body.password);
   const login=await db.auth.signInWithPassword({email:user.email!,password});if(login.error)throw Error('Your current password is incorrect.');
   const {error}=await db.auth.updateUser({email});if(error)throw Error('Could not attach this email. Try a different address or wait before retrying.');
   return reply(sent);
  }
  if(operation==='verify-email'){
   if(!legacy)throw Error('Your account already has a verified email.');
   const verified=await db.auth.verifyOtp({email:emailAddress(body.email),token:accountCode(body.code),type:'email_change'});
   if(verified.error||verified.data.user?.id!==user.id)throw Error('That code is invalid or expired. Request a new code.');
   return reply({message:'Recovery email verified.'});
  }
  if(operation==='delete-code'){
   if(legacy)throw Error('Use your current password to delete this account.');
   const {error}=await db.auth.resetPasswordForEmail(user.email!);if(error)throw Error('Could not send your confirmation code. Please wait and try again.');
   return reply({message:'Check your email for a confirmation code.'});
  }
  if(operation==='delete'){
   const admin=supabaseAdmin(),profile=await admin.from('profiles').select('handle').eq('id',user.id).single();
   if(profile.error||body.confirmation!==profile.data.handle)throw Error('Type your username to confirm deletion.');
   if(legacy){const result=await db.auth.signInWithPassword({email:user.email!,password:accountPassword(body.password)});if(result.error)throw Error('Your current password is incorrect.');}
   else{const result=await db.auth.verifyOtp({email:user.email!,token:accountCode(body.code),type:'recovery'});if(result.error||result.data.user?.id!==user.id)throw Error('That code is invalid or expired. Request a new code.');}
   // Remove this account's public uploads through Storage's API, which also deletes bytes.
   // Fail before deleting Auth if image storage cannot confirm cleanup.
   const files:string[]=[];for(let offset=0;;offset+=100){const listed=await admin.storage.from('media').list(user.id,{limit:100,offset});if(listed.error)throw Error('Image storage is unavailable. Try deletion again shortly.');files.push(...listed.data.filter(f=>f.id).map(f=>user.id+'/'+f.name));if(listed.data.length<100)break}
   for(let start=0;start<files.length;start+=100){const removed=await admin.storage.from('media').remove(files.slice(start,start+100));if(removed.error)throw Error('Could not erase uploaded images. Please try again.');}
   // Deleting the verified Auth ID triggers one database transaction that erases its app data.
   const {error}=await admin.auth.admin.deleteUser(user.id);if(error)throw Error('Could not delete the account. Please try again.');
   await db.auth.signOut({scope:'local'});return reply({message:'Account deleted.'});
  }
  return reply({error:'Not found.'},404);
 }catch(e){return reply({error:e instanceof Error?e.message:'Account service unavailable.'},400)}
}
