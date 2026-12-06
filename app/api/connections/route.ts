import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {recordError} from '@/lib/monitoring';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const json=(value:unknown,status=200)=>NextResponse.json(value,{status,headers:{'Cache-Control':'no-store'}});
 const handle=req.nextUrl.searchParams.get('handle'),direction=req.nextUrl.searchParams.get('kind'),cursor=req.nextUrl.searchParams.get('cursor');
 if(!handle||!(/^[a-z][a-z0-9_-]{2,31}$/).test(handle)||!['followers','following'].includes(direction||'')||cursor&&!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(cursor))return json({error:'Invalid profile list.'},400);
 try{const db=await supabaseServer();const {data,error}=await db.rpc('profile_connections',{profile_handle:handle,direction,after_id:cursor});if(error){if(error.code==='P0001')return json({error:error.message},404);throw error}return json(data)}catch(e){return json({error:'Could not load this list. Try again.',reference:recordError('profile_connections',e)},503)}
}
