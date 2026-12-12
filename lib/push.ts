import * as webpush from 'web-push';
import {supabaseAdmin} from './supabase-admin';
import {recordError} from './monitoring';

export function validEndpoint(endpoint:unknown):endpoint is string{
 if(typeof endpoint!=='string'||endpoint.length>2048)return false;
 try{
  const u=new URL(endpoint);
  return u.protocol==='https:'&&!u.port&&!u.username&&!u.password&&!u.hash&&u.pathname.length>1&&
   (['fcm.googleapis.com','updates.push.services.mozilla.com','web.push.apple.com'].includes(u.hostname)||u.hostname.endsWith('.notify.windows.com'));
 }catch{return false}
}

export async function signingPair(){
 const db=supabaseAdmin();
 const current=await db.from('push_signing').select('pair').eq('id',1).maybeSingle();
 if(current.error)throw current.error;
 if(current.data)return current.data.pair;
 const created=await db.from('push_signing').upsert({id:1,pair:webpush.generateVAPIDKeys()},{ignoreDuplicates:true});
 if(created.error)throw created.error;
 const row=await db.from('push_signing').select('pair').eq('id',1).single();
 if(row.error)throw row.error;
 return row.data.pair;
}

// Best effort after a write. Atomic claim prevents duplicate delivery across workers.
// No author, vote, post or message content is sent to the lock screen.
export async function deliverActivity(){
 try{
  const db=supabaseAdmin();
  const jobs=await db.from('push_jobs').select('id').order('created_at').limit(20);
  if(jobs.error)throw jobs.error;
  if(!jobs.data.length)return;
  const claim=await db.from('push_jobs').delete().in('id',jobs.data.map(j=>j.id)).select('user_id,created_at');
  if(claim.error)throw claim.error;
  const owners=[...new Set(claim.data.filter(j=>Date.now()-Date.parse(j.created_at)<3600000).map(j=>j.user_id))];
  if(!owners.length)return;
  const devices=await db.from('push_devices').select('endpoint,keys,user_id').in('user_id',owners);
  if(devices.error)throw devices.error;
  const pair=await signingPair();
  await Promise.all(devices.data.map(async device=>{
   if(!validEndpoint(device.endpoint))return;
   try{
    await webpush.sendNotification({endpoint:device.endpoint,keys:device.keys},'activity',{
     TTL:600,timeout:5000,vapidDetails:{subject:'mailto:baslielamare@gmail.com',...pair}
    });
   }catch(error){
    if([404,410].includes((error as {statusCode:number}).statusCode))
     await db.from('push_devices').delete().eq('endpoint',device.endpoint).eq('user_id',device.user_id);
    else recordError('push_delivery',error);
   }
  }));
 }catch(error){recordError('push_jobs',error)}
}
