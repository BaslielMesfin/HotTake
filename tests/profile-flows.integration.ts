import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {spawn} from 'node:child_process';
import sharp from 'sharp';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
test('profile uploads, ownership, renamed login, backgrounds, reposts and media deletion',{timeout:90000},async()=>{
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL!,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,service=process.env.SUPABASE_SERVICE_ROLE_KEY!;
 assert.ok(['localhost','127.0.0.1'].includes(new URL(url).hostname),'Local fixtures only.');
 const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}}),base='http://127.0.0.1:4186',suffix=Date.now().toString(36),password='Profile-test-password-2026';
 const people=[{handle:'photo_'+suffix,id:'',email:'photo_'+suffix+'@example.test'},{handle:'share_'+suffix,id:'',email:'share_'+suffix+'@example.test'}];const images:string[]=[];
 const server=spawn(process.execPath,['.next/standalone/server.js'],{env:{...process.env,HOSTNAME:'127.0.0.1',PORT:'4186'},stdio:['ignore','ignore','pipe'],windowsHide:true});
 let serverErrors='';server.stderr?.on('data',chunk=>{serverErrors+=String(chunk)});
 const jars=[new Map<string,string>(),new Map<string,string>()];
 async function api(who:number,op:string,body:Record<string,unknown>|FormData={},expected=200){const jar=jars[who],multipart=body instanceof FormData;const response=await fetch(base+'/api/'+op,{method:'POST',headers:{Origin:base,Cookie:[...jar].map(([k,v])=>k+'='+v).join('; '),...(!multipart?{'Content-Type':'application/json'}:{})},body:multipart?body:JSON.stringify(body)});for(const cookie of response.headers.getSetCookie()){const pair=cookie.split(';')[0],eq=pair.indexOf('=');jar.set(pair.slice(0,eq),pair.slice(eq+1))}const data=await response.json();assert.equal(response.status,expected,op+': '+JSON.stringify(data.error||''));return data}
 async function state(who:number){const r=await fetch(base+'/api/state',{headers:{Cookie:[...jars[who]].map(([k,v])=>k+'='+v).join('; ')}});assert.ok(r.ok);return r.json()}
 try{
  let ready=false;for(let i=0;i<60;i++){try{if((await fetch(base)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,200))}assert.ok(ready);
  const bad=new FormData();bad.set('image',new Blob(['not a photo'],{type:'image/png'}),'bad.png');await api(0,'media',bad,401);
  for(let i=0;i<2;i++){const p=people[i];const created=await admin.auth.admin.createUser({email:p.email,password,email_confirm:true,user_metadata:{policy_version:'2026-11-27',handle:p.handle,name:i?'Reposter':'Photographer'}});assert.ifError(created.error);p.id=created.data.user!.id;await api(i,'account/login',{identifier:p.handle,password})}
  await api(0,'media',bad,400);
  const oversized=new FormData();oversized.set('image',new Blob([new Uint8Array(6*1024*1024)],{type:'image/png'}),'large.png');await api(0,'media',oversized,413);
  const png=await sharp({create:{width:100,height:80,channels:3,background:'#76e4d4'}}).png().toBuffer(),form=new FormData();form.set('image',new Blob([new Uint8Array(png)],{type:'image/png'}),'photo.png');const upload=await api(0,'media',form);images.push(upload.path);assert.ok(upload.path.startsWith(people[0].id+'/'));
  const publicUrl=url+'/storage/v1/object/public/media/'+upload.path;const photo=await fetch(publicUrl);assert.ok(photo.ok);assert.match(photo.headers.get('content-type')||'',/image\/webp/);
  await api(1,'action',{type:'profile',avatar:upload.path},400);
  await api(0,'action',{type:'profile',handle:people[1].handle,name:'Name collision'},400);
  const newHandle='new_'+suffix;await api(0,'action',{type:'profile',handle:newHandle,name:'Updated name',bio:'Updated bio',avatar:upload.path});let s=await state(0);assert.equal(s.user.avatar,upload.path);assert.equal(s.user.name,'Updated name');assert.equal(s.user.handle,newHandle);
  await api(0,'logout');await api(0,'account/login',{identifier:newHandle,password});assert.equal((await state(0)).user.id,people[0].id);
  await api(1,'action',{type:'post',text:'Forged background '+suffix,category:'Life',background:upload.path},400);
  await api(0,'action',{type:'post',text:'Photo take '+suffix,category:'Life',background:upload.path});s=await state(0);const post=s.posts.find((p:{text:string})=>p.text==='Photo take '+suffix);assert.equal(post.background,upload.path);assert.equal(post.avatar,upload.path);
  await api(1,'action',{type:'background',postId:post.id,background:''},403);
  await api(0,'action',{type:'background',postId:post.id,background:''});assert.equal((await state(0)).posts.find((p:{id:string})=>p.id===post.id).background,null);
  await api(0,'action',{type:'background',postId:post.id,background:upload.path});
  // A linked image cannot be discarded by the upload editor's best-effort cleanup.
  const retained=await fetch(base+'/api/media',{method:'DELETE',headers:{'Content-Type':'application/json',Origin:base,Cookie:[...jars[0]].map(([k,v])=>k+'='+v).join('; ')},body:JSON.stringify({path:upload.path})});assert.equal((await retained.json()).retained,true);
  await api(0,'action',{type:'repost',postId:post.id,enabled:true},400);
  await api(1,'action',{type:'repost',postId:post.id,enabled:true});await api(1,'action',{type:'repost',postId:post.id,enabled:true});s=await state(1);let row=s.posts.find((p:{id:string})=>p.id===post.id);assert.equal(row.repostedBy.length,1);assert.equal(row.repostedBy[0].id,people[1].id);assert.equal(row.a+row.d,0,'Reposting adds no vote.');
  await api(1,'action',{type:'repost',postId:post.id,enabled:false});assert.equal((await state(1)).posts.find((p:{id:string})=>p.id===post.id).repostedBy.length,0);
  const link=await admin.auth.admin.generateLink({type:'recovery',email:people[0].email});assert.ifError(link.error);await api(0,'account/delete',{confirmation:newHandle,code:link.data.properties.email_otp});assert.equal((await state(0)).user,null);assert.equal((await fetch(publicUrl,{cache:'no-store'})).ok,false,'Account deletion erases image bytes.');assert.equal((await state(1)).posts.some((p:{id:string})=>p.id===post.id),false);
 }catch(error){console.error('Server exit:',server.exitCode,'signal:',server.signalCode);if(serverErrors)console.error(serverErrors);console.error('Fetch cause:',(error as {cause?:{message?:string;code?:string}}).cause?.message,(error as {cause?:{code?:string}}).cause?.code);throw error}finally{
  if(images.length)await admin.storage.from('media').remove(images);
  for(const p of people)if(p.id){const user=await admin.auth.admin.getUserById(p.id);if(user.data.user)await admin.auth.admin.deleteUser(p.id)}server.kill();
 }
});
