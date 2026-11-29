import type {AvatarPerson} from './avatar';
export interface ChatPerson extends AvatarPerson {id:string;name:string;handle:string;role?:'admin'|'member'}
export interface ChatRoom {id:string;kind:'direct'|'group';name:string;person?:ChatPerson|null;updatedAt:string;unread:number;preview?:string}
export interface ChatMessage {id:string;kind:'text'|'share'|'poll';text:string;deleted:boolean;userId:string;name:string;handle:string;avatar?:string;googleAvatar?:string;createdAt:string;sharedTake?:{id:string;text:string;name:string;category:string;background?:string|null}|null;poll?:{id:string;agree:number;disagree:number;side?:'agree'|'disagree'}|null}
export interface ChatCursor {time:string;id:string}
export interface ChatThread {id:string;kind:'direct'|'group';name:string;createdBy:string;admin:boolean;canSend:boolean;members:ChatPerson[];messages:ChatMessage[];hasMore:boolean;nextCursor?:ChatCursor}
export interface ChatState {rooms:ChatRoom[];mutuals:ChatPerson[];selected:ChatThread|null}
export interface ChatResult {snapshot:ChatState;conversationId?:string;inviteToken?:string}
export async function chatRequest<T=ChatResult>(body?:Record<string,unknown>,id?:string,cursor?:ChatCursor):Promise<T>{
 const params=new URLSearchParams();if(id)params.set('conversationId',id);if(cursor)params.set('cursor',JSON.stringify(cursor));
 const response=await fetch('/api/conversations'+(params.size?'?'+params:''),{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:AbortSignal.timeout(15000)});
 let data;try{data=await response.json()}catch{throw Error('Chat is unavailable. Please try again.')}
 if(!response.ok)throw Object.assign(Error(data.error||'Chat is unavailable.'),{status:response.status});return data;
}
