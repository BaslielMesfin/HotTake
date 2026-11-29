'use client';
import {useApp} from './app-context';
import {Avatar} from './take-card';
import AccountSettings from './account-settings';
import PolicyConsent from './policy-consent';
import ReportStatus from './report-status';
import ReviewQueue from './review-queue';
export default function SocialPages(){const{state,page,openProfile,openTake,act,logout,setModal}=useApp();
 if(page==='people')return <><div className="topline"><h1>People</h1></div><div className="people-list">{state.users.filter(u=>u.id!==state.user?.id).map(u=><button key={u.id} onClick={()=>openProfile(u.handle)}><Avatar person={u}/><div><strong>{u.name}</strong><p className="muted">@{u.handle}{u.sample?' · Sample':''}</p></div><span>{state.following.includes(u.handle)?'Following':'View'}</span></button>)}</div></>;
 if(!state.user)return <div className="empty"><button onClick={()=>setModal({type:'login'})}>Sign in to continue</button></div>;
 if(page==='settings')return <><div className="topline"><h1>Your account</h1></div><PolicyConsent/><AccountSettings/><ReportStatus/><nav className="policy-links" aria-label="Policies"><a href="/community">Guidelines</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav><h2 className="section-title">Blocked accounts</h2>{state.blocked.map(h=><div key={h} className="activity-row"><strong>@{h}</strong><button onClick={()=>void act({type:'block',handle:h,enabled:false})}>Unblock</button></div>)}{!state.blocked.length&&<p className="muted">No blocked accounts.</p>}</>;
 if(page==='activity')return <><div className="topline"><h1>Activity</h1><button className="secondary" onClick={()=>void act({type:'read'})}>Mark read</button></div>{state.notifications.map(n=><button key={n.id} className={'activity-row '+(n.seen?'':'unread')} onClick={()=>n.post_id&&openTake(n.post_id)}><span>{n.text}</span><small>{new Date(n.created).toLocaleDateString()}</small></button>)}{!state.notifications.length&&<div className="empty">You’re all caught up.</div>}</>;
 if(page==='challenges')return <><div className="topline"><h1>Challenges</h1></div><p className="muted page-hint">Pick a side on a take, then challenge a friend from its menu.</p>{state.challenges.map(c=>{const p=state.posts.find(p=>p.id===c.post_id),sent=c.sender_id===state.user!.id;return <button key={c.id} className="challenge-card" onClick={()=>openTake(c.post_id)}><span className="muted">{sent?'To '+c.recipient:'From '+c.sender}</span><h2>{p?.text||'Take unavailable'}</h2><p>{c.recipient_side?`Sender: ${c.sender_side} · Recipient: ${c.recipient_side} · ${c.sender_side===c.recipient_side?'Same side':'Opposite sides'}`:sent?'Waiting for their pick':'Pick a side to reveal their choice'}</p></button>})}{!state.challenges.length&&<div className="empty">No challenges yet.</div>}</>;
 return <ReviewQueue/>;
}
