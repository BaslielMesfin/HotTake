'use client';
import {useEffect,useMemo,useRef,useState} from 'react';
import type {Take} from '@/lib/types';
import {historyFor,rankPage,signal} from '@/lib/discovery';
import {Icon} from './icons';

// Retain order through navigation, never the take contents.
let session:{user:string;ids:string[];time:number}|undefined;
export function useDiscovery(posts:Take[],user:string,active:boolean,refresh:()=>void,home:boolean){
 const [revision,update]=useState(0),[undo,setUndo]=useState<Take>(),[busy,setBusy]=useState(false);
 const pending=useRef(false);
 const rows=useMemo(()=>{
  if(!active)return posts;
  const history=historyFor(user);
  const hidden=new Set(history.filter(x=>x.kind==='hide').map(x=>x.id));
  const result=posts.filter(p=>!hidden.has(p.id));
  if(session?.user===user&&Date.now()-session.time<1800000){
   const order=new Map(session.ids.map((id,i)=>[id,i]));
   const known=result.filter(p=>order.has(p.id)).sort((a,b)=>order.get(a.id)!-order.get(b.id)!);
   const fresh=result.filter(p=>!order.has(p.id));
   if(known.length){
    const first=posts.findIndex(p=>order.has(p.id));
    const arriving=fresh.filter(p=>posts.indexOf(p)<first);
    return [...arriving,...known,...rankPage(fresh.filter(p=>!arriving.includes(p)),history)];
   }
  }
  return rankPage(result,history);
 },[active,user,posts,revision]);
 useEffect(()=>{
  if(!active||!rows.length)return;
  session={user,ids:rows.map(p=>p.id),time:Date.now()};
  const timers=new Map<Element,ReturnType<typeof setTimeout>>();
  const observer=new IntersectionObserver(entries=>{
   for(const entry of entries){
    const el=entry.target;
    clearTimeout(timers.get(el));
    if(entry.intersectionRatio<.52)continue;
    timers.set(el,setTimeout(()=>{
     if(document.visibilityState!=='visible'||document.querySelector('[role="dialog"]'))return;
     const p=rows.find(t=>t.id===el.getAttribute('data-take-id'));
     if(p){signal(user,p,'read');observer.unobserve(el)}
    },1600));
   }
  },{threshold:[.52],rootMargin:'0px 0px -60px 0px'});
  document.querySelectorAll('main [data-take-id]').forEach(el=>observer.observe(el));
  return()=>{observer.disconnect();timers.forEach(t=>clearTimeout(t))}
 },[rows,user,active]);
 async function reload(){
  if(pending.current)return;
  pending.current=true;setBusy(true);
  try{await refresh();if(active)session=undefined;update(n=>n+1)}
  finally{pending.current=false;setBusy(false)}
 }
 useEffect(()=>{
  if(!home)return;
  const hide=(e:Event)=>{
   const take=rows.find(p=>p.id===(e as CustomEvent).detail);
   if(active&&take){signal(user,take,'hide');setUndo(take);update(n=>n+1)}
  };
  const run=()=>void reload();
  window.addEventListener('ht:hide',hide);window.addEventListener('ht:refresh',run);
  return()=>{window.removeEventListener('ht:hide',hide);window.removeEventListener('ht:refresh',run)}
 },[home,active,user,rows,refresh]);
 useEffect(()=>{if(undo){const t=setTimeout(()=>setUndo(undefined),6000);return()=>clearTimeout(t)}},[undo]);
 useEffect(()=>{setUndo(undefined)},[user,active]);
 return {rows,button:<button type="button" aria-label="Refresh feed" disabled={busy} className="circle refresh-feed" onClick={reload}><Icon name="refresh"/></button>,
 notice:active&&undo&&<div className="hide-undo" role="status">Hidden from For you<button onClick={()=>{signal(user,undo,'hide',false);setUndo(undefined);update(n=>n+1)}}>Undo</button></div>};
}
