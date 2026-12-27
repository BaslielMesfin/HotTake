'use client';
import {EmptyState} from './feedback';
import PageBack from './page-back';
import {Directory} from './people-search';
import {useState} from 'react';
import {useApp} from './app-context';
import {Icon} from './icons';
import {Avatar} from './take-card';
import {PreferencesPanel} from './preferences';
import AccountSettings from './account-settings';
import ReportStatus from './report-status';
import ReviewQueue from './review-queue';
export default function SocialPages(){
 const [unreadOnly,setUnreadOnly]=useState(false);
 const{state,page,navigate,openProfile,openTake,act,logout,setModal,goBack,markNotice}=useApp();
 if(page==='people')return <><div className="topline"><PageBack/><h1>People</h1></div><Directory><div className="people-list">{state.users.filter(u=>u.id!==state.user?.id).map(u=><button key={u.id} onClick={()=>openProfile(u.handle)}><Avatar person={u}/><div><strong>{u.name}</strong><p className="muted">@{u.handle}{u.sample?' · Sample':''}</p></div><span>{state.following.includes(u.handle)?'Following':'View'}</span></button>)}</div></Directory></>;
 if(!state.user)return <><PageBack/><div className="empty"><button onClick={()=>setModal({type:'login'})}>Sign in to continue</button></div></>;
 if(page==='settings')return <><div className="topline"><div className="section-back"><button aria-label="Back" onClick={goBack}><Icon name="back"/></button><h1>Your account</h1></div></div><PreferencesPanel key={state.user.id}/><AccountSettings/><ReportStatus/><nav className="policy-links" aria-label="Policies"><a href="/community">Guidelines</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav><h2 className="section-title">Blocked accounts</h2>{state.blocked.map(h=><div key={h} className="activity-row"><strong>@{h}</strong><button onClick={()=>void act({type:'block',handle:h,enabled:false})}>Unblock</button></div>)}{!state.blocked.length&&<p className="muted">No blocked accounts.</p>}</>;
 const notices=unreadOnly?state.notifications.filter(n=>!n.seen):state.notifications;
 if(page==='activity')return <><div className="topline"><PageBack/><h1>Activity</h1>{state.notifications.some(n=>!n.seen)&&<button className="secondary" onClick={()=>void act({type:'read'})}>Mark all read</button>}</div>
 {!!state.notifications.length&&<div className="notice-filters" role="group" aria-label="Filter notifications">
  <button className="chip" aria-pressed={!unreadOnly} onClick={()=>setUnreadOnly(false)}>All</button>
  <button className="chip" aria-pressed={unreadOnly} onClick={()=>setUnreadOnly(true)}>Unread</button>
 </div>}
 {notices.map((n,index)=><section key={n.id}>{(index===0||noticeDay(n.created)!==noticeDay(notices[index-1].created))&&<h2 className="notification-day">{noticeDay(n.created)}</h2>}<div key={n.id} className={'activity-row notification-row '+(n.seen?'':'unread')}><button className="notification-target" disabled={!n.actor&&!n.post_id} onClick={()=>{markNotice(n.id);if(n.kind==='battle'&&n.post_id)setModal({type:'battles',postId:n.post_id});else if(n.kind==='follow'&&n.actor)openProfile(n.actor.handle);else if(n.post_id)openTake(n.post_id);else if(n.actor)openProfile(n.actor.handle)}}>{n.actor?<Avatar person={n.actor}/>:<span className="notice-icon"><Icon name={n.kind==='like'?'heart':n.kind==='featured'?'flame':n.kind==='repost'?'repost':'chat'}/></span>}<span><span className="notification-kind">{noticeKind(n.kind)}</span><strong>{n.actor?.name}</strong><span>{n.kind==='follow'?' started following you.':n.text}</span><time dateTime={new Date(n.created).toISOString()}>{new Date(n.created).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit',...(noticeDay(n.created)==='Today'||noticeDay(n.created)==='Yesterday'?{}:{month:'short',day:'numeric'})})}</time></span></button>{n.kind==='follow'&&n.actor&&<button className="secondary" onClick={()=>void act({type:'follow',handle:n.actor!.handle,enabled:!state.following.includes(n.actor!.handle)})}>{state.following.includes(n.actor.handle)?'Following':'Follow back'}</button>}</div></section>)}{!notices.length&&<EmptyState title="You’re all caught up." icon="notify"/>}</>;
 if(page==='challenges')return <><div className="topline"><PageBack/><h1>Challenges</h1><button className="secondary" onClick={()=>setModal({type:'battles'})}>Debate battles</button></div><p className="muted page-hint">Pick a side on a take, then challenge a friend from its menu.</p>{state.challenges.map(c=>{const p=state.posts.find(p=>p.id===c.post_id),sent=c.sender_id===state.user!.id;return <button key={c.id} className="challenge-card" onClick={()=>openTake(c.post_id)}><span className="muted">{sent?'To '+c.recipient:'From '+c.sender}</span><h2>{p?.text||'Take unavailable'}</h2><p>{c.recipient_side?`Sender: ${c.sender_side} · Recipient: ${c.recipient_side} · ${c.sender_side===c.recipient_side?'Same side':'Opposite sides'}`:sent?'Waiting for their pick':'Pick a side to reveal their choice'}</p></button>})}{!state.challenges.length&&<EmptyState title="No challenges yet" icon="group"><p>Choose “Challenge a friend” in a take’s options.</p><button className="secondary" onClick={()=>navigate('feed')}>Browse takes</button></EmptyState>}</>;
 return <ReviewQueue/>;
}

function noticeDay(time:number){const date=new Date(time),now=new Date();if(date.toDateString()===now.toDateString())return 'Today';const yesterday=new Date(now);yesterday.setDate(now.getDate()-1);if(date.toDateString()===yesterday.toDateString())return 'Yesterday';return now.getTime()-time<7*86400000?'This week':'Earlier'}
function noticeKind(kind:string){return ({battle:'Debate battle',counter:'Countertake',compatibility:'Compare opinions',challenge_result:'Challenge answered',mind_changed:'Mind changed',follow:'New follower',reply:'Argument',like:'Helpful vote',challenge:'Challenge',featured:'Take of the Day',repost:'Repost'} as Record<string,string>)[kind]||'Update'}
