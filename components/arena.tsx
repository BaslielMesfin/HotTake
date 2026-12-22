'use client';
import {useEffect,useRef,useState} from 'react';
import {useApp} from './app-context';
import {Icon} from './icons';
import type {Side} from '@/lib/types';

interface Round {id:string;text:string}
interface Battle {
 id:string;post_id:string;text:string;host:string;guest:string;host_side:Side;accepted:boolean;
 host_votes:number;guest_votes:number;pick?:string;role:'host'|'guest'|'viewer';rounds:Round[]
}
interface Result {
 id?:string;text?:string;topic?:string;sample?:boolean;actual?:number;guess?:number;points?:number;
 score?:number|null;total?:number;mine?:boolean;theirs?:boolean;battles?:Battle[];
 votes:number;agree:number;persuaded:number;arguments:number;flips:number;accuracy?:number;plays:number;
 best?:{post_id:string;text:string;n:number};topics:{category:string;total:number}[];
 history:{post_id:string;text:string;old_side:Side;new_side:Side;changed:string}[]
}
type Params={mode:string;postId?:string;handle?:string};
const labels:Record<string,string>={play:'Predict the Split',wrapped:'HotTakes Wrapped',match:'Compare opinions',counter:'Countertake',battles:'Debate battles'};
const stages=['Opening','Rebuttal','Closing'];
async function request(body:Record<string,unknown>,signal?:AbortSignal):Promise<Result>{
 const res=await fetch('/api/arena',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});
 const data=await res.json();
 if(!res.ok)throw Error(data.error||'Could not load. Try again.');
 return data;
}

export default function Arena({mode,postId,handle}:Params){
 const {state,setModal,openTake,toast,refreshPage}=useApp();
 const [data,setData]=useState<Result>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [guess,setGuess]=useState(50),[result,setResult]=useState<Result>(),[retry,setRetry]=useState(0);
 const [text,setText]=useState(''),[opponent,setOpponent]=useState(''),[side,setSide]=useState<Side>('agree');
 const [drafts,setDrafts]=useState<Record<string,string>>({});
 const skipped=useRef<string[]>([]);
 const locked=useRef(false);
 const post=state.posts.find(p=>p.id===postId);
 useEffect(()=>{
  if(mode==='counter')return;
  const controller=new AbortController();
  setError('');
  request({op:mode,postId,handle,skip:skipped.current},controller.signal).then(value=>{if(!controller.signal.aborted)setData(value)})
   .catch(e=>{if(!controller.signal.aborted)setError(e.message)});
  return()=>controller.abort();
 },[mode,postId,handle,retry]);
 async function submit(op:string,extra:Record<string,unknown>={}){
  if(locked.current)return;
  locked.current=true;setBusy(true);setError('');
  try{
   const value=await request({op,postId,handle,...extra});
   if(op==='predict'){setResult(value);refreshPage()}
   else if(op==='counter'){setModal(null);openTake(value.id!);toast('Countertake posted.')}
   else if(op==='consent')setData(value);
   else{
    if(op==='invite'){setOpponent('');toast('Invitation sent.')}
    if(op==='argue'){setDrafts(prev=>({...prev,[String(extra.id)]:''}));refreshPage()}
    setData(await request({op:'battles',postId}));
   }
  }catch(e){setError((e as Error).message)}
  finally{locked.current=false;setBusy(false)}
 }
 function go(id:string){setModal(null);openTake(id)}
 function next(){setGuess(50);setResult(undefined);setData(undefined);setRetry(n=>n+1)}
 return <div className="arena">
  <div className="modal-header"><h2>{labels[mode]}</h2><button className="circle" aria-label="Close" disabled={busy} onClick={()=>setModal(null)}><Icon name="cross"/></button></div>
  {error&&<p className="form-error" role="alert">{error} {mode!=='counter'&&<button disabled={busy} onClick={()=>setRetry(n=>n+1)}>Refresh</button>}</p>}
  {!data&&!error&&mode!=='counter'&&<span role="status" className="muted">Loading…</span>}
  {mode==='play'&&data&&(data.id?<section className="prediction">
   <span className="eyeline">{data.topic}{data.sample?' · Sample':''}</span>
   <h3>{data.text}</h3>
   {!result?<><p>How many people agreed?</p>
    <div className="predict-split"><div><span>{guess}% Agree</span><span>{100-guess}% Disagree</span></div></div>
    <input style={{background:'linear-gradient(to right,#508bb2 '+guess+'%,#a34b6b '+guess+'%) center / 100% 12px no-repeat'}} type="range" min={0} max={100} step={1} aria-label="Predicted agreement" value={guess} onChange={e=>setGuess(Number(e.target.value))} disabled={busy}/>
    <p>Your vote locks in the guess and reveals the split.</p>
    <div className="votes">{(['agree','disagree'] as const).map(s=><button className={'vote '+s} key={s} disabled={busy} onClick={()=>void submit('predict',{postId:data.id,guess,side:s})}>{s==='agree'?'Agree':'Disagree'}</button>)}</div>
    <button className="arena-link" disabled={busy} onClick={()=>{if(data.id)skipped.current.push(data.id);next()}}>Skip this take</button>
   </>:<>
    <p>Actual split before you voted</p><Split pct={result.actual!}/>
    <div className="prediction-result"><strong>{result.points}/100</strong><span>You guessed {result.guess}% agree.<br/>{result.points===100?'Exact match!':result.points===99?'One percentage point off.':(100-result.points!)+' percentage points off.'}</span></div>
    <button className="primary" onClick={next}>Next prediction</button>
    <button className="secondary" onClick={()=>go(data.id!)}>Open debate</button>
   </>}
   <button className="arena-link" onClick={()=>setModal({type:'wrapped'})}>My prediction stats</button>
  </section>:<><p>No more eligible takes right now.</p>{!!skipped.current.length&&<button className="arena-link" onClick={()=>{skipped.current=[];next()}}>Revisit skipped takes</button>}<button className="secondary" onClick={()=>setModal({type:'wrapped'})}>My Wrapped</button></>)}
  {mode==='wrapped'&&data&&<Wrapped stats={data} go={go}/>}
  {mode==='match'&&data&&<>
   <p>Compare with @{handle} across Food, Music and Tech. Both of you must opt in. Only the overall match and shared vote count appear, starting at five common takes. Changes in the score can hint at an individual vote.</p>
   {data.mine&&data.theirs?data.score!=null?<><div className="match-score">{data.score}%</div><p>Agreement across {data.total} shared takes</p></>:<p>Both opted in. You need more shared votes.</p>:<p>{data.mine?'Waiting for @'+handle+' to opt in.':data.theirs?'@'+handle+' wants to compare.':''}</p>}
   <button className={data.mine?'secondary':'primary'} disabled={busy} onClick={()=>void submit('consent',{enabled:!data.mine})}>{data.mine?'Stop comparing':data.theirs?'Accept comparison':'Invite to compare'}</button>
  </>}
  {mode==='counter'&&post&&<form onSubmit={e=>{e.preventDefault();void submit('counter',{text:text.trim()})}}>
   <blockquote>{post.text}</blockquote>
   <label htmlFor="counter-text">Your countertake</label><textarea id="counter-text" maxLength={200} required value={text} onChange={e=>setText(e.target.value)}/>
   <p>Public in {post.category} · Linked to the original</p>
   <button className="primary" disabled={busy||!text.trim()}>Post countertake</button>
  </form>}
  {mode==='battles'&&data&&<>
   {post&&<details open={!data.battles?.length}><summary>Start a battle</summary>
    <blockquote>{post.text}</blockquote>
    <p>Invite a mutual follower. Accepted battles and arguments are public. Take turns for three rounds, then let the audience judge.</p>
    <form onSubmit={e=>{e.preventDefault();void submit('invite',{handle:opponent.trim().replace(/^@/,''),side})}}>
     <input aria-label="Opponent username" placeholder="@username" autoCapitalize="none" value={opponent} required onChange={e=>setOpponent(e.target.value)} list="opponents"/>
     <datalist id="opponents">{state.users.filter(u=>u.mutual).map(u=><option key={u.id} value={u.handle}/>)}</datalist>
     <select aria-label="Your battle side" value={side} onChange={e=>setSide(e.target.value as Side)}><option value="agree">I defend Agree</option><option value="disagree">I defend Disagree</option></select>
     <button disabled={busy||!opponent.trim()} className="primary">Send invitation</button>
    </form>
   </details>}
   {!post&&!data.battles?.length&&<p>Open a take and choose Debate battles to invite a mutual follower.</p>}
   <button className="arena-link" disabled={busy} onClick={()=>setRetry(n=>n+1)}>Refresh battles</button>
   {data.battles?.map(b=>{
    const n=b.rounds.length,turn=n%2?'guest':'host',mine=b.role!=='viewer';
    return <section className="battle" key={b.id}>
     {!post&&<button className="take-title" onClick={()=>go(b.post_id)}>{b.text}</button>}
     <div className="match-up"><b className={b.host_side}>{b.host} · {b.host_side}</b><b className={b.host_side==='agree'?'disagree':'agree'}>{b.guest} · {b.host_side==='agree'?'disagree':'agree'}</b></div>
     {!b.accepted?<>{b.role==='guest'?<><p>Accept to debate publicly. Each argument will also be a public reply.</p><button disabled={busy} className="primary" onClick={()=>void submit('accept',{id:b.id})}>Accept battle</button></>:<p>Waiting for {b.guest}</p>}</>:<>
      {b.rounds.map((r,i)=><div key={r.id}>{i%2===0&&<h4>{stages[i/2]}</h4>}<p><strong>{i%2?b.guest:b.host}</strong> · {r.text}</p></div>)}
      {n<6?turn===b.role?<form onSubmit={e=>{e.preventDefault();void submit('argue',{id:b.id,turn:n,text:drafts[b.id]})}}>
       <textarea required maxLength={500} placeholder={stages[Math.floor(n/2)]+' argument'} aria-label="Battle argument" value={drafts[b.id]||''} onChange={e=>setDrafts({...drafts,[b.id]:e.target.value})}/>
       <button className="primary" disabled={busy||!drafts[b.id]?.trim()}>Post public argument</button>
      </form>:<p>Waiting for {b[turn]} · {stages[Math.floor(n/2)]}</p>:<>
       <p>{mine?'Audience votes':'Who argued better, regardless of your side?'}</p>
       <div className="judges">{(['host','guest'] as const).map(role=><button key={role} className="secondary" aria-pressed={b.pick===role} disabled={mine||busy} onClick={()=>void submit('judge',{id:b.id,winner:role})}>{b[role]} · {role==='host'?b.host_votes:b.guest_votes}</button>)}</div>
      </>}
     </>}
     {mine&&n<6&&<button disabled={busy} className="arena-link" onClick={()=>void submit('withdraw',{id:b.id})}>{b.accepted?'End battle · replies stay public':b.role==='guest'?'Decline':'Cancel invitation'}</button>}
    </section>
   })}
  </>}
 </div>
}

function Split({pct}:{pct:number}){
 return <div className="predict-split"><div><span>{pct}% Agree</span><span>{100-pct}% Disagree</span></div>
 <div className="predict-track"><i style={{width:pct+'%'}}/></div></div>
}

function Wrapped({stats:s,go}:{stats:Result;go:(id:string)=>void}){
 const {toast}=useApp();
 const tiles=[['Votes',s.votes],['Arguments',s.arguments],['Minds changed',s.persuaded],['Side switches',s.flips],['Predictions',s.plays],['Average score',s.plays?s.accuracy+'/100':'—']];
 function save(){
  const canvas=document.createElement('canvas');canvas.width=1080;canvas.height=1350;
  const ctx=canvas.getContext('2d')!;
  const g=ctx.createLinearGradient(0,0,1080,1350);g.addColorStop(0,'#541f35');g.addColorStop(.55,'#18171e');g.addColorStop(1,'#12344b');
  ctx.fillStyle=g;ctx.fillRect(0,0,1080,1350);
  ctx.fillStyle='#ffb9c8';ctx.font='600 44px "IBM Plex Sans",sans-serif';ctx.fillText('HOT TAKES   /   ALL TIME',80,140);
  ctx.font='700 106px "IBM Plex Sans",sans-serif';ctx.fillStyle='white';ctx.fillText('My Wrapped',76,295);
  tiles.forEach(([label,n],i)=>{
   const x=80+480*(i%2),y=520+Math.floor(i/2)*240;
   ctx.fillStyle='white';ctx.font='600 86px "IBM Plex Sans",sans-serif';ctx.fillText(String(n),x,y,420);
   ctx.fillStyle='#e1d9e2';ctx.font='400 36px "IBM Plex Sans",sans-serif';ctx.fillText(String(label),x,y+62);
  });
  ctx.fillText(location.host,80,1240,900);
  canvas.toBlob(blob=>{
   if(!blob){toast('Could not save recap.');return}
   const link=document.createElement('a');link.href=URL.createObjectURL(blob);link.download='my-hottakes-wrapped.png';link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
  });
 }
 return <>
  <div className="wrapped"><span className="eyeline">My highlights · All time</span>
   <div className="stat-grid">{tiles.map(([label,n])=><div key={label}><strong>{n}</strong><small>{label}</small></div>)}</div>
  </div>
  <button className="secondary" onClick={save}>Save highlights image</button>
  <p>Only the six totals above appear in the image.</p>
  {s.votes>0&&<><h3>Your votes</h3><Split pct={Math.round(100*s.agree/s.votes)}/>
  {s.topics.map(t=><div className="topic-meter" key={t.category}><span>{t.category}</span><meter min={0} max={s.votes} value={t.total}/><b>{t.total}</b></div>)}</>}
  <h3>How persuasion works</h3>
  <p>When someone taps “This changed my mind” on your argument and switches sides, you earn credit once per person per debate.</p>
  {s.best&&<button className="counter-parent" onClick={()=>go(s.best!.post_id)}><span>Most persuasive · {s.best.n} credited</span>{s.best.text}</button>}
  <h3>Opinion timeline</h3>
  <p>Recent switches on public takes. Earlier history includes credited switches only.</p>
  {s.history.map((entry,i)=><button key={i} className="counter-parent" onClick={()=>go(entry.post_id)}><span>{new Date(entry.changed).toLocaleDateString()} · {entry.old_side} → {entry.new_side}</span>{entry.text}</button>)}
  {!s.history.length&&<p>No recorded switches yet.</p>}
 </>
}
