'use client';
import {useEffect,useRef,useState} from 'react';
import {useApp} from './app-context';
import {categories,categoryIcons} from '@/lib/model';
import {Icon} from './icons';
import type {Take} from '@/lib/types';

type Entry={id:string;text:string;handle:string;mine:boolean};
type Data={
 topics?:{topic:string;category:string;total:number;joined:boolean}[];
 posts?:Entry[];choices?:Entry[];pin?:Entry;
 flags?:Record<string,string>;rules?:string;message?:string;text?:string;
};
export function useCommunity(op:string,key:string,enabled=true){
 const [data,set]=useState<Data>({}),[loading,wait]=useState(false),[error,fail]=useState('');
 const sequence=useRef(0);
 async function run(action=op,params:Record<string,string|null>={}){
  const id=++sequence.current;
  wait(true);fail('');
  try{
   const res=await fetch('/api/community',{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({op:action,[op==='creator'?'handle':op==='board'?'room':'topic']:key,...params}),signal:AbortSignal.timeout(15000)});
   const value=await res.json();
   if(id!==sequence.current)return;
   if(!res.ok)throw Error(value.error||'Unable to update.');
   set(value);return value as Data;
  }catch(e){if(id===sequence.current)fail((e as Error).message)}
  finally{if(id===sequence.current)wait(false)}
 }
 useEffect(()=>{set({});fail('');if(enabled)void run();return()=>{sequence.current++}},[op,key,enabled]);
 return {data,run,loading,error};
}

export function Communities(){
 const {state,openTake,navigate,setCategory,requireAccount}=useApp();
 const [topic,select]=useState('');
 const {data,run,loading,error}=useCommunity('topics',topic,!!state.user);
 const current=data.topics?.find(t=>t.topic===topic);
 const pinned=data.posts?.find(p=>p.mine);
 return <section className="clubs" aria-label="Public communities">
  <div className="club-line"><h2>Communities</h2><small>Public</small></div>
  <div className="club-grid">{categories.slice(1).filter(c=>!state.preferences?.muted.includes(c)).sort((a,b)=>Number(!!data.topics?.find(t=>t.topic===b)?.joined)-Number(!!data.topics?.find(t=>t.topic===a)?.joined)).map(c=>{
   const item=data.topics?.find(t=>t.topic===c);
   return <button key={c} aria-label={c+' community'} aria-pressed={topic===c} onClick={()=>select(topic===c?'':c)}>
    <Icon name={categoryIcons[c]}/><strong>{c}</strong><small>{item?.joined?'Joined':item?.total?item.total+(item.total===1?' member':' members'):'Explore'}</small>
   </button>
  })}</div>
  {error&&<p role="alert">{error}</p>}
  {topic&&<div className="club-detail" key={topic}>
   <div className="club-line"><h3>{topic}</h3><button className="secondary" disabled={loading} onClick={()=>{if(requireAccount())void run(current?.joined?'leave':'join')}}>{current?.joined?'Leave':'Join'}</button></div>
   <button className="club-link" onClick={()=>{navigate('feed');setCategory(topic)}}>Browse all {topic} takes <Icon name="explore"/></button>
   {current?.joined&&<label>Spotlight one public take
    {!!data.choices?.length?<select disabled={loading} value={pinned?.id||''} onChange={e=>void run('spotlight',{post:e.target.value||null})}>
     <option value="">No spotlight</option>{data.choices.map(p=><option key={p.id} value={p.id}>{p.text}</option>)}
    </select>:<small>Post a public {topic} take to feature it here.</small>}
   </label>}
   {data.posts?.map(p=><button key={p.id} className="club-post" onClick={()=>openTake(p.id)}><small>@{p.handle} · Member spotlight</small>{p.text}</button>)}
  </div>}
 </section>;
}

export function Creator({handle,mine,posts}:{handle:string;mine:boolean;posts:Take[]}){
 const {openTake}=useApp();
 const {data,loading,error,run}=useCommunity('creator',handle);
 const [edit,toggle]=useState(false);
 if(!data.pin&&!data.topics?.length&&!error)return null;
 return <section className="creator-strip">
  <div className="club-line"><small>{data.topics?.map(t=>t.category+' · '+t.total).join('   /   ')}</small>
  {mine&&<button className="club-link" onClick={()=>toggle(!edit)}>{edit?'Done':'Feature a take'}</button>}</div>
  {edit&&<select aria-label="Featured take" disabled={loading} value={data.pin?.id||''} onChange={e=>void run('feature',{post:e.target.value||null})}>
   <option value="">No featured take</option>
   {data.pin&&!posts.some(p=>p.id===data.pin?.id)&&<option value={data.pin.id}>{data.pin.text}</option>}
   {posts.map(p=><option key={p.id} value={p.id}>{p.text}</option>)}
  </select>}
  {data.pin&&<button className="club-post" onClick={()=>openTake(data.pin!.id)}><small>Featured take</small>{data.pin.text}</button>}
  {error&&<p role="alert">{error}</p>}
 </section>
}

export function BoardEditor({rules,save,busy}:{rules:string;save:(text:string)=>void;busy:boolean}){
 const [draft,set]=useState(rules);
 return <form className="chat-editor" onSubmit={e=>{e.preventDefault();save(draft)}}>
  <label htmlFor="board-rules">Group rules</label><textarea id="board-rules" maxLength={400} value={draft} onChange={e=>set(e.target.value)}/>
  <button className="secondary" disabled={busy||draft.trim()===rules}>Save rules</button>
 </form>
}
