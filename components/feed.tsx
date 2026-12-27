'use client';
import {SearchField,EmptyState} from './feedback';
import PageBack from './page-back';
import {useLabels} from './app-options';
import {useDiscovery} from './discovery';
import {Communities} from './communities';
import {motion} from '@/lib/motion';
import {useEffect} from 'react';
import {useApp} from './app-context';
import {PeopleResults} from './people-search';
import TakeCard,{Avatar} from './take-card';
import {Icon} from './icons';
import {categories,categoryIcons,count} from '@/lib/model';
import LoadMore from './load-more';
import type {FeedTab} from '@/lib/types';
export default function Feed(){const tr=useLabels();const{state,page,loadingMore,setModal,requireAccount,refreshPage,query,setQuery,category,setCategory,tab,setTab,navigate,openTake,openProfile}=useApp();const featured=state.daily;
 const showDaily=!!featured&&page==='feed'&&!query&&category==='All takes'&&tab==='For you';
 const discovery=useDiscovery(state.posts,state.user?.id||'guest',page==='feed'&&!query&&tab==='For you'&&category==='All takes',refreshPage,page==='feed');
 const rows=showDaily?discovery.rows.filter(p=>p.id!==featured.id):discovery.rows;

 useEffect(()=>{
  if(!showDaily)return;
  const ms=Date.parse(featured.endsAt)-Date.now();
  if(ms<0||!Number.isFinite(ms))return;
  const timer=setTimeout(refreshPage,ms+1000);return()=>clearTimeout(timer)
 },[showDaily,featured?.endsAt]);
 if(page==='saved')return <><div className="topline"><PageBack/><h1>Saved takes</h1></div>{state.posts.map(p=><TakeCard key={p.id} take={p}/>)}<LoadMore/>{!state.posts.length&&!loadingMore&&<EmptyState title="No saved takes yet" icon="bookmark"><p>Tap the bookmark on a take to find it here.</p><button className="secondary" onClick={()=>navigate('feed')}>Browse takes</button></EmptyState>}</>;
 if(page==='explore')return <><div className="topline"><h1>Explore</h1></div><SearchField value={query} onChange={setQuery} explore/>{query?<><PeopleResults key={query} query={query}/>{rows.map(p=><TakeCard key={p.id} take={p}/>)}<LoadMore/>{!rows.length&&!loadingMore&&<EmptyState title="No matching takes" icon="search"><button className="secondary" onClick={()=>setQuery('')}>Clear search results</button></EmptyState>}</>:<><Communities/>{state.user&&<button className="secondary topic-settings" onClick={()=>navigate('settings')}><Icon name="settings"/>Manage topics</button>}<h2 className="section-title">Starting conversations</h2>{state.posts.map(p=><TakeCard key={p.id} take={p}/>)}<LoadMore/></>}</>;
 return <><div className="topline feed-heading"><h1><picture className="brand-mark"><source media="(prefers-reduced-motion: reduce)" srcSet="/hot-192.png"/><img src="/concepts/bomb.svg" width="30" height="30" alt=""/></picture>Hot takes</h1>{discovery.button}<button className="circle" aria-label="Explore takes" onClick={()=>navigate('explore')}><Icon name="search"/></button></div>{discovery.notice}{showDaily&&<button className="daily-debate" onClick={()=>openTake(featured.id)}>
 <span className="daily-title"><Icon name="flame"/>{tr("Daily debate")}{featured.sample?' · Sample':''}
 <time dateTime={featured.endsAt}>Until {new Date(featured.endsAt).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}</time></span>
 <strong>{featured.text}</strong>
 <span className="daily-footer">{count(featured.agree+featured.disagree)} votes · {featured.replies} replies <b>{tr(state.user&&/[13579bdf]$/i.test(state.user.id)?'Add your argument':'Join debate')} <Icon name="chevron"/></b></span>
 </button>}<div className="tabs" role="tablist" aria-label="Feed" onKeyDown={event=>{
  const buttons=Array.from(event.currentTarget.querySelectorAll('button'));
  const i=buttons.indexOf(event.target as HTMLButtonElement);
  const index=({ArrowLeft:(i+buttons.length-1)%buttons.length,ArrowRight:(i+1)%buttons.length,Home:0,End:buttons.length-1} as Record<string,number>)[event.key];
  if(index!==undefined){event.preventDefault();buttons[index].focus();buttons[index].click()}
 }}>{(['For you','Following','Trending','Newest']as FeedTab[]).map(t=><button key={t} role="tab" tabIndex={tab===t?0:-1} aria-selected={tab===t} className={tab===t?'active':''} onClick={event=>{
  const button=event.currentTarget;
  const active=button.parentElement?.querySelector('[aria-selected=true]');
  if(active&&active!==button){
   const dx=active.getBoundingClientRect().left-button.getBoundingClientRect().left;
   motion(button.querySelector('.tab-line'),[{translate:dx+'px 0',scale:String(active.clientWidth/button.clientWidth)+' 1'},{translate:'0 0',scale:'1 1'}],{duration:220});
  }
  setTab(t);
 }}>{tr(t)}<span className="tab-line" aria-hidden="true"/></button>)}</div><div className="chips"><button className="chip play-split" onClick={()=>{if(requireAccount())setModal({type:'play'})}}><Icon name="trend"/>{tr("Predict the Split")}</button>{categories.filter(c=>!state.preferences?.muted.includes(c)).map(c=><button key={c} aria-pressed={category===c} className={'chip '+(category===c?'active':'')} onClick={()=>setCategory(c)}><Icon name={c==='All takes'?'grid':categoryIcons[c]}/>{tr(c)}</button>)}</div>{query&&<p className="muted" style={{marginBottom:20}}>Results for “{query}” <button onClick={()=>setQuery('')}>Clear</button></p>}{rows.map(p=><TakeCard key={p.id} take={p}/>)}<LoadMore/>{!rows.length&&!showDaily&&!loadingMore&&(tab==='Following'?<section className="following-empty"><h2>{state.following.length?'No matching takes':'Build your feed'}</h2><p>{state.following.length?'Try another topic or follow someone new.':'Follow a few people to see their latest takes here.'}</p><div className="suggested-people">{state.users.filter(u=>!state.following.includes(u.handle)&&u.id!==state.user?.id).slice(0,3).map(u=><button key={u.id} onClick={()=>openProfile(u.handle)}><Avatar person={u}/><strong>{u.name}</strong><span>View profile</span></button>)}</div></section>:<div className="empty">{state.preferences?.muted.length===categories.length-1?<><p>All topics muted.</p><button className="secondary clear-feed" onClick={()=>navigate('settings')}>Manage topics</button></>:'No takes found.'}{(!!query||category!=='All takes')&&<button className="secondary clear-feed" onClick={()=>{setCategory('All takes');setQuery('')}}>Clear filters</button>}</div>)}</>
}
