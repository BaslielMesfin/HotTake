import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
export const dynamic='force-dynamic';
const attempts=new Map<string,{count:number;since:number}>();
export async function GET(req:NextRequest,{params}:{params:Promise<{operation:string}>}){const{operation}=await params;if(operation!=='state')return NextResponse.json({error:'Not found.'},{status:404});return handle(req,'state')}
export async function POST(req:NextRequest,{params}:{params:Promise<{operation:string}>}){const{operation}=await params;return handle(req,operation)}
async function handle(req:NextRequest,operation:string){
 try{
 const db=await supabaseServer();let body:Record<string,unknown>={};
 if(req.method==='POST'){
 const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return NextResponse.json({error:'Origin not allowed.'},{status:403});
 if(!req.headers.get('content-type')?.startsWith('application/json'))return NextResponse.json({error:'JSON required.'},{status:415});
 const raw=await req.text();if(raw.length>16000)return NextResponse.json({error:'Request too large.'},{status:413});body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw new Error('Invalid request.');
 }
 if(operation==='login'||operation==='signup'){
 // Supabase also rate-limits Auth. This bounds retries in each app process.
 const ip=req.headers.get('x-real-ip')||'local',now=Date.now();if(attempts.size>10000)for(const[k,v]of attempts)if(now-v.since>600000)attempts.delete(k);const r=attempts.get(ip);const count=r&&now-r.since<600000?r.count+1:1;attempts.set(ip,{count,since:r&&now-r.since<600000?r.since:now});if(count>25)return NextResponse.json({error:'Too many attempts. Try again in ten minutes.'},{status:429});
 const handle=String(body.handle||'').trim().toLowerCase(),password=String(body.password||'');if(!/^[a-z][a-z0-9_]{2,23}$/.test(handle)||password.length<10||password.length>128)return NextResponse.json({error:'Use a 3–24 character username and a 10–128 character password.'},{status:400});
 const email=handle+'@accounts.hottakes.test';
 const result=operation==='signup'?await db.auth.signUp({email,password,options:{data:{handle,name:String(body.name||'').trim()}}}):await db.auth.signInWithPassword({email,password});
 if(result.error)return NextResponse.json({error:operation==='login'?'Username or password is incorrect.':result.error.message},{status:400});
 if(!result.data.session)return NextResponse.json({error:'This server requires username accounts with email confirmations disabled. See the setup instructions.'},{status:400});
 }else if(operation==='logout'){await db.auth.signOut({scope:'local'})}
 else if(operation==='action'){
 const {data:{user}}=await db.auth.getUser();if(!user)return NextResponse.json({error:'Sign in to continue.'},{status:401});
 const {error}=await db.rpc('app_action',{body});if(error)return NextResponse.json({error:error.message},{status:error.message.includes('Moderator')||error.message.includes('own take')?403:400});
 }else if(operation!=='state')return NextResponse.json({error:'Not found.'},{status:404});
 let {data,error}=await db.rpc('app_state');
 if(error?.message==='Account suspended.'){
 await db.auth.signOut({scope:'local'});
 if(operation!=='state'&&operation!=='logout')return NextResponse.json({error:'Account suspended.'},{status:403});
 const anonymous=await db.rpc('app_state');data=anonymous.data;error=anonymous.error;
 }
 if(error)throw error;
 return NextResponse.json(data,{headers:{'Cache-Control':'no-store'}});
 }catch(e){return NextResponse.json({error:e instanceof Error?e.message:'Server unavailable.'},{status:503,headers:{'Cache-Control':'no-store'}})}
}
