'use client';
import {useCallback,useEffect,useRef,useState} from 'react';
import {createBrowserClient} from '@supabase/ssr';
import {useApp} from './app-context';
import {Avatar} from './take-card';
import {Icon} from './icons';
import {mediaUrl} from '@/lib/media';
import {chatRequest,type ChatState,type ChatResult,type ChatCursor,type ChatPerson,type ChatMessage} from '@/lib/conversations';

const empty:ChatState={rooms:[],mutuals:[],selected:null};
export default function Chats(){
 const {state,setModal,openProfile,openTake,toast,chatTarget,clearChatTarget,sharedTake,clearSharedTake,inviteToken,clearInvite}=useApp();
 const[data,setData]=useState<ChatState>(empty),[selected,setSelected]=useState(''),[panel,setPanel]=useState<'inbox'|'new'|'group'|'members'>('inbox'),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[text,setText]=useState(''),[pollMode,setPollMode]=useState(false),[name,setName]=useState(''),[members,setMembers]=useState<string[]>([]),[invite,setInvite]=useState<{id:string;name:string;memberCount:number}|null>(null),[link,setLink]=useState(''),[groupsOnly,setGroupsOnly]=useState(false),[older,setOlder]=useState(false);
 const current=useRef(data),selectedRef=useRef(selected),generation=useRef(0),pending=useRef(false),messagesRef=useRef<HTMLDivElement>(null),nearBottom=useRef(true);current.current=data;selectedRef.current=selected;
 const load=useCallback(async(id='',cursor?:ChatCursor)=>{
  const serial=++generation.current;setError('');if(cursor)setOlder(true);else if(!current.current.rooms.length||id!==current.current.selected?.id)setLoading(true);
  try{
   const result=await chatRequest<ChatResult>(undefined,id,cursor);let next=result.snapshot;
   if(!cursor&&id&&current.current.selected?.id===id){
    const pages=Math.ceil(current.current.selected.messages.length/40);
    for(let i=1;i<pages&&next.selected?.hasMore&&next.selected.nextCursor;i++){
     if(serial!==generation.current)return;const older=await chatRequest<ChatResult>(undefined,id,next.selected.nextCursor);
     if(older.snapshot.selected)next={...next,selected:{...older.snapshot.selected,messages:[...older.snapshot.selected.messages,...next.selected.messages]}};
    }
   }
   if(serial!==generation.current)return;
   setData(prev=>cursor&&prev.selected?.id===id&&next.selected?{...next,selected:{...next.selected,messages:[...next.selected.messages,...prev.selected.messages.filter(m=>!next.selected!.messages.some(n=>n.id===m.id))]}}:next);
  }catch(e){if(serial===generation.current){setError((e as Error).message);if((e as Error&{status?:number}).status===403){setData(prev=>({...prev,selected:null,rooms:prev.rooms.filter(r=>r.id!==id)}));setSelected('');toast('Conversation unavailable.')}}}
  finally{if(serial===generation.current){setLoading(false);setOlder(false)}}
 },[toast]);
 useEffect(()=>{if(state.user)void load(selected);return()=>{generation.current++}},[selected,state.user?.id,load]);
 const perform=async(type:string,extra:Record<string,unknown>={}):Promise<ChatResult|undefined>=>{
  if(pending.current)return;pending.current=true;setBusy(true);setError('');
  try{
   const result=await chatRequest<ChatResult>({type,conversationId:selectedRef.current||undefined,...extra});generation.current++;
   const cid=result.conversationId||'';setSelected(cid);
   if(cid&&cid===current.current.selected?.id&&current.current.selected.messages.length>40)await load(cid);else setData(result.snapshot);
   return result;
  }catch(e){setError((e as Error).message);return undefined}finally{pending.current=false;setBusy(false);setLoading(false)}
 };
 async function openRoom(id:string){
  setPanel('inbox');setLink('');nearBottom.current=true;
  if(sharedTake){if(await perform('share',{conversationId:id,postId:sharedTake.id})){clearSharedTake();toast('Take sent.')}}else setSelected(id);
 }
 async function startDirect(id:string){const result=await perform('start-direct',{userId:id});if(result?.conversationId){setPanel('inbox');if(sharedTake){if(await perform('share',{conversationId:result.conversationId,postId:sharedTake.id})){clearSharedTake();toast('Take sent.')}}}}
 useEffect(()=>{if(chatTarget&&state.user)void(async()=>{await startDirect(chatTarget);clearChatTarget()})()},[chatTarget,state.user?.id]);
 useEffect(()=>{
  if(!inviteToken||!state.user){setInvite(null);return}let active=true;
  chatRequest<{id:string;name:string;memberCount:number}>({type:'preview-invite',token:inviteToken}).then(result=>{if(active)setInvite(result)}).catch(e=>{if(active)setError(e.message)});
  return()=>{active=false};
 },[inviteToken,state.user?.id]);
 useEffect(()=>{
  if(!state.user)return;const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return;
  const db=createBrowserClient(url,key,{isSingleton:false,cookieOptions:{secure:location.protocol==='https:',sameSite:'lax',path:'/'}});let timer:ReturnType<typeof setTimeout>;let cancelled=false;
  const refresh=()=>{clearTimeout(timer);timer=setTimeout(()=>{if(!pending.current)void load(selectedRef.current)},180)};
  const channel=db.channel('private-chats-'+state.user.id);
  for(const table of ['conversations','conversation_members','conversation_messages','conversation_polls'])channel.on('postgres_changes',{event:'*',schema:'public',table},refresh);
  void(async()=>{const {data:{session}}=await db.auth.getSession();if(session)await db.realtime.setAuth(session.access_token);if(!cancelled)channel.subscribe()})();
  const interval=setInterval(()=>{if(document.visibilityState==='visible'&&!pending.current)void load(selectedRef.current)},15000);window.addEventListener('focus',refresh);
  return()=>{cancelled=true;clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',refresh);void db.removeChannel(channel)};
 },[state.user?.id,load]);
 const lastMessage=data.selected?.messages.at(-1)?.id;
 useEffect(()=>{if(messagesRef.current&&nearBottom.current)messagesRef.current.scrollTop=messagesRef.current.scrollHeight},[lastMessage,selected]);
 useEffect(()=>{if(!selected||!lastMessage||!state.user)return;void chatRequest({type:'read',conversationId:selected}).then(result=>setData(prev=>({...prev,rooms:result.snapshot.rooms}))).catch(()=>{})},[selected,lastMessage,state.user?.id]);
 const thread=data.selected,group=thread?.kind==='group',owner=thread?.createdBy===state.user?.id,other=thread?.members.find(p=>p.id!==state.user?.id),roomName=group?thread.name:other?.name||'Chat';
 async function copyLink(value:string){try{await navigator.clipboard.writeText(value);toast('Invite link copied.')}catch{setLink(value);toast('Select the link to copy it.')}}
 function back(){setSelected('');setPanel('inbox');setText('');setPollMode(false);setError('');setLink('')}
 if(!state.user)return <section className="chat-guest"><div className="topline"><h1>Chats</h1></div><p className="muted">Sign in to message mutual followers and join private groups.</p><button className="primary" onClick={()=>setModal({type:'login'})}>Sign in</button></section>;
 return <section className={'chats-page '+(selected?'thread-open':'')}>
  <div className="topline"><h1>{selected?roomName:'Chats'}</h1><div className="chat-top-actions">{selected?<><button className="circle" aria-label="Back to chats" disabled={busy} onClick={back}><Icon name="back"/></button>{group&&<button className="circle" aria-label="Group settings" onClick={()=>{setPanel(panel==='members'?'inbox':'members');setName(thread?.name||'')}}><Icon name="more"/></button>}</>:<><button className="circle" aria-label="New message" onClick={()=>{setPanel(panel==='new'?'inbox':'new');setError('')}}><Icon name="chat"/></button><button className="circle" aria-label="Create group" onClick={()=>{setPanel('group');setName('');setMembers([]);setError('')}}><Icon name="group"/></button></>}</div></div>
  {error&&<div className="chat-error" role="alert"><p>{error}</p><button className="secondary" onClick={()=>void load(selected)}>Try again</button></div>}
  {inviteToken&&<section className="chat-invite"><Icon name="lock"/><h2>{invite?.name||'Group invitation'}</h2>{invite&&<p className="muted">{invite.memberCount} members</p>}<button className="primary" disabled={busy||!invite} onClick={async()=>{if(await perform('join-group',{token:inviteToken})){clearInvite();setPanel('inbox')}}}>Join group</button><button className="auth-switch" onClick={clearInvite}>Cancel</button></section>}
  {sharedTake&&<div className="chat-share-banner"><div><strong>Send this take</strong><p>{sharedTake.text}</p></div><button className="circle" aria-label="Cancel sharing" onClick={clearSharedTake}><Icon name="cross"/></button></div>}
  {!selected&&panel==='group'&&<form className="chat-editor" onSubmit={async e=>{e.preventDefault();if(await perform('create-group',{name,members})){setPanel('inbox');setName('');setMembers([])}}}><h2>New private group</h2><label htmlFor="group-name">Group name</label><input id="group-name" required maxLength={60} value={name} onChange={e=>setName(e.target.value)}/><p className="muted">Add mutual followers, or invite people with a link afterward.</p><div className="chat-contact-list">{data.mutuals.map(person=><label className="chat-member-choice" key={person.id}><Avatar person={person}/><span>{person.name}<small>@{person.handle}</small></span><input type="checkbox" checked={members.includes(person.id)} onChange={e=>setMembers(prev=>e.target.checked?[...prev,person.id]:prev.filter(id=>id!==person.id))}/></label>)}</div><button className="primary" disabled={busy}>Create private group</button><button type="button" className="auth-switch" onClick={()=>setPanel('inbox')}>Cancel</button></form>}
  {!selected&&panel==='new'&&<section className="chat-editor"><h2>New message</h2><p className="muted">Mutual followers</p><ContactList people={data.mutuals} busy={busy} onClick={id=>void startDirect(id)}/>{!data.mutuals.length&&<p className="chat-empty">Follow each other to start a chat.</p>}<button className="auth-switch" onClick={()=>setPanel('inbox')}>Cancel</button></section>}
  {!selected&&panel==='inbox'&&<><div className="chat-filters"><button aria-pressed={!groupsOnly} onClick={()=>setGroupsOnly(false)}>All</button><button aria-pressed={groupsOnly} onClick={()=>setGroupsOnly(true)}>Groups</button></div><div className="chat-room-list">{data.rooms.filter(room=>!groupsOnly||room.kind==='group').map(room=><button key={room.id} className="chat-room" disabled={busy} aria-label={'Open '+room.name} onClick={()=>void openRoom(room.id)}>{room.kind==='direct'?<Avatar person={room.person||{id:room.id,name:room.name}}/>:<span className="group-avatar"><Icon name="group"/></span>}<span className="chat-room-copy"><strong>{room.name}</strong><small>{room.preview||(room.kind==='group'?'Private group':'Start the conversation')}</small></span>{room.unread>0&&<span className="chat-unread">{room.unread>99?'99+':room.unread}</span>}</button>)}</div>{!loading&&!data.rooms.some(room=>!groupsOnly||room.kind==='group')&&<div className="chat-empty">{groupsOnly?'No groups yet.':'Your conversations will appear here.'}</div>}{sharedTake&&data.mutuals.length>0&&<><h2 className="chat-subtitle">Mutual followers</h2><ContactList people={data.mutuals} busy={busy} onClick={id=>void startDirect(id)}/></>}</>}
  {selected&&thread&&panel==='members'&&<section className="group-settings"><p className="chat-private"><Icon name="lock"/>Only members can read this group and its takes.</p>{thread.admin&&<form className="chat-editor" onSubmit={async e=>{e.preventDefault();await perform('rename-group',{name})}}><label htmlFor="rename-group">Group name</label><input id="rename-group" value={name} maxLength={60} required onChange={e=>setName(e.target.value)}/><button className="secondary" disabled={busy}>Save group name</button></form>}<h2>Members</h2>{thread.members.map(person=><div className="group-member" key={person.id}><button className="chat-person" onClick={()=>openProfile(person.handle)}><Avatar person={person}/><span><strong>{person.name}</strong><small>{person.id===thread.createdBy?'Creator':person.role==='admin'?'Admin':'Member'}</small></span></button><div className="member-actions">{owner&&person.id!==state.user?.id&&<button disabled={busy} className="secondary" aria-label={(person.role==='admin'?'Remove admin from ':'Make admin ')+person.name} onClick={()=>void perform('set-admin',{userId:person.id,enabled:person.role!=='admin'})}>{person.role==='admin'?'Remove admin':'Make admin'}</button>}{thread.admin&&person.id!==state.user?.id&&person.id!==thread.createdBy&&(owner||person.role!=='admin')&&<button className="danger-link" disabled={busy} aria-label={'Remove '+person.name} onClick={()=>void perform('remove-member',{userId:person.id})}>Remove</button>}</div></div>)}
   {thread.admin&&<><h2>Add people</h2><ContactList people={data.mutuals.filter(p=>!thread.members.some(m=>m.id===p.id))} busy={busy} onClick={id=>void perform('add-member',{userId:id})} label="Add"/><div className="group-invite-tools"><button className="secondary" disabled={busy} onClick={async()=>{const result=await perform('invite-link');if(result?.inviteToken){const value=location.origin+'/#join/'+result.inviteToken;setLink(value);await copyLink(value)}}}>{link?'Replace invite link':'Create invite link'}</button>{link&&<><input readOnly aria-label="Group invite link" value={link} onFocus={e=>e.currentTarget.select()}/><button className="secondary" onClick={()=>void copyLink(link)}>Copy invite link</button><button className="danger-link" disabled={busy} onClick={async()=>{if(await perform('revoke-invite')){setLink('');toast('Invite link revoked.')}}}>Revoke invite link</button><p className="muted">Expires in 7 days. Anyone with the link can join.</p></>}</div></>}
   <div className="group-exit-actions"><button className="danger-link" disabled={busy} onClick={async()=>{if(await perform('leave-group'))back()}}>Leave group</button>{owner&&<button className="danger-link" disabled={busy} onClick={async()=>{if(confirm('Delete this group and all its messages?')&&await perform('delete-group'))back()}}>Delete group</button>}</div>
  </section>}
  {selected&&thread&&panel!=='members'&&<><div className="chat-thread-meta">{group?<span><Icon name="lock"/>{thread.members.length} members · Private</span>:other&&<button className="chat-person" onClick={()=>openProfile(other.handle)}><Avatar person={other} small/><span>@{other.handle}</span></button>}</div><div className="chat-messages" ref={messagesRef} onScroll={e=>{const el=e.currentTarget;nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<90}}>{thread.hasMore&&<button className="secondary chat-older" disabled={older||busy} onClick={()=>void load(selected,thread.nextCursor)}>{older?'Loading…':'Older messages'}</button>}{thread.messages.map(message=><Message key={message.id} message={message} mine={message.userId===state.user?.id} canDelete={message.userId===state.user?.id||!!thread.admin} busy={busy} onDelete={()=>void perform('delete-message',{messageId:message.id})} onVote={side=>void perform('vote',{pollId:message.poll?.id,side})} openTake={openTake}/>)}{!thread.messages.length&&<p className="chat-empty">{group?'Start a conversation or post a private take.':'Say something worth replying to.'}</p>}</div>{sharedTake&&<button className="primary" disabled={busy||!thread.canSend} onClick={()=>void openRoom(selected)}>Send take here</button>}<form className="chat-composer" onSubmit={async e=>{e.preventDefault();if(!text.trim())return;nearBottom.current=true;if(await perform(pollMode?'poll':'send',{text:text.trim()})){setText('');setPollMode(false)}}}>{group&&<div className="chat-compose-modes"><button type="button" aria-pressed={!pollMode} onClick={()=>setPollMode(false)}>Message</button><button type="button" aria-pressed={pollMode} onClick={()=>setPollMode(true)}>Private take</button></div>}<div className="chat-compose-row"><textarea aria-label={pollMode?'Private group take':'Message'} placeholder={pollMode?'What’s your take?':'Message…'} value={text} onChange={e=>setText(e.target.value)} maxLength={pollMode?200:1000} disabled={busy||!thread.canSend} required rows={2}/><button className="primary" aria-label={pollMode?'Post private take':'Send message'} disabled={busy||!thread.canSend||!text.trim()}><Icon name={pollMode?'plus':'send'}/></button></div>{!thread.canSend&&<p className="muted">Follow each other to send messages.</p>}</form></>}
  {loading&&!thread&&<div className="retry-row" role="status">Loading chats…</div>}
 </section>;
}
function ContactList({people,busy,onClick,label='Message'}:{people:ChatPerson[];busy:boolean;onClick:(id:string)=>void;label?:string}){return <div className="chat-contact-list">{people.map(person=><button className="chat-contact" key={person.id} disabled={busy} aria-label={label+' '+person.name} onClick={()=>onClick(person.id)}><Avatar person={person}/><span><strong>{person.name}</strong><small>@{person.handle}</small></span><Icon name={label==='Add'?'plus':'chat'}/></button>)}</div>}
function Message({message:m,mine,canDelete,busy,onDelete,onVote,openTake}:{message:ChatMessage;mine:boolean;canDelete:boolean;busy:boolean;onDelete:()=>void;onVote:(side:'agree'|'disagree')=>void;openTake:(id:string)=>void}){
 const total=(m.poll?.agree||0)+(m.poll?.disagree||0),pct=total?Math.round((m.poll!.agree/total)*100):0;
 return <article className={'chat-message '+(mine?'mine':'')}>
  <Avatar person={{id:m.userId,name:m.name,handle:m.handle,avatar:m.avatar,googleAvatar:m.googleAvatar}} small/>
  <div className="chat-message-body">
   <div className="chat-message-byline"><strong>{m.name}</strong><time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:true})}</time>{canDelete&&!m.deleted&&<button className="chat-delete" aria-label="Delete message" disabled={busy} onClick={onDelete}><Icon name="trash"/></button>}</div>
   {m.deleted?<p className="muted">Message deleted</p>:<>
    {m.kind==='poll'?<>
     <span className="private-take-label"><Icon name="lock"/>Group take</span><h2>{m.text}</h2>
     {m.poll&&<><div className="votes">{(['agree','disagree']as const).map(side=><button key={side} className={'vote '+side+(m.poll?.side===side?' selected':'')} aria-pressed={m.poll?.side===side} disabled={busy} onClick={()=>onVote(side)}><span>{side==='agree'?'Agree':'Disagree'}</span><small>{total?(side==='agree'?pct:100-pct):0}%</small></button>)}</div><p className="chat-poll-total">{total} {total===1?'vote':'votes'}</p></>}
    </>:m.text&&<p>{m.text}</p>}
    {m.kind==='share'&&(m.sharedTake?<button className="chat-shared-take" onClick={()=>openTake(m.sharedTake!.id)}><small>{m.sharedTake.name} · {m.sharedTake.category}</small><strong>{m.sharedTake.text}</strong>{m.sharedTake.background&&<img className="chat-shared-photo" src={mediaUrl(m.sharedTake.background)} alt="Shared take photo" loading="lazy"/>}<span>Open debate <Icon name="chevron"/></span></button>:<p className="muted">Take unavailable.</p>)}
   </>}
  </div>
 </article>;
}
