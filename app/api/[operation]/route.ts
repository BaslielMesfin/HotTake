import {after,NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {accountApi} from '@/lib/account-api';
import {pageCursor,viewOptions} from '@/lib/view-options';
import {recordError} from '@/lib/monitoring';
import {requestTiming} from '@/lib/request-timing';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest,{params}:{params:Promise<{operation:string}>}){return handle(req,(await params).operation)}
export async function POST(req:NextRequest,{params}:{params:Promise<{operation:string}>}){const{operation}=await params;if(operation==='login'||operation==='signup')return accountApi(req,operation);return handle(req,operation)}
let lastDaily='';
async function handle(req:NextRequest,operation:string){
 const timing=requestTiming();
 const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','Server-Timing':timing.header()}});
 try{
  if(!['state','action','logout','replies'].includes(operation))return json({error:'Not found.'},404);
  if((req.method==='GET')!==['state','replies'].includes(operation))return json({error:'Method not allowed.'},405);
  const db=await supabaseServer();let body:Record<string,unknown>={};
  if(req.method==='POST'){
   const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return json({error:'Origin not allowed.'},403);
   if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
   const raw=await req.text();if(raw.length>16000)return json({error:'Request too large.'},413);
   try{body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return json({error:'Invalid request.'},400)}
  }
  let view;try{const raw=req.nextUrl.searchParams.get('view');if(raw&&raw.length>2000)throw Error('Invalid view.');view=viewOptions(raw?JSON.parse(raw):body.view)}catch(e){return json({error:e instanceof Error?e.message:'Invalid page.'},400)}
  if(operation==='replies'){
   const pid=req.nextUrl.searchParams.get('postId'),side=req.nextUrl.searchParams.get('side');if(!pid||pid.length>100||!['agree','disagree'].includes(side||''))return json({error:'Choose a take and side.'},400);
   let cursor;try{const raw=req.nextUrl.searchParams.get('cursor');if(raw&&raw.length>500)throw Error();cursor=pageCursor(raw?JSON.parse(raw):null)}catch{return json({error:'Invalid page cursor.'},400)}
   const result=await db.rpc('app_replies',{pid,camp:side,cursor});if(result.error){if(result.error.code==='P0001')return json({error:result.error.message},400);throw result.error}return json(result.data);
  }
  if(operation==='logout')await db.auth.signOut({scope:'local'});
  if(operation==='action'){
   const {data:{user}}=await db.auth.getUser();if(!user)return json({error:'Sign in to continue.'},401);
   const {view:_,...action}=body;const {error}=await db.rpc('app_action',{body:action});
   if(error){if(error.code==='P0001')return json({error:error.message},error.message.includes('Moderator')||error.message.includes('own take')?403:400);if(error.code==='23505')return json({error:'That value is already in use.'},400);throw error}
  }
  let {data,error}=await timing.measure('snapshot',()=>db.rpc('app_snapshot',{options:operation==='logout'?{}:view}));
  if(error?.message==='Account suspended.'){
   await db.auth.signOut({scope:'local'});if(operation==='action')return json({error:'Account suspended.'},403);
   const anonymous=await db.rpc('app_snapshot',{options:view});data=anonymous.data;error=anonymous.error;
  }
  if(error)throw error;
  if(operation==='action'||(data?.daily&&data.daily.id!==lastDaily)){
   if(data?.daily)lastDaily=data.daily.id;
   after(async()=>{const {deliverActivity}=await import('@/lib/push');await deliverActivity()});
  }
  return json(data);
 }catch(error){const reference=recordError('api_'+operation,error);return json({error:'Service unavailable. Please try again.',reference},503)}
}
