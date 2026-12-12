'use client';
import {useEffect,useState} from 'react';
import {Avatar} from './take-card';
import {useApp} from './app-context';
import type {User} from '@/lib/types';

export function Directory({children}:{children:React.ReactNode}){
 const [value,setValue]=useState('');
 return <><label className="search"><input placeholder="Search people" aria-label="Search people" maxLength={100} value={value} onChange={e=>setValue(e.target.value)}/></label>
 {value.trim()?<PeopleResults key={value.trim()} query={value.trim()} standalone/>:children}</>
}
export function PeopleResults({query,standalone=false}:{query:string;standalone?:boolean}){
 const {openProfile}=useApp();
 const [people,setPeople]=useState<User[]>([]),[after,setAfter]=useState(''),[more,setMore]=useState(false);
 const [busy,setBusy]=useState(true),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  const controller=new AbortController();
  const timer=setTimeout(async()=>{
   setBusy(true);setFailed(false);
   try{
    const params=new URLSearchParams({q:query});if(after)params.set('after',after);
    const response=await fetch('/api/people?'+params,{cache:'no-store',signal:AbortSignal.any([controller.signal,AbortSignal.timeout(10000)])});
    if(!response.ok)throw Error();
    const data=await response.json();
    if(!controller.signal.aborted){setPeople(prev=>after?[...prev,...data.people]:data.people);setMore(data.hasMore)}
   }catch{if(!controller.signal.aborted)setFailed(true)}
   finally{if(!controller.signal.aborted)setBusy(false)}
  },after||retry?0:300);
  return()=>{clearTimeout(timer);controller.abort()};
 },[query,after,retry]);
 if(!query.trim().replace(/^@/,''))return null;
 return <section aria-label="People results" aria-busy={busy}>
 {people.map(u=><button className="search-person" key={u.id} onClick={()=>openProfile(u.handle)}><Avatar person={u}/><span><strong>{u.name}</strong><small>@{u.handle}{u.sample?' · Sample':''}</small></span></button>)}
 {failed?<button className="secondary" onClick={()=>setRetry(n=>n+1)}>Retry people search</button>:more?<button className="secondary load-more" disabled={busy} onClick={()=>setAfter(people[people.length-1].id)}>More people</button>:standalone&&!busy&&!people.length?<p className="muted">No people found.</p>:null}
 </section>
}
