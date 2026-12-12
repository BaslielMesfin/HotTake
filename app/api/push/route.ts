import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {supabaseAdmin} from '@/lib/supabase-admin';
import {signingPair,validEndpoint} from '@/lib/push';
import {recordError} from '@/lib/monitoring';

export async function POST(req:NextRequest){
 const reply=(body:object,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
 const origin=req.headers.get('origin');
 if(!origin||!['https://'+req.headers.get('host'),'http://'+req.headers.get('host')].includes(origin))return reply({},403);
 if(origin.startsWith('http:')&&!['localhost','127.0.0.1'].includes(new URL(origin).hostname))return reply({},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return reply({},415);
 const raw=await req.text();if(raw.length>4096)return reply({},413);
 try{
  const client=await supabaseServer(),{data:{user}}=await client.auth.getUser();
  if(!user||!(await client.rpc('active_account')).data)return reply({},401);
  const {op,endpoint,keys}=JSON.parse(raw);
  if(op==='key')return reply({key:(await signingPair()).publicKey});
  if(!validEndpoint(endpoint))return reply({},400);
  const db=supabaseAdmin();
  if(op==='enable'){
   if(!/^[\w-]{87}$/.test(keys?.p256dh||'')||!/^[\w-]{22}$/.test(keys?.auth||''))return reply({},400);
   const {count,error}=await db.from('push_devices').select('endpoint',{count:'exact',head:true}).eq('user_id',user.id).neq('endpoint',endpoint);
   if(error)throw error;
   if((count||0)>=10)return reply({},429);
   const result=await db.from('push_devices').upsert({endpoint,user_id:user.id,keys:{auth:keys.auth,p256dh:keys.p256dh}});
   if(result.error)throw result.error;
   return reply({enabled:true});
  }
  if(op==='disable'){
   const result=await db.from('push_devices').delete().eq('endpoint',endpoint).eq('user_id',user.id);
   if(result.error)throw result.error;
   return reply({enabled:false});
  }
  if(op!=='status')return reply({},400);
  const result=await db.from('push_devices').select('user_id').eq('endpoint',endpoint).eq('user_id',user.id).maybeSingle();
  if(result.error)throw result.error;
  return reply({enabled:!!result.data});
 }catch(error){if(error instanceof SyntaxError||error instanceof TypeError)return reply({},400);recordError('push_setting',error);return reply({},503)}
}