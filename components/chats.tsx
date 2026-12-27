'use client';
import {GuestPage,RetryRow,EmptyState} from './feedback';
import {useComposer,useSwipeReply} from './chat-interactions';
import PageBack from './page-back';
import {useCommunity,BoardEditor} from './communities';
import {Fragment,useCallback,useEffect,useRef,useState} from 'react';
import {createBrowserClient} from '@supabase/ssr';
import {useApp} from './app-context';
import {Avatar} from './take-card';
import {Icon} from './icons';
import {readDraft,writeDraft} from '@/lib/drafts';
import {mediaUrl} from '@/lib/media';
import {chatRequest,mergeChatMessage,type ChatSendAck,type ChatState,type ChatResult,type ChatCursor,type ChatPerson,type ChatMessage} from '@/lib/conversations';

type Outgoing=ChatMessage&{conversationId:string;failed?:boolean};
const empty:ChatState={rooms:[],mutuals:[],selected:null};
export default function Chats(){
 const {state,setModal,openProfile,openTake,toast,chatTarget,clearChatTarget,sharedTake,clearSharedTake,inviteToken,clearInvite}=useApp();
 const[data,setData]=useState<ChatState>(empty),[selected,setSelected]=useState(()=>readDraft(state.user?.id+':open-chat','')),[panel,setPanel]=useState<'inbox'|'new'|'group'|'members'>('inbox'),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState(''),[text,setText]=useState(''),[pollMode,setPollMode]=useState(false),[name,setName]=useState(''),[members,setMembers]=useState<string[]>([]),[invite,setInvite]=useState<{id:string;name:string;memberCount:number}|null>(null),[link,setLink]=useState(''),[groupsOnly,setGroupsOnly]=useState(false),[older,setOlder]=useState(false),[atBottom,setAtBottom]=useState(true),[newMessages,setNewMessages]=useState(0),[outbox,setOutbox]=useState<Outgoing[]>(()=>readDraft<Outgoing[]>(state.user?.id+':outbox',[]).map(m=>({...m,failed:true})));
 const [paging,setPaging]=useState(false);
 async function moreRooms(){
  const cursor=data.inboxCursor,serial=generation.current;if(!cursor||paging)return;
  setPaging(true);setError('');
  try{
   const {snapshot}=await chatRequest<ChatResult>(undefined,'',cursor);
   if(serial!==generation.current||selectedRef.current)return;
   setData(prev=>({...prev,inboxCursor:snapshot.inboxCursor,rooms:[...prev.rooms,...snapshot.rooms.filter(r=>!prev.rooms.some(old=>old.id===r.id))]}));
  }catch(e){if(serial===generation.current)setError((e as Error).message)}
  finally{setPaging(false)}
 }
 const current=useRef(data),selectedRef=useRef(selected),generation=useRef(0),pending=useRef(false),messagesRef=useRef<HTMLDivElement>(null),nearBottom=useRef(true);current.current=data;selectedRef.current=selected;
 const sending=useRef(''),alive=useRef(true),seenMessages=useRef(new Set<string>());const[sendingId,setSendingId]=useState('');useEffect(()=>{alive.current=true;return()=>{alive.current=false}},[]);
 const outboxKey=state.user?.id+':outbox';useEffect(()=>{writeDraft(outboxKey,outbox)},[outboxKey,outbox]);function forgetOutgoing(id:string){writeDraft(outboxKey,readDraft<Outgoing[]>(outboxKey,[]).filter(m=>m.id!==id));setOutbox(prev=>prev.filter(m=>m.id!==id))}
 const draftKey=state.user?.id+':chat:'+selected;useEffect(()=>{const draft=readDraft(draftKey,{text:'',pollMode:false});setText(draft.text);setPollMode(draft.pollMode);setNewMessages(0);nearBottom.current=true;setAtBottom(true);if(state.user)writeDraft(state.user.id+':open-chat',selected)},[draftKey,selected,state.user?.id]);
 const olderAnchor=useRef<{height:number;top:number}|null>(null);useEffect(()=>{const anchor=olderAnchor.current,el=messagesRef.current;if(anchor&&el){el.scrollTop=el.scrollHeight-anchor.height+anchor.top;olderAnchor.current=null}},[data.selected?.messages.length]);
 // Ignore snapshots that started before a newer live insert or send acknowledgement.
 const messageRevision=useRef(0);
 const load=useCallback(async(id='',cursor?:ChatCursor)=>{
  const revision=messageRevision.current;
  const serial=++generation.current;setError('');if(cursor){setOlder(true);if(messagesRef.current)olderAnchor.current={height:messagesRef.current.scrollHeight,top:messagesRef.current.scrollTop};nearBottom.current=false;setAtBottom(false)}else if(!current.current.rooms.length||id!==current.current.selected?.id)setLoading(true);
  try{
   const result=await chatRequest<ChatResult>(undefined,id,cursor);let next=result.snapshot;
   if(serial!==generation.current||pending.current)return;
   if(!cursor&&revision!==messageRevision.current&&current.current.selected?.id===id)return;
   if(next.selected)setOutbox(prev=>prev.filter(m=>m.conversationId!==id||!next.selected!.messages.some(sent=>sent.id===m.id.slice(6))));
   setData(prev=>cursor&&prev.selected?.id===id&&next.selected?{...next,selected:{...next.selected,messages:[...next.selected.messages,...prev.selected.messages.filter(m=>!next.selected!.messages.some(n=>n.id===m.id))]}}:mergeChatHistory(prev,next));
  }catch(e){olderAnchor.current=null;if(serial===generation.current){setError((e as Error).message);if((e as Error&{status?:number}).status===403){setData(prev=>({...prev,selected:null,rooms:prev.rooms.filter(r=>r.id!==id)}));setSelected('');toast('Conversation unavailable.')}}}
  finally{if(serial===generation.current){setLoading(false);setOlder(false)}}
 },[toast]);
 useEffect(()=>{if(state.user)void load(selected);return()=>{generation.current++}},[selected,state.user?.id,load]);
 const deferredRefresh=useRef<(()=>void)|null>(null);
 const perform=async(type:string,extra:Record<string,unknown>={}):Promise<ChatResult|undefined>=>{
  if(pending.current)return;pending.current=true;setBusy(true);setError('');
  try{
   const result=await chatRequest<ChatResult>({type,conversationId:selectedRef.current||undefined,...extra});generation.current++;
   const cid=result.conversationId||'';setSelected(cid);
   setData(prev=>mergeChatHistory(prev,result.snapshot));
   return result;
  }catch(e){setError((e as Error).message);return undefined}finally{pending.current=false;setBusy(false);setLoading(false);setOlder(false);deferredRefresh.current?.();deferredRefresh.current=null}
 };
 useEffect(()=>{
  if(!state.user||busy||sending.current)return;
  const next=outbox.find(m=>!m.failed);if(!next)return;
  sending.current=next.id;setSendingId(next.id);setError('');
  void chatRequest<ChatSendAck>({type:'send',conversationId:next.conversationId,text:next.text,replyTo:next.replyTo,clientId:next.id.slice(6),response:'message'}).then(result=>{
   if(!alive.current)return;
   const message:ChatMessage={...result.message,name:state.user!.name,handle:state.user!.handle,avatar:state.user!.avatar,googleAvatar:state.user!.googleAvatar};
   seenMessages.current.add(message.id);
   messageRevision.current++;
   setData(prev=>mergeChatMessage(prev,result.conversationId,message,state.user!.id,selectedRef.current===result.conversationId&&nearBottom.current));
   forgetOutgoing(next.id);
  }).catch(e=>{if(alive.current){setError((e as Error).message);setOutbox(prev=>prev.map(m=>m.id===next.id?{...m,failed:true}:m))}}).finally(()=>{sending.current='';if(alive.current)setSendingId('')});
 },[outbox,busy,sendingId,state.user?.id]);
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
  const db=createBrowserClient(url,key,{isSingleton:false,cookieOptions:{secure:location.protocol==='https:',sameSite:'lax',path:'/'}});let timer:ReturnType<typeof setTimeout>;let cancelled=false,connected=false,joinedBefore=false;
  const refresh=()=>{
   clearTimeout(timer);
   timer=setTimeout(()=>{
    if(cancelled)return;
    if(pending.current){deferredRefresh.current=refresh;return}
    void load(selectedRef.current);
   },80);
  };
  const channel=db.channel('private-chats-'+state.user.id);
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'conversation_messages'},event=>{
   const row=event.new,id=String(row.id);if(seenMessages.current.has(id))return;
   messageRevision.current++;
   seenMessages.current.add(id);if(seenMessages.current.size>1000)seenMessages.current.delete(seenMessages.current.values().next().value!);
   const thread=current.current.selected,room=current.current.rooms.find(r=>r.id===row.conversation_id);
   const person=row.user_id===state.user!.id?state.user:thread&&thread.id===row.conversation_id?thread.members.find(p=>p.id===row.user_id):room?.person;
   if(!room||row.kind!=='text'||thread?.id===row.conversation_id&&!person){refresh();return}
   const message:ChatMessage={id,kind:'text',text:String(row.body),replyTo:row.reply_to||undefined,deleted:!!row.deleted,userId:String(row.user_id),name:person?.name||'',handle:person?.handle||'',avatar:person?.avatar,googleAvatar:person?.googleAvatar,createdAt:String(row.created_at)};
   setData(prev=>mergeChatMessage(prev,String(row.conversation_id),message,state.user!.id,selectedRef.current===row.conversation_id&&nearBottom.current));
   if(row.user_id===state.user!.id)forgetOutgoing('local-'+id);
  });
  channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversation_messages'},event=>{
   const row=event.new;
   messageRevision.current++;
   setData(prev=>prev.selected?.id===row.conversation_id&&prev.selected?{...prev,selected:{...prev.selected,messages:prev.selected.messages.map(m=>m.id===row.id?{...m,text:row.deleted?'':row.body,editedAt:row.edited_at,deleted:row.deleted}:m)}}:prev);
   refresh();
  });
  channel.on('postgres_changes',{event:'INSERT',schema:'public',table:'conversations'},refresh);
  channel.on('postgres_changes',{event:'DELETE',schema:'public',table:'conversations'},event=>{if(current.current.rooms.some(r=>r.id===event.old.id))refresh()});
  channel.on('postgres_changes',{event:'UPDATE',schema:'public',table:'conversations'},event=>{const room=current.current.rooms.find(r=>r.id===event.new.id);if(!room||room.kind==='group'&&room.name!==event.new.name||current.current.selected&&current.current.selected.id===event.new.id&&current.current.selected.createdBy!==event.new.created_by)refresh()});
  channel.on('postgres_changes',{event:'*',schema:'public',table:'conversation_polls'},refresh);
  channel.on('postgres_changes',{event:'*',schema:'public',table:'conversation_events',filter:'user_id=eq.'+state.user.id},refresh);
  void(async()=>{const {data:{session}}=await db.auth.getSession();if(session)await db.realtime.setAuth(session.access_token);if(!cancelled)channel.subscribe(status=>{connected=status==='SUBSCRIBED';if(connected){if(joinedBefore)refresh();joinedBefore=true}})})();
  const interval=setInterval(()=>{if(!connected&&document.visibilityState==='visible'&&!pending.current)void load(selectedRef.current)},15000);window.addEventListener('focus',refresh);
  return()=>{cancelled=true;deferredRefresh.current=null;clearTimeout(timer);clearInterval(interval);window.removeEventListener('focus',refresh);void db.removeChannel(channel)};
 },[state.user?.id,load]);
 const lastMessage=data.selected?.messages.at(-1)?.id;const lastObserved=useRef('');useEffect(()=>{if(lastMessage&&lastObserved.current&&lastMessage!==lastObserved.current&&!nearBottom.current&&data.selected?.messages.at(-1)?.userId!==state.user?.id)setNewMessages(n=>n+1);lastObserved.current=lastMessage||''},[lastMessage,state.user?.id,data.selected]);
 useEffect(()=>{if(messagesRef.current&&nearBottom.current)messagesRef.current.scrollTop=messagesRef.current.scrollHeight},[lastMessage,selected,outbox.length]);
 useEffect(()=>{if(!selected||!lastMessage||!state.user||!atBottom||lastMessage.startsWith('local-'))return;setData(prev=>({...prev,rooms:prev.rooms.map(r=>r.id===selected?{...r,unread:0}:r)}));void chatRequest({type:'read',conversationId:selected}).catch(()=>{})},[selected,lastMessage,state.user?.id,atBottom]);
 const thread=data.selected?.id===selected?data.selected:null,group=thread?.kind==='group',owner=thread?.createdBy===state.user?.id,other=thread?.members.find(p=>p.id!==state.user?.id),roomName=group?thread.name:other?.name||'Chat';
 const flags=useCommunity('inbox',state.user?.id||'',!!state.user);
 const board=useCommunity('board',selected,!!group);
 const [archived,setArchived]=useState(false),[filter,setFilter]=useState(''),[search,setSearch]=useState(false);
 useEffect(()=>{setSearch(false);setFilter('')},[selected]);
 const flag=(id:string)=>flags.data.flags?.[id];
 const rooms=data.rooms.filter(r=>(!groupsOnly||r.kind==='group')&&(flag(r.id)==='archived')===archived)
  .sort((a,b)=>Number(flag(b.id)==='pinned')-Number(flag(a.id)==='pinned'));
 const [replyId,reply]=useState('');
 const composer=useComposer(text,!!thread&&panel!=='members');
 useEffect(()=>reply(''),[selected]);
 const byId=new Map(thread?.messages.filter(m=>!m.deleted).map(m=>[m.id,m]));
 const target=byId.get(replyId);
 const needle=filter.trim().toLowerCase();
 const messages=thread?.messages.filter(m=>!needle||(!m.deleted&&[m.text,m.sharedTake?.text,m.name,m.handle].join(' ').toLowerCase().includes(needle)))||[];
 const pin=board.data.message;
 const removed=thread?.messages.some(m=>m.id===pin&&m.deleted);
 async function copyLink(value:string){try{await navigator.clipboard.writeText(value);toast('Invite link copied.')}catch{setLink(value);toast('Select the link to copy it.')}}
 function back(){setSelected('');setPanel('inbox');setText('');setPollMode(false);setError('');setLink('')}
 if(!state.user)return <GuestPage chats/>;
 return <section className={'chats-page '+(selected?'thread-open':'')}>
  <div className="topline">{(selected||panel!=='inbox')&&<PageBack label={panel==='members'?'Back to conversation':'Back to chats'} onBack={panel==='members'?()=>setPanel('inbox'):back}/>}<h1>{selected?roomName:'Chats'}</h1><div className="chat-top-actions">{selected?<>{thread&&thread.id===selected&&<button className="circle" aria-label={thread.muted?'Unmute conversation':'Mute conversation'} disabled={busy} onClick={()=>void perform('mute',{enabled:!thread.muted})}><Icon name={thread.muted?'silent':'notify'}/></button>}{group&&<button className="circle" aria-label="Group settings" onClick={()=>{setPanel(panel==='members'?'inbox':'members');setName(thread?.name||'')}}><Icon name="more"/></button>}</>:<><button className="circle" aria-label="New message" onClick={()=>{setPanel(panel==='new'?'inbox':'new');setError('')}}><Icon name="chat"/></button><button className="circle" aria-label="Create group" onClick={()=>{setPanel('group');setName('');setMembers([]);setError('')}}><Icon name="group"/></button></>}</div></div>
  {(flags.error||board.error)&&<p role="alert">{flags.error||board.error}</p>}
  {error&&<div className="chat-error"><RetryRow label="Reload chat" message={error} onRetry={()=>void load(selected)}/></div>}
  {inviteToken&&<section className="chat-invite"><Icon name="lock"/><h2>{invite?.name||'Group invitation'}</h2>{invite&&<p className="muted">{invite.memberCount} members</p>}<button className="primary" disabled={busy||!invite} onClick={async()=>{if(await perform('join-group',{token:inviteToken})){clearInvite();setPanel('inbox')}}}>Join group</button><button className="auth-switch" onClick={clearInvite}>Cancel</button></section>}
  {sharedTake&&<div className="chat-share-banner"><div><strong>Send this take</strong><p>{sharedTake.text}</p></div><button className="circle" aria-label="Cancel sharing" onClick={clearSharedTake}><Icon name="cross"/></button></div>}
  {!selected&&panel==='group'&&<form className="chat-editor" onSubmit={async e=>{e.preventDefault();if(await perform('create-group',{name,members})){setPanel('inbox');setName('');setMembers([])}}}><h2>New private group</h2><label htmlFor="group-name">Group name</label><input id="group-name" required maxLength={60} value={name} onChange={e=>setName(e.target.value)}/><p className="muted">Add mutual followers, or invite people with a link afterward.</p><div className="chat-contact-list">{data.mutuals.map(person=><label className="chat-member-choice" key={person.id}><Avatar person={person}/><span>{person.name}<small>@{person.handle}</small></span><input type="checkbox" checked={members.includes(person.id)} onChange={e=>setMembers(prev=>e.target.checked?[...prev,person.id]:prev.filter(id=>id!==person.id))}/></label>)}</div><button className="primary" disabled={busy}>Create private group</button><button type="button" className="auth-switch" onClick={()=>setPanel('inbox')}>Cancel</button></form>}
  {!selected&&panel==='new'&&<section className="chat-editor"><h2>New message</h2><p className="muted">Mutual followers</p><ContactList people={data.mutuals} busy={busy} onClick={id=>void startDirect(id)}/>{!data.mutuals.length&&<p className="chat-empty">Follow each other to start a chat.</p>}<button className="auth-switch" onClick={()=>setPanel('inbox')}>Cancel</button></section>}
  {!selected&&panel==='inbox'&&<><div className="chat-filters"><button aria-pressed={!groupsOnly&&!archived} onClick={()=>{setArchived(false);setGroupsOnly(false)}}>All</button><button aria-pressed={groupsOnly} onClick={()=>{setArchived(false);setGroupsOnly(true)}}>Groups</button><button aria-pressed={archived} onClick={()=>{setGroupsOnly(false);setArchived(true)}}>Archived</button></div><div className="chat-room-list">{rooms.map(room=><div className="room-tools" key={room.id}><button className="chat-room" disabled={busy} aria-label={'Open '+room.name} onClick={()=>void openRoom(room.id)}>{room.kind==='direct'?<Avatar person={room.person||{id:room.id,name:room.name}}/>:<span className="group-avatar"><Icon name="group"/></span>}<span className="chat-room-copy"><strong>{flag(room.id)==='pinned'&&<small>Pinned · </small>}{room.name}</strong><small>{room.preview||(room.kind==='group'?'Private group':'Start the conversation')}</small></span>{room.muted?<span aria-label="Muted"><Icon name="silent"/></span>:room.unread>0&&<span className="chat-unread">{room.unread>99?'99+':room.unread}</span>}</button><select aria-label={'Organize '+room.name} value={flag(room.id)||'clear'} disabled={flags.loading} onChange={e=>void flags.run('flag',{room:room.id,flag:e.target.value})}><option value="clear">Inbox</option><option value="pinned">Pinned</option><option value="archived">Archived</option></select></div>)}</div>{data.inboxCursor&&<button className="secondary load-more" disabled={paging||loading} onClick={()=>void moreRooms()}>Older conversations</button>}{!data.inboxCursor&&!loading&&!rooms.length&&!error&&<EmptyState icon={groupsOnly?'group':'chat'} title={archived?'No archived chats':groupsOnly?'No groups yet':'No conversations yet'}><button className="secondary" onClick={()=>{if(archived)setArchived(false);else if(groupsOnly){setName('');setMembers([]);setPanel('group')}else setPanel('new')}}>{archived?'Back to inbox':groupsOnly?'Start a group':'Choose a person'}</button></EmptyState>}{sharedTake&&data.mutuals.length>0&&<><h2 className="chat-subtitle">Mutual followers</h2><ContactList people={data.mutuals} busy={busy} onClick={id=>void startDirect(id)}/></>}</>}
  {selected&&thread&&panel==='members'&&<section className="group-settings"><p className="chat-private"><Icon name="lock"/>Only members can read this group and its takes.</p>{thread.admin&&<form className="chat-editor" onSubmit={async e=>{e.preventDefault();await perform('rename-group',{name})}}><label htmlFor="rename-group">Group name</label><input id="rename-group" value={name} maxLength={60} required onChange={e=>setName(e.target.value)}/><button className="secondary" disabled={busy}>Save group name</button></form>}{thread.admin&&<BoardEditor key={thread.id+board.data.rules} rules={board.data.rules||''} busy={board.loading} save={rules=>void board.run('rules',{rules})}/>}<h2>Members</h2>{thread.members.map(person=><div className="group-member" key={person.id}><button className="chat-person" onClick={()=>openProfile(person.handle)}><Avatar person={person}/><span><strong>{person.name}</strong><small>{person.id===thread.createdBy?'Creator':person.role==='admin'?'Admin':'Member'}</small></span></button><div className="member-actions">{owner&&person.id!==state.user?.id&&<button disabled={busy} className="secondary" aria-label={(person.role==='admin'?'Remove admin from ':'Make admin ')+person.name} onClick={()=>void perform('set-admin',{userId:person.id,enabled:person.role!=='admin'})}>{person.role==='admin'?'Remove admin':'Make admin'}</button>}{thread.admin&&person.id!==state.user?.id&&person.id!==thread.createdBy&&(owner||person.role!=='admin')&&<button className="danger-link" disabled={busy} aria-label={'Remove '+person.name} onClick={()=>void perform('remove-member',{userId:person.id})}>Remove</button>}</div></div>)}
   {thread.admin&&<><h2>Add people</h2><ContactList people={data.mutuals.filter(p=>!thread.members.some(m=>m.id===p.id))} busy={busy} onClick={id=>void perform('add-member',{userId:id})} label="Add"/><div className="group-invite-tools"><button className="secondary" disabled={busy} onClick={async()=>{const result=await perform('invite-link');if(result?.inviteToken){const value=location.origin+'/#join/'+result.inviteToken;setLink(value);await copyLink(value)}}}>{link?'Replace invite link':'Create invite link'}</button>{link&&<><input readOnly aria-label="Group invite link" value={link} onFocus={e=>e.currentTarget.select()}/><button className="secondary" onClick={()=>void copyLink(link)}>Copy invite link</button><button className="danger-link" disabled={busy} onClick={async()=>{if(await perform('revoke-invite')){setLink('');toast('Invite link revoked.')}}}>Revoke invite link</button><p className="muted">Expires in 7 days. Anyone with the link can join.</p></>}</div></>}
   <div className="group-exit-actions"><button className="danger-link" disabled={busy} onClick={async()=>{if(await perform('leave-group'))back()}}>Leave group</button>{owner&&<button className="danger-link" disabled={busy} onClick={async()=>{if(confirm('Delete this group and all its messages?')&&await perform('delete-group'))back()}}>Delete group</button>}</div>
  </section>}
  {selected&&thread&&panel!=='members'&&<><div className="chat-thread-meta">{group?<span><Icon name="lock"/>{thread.members.length} members · Private</span>:other&&<button className="chat-person" onClick={()=>openProfile(other.handle)}><Avatar person={other} small/><span>@{other.handle}</span></button>}<button className="circle" aria-label="Search messages" aria-pressed={search} onClick={()=>{setSearch(!search);setFilter('')}}><Icon name="search"/></button></div>
   {search&&<input autoFocus className="community-search" type="search" aria-label="Search loaded messages" placeholder="Search loaded messages or senders" onKeyDown={e=>{if(e.key==='Escape'){e.preventDefault();setFilter('');setSearch(false);composer.current?.focus()}}} value={filter} onChange={e=>setFilter(e.target.value)}/>}
   {group&&(board.data.rules||pin&&!removed)&&<details className="board"><summary>{pin&&!removed?'Pinned · '+board.data.text:'Group rules'}</summary>
    {pin&&!removed&&<p>{board.data.text}</p>}{board.data.rules&&<p>Rules · {board.data.rules}</p>}
    {thread.admin&&pin&&<button className="club-link" disabled={board.loading} onClick={()=>void board.run('pin',{message:null})}>Unpin</button>}
   </details>}
   <div className="chat-messages" ref={messagesRef} onScroll={e=>{const el=e.currentTarget;nearBottom.current=el.scrollHeight-el.scrollTop-el.clientHeight<90;setAtBottom(nearBottom.current);if(nearBottom.current)setNewMessages(0)}}>{thread.hasMore&&<button className="secondary chat-older" disabled={older||busy} onClick={()=>void load(selected,thread.nextCursor)}>{older?'Loading…':'Older messages'}</button>}{needle&&!messages.length&&<p className="muted">No matches in loaded messages.</p>}{messages.map((message,index)=><Fragment key={message.id}>{(index===0||new Date(message.createdAt).toDateString()!==new Date(messages[index-1].createdAt).toDateString())&&<p className="chat-day">{chatDay(message.createdAt)}</p>}<Message original={byId.get(message.replyTo||'')} onReply={thread.canSend?()=>{reply(message.id);setPollMode(false);composer.current?.focus({preventScroll:true})}:undefined}
 onEdit={async value=>{const result=await perform('edit-message',{messageId:message.id,text:value});
 if(result){setData(prev=>prev.selected?.id===selected?{...prev,selected:{...prev.selected,messages:prev.selected.messages.map(m=>m.id===message.id?{...m,text:value,editedAt:new Date().toISOString()}:m)}}:prev);if(pin===message.id)void board.run()}return !!result}}
 onPin={group&&thread.admin&&message.kind!=='share'&&!message.deleted&&!board.loading?()=>void board.run('pin',{message:message.id===pin?null:message.id}):undefined} pinned={pin===message.id} key={message.id} message={message} mine={message.userId===state.user?.id} canDelete={message.userId===state.user?.id||!!thread.admin} busy={busy} onDelete={async()=>{if(await perform('delete-message',{messageId:message.id})){setData(prev=>prev.selected?.id===selected?{...prev,selected:{...prev.selected,messages:prev.selected.messages.map(m=>m.id===message.id?{...m,text:'',deleted:true}:m)}}:prev);if(pin===message.id)void board.run()}}} onVote={side=>void perform('vote',{pollId:message.poll?.id,side})} openTake={openTake}/>{message.userId===state.user?.id&&index===thread.messages.length-1&&!message.deleted&&<p className="chat-sent">Sent</p>}</Fragment>)}{outbox.filter(m=>m.conversationId===selected).map(m=><div key={m.id} className="outbox-message"><Message original={byId.get(m.replyTo||'')} message={m} mine canDelete={false} busy onDelete={()=>{}} onVote={()=>{}} openTake={openTake}/><p className="delivery-status" role="status">{m.failed?'Not sent':sendingId===m.id?'Sending…':'Queued'}{m.failed&&<button onClick={()=>setOutbox(prev=>prev.map(x=>x.id===m.id?{...x,failed:false}:x))}>Retry</button>}</p></div>)}{!thread.messages.length&&!outbox.some(m=>m.conversationId===selected)&&<p className="chat-empty">{group?'Start a conversation or post a private take.':'Say something worth replying to.'}</p>}</div>{newMessages>0&&<button className="new-messages-button" onClick={()=>{nearBottom.current=true;setAtBottom(true);setNewMessages(0);if(messagesRef.current)messagesRef.current.scrollTop=messagesRef.current.scrollHeight}}>New messages <Icon name="chevron"/></button>}{sharedTake&&<button className="primary" disabled={busy||!thread.canSend} onClick={()=>void openRoom(selected)}>Send take here</button>}<form className="chat-composer" onSubmit={async e=>{e.preventDefault();if(!text.trim()||pending.current||!state.user)return;if(!pollMode&&outbox.length>=10){toast('Wait for queued messages or retry a failed one.');return}nearBottom.current=true;const content=text.trim(),cid=selected;setText('');writeDraft(draftKey,{text:'',pollMode:false});if(pollMode){if(await perform('poll',{text:content})){setPollMode(false)}else{setText(content);writeDraft(draftKey,{text:content,pollMode:true})}return}const local:ChatMessage&{conversationId:string}={id:'local-'+crypto.randomUUID(),conversationId:cid,replyTo:target?.id,kind:'text',text:content,deleted:false,userId:state.user.id,name:state.user.name,handle:state.user.handle,avatar:state.user.avatar,googleAvatar:state.user.googleAvatar,createdAt:new Date().toISOString()};reply('');setOutbox(prev=>[...prev,local])}}>{group&&<div className="chat-compose-modes"><button type="button" aria-pressed={!pollMode} onClick={()=>{setPollMode(false);writeDraft(draftKey,{text,pollMode:false})}}>Message</button><button type="button" aria-pressed={pollMode} onClick={()=>{reply('');setPollMode(true);writeDraft(draftKey,{text,pollMode:true})}}>Private take</button></div>}{target&&!pollMode&&<div className="reply-bar"><div>Replying to {target.name}<small>{target.text||'Shared take'}</small></div><button type="button" aria-label="Cancel reply" onClick={()=>reply('')}><Icon name="cross"/></button></div>}<div className="chat-compose-row"><textarea ref={composer} aria-label={pollMode?'Private group take':'Message'} placeholder={pollMode?'What’s your take?':'Message…'} value={text} onChange={e=>{setText(e.target.value);writeDraft(draftKey,{text:e.target.value,pollMode})}} maxLength={pollMode?200:1000} disabled={!thread.canSend||busy&&pollMode} required rows={1}
    onKeyDown={event=>{
     if(event.nativeEvent.isComposing)return;
     if(event.key==='Escape'&&target){event.preventDefault();reply('');return}
     if(event.key!=='Enter'||event.shiftKey||event.altKey||pollMode)return;
     if(!event.ctrlKey&&!event.metaKey&&!matchMedia('(pointer: fine)').matches)return;
     event.preventDefault();
     if(!busy&&text.trim())event.currentTarget.form?.requestSubmit();
    }}/><button className="primary" onMouseDown={e=>{if(document.activeElement===composer.current)e.preventDefault()}} aria-label={pollMode?'Post private take':'Send message'} disabled={busy||!thread.canSend||!text.trim()}><Icon name={pollMode?'plus':'send'}/></button></div>{!thread.canSend&&<p className="muted">Follow each other to send messages.</p>}</form></>}
  {loading&&!thread&&<div className="chat-loading" role="status">Loading chats…</div>}
 </section>;
}
function ContactList({people,busy,onClick,label='Message'}:{people:ChatPerson[];busy:boolean;onClick:(id:string)=>void;label?:string}){return <div className="chat-contact-list">{people.map(person=><button className="chat-contact" key={person.id} disabled={busy} aria-label={label+' '+person.name} onClick={()=>onClick(person.id)}><Avatar person={person}/><span><strong>{person.name}</strong><small>@{person.handle}</small></span><Icon name={label==='Add'?'plus':'chat'}/></button>)}</div>}
function Message({original,onReply,onEdit,onPin,pinned,message:m,mine,canDelete,busy,onDelete,onVote,openTake}:{original?:ChatMessage;onReply?:()=>void;onEdit?:(value:string)=>Promise<boolean>;onPin?:()=>void;pinned?:boolean;message:ChatMessage;mine:boolean;canDelete:boolean;busy:boolean;onDelete:()=>void;onVote:(side:'agree'|'disagree')=>void;openTake:(id:string)=>void}){
 const [tools,showTools]=useState(false);
 const [editing,edit]=useState(false),[draft,write]=useState('');
 const swipe=useSwipeReply(mine,!editing&&!m.deleted?onReply:undefined);
 const {toast}=useApp();
 const total=(m.poll?.agree||0)+(m.poll?.disagree||0),pct=total?Math.round((m.poll!.agree/total)*100):0;
 return <article className={'chat-message '+(mine?'mine':'')}>
  <Avatar person={{id:m.userId,name:m.name,handle:m.handle,avatar:m.avatar,googleAvatar:m.googleAvatar}} small/>
  <div className="chat-message-body" {...swipe}>
   {onReply&&!m.deleted&&<span className="swipe-hint" aria-hidden="true"><Icon name="reply"/></span>}
   <div className="chat-message-byline"><strong>{m.name}</strong><time dateTime={m.createdAt}>{new Date(m.createdAt).toLocaleTimeString([],{hour:'numeric',minute:'2-digit',hour12:true})}</time>{m.editedAt&&!m.deleted&&<small>Edited</small>}{onEdit&&!m.deleted&&<button aria-label="Message options" aria-expanded={tools} className="message-more" onClick={()=>showTools(!tools)}><Icon name="more"/></button>}{onPin&&<button className="club-link" onClick={onPin}>{pinned?'Unpin':'Pin'}</button>}{canDelete&&!m.deleted&&<button className="chat-delete" aria-label="Delete message" disabled={busy} onClick={onDelete}><Icon name="trash"/></button>}</div>
   {m.deleted?<p className="muted">Message deleted</p>:<>
    {m.replyTo&&<div className="chat-quote">{original?<><b>{original.name}</b><span>{original.text||'Shared take'}</span></>:'Original unavailable'}</div>}
    {editing&&onEdit?<form className="chat-edit" onSubmit={async e=>{e.preventDefault();if(await onEdit(draft.trim()))edit(false)}}>
     <textarea autoFocus aria-label="Edit text" maxLength={1000} value={draft} onChange={e=>write(e.target.value)}/>
     <button type="button" disabled={busy} onClick={()=>edit(false)}>Cancel</button><button disabled={busy||!draft.trim()}>Save edit</button>
    </form>:m.kind==='poll'?<>
     <span className="private-take-label"><Icon name="lock"/>Group take</span><h2>{m.text}</h2>
     {m.poll&&<><div className="votes">{(['agree','disagree']as const).map(side=><button key={side} className={'vote '+side+(m.poll?.side===side?' selected':'')} aria-pressed={m.poll?.side===side} disabled={busy} onClick={()=>onVote(side)}><span>{side==='agree'?'Agree':'Disagree'}</span><small>{total?(side==='agree'?pct:100-pct):0}%</small></button>)}</div><p className="chat-poll-total">{total} {total===1?'vote':'votes'}</p></>}
    </>:m.text&&<p onDoubleClick={onReply}>{m.text}</p>}
    {m.kind==='share'&&(m.sharedTake?<button className="chat-shared-take" onClick={()=>openTake(m.sharedTake!.id)}><small>{m.sharedTake.name} · {m.sharedTake.category}</small><strong>{m.sharedTake.text}</strong>{m.sharedTake.background&&<img className="chat-shared-photo" src={mediaUrl(m.sharedTake.background)} alt="Shared take photo" loading="lazy"/>}<span>Open debate <Icon name="chevron"/></span></button>:<p className="muted">Take unavailable.</p>)}
    {!editing&&onEdit&&tools&&<div className="message-tools" onClick={()=>showTools(false)}>
     {onReply&&<button onClick={onReply}><Icon name="reply"/>Reply</button>}
     {m.text&&<button onClick={async()=>{try{await navigator.clipboard.writeText(m.text);toast('Copied.')}catch{toast('Select the message to copy it.')}}}>Copy</button>}
     {onReply&&mine&&m.kind==='text'&&Date.now()-Date.parse(m.createdAt)<900000&&<button onClick={()=>{write(m.text);edit(true)}}>Edit</button>}
    </div>}
   </>}
  </div>
 </article>;
}

function mergeChatHistory(previous:ChatState,next:ChatState):ChatState{
 if(!previous.selected||!next.selected||previous.selected.id!==next.selected.id||previous.selected.messages.length<=40)return next;
 const first=next.selected.messages[0];if(!first)return next;
 const older=previous.selected.messages.filter(m=>m.createdAt<first.createdAt||(m.createdAt===first.createdAt&&m.id<first.id));
 return {...next,selected:{...next.selected,messages:[...older,...next.selected.messages],hasMore:previous.selected.hasMore,nextCursor:previous.selected.nextCursor}};
}

function chatDay(value:string){const date=new Date(value),today=new Date();if(date.toDateString()===today.toDateString())return 'Today';const yesterday=new Date(today);yesterday.setDate(today.getDate()-1);return date.toDateString()===yesterday.toDateString()?'Yesterday':date.toLocaleDateString([],{month:'short',day:'numeric',year:date.getFullYear()!==today.getFullYear()?'numeric':undefined})}
