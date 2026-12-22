import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {recordError} from '@/lib/monitoring';

export async function POST(req:NextRequest){
 const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
 const origin=req.headers.get('origin');
 if(!origin||new URL(req.url).protocol==='https:'&&!origin.startsWith('https:')||!['http://'+req.headers.get('host'),'https://'+req.headers.get('host')].includes(origin))return json({error:'Invalid origin.'},403);
 if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
 const raw=await req.text();
 if(raw.length>4096)return json({error:'Request too large.'},413);
 try{
  const body=JSON.parse(raw);
  if(!body||typeof body.op!=='string')return json({error:'Choose an action.'},400);
  const db=await supabaseServer();
  const {data:{user}}=await db.auth.getUser();
  if(!user)return json({error:'Sign in to continue.'},401);
  const {data,error}=await db.rpc('community',{body});
  if(error){
   if(error.code==='P0001')return json({error:error.message},400);
   if(error.code==='23505')return json({error:'Already submitted.'},409);
   if(error.code.startsWith('22')||error.code==='23514')return json({error:'Check your entry.'},400);
   throw error;
  }
  return json(data);
 }catch(error){
  if(error instanceof SyntaxError)return json({error:'Invalid request.'},400);
  return json({error:'Try again in a moment.',reference:recordError('community',error)},503);
 }
}
