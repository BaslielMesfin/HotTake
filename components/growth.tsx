'use client';
import {useState} from 'react';
import {Icon} from './icons';

type Day={day:string;joined:number;takes:number;replies:number;contributors:number};
type Summary={daily:Day[];contributors:number;previous:number;started:string;topics:{category:string;total:number}[];
 experiment:{variant:string;eligible:number;activated:number;returned:number}[]};
const labels={contributors:'Contributors',joined:'Signups',takes:'Takes',replies:'Replies'};
type Metric=keyof typeof labels;

export default function Growth(){
 const [data,set]=useState<Summary>(),[error,fail]=useState(''),[busy,wait]=useState(false);
 const [metric,choose]=useState<Metric>('contributors'),[selected,select]=useState(13);
 async function load(){
  if(busy)return;
  wait(true);fail('');
  try{
   const response=await fetch('/api/growth',{cache:'no-store',signal:AbortSignal.timeout(15000)});
   if(!response.ok)throw Error('Could not load metrics.');
   set(await response.json());
  }catch{set(undefined);fail('Metrics unavailable. Try again.')}finally{wait(false)}
 }
 const recent=data?.daily.slice(-7)||[],day=data?.daily[selected];
 const max=Math.max(1,...(data?.daily.map(d=>d[metric])||[]));
 return <details className="growth" onToggle={e=>{if(e.currentTarget.open&&!data)void load()}}>
  <summary><Icon name="trend"/>Growth dashboard</summary>
  <div className="growth-line"><strong>Last 7 days · UTC</strong><button className="club-link" disabled={busy} onClick={load}>{busy?'Updating…':'Refresh'}</button></div>
  {error&&<p role="alert">{error}</p>}
  {data&&day&&<>
   <div className="growth-metrics">{(Object.keys(labels) as Metric[]).map(key=>{
    const sum=(rows:Day[])=>rows.reduce((total,row)=>total+row[key],0);
    const current=key==='contributors'?data.contributors:sum(recent);
    const delta=current-(key==='contributors'?data.previous:sum(data.daily.slice(0,7)));
    return <button key={key} aria-pressed={key===metric} onClick={()=>choose(key)}><small>{labels[key]}</small><strong>{current}</strong><small>{delta>0?'+':''}{delta} vs prior week</small></button>
   })}</div>
   <div className="growth-line"><b>{labels[metric]} · 14 days</b><output>{day.day} · {day[metric]}</output></div>
   <div className="growth-chart">{data.daily.map((d,i)=><button key={d.day} aria-label={d.day+' · '+d[metric]+' '+labels[metric]} aria-pressed={selected===i} onClick={()=>select(i)}>
    <span style={{height:Math.max(2,d[metric]/max*94)+'%'}}/></button>)}</div>
   <p>Contributors published a visible public take or reply. Today is partial. Sample accounts are excluded.</p>
   {!!data.topics.length&&<><h3>Public takes and replies</h3>{data.topics.map(t=><div className="growth-line" key={t.category}><span>{t.category}</span><b>{t.total}</b></div>)}</>}
   <h3>Daily debate experiment</h3>
   <p>New accounts since {data.started.slice(0,10)} with eight full days of history. Return rate counts first-day contributors who wrote again in the following seven days.</p>
   {!data.experiment.length&&<p>Waiting for eligible accounts.</p>}
   {data.experiment.map(e=><div key={e.variant} className="growth-arm"><b>{e.variant==='join'?'Join debate':'Add your argument'}</b>
    <p>{e.eligible} eligible · {e.activated} contributed on day one · {e.returned} returned{e.activated?' ('+Math.round(e.returned/e.activated*100)+'%)':''}</p></div>)}
   <small>Assignment is by account, regardless of whether the button was seen.</small>
  </>}
 </details>
}
