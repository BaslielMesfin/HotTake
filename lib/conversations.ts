import type {AvatarPerson} from './avatar';
export interface ChatPerson extends AvatarPerson {id:string;name:string;handle:string;role?:'admin'|'member'}
export interface ChatRoom {muted?:boolean;id:string;kind:'direct'|'group';name:string;person?:ChatPerson|null;updatedAt:string;unread:number;preview?:string;lastMessageId?:string}
export interface ChatMessage {replyTo?:string;editedAt?:string;id:string;kind:'text'|'share'|'poll';text:string;deleted:boolean;userId:string;name:string;handle:string;avatar?:string;googleAvatar?:string;createdAt:string;sharedTake?:{id:string;text:string;name:string;category:string;background?:string|null}|null;poll?:{id:string;agree:number;disagree:number;side?:'agree'|'disagree'}|null}
export interface ChatCursor {time:string;id:string}
export interface ChatThread {muted?:boolean;id:string;kind:'direct'|'group';name:string;createdBy:string;admin:boolean;canSend:boolean;members:ChatPerson[];messages:ChatMessage[];hasMore:boolean;nextCursor?:ChatCursor}
export interface ChatState {inboxCursor?:ChatCursor;rooms:ChatRoom[];mutuals:ChatPerson[];selected:ChatThread|null}
export interface ChatResult {snapshot:ChatState;conversationId?:string;inviteToken?:string}
export interface ChatSendAck {conversationId:string;message:Omit<ChatMessage,'name'|'handle'>}

/** Apply one authoritative message without throwing away older loaded history. */
export function mergeChatMessage(state:ChatState,conversationId:string,message:ChatMessage,viewerId:string,reading=false):ChatState{
 const mine=message.userId===viewerId,selected=state.selected?.id===conversationId;
 const duplicate=!!state.selected?.messages.some(m=>m.id===message.id)||state.rooms.some(r=>r.id===conversationId&&r.lastMessageId===message.id);
 const rooms=state.rooms.map(room=>{
  if(room.id!==conversationId)return room;
  const newer=Date.parse(message.createdAt)>=Date.parse(room.updatedAt);
  return {...room,updatedAt:newer?message.createdAt:room.updatedAt,lastMessageId:newer?message.id:room.lastMessageId,
   preview:newer?(message.deleted?'Message deleted':message.kind==='poll'?'Group take':message.kind==='share'?'Shared a take':message.text.slice(0,80)):room.preview,
   unread:selected&&reading?0:room.unread+Number(!mine&&!duplicate),
  };
 }).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.id.localeCompare(b.id));
 return {...state,rooms,selected:selected?{...state.selected!,messages:[...state.selected!.messages.filter(m=>m.id!==message.id),message].sort((a,b)=>a.createdAt.localeCompare(b.createdAt)||a.id.localeCompare(b.id))}:state.selected};
}
export async function chatRequest<T=ChatResult>(body?:Record<string,unknown>,id?:string,cursor?:ChatCursor):Promise<T>{
 const params=new URLSearchParams();if(id)params.set('conversationId',id);if(cursor)params.set('cursor',JSON.stringify(cursor));
 const response=await fetch('/api/conversations'+(params.size?'?'+params:''),{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});
 let data;try{data=await response.json()}catch{throw Error('Chat is unavailable. Please try again.')}
 if(!response.ok)throw Object.assign(Error(data.error||'Chat is unavailable.'),{status:response.status});return data;
}
