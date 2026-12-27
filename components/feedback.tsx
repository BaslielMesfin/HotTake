'use client';
import {useRef,type ReactNode} from 'react';
import {Icon} from './icons';
import {useApp} from './app-context';

export function SearchField({value,onChange,explore=false,people=false}:{value:string;onChange:(value:string)=>void;explore?:boolean;people?:boolean}){
 const input=useRef<HTMLInputElement>(null);
 function clear(){
  onChange('');
  input.current?.focus({preventScroll:true});
 }
 return <div className={explore?'search mobile-search':'search'}>
  <Icon name="search"/>
  <input ref={input} aria-label={people?'Search people':explore?'Search all takes':'Search takes'}
   placeholder={people?'Search people':explore?'Search takes or people':'Search takes'} maxLength={100}
   value={value} onChange={e=>onChange(e.target.value)} enterKeyHint="search"
   onKeyDown={e=>{if(e.key==='Escape'&&value&&!e.nativeEvent.isComposing){e.preventDefault();clear()}}}/>
  {value&&<button type="button" className="clear-search" onMouseDown={e=>e.preventDefault()} onClick={clear} aria-label="Clear search"><Icon name="cross"/></button>}
 </div>
}

export function EmptyState({icon,title,children}:{icon:string;title:string;children?:ReactNode}){
 return <section className="empty-state">
  <span className="state-icon"><Icon name={icon}/></span>
  <h2>{title}</h2>{children}
 </section>
}

export function GuestPage({chats=false}:{chats?:boolean}){
 const {setModal}=useApp();
 return <section className={chats?'chat-guest':'guest-profile'}>
  <div className="topline"><h1>{chats?'Chats':'Your profile'}</h1></div>
  <EmptyState icon={chats?'chat':'user'} title={chats?'Start a conversation':'Join the debate'}>
   <p>{chats?'Sign in to message mutual followers and join private groups.':'Sign in to post, vote and save your favorite takes.'}</p>
   <button className="primary" onClick={()=>setModal({type:'login'})}>Sign in</button>
   <button className="secondary" onClick={()=>setModal({type:'signup'})}>Create account</button>
  </EmptyState>
  {!chats&&<nav className="policy-links" aria-label="Policies"><a href="/community">Community guidelines</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav>}
 </section>
}

export function RetryRow({message,onRetry,label="Try again"}:{message:string;onRetry:()=>void;label?:string}){
 return <div className="inline-retry" role="alert"><Icon name="refresh"/><p>{message}</p>
  <button className="secondary" onClick={onRetry}>{label}</button>
 </div>
}
