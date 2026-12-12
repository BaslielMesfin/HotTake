import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {recordError} from '@/lib/monitoring';

export async function GET(req:NextRequest){
 const params=req.nextUrl.searchParams,term=params.get('q')?.trim().replace(/^@/,''),after_id=params.get('after');
 const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
 if(!term||term.length>100||after_id!==null&&!/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(after_id))return json({error:'Invalid search.'},400);
 try{
  const db=await supabaseServer();
  const {data,error}=await db.rpc('search_people',{term,after_id});
  if(error)throw error;
  return json(data);
 }catch(error){return json({error:'Search unavailable.',reference:recordError('people_search',error)},503)}
}
