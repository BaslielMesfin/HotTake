import {NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {recordError} from '@/lib/monitoring';

export async function GET(){
 const respond=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
 try{
  const db=await supabaseServer();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return respond({error:'Sign in to continue.'},401);
  const {data,error}=await db.rpc('growth_summary');
  if(error?.code==='P0001')return respond({error:'Admin access required.'},403);
  if(error)throw error;
  return respond(data);
 }catch(error){return respond({error:'Metrics unavailable.',reference:recordError('growth',error)},503)}
}
