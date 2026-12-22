import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {recordError} from '@/lib/monitoring';
import {requestTiming} from '@/lib/request-timing';
export const dynamic='force-dynamic';
const uuid=(value:unknown)=>typeof value==='string'&&/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(value);
export async function GET(req:NextRequest){return handle(req)}
export async function POST(req:NextRequest){return handle(req)}
async function handle(req:NextRequest){
 const timing=requestTiming();
 const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:{'Cache-Control':'no-store','Server-Timing':timing.header()}});
 try{
  const db=await supabaseServer();const {data:{user}}=await timing.measure('auth',()=>db.auth.getUser());if(!user)return json({error:'Sign in to open chats.'},401);
  let selected:string|null=null,cursor:unknown=null,result:Record<string,unknown>={};
  if(req.method==='GET'){
   selected=req.nextUrl.searchParams.get('conversationId');if(selected&&!uuid(selected))return json({error:'Invalid conversation.'},400);
   const raw=req.nextUrl.searchParams.get('cursor');if(raw){if(raw.length>300)return json({error:'Invalid message page.'},400);try{const value=JSON.parse(raw);if(!uuid(value.id)||typeof value.time!=='string'||!Number.isFinite(Date.parse(value.time)))throw Error();cursor=value}catch{return json({error:'Invalid message page.'},400)}}
  }else{
   const origin=req.headers.get('origin');if(origin&&new URL(origin).host!==req.headers.get('host'))return json({error:'Origin not allowed.'},403);
   if(!req.headers.get('content-type')?.startsWith('application/json'))return json({error:'JSON required.'},415);
   const raw=await req.text();if(raw.length>8000)return json({error:'Message is too large.'},413);let body;
   try{body=JSON.parse(raw);if(!body||typeof body!=='object'||Array.isArray(body))throw Error()}catch{return json({error:'Invalid request.'},400)}
   if(body.type==='mute'){
    if(!uuid(body.conversationId)||typeof body.enabled!=='boolean')return json({error:'Invalid mute setting.'},400);
    const muted=await db.rpc('mute_conversation',{room_id:body.conversationId,enabled:body.enabled});
    if(muted.error){if(muted.error.code==='P0001')return json({error:'Conversation unavailable.'},403);throw muted.error}
    selected=body.conversationId;result={conversationId:selected};
   }else{
   if(body.type==='preview-invite'){
    if(typeof body.token!=='string'||!/^[a-f0-9]{64}$/.test(body.token))return json({error:'This invite is invalid or expired.'},400);
    const preview=await db.rpc('conversation_invite',{token:body.token});if(preview.error)return json({error:preview.error.message},400);return json(preview.data);
   }
   const types=['edit-message','start-direct','create-group','join-group','send','share','poll','vote','read','delete-message','leave-group','rename-group','add-member','remove-member','set-admin','invite-link','revoke-invite','delete-group'];
   if(!types.includes(body.type)||body.conversationId&&!uuid(body.conversationId)||body.userId&&!uuid(body.userId))return json({error:'Invalid conversation action.'},400);
   if(body.members!==undefined&&(!Array.isArray(body.members)||body.members.length>49||!body.members.every(uuid)))return json({error:'Choose up to 49 mutual followers.'},400);
   if(body.replyTo!==undefined&&!uuid(body.replyTo)||body.clientId!==undefined&&!uuid(body.clientId))return json({error:'Invalid message ID.'},400);
   const action=await timing.measure('mutation',()=>db.rpc('conversation_action',{body}));if(action.error){if(['P0001','22P02','23514'].includes(action.error.code))return json({error:action.error.code==='P0001'?action.error.message:'Check the message details.'},400);throw action.error}
   if(body.type==='read')return json({ok:true});
   // New clients opt in; older open tabs still receive their expected snapshot.
   if(body.type==='send'&&body.response==='message'&&uuid(body.clientId)){
    const sent=await timing.measure('ack',()=>db.from('conversation_messages').select('id,conversation_id,user_id,body,created_at,deleted,reply_to').eq('id',body.clientId).eq('user_id',user.id).single());
    if(sent.error)throw sent.error;
    return json({conversationId:sent.data.conversation_id,message:{id:sent.data.id,replyTo:sent.data.reply_to,kind:'text',text:sent.data.body,deleted:sent.data.deleted,userId:sent.data.user_id,createdAt:sent.data.created_at}});
   }
   result=action.data||{};selected=typeof result.conversationId==='string'?result.conversationId:null;
   }
  }
  const state=await timing.measure('snapshot',()=>db.rpc('conversation_snapshot',{selected,before_cursor:cursor}));if(state.error){if(state.error.code==='P0001')return json({error:state.error.message},403);throw state.error}
  return json({...result,snapshot:state.data});
 }catch(error){const reference=recordError('api_conversations',error);return json({error:'Chat is unavailable. Please try again.',reference},503)}
}
