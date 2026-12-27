'use client';
import {signal} from '@/lib/discovery';
import {useLabels} from './app-options';
import {useCallback,useEffect,useLayoutEffect,useRef,useState,useMemo} from 'react';
import dynamic from 'next/dynamic';
import {emptyState,type AppState,type Action,type Page,type FeedTab,type Side,type Reply,type Take} from '@/lib/types';
import {AppContext,type ModalState} from './app-context';
import {Icon} from './icons';
import GlassNav,{navItems} from './glass-nav';
import {Avatar,TakeDetail} from './take-card';
import Feed from './feed';
import LoadingShell from './loading-shell';
import {counts,count} from '@/lib/model';
import {motion,pop} from '@/lib/motion';
import type {ViewOptions} from '@/lib/view-options';
import {clearDrafts} from '@/lib/drafts';
import {authMessages} from '@/lib/auth-redirect';
const ScreenLoading=()=> <span className="content-updating" role="status" aria-label="Loading content"><Icon name="refresh"/></span>;
const Profile=dynamic(()=>import('./profile'),{loading:ScreenLoading});
const Chats=dynamic(()=>import('./chats'),{loading:ScreenLoading});
const SocialPages=dynamic(()=>import('./social-pages'),{loading:ScreenLoading});
const AppModal=dynamic(()=>import('./modals'),{loading:ScreenLoading});
declare global { interface Window {hotTakesFirst?:{url:string;response:Promise<Response|null>}} }
async function request(op:string,body?:Record<string,unknown>,view?:ViewOptions,signal?:AbortSignal):Promise<AppState>{const suffix=!body&&view?'?view='+encodeURIComponent(JSON.stringify(view)):'';const url='/api/'+op+suffix;
 const early=window.hotTakesFirst;delete window.hotTakesFirst;
 const response=(early?.url===url?await early.response:null)??await fetch(url,{method:body?'POST':'GET',headers:body?{'Content-Type':'application/json'}:undefined,body:body?JSON.stringify(body):undefined,cache:'no-store',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(15000)]):AbortSignal.timeout(15000)});let data;try{data=await response.json()}catch{throw new Error('Server unavailable. Please refresh.')}if(!response.ok)throw new Error((data.error||'Request failed.')+(data.reference?' Reference: '+data.reference:''));return data}
export default function HotTakes({initialTake}:{initialTake?:string}){
 const tr=useLabels();
 const[state,setState]=useState<AppState>(emptyState),[page,setPage]=useState<Page>(initialTake?'detail':'feed'),[tab,setTab]=useState<FeedTab>('For you'),[category,setCategory]=useState('All takes'),[query,setQuery]=useState(''),[searchQuery,setSearchQuery]=useState(''),[camp,setCamp]=useState<Side>('agree'),[profile,setProfile]=useState('me'),[selected,setSelected]=useState(initialTake||''),[modal,setModal]=useState<ModalState|null>(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[profileMode,setProfileMode]=useState<'takes'|'reposts'>('takes'),[fetching,setFetching]=useState(false),[loadingMore,setLoadingMore]=useState(false),[feedError,setFeedError]=useState(''),[offline,setOffline]=useState(false),[actionError,setActionError]=useState(''),[chatTarget,setChatTarget]=useState(''),[sharedTake,setSharedTake]=useState<Take|null>(null),[inviteToken,setInviteToken]=useState('');
 useEffect(()=>{const timer=setTimeout(()=>setSearchQuery(query),300);return()=>clearTimeout(timer)},[query]);
 const view=useMemo<ViewOptions>(()=>({scope:page==='detail'?'detail':page==='profile'?'profile':page==='saved'?'saved':page==='explore'?'explore':'feed',sort:page==='feed'?tab:page==='explore'?'Trending':'Newest',category:page==='feed'?category:'All takes',query:page==='feed'||page==='explore'?searchQuery:'',postId:page==='detail'?selected:undefined,handle:page==='profile'?(profile==='me'?state.user?.handle||'':profile):undefined,profileMode:page==='profile'?profileMode:undefined}),[page,tab,category,searchQuery,selected,profile,state.user?.handle,profileMode]);
 const viewKey=JSON.stringify(view),viewRef=useRef(view),requestGeneration=useRef(0),stateRef=useRef(state),morePending=useRef(false),renderedViewKey=useRef(''),pageAbort=useRef<AbortController|null>(null);viewRef.current=view;stateRef.current=state;const activePage=useRef(page);activePage.current=page;
 const trail=useRef(new Map<number,{page:Page;tab:FeedTab;category:string;query:string;profile:string;profileMode:'takes'|'reposts';selected:string;y:number;snapshot:AppState;key:string;parent:number|null}>()),restoring=useRef<number|null>(null),restorePages=useRef(1);
 useEffect(()=>{
  if(!loaded||!state.posts.length||performance.getEntriesByName('first-take').length)return;
  const frame=requestAnimationFrame(()=>{const ms=Math.round(performance.now());
   performance.measure('first-take',{start:0,end:ms});
   if(process.env.NEXT_PUBLIC_ERROR_REPORTING==='true'&&ms<120000&&Math.random()<0.1){
    void fetch('/api/diagnostics',{method:'POST',credentials:'omit',headers:{'Content-Type':'application/json'},
     body:JSON.stringify({kind:'first-take',ms,mobile:matchMedia('(max-width: 760px)').matches})}).catch(()=>{});
   }});
  return()=>cancelAnimationFrame(frame);
 },[loaded,state.posts.length]);
 // Store only opaque entry IDs in browser history. Keep at most 20 views in memory.
 const entry=useRef(0),sequence=useRef(0),parent=useRef<number|null>(null);
 const saveView=()=>{
  trail.current.set(entry.current,{page,tab,category,query,profile,profileMode,selected,y:window.scrollY,snapshot:stateRef.current,key:renderedViewKey.current,parent:parent.current});
  if(trail.current.size>20)trail.current.delete(trail.current.keys().next().value!);
 };
 const remember=(url='/')=>{
  saveView();parent.current=entry.current;entry.current=++sequence.current;
  history.pushState({ht:entry.current},'',url);
 };
 const root=useRef<HTMLDivElement>(null),pending=useRef(false),toastTimer=useRef<ReturnType<typeof setTimeout>|null>(null),interaction=useRef({modal:false,busy:false});interaction.current={modal:!!modal,busy};
 const toast=useCallback((s:string)=>{setMessage(s);if(toastTimer.current)clearTimeout(toastTimer.current);toastTimer.current=setTimeout(()=>setMessage(''),3000)},[]);
 const fetchPage=useCallback(async(showLoading=false)=>{const generation=++requestGeneration.current;const currentView=viewRef.current;pageAbort.current?.abort();const controller=new AbortController();pageAbort.current=controller;
  // Background updates retain every loaded page; explicit navigation starts at page one.
  const pages=showLoading?restorePages.current:Math.max(1,Math.ceil(stateRef.current.posts.length/20));restorePages.current=1;
  if(showLoading)setFetching(true);setFeedError('');try{let next=await request('state',undefined,currentView,controller.signal);for(let i=1;i<pages&&next.pageInfo?.hasMore&&next.pageInfo.nextCursor;i++){if(generation!==requestGeneration.current)return false;const extra=await request('state',undefined,{...currentView,cursor:next.pageInfo.nextCursor},controller.signal);next={...extra,posts:[...next.posts,...extra.posts.filter(p=>!next.posts.some(old=>old.id===p.id))],votes:{...next.votes,...extra.votes},likes:[...new Set([...next.likes,...extra.likes])]}}if(generation===requestGeneration.current){setFreshFeed('');
   renderedViewKey.current=JSON.stringify(currentView);setState(next);setLoaded(true);setError('');return true}return false}catch(e){if(!controller.signal.aborted&&generation===requestGeneration.current){const message=(e as Error).message;if(stateRef.current.posts.length||stateRef.current.user)setFeedError(message);else setError(message)}return false}finally{if(pageAbort.current===controller)pageAbort.current=null;if(generation===requestGeneration.current)setFetching(false)}},[]);
 const [freshFeed,setFreshFeed]=useState('');
 const [routeReady,setRouteReady]=useState(false);

 useEffect(()=>{setFreshFeed('')},[viewKey,state.user?.id]);
 const refresh=useCallback(async()=>{if(['chats','settings'].includes(activePage.current)||pageAbort.current||morePending.current||interaction.current.modal||interaction.current.busy||document.activeElement?.matches('input,textarea,select'))return;await fetchPage(false)},[fetchPage]);
 useEffect(()=>{if(!routeReady)return;if(loaded&&['chats','settings'].includes(page)){pageAbort.current?.abort();pageAbort.current=null;setFetching(false);return}const timer=setTimeout(()=>void fetchPage(true),0);return()=>{clearTimeout(timer);pageAbort.current?.abort();pageAbort.current=null;requestGeneration.current++}},[routeReady,page,viewKey,fetchPage]);
 useEffect(()=>{const update=()=>setOffline(!navigator.onLine);update();window.addEventListener('online',update);window.addEventListener('offline',update);return()=>{window.removeEventListener('online',update);window.removeEventListener('offline',update)}},[]);
 const loadMore=async()=>{const current=stateRef.current;if(pageAbort.current||query!==searchQuery||renderedViewKey.current!==viewKey||morePending.current||!current.pageInfo?.hasMore||!current.pageInfo.nextCursor)return;morePending.current=true;setLoadingMore(true);const generation=++requestGeneration.current;try{const next=await request('state',undefined,{...viewRef.current,cursor:current.pageInfo.nextCursor});if(generation===requestGeneration.current)setState(prev=>({...next,posts:[...prev.posts,...next.posts.filter(p=>!prev.posts.some(old=>old.id===p.id))],votes:{...prev.votes,...next.votes},likes:[...new Set([...prev.likes,...next.likes])]}))}catch(e){toast((e as Error).message)}finally{morePending.current=false;setLoadingMore(false)}};
 const appendReplies=(id:string,replies:Reply[],liked:string[])=>setState(prev=>({...prev,likes:[...new Set([...prev.likes,...liked])],posts:prev.posts.map(p=>p.id===id?{...p,replies:[...p.replies,...replies.filter(r=>!p.replies.some(old=>old.id===r.id))]}:p)}));
 useEffect(()=>{const url=new URL(location.href),authError=url.searchParams.get('auth_error');if(authError){toast(authMessages[authError]||authMessages.google_failed);setModal({type:'login',error:authMessages[authError]||authMessages.google_failed});url.searchParams.delete('auth_error');history.replaceState(null,'',url.pathname+url.search+url.hash)}const hash=()=>{if(location.hash==='#explore')setPage('explore');else if(location.hash==='#chats')setPage('chats');else if(location.hash==='#activity')setPage('activity');else if(location.hash.startsWith('#take/')){try{setSelected(decodeURIComponent(location.hash.slice(6)));setPage('detail')}catch{setSelected('');setPage('detail')}}else if(/^#join\/[a-f0-9]{64}$/.test(location.hash)){setInviteToken(location.hash.slice(6));setPage('chats')}else if(!initialTake)setPage('feed')};
  hash();setRouteReady(true);history.replaceState({ht:entry.current},'',location.href);
  const changed=()=>{if(history.state?.ht==null)hash()};
  const old=history.scrollRestoration;history.scrollRestoration='manual';
  window.addEventListener('hashchange',changed);return()=>{history.scrollRestoration=old;window.removeEventListener('hashchange',changed);if(toastTimer.current)clearTimeout(toastTimer.current)}},[initialTake]);
 useEffect(()=>{if(!loaded)return;const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;if(!url||!key)return;
  let dispose:(()=>void)|undefined,retry:ReturnType<typeof setTimeout>;
  let timer:ReturnType<typeof setTimeout>,cancelled=false,connectedBefore=false;const update=(event?:{table:string;eventType:string;new:Record<string,unknown>})=>{
  clearTimeout(timer);
  const view=viewRef.current;
  if(activePage.current==='feed'&&window.scrollY>180&&event?.table==='posts'&&event.eventType==='INSERT'&&
    !view.query&&view.sort!=='Following'&&(view.category==='All takes'||view.category===event.new.category)){
   setFreshFeed(JSON.stringify(view));return;
  }
  timer=setTimeout(()=>void refresh(),160)
 };
 // The initial feed does not need the realtime client to render.
 async function connect(){
  try{
   const {createBrowserClient}=await import('@supabase/ssr');
   if(cancelled)return;
   const db=createBrowserClient(url!,key!,{isSingleton:false,cookieOptions:{secure:location.protocol==='https:',sameSite:'lax',path:'/'}});
   const {data:{session}}=await db.auth.getSession();
   if(cancelled)return;
   if(session)await db.realtime.setAuth(session.access_token);
   if(cancelled)return;
   const channel=db.channel('hottakes-'+(state.user?.id||'guest'));
   dispose=()=>{void db.removeChannel(channel)};
   for(const table of ['posts','replies','notifications','challenges','profiles','reposts']){
    channel.on('postgres_changes',{event:'*',schema:'public',table},update);
   }
   channel.subscribe(status=>{
    if(!cancelled&&status==='SUBSCRIBED'){if(connectedBefore)update();connectedBefore=true}
   });
  }catch{
   dispose?.();dispose=undefined;
   if(!cancelled)retry=setTimeout(connect,15000);
  }
 }
 void connect();
 const focus=()=>void refresh();
 window.addEventListener('focus',focus);
 return()=>{cancelled=true;clearTimeout(timer);clearTimeout(retry);dispose?.();window.removeEventListener('focus',focus)}
 },[loaded,state.user?.id,refresh]);
 const previousModal=useRef(modal);useEffect(()=>{if(previousModal.current&&!modal&&loaded)void refresh();previousModal.current=modal},[modal,loaded,refresh]);
 const requireAccount=()=>{if(state.user)return true;setModal({type:'login'});return false};
 const navigate=(p:Page)=>{if(p===page){if(page==='feed'){if(window.scrollY>50)window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});else window.dispatchEvent(new Event('ht:refresh'))}return}remember();setPage(p);setSelected('');setProfile('me');setProfileMode('takes');setCategory('All takes');setQuery('');window.scrollTo(0,0)};
 const home=()=>{
  parent.current=null;entry.current=++sequence.current;
  history.replaceState({ht:entry.current},'','/');
  setPage('feed');setSelected('');setProfile('me');setProfileMode('takes');setCategory('All takes');setQuery('');setSearchQuery('');setInviteToken('');window.scrollTo(0,0);
 };
 const goBack=()=>{
  if(parent.current!==null&&trail.current.has(parent.current))history.back();
  else home();
 };
 useLayoutEffect(()=>{
  const restore=(event:PopStateEvent)=>{
   const id=event.state?.ht;
   if(typeof id!=='number')return;
   const previous=trail.current.get(id);
   if(!previous){home();return}
   saveView();trail.current.delete(id);parent.current=previous.parent;entry.current=id;
   setModal(null);
   pageAbort.current?.abort();requestGeneration.current++;setFetching(false);
   setPage(previous.page);setTab(previous.tab);setCategory(previous.category);setQuery(previous.query);setSearchQuery(previous.query);setProfile(previous.profile);setProfileMode(previous.profileMode);setSelected(previous.selected);
   setState(prev=>({...prev,posts:previous.snapshot.posts,pageInfo:previous.snapshot.pageInfo,profileStats:previous.snapshot.profileStats}));
   renderedViewKey.current=previous.key;restoring.current=previous.y;restorePages.current=Math.max(1,Math.ceil(previous.snapshot.posts.length/20));
  };
  window.addEventListener('popstate',restore);
  return()=>window.removeEventListener('popstate',restore);
 });
 useEffect(()=>{if(restoring.current===null)return;const y=restoring.current;const frame=requestAnimationFrame(()=>window.scrollTo(0,y));if(!fetching)restoring.current=null;return()=>cancelAnimationFrame(frame)},[page,state.posts.length,fetching]);
 const markNotice=(id:string)=>{setState(prev=>({...prev,notifications:prev.notifications.map(n=>n.id===id?{...n,seen:true}:n)}));void request('action',{type:'read-notification',targetId:id,view:viewRef.current}).then(()=>setState(prev=>({...prev,notifications:prev.notifications.map(n=>n.id===id?{...n,seen:true}:n)}))).catch(()=>toast('Could not update the notification.'))};
 const clearInvite=()=>{setInviteToken('');history.replaceState({ht:entry.current},'','/')};
 const openChats=(userId?:string)=>{navigate('chats');if(userId)setChatTarget(userId);if(!state.user)setModal({type:'login'})};
 const sendTakeToChat=(take:Take)=>{setSharedTake(take);setModal(null);openChats()};
 const openTake=(id:string,side?:Side)=>{remember('/#take/'+encodeURIComponent(id));if(side)setCamp(side);setSelected(id);setPage('detail');window.scrollTo(0,0)};
 const openProfile=(handle:string)=>{remember();setProfile(handle);setProfileMode('takes');setPage('profile');setSelected('');window.scrollTo(0,0)};
 const voting=useRef(new Set<string>());
 const act=async(body:Action)=>{
  if(!requireAccount())return false;
  // Votes on different takes can settle independently, even after navigation.
  if(body.type==='vote'&&body.postId&&!body.replyId){
   const id=body.postId,viewer=state.user?.id;
   if(voting.current.has(id))return false;
   voting.current.add(id);
   try{
    const next=await request('action',{...body,view:{scope:'detail',postId:id}});
    const post=next.posts.find(p=>p.id===id),side=next.votes[id];
    if(!post||!side||next.user?.id!==viewer)throw Error('Could not confirm your vote. Try again.');
    if(viewer)signal(viewer,post,'vote');
    setState(prev=>prev.user?.id!==viewer?prev:{...prev,votes:{...prev.votes,[id]:side},
     posts:prev.posts.map(p=>p.id===id?{...p,a:post.a,d:post.d,flips:post.flips}:p)});
    return true;
   }catch(e){toast((e as Error).message);return false}
   finally{voting.current.delete(id)}
  }
  if(pending.current)return false;pending.current=true;setBusy(true);setActionError('');try{const next=await request('action',{...body,view:viewRef.current});if(body.postId){let changed=next.posts.find(p=>p.id===body.postId);if(!changed&&body.type!=='delete'&&!(body.type==='save'&&!body.enabled)){const detail=await request('state',undefined,{scope:'detail',postId:body.postId});changed=detail.posts[0]}if(changed&&next.user&&(body.type==='save'||body.type==='reply'))signal(next.user.id,changed,body.type,body.enabled!==false);setState(prev=>({...next,pageInfo:prev.pageInfo,posts:prev.posts.flatMap(p=>p.id===body.postId?changed?[changed]:[]:[p])}))}else setState(next);return true}catch(e){setActionError((e as Error).message);toast((e as Error).message);return false}finally{pending.current=false;setBusy(false)}};
 const authenticate=async(mode:'login',body:Record<string,string>)=>{await request(mode,body);setState(await request('state',undefined,viewRef.current));setModal(null);toast('Signed in.')};
 const finishAuthentication=async()=>{setState(await request('state',undefined,viewRef.current));setModal(null)};
 const logout=async()=>{try{
  if('serviceWorker' in navigator)await navigator.serviceWorker.getRegistration('/push-sw.js').then(sw=>sw?.pushManager.getSubscription()).then(async sub=>{
   if(!sub)return;
   await Promise.allSettled([sub.unsubscribe(),fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op:'disable',endpoint:sub.endpoint}),signal:AbortSignal.timeout(2000)})]);
  }).catch(()=>{});
  setState(await request('logout',{}));clearDrafts();trail.current.clear();home()}catch(e){toast((e as Error).message)}};
 const create=()=>{if(requireAccount())setModal({type:'create'})};
 useEffect(()=>{setActionError('')},[modal?.type]);
 useEffect(()=>{if(loaded&&state.user?.onboardingRequired&&!modal)setModal({type:'welcome'})},[loaded,state.user?.onboardingRequired,modal]);
 if(error)return <main className="connection-error"><a href="/">Back to HotTakes</a><h1>Couldn’t load HotTakes</h1><p role="alert">{offline?'You’re offline. Check your connection and try again.':error}</p><button className="primary" disabled={fetching} onClick={()=>void fetchPage(true)}>{fetching?'Retrying…':'Try again'}</button></main>;
 if(!loaded)return <LoadingShell/>;
 const suggestions=state.users.filter(u=>u.id!==state.user?.id&&!state.following.includes(u.handle)&&!state.blocked.includes(u.handle))
  .sort((a,b)=>Number(a.sample)-Number(b.sample)||(state.followerCounts[b.handle]||0)-(state.followerCounts[a.handle]||0)).slice(0,3);
 const closeDebates=state.posts.map(post=>({post,...counts(post,state.votes)})).filter(p=>p.total>=10&&p.post.id!==selected&&Math.abs(50-p.pct)<=15)
  .sort((a,b)=>Number(a.post.sample)-Number(b.post.sample)||Math.abs(50-a.pct)-Math.abs(50-b.pct)||b.total-a.total).slice(0,3);
 const detail=state.posts.find(p=>p.id===selected);
 return <AppContext.Provider value={{goBack,markNotice,chatTarget,clearChatTarget:()=>setChatTarget(''),sharedTake,clearSharedTake:()=>setSharedTake(null),inviteToken,clearInvite,openChats,sendTakeToChat,state,page,tab,category,query,camp,profile,modal,busy,actionError,profileMode,setProfileMode,loadingMore:loadingMore||query!==searchQuery||(fetching&&renderedViewKey.current!==viewKey),loadMore,refreshPage:()=>fetchPage(true),appendReplies,finishAuthentication,setTab,setCategory,setQuery,setCamp,setModal,navigate,openTake,openProfile,act,authenticate,logout,requireAccount,toast}}><div ref={root} onKeyUp={e=>{if(e.key==='Enter'||e.key===' '){const b=(e.target as Element).closest('button');if(b&&!b.disabled)pop(b)}}} onPointerDown={e=>{const b=(e.target as Element).closest('button');if(b&&!b.disabled)motion(b,[{transform:'scale(1)'},{transform:'scale(.96)'}],{duration:110})}} onPointerUp={e=>{const b=(e.target as Element).closest('button');if(b&&!b.disabled)pop(b)}}>{offline&&<div className="offline-notice" role="status">You’re offline. Reconnect to save changes.</div>}{busy&&<div className="busy-line" role="status" aria-label="Saving changes"/>}<div className={'layout '+(page==='profile'?'profile-layout':'')}><aside className="sidebar"><a href="/" className="brand" onClick={e=>{e.preventDefault();navigate('feed')}}><picture className="brand-mark"><source media="(prefers-reduced-motion: reduce)" srcSet="/hot-192.png"/><img src="/concepts/bomb.svg" width="36" height="36" alt=""/></picture>{page==='feed'?<h1>Hot takes</h1>:<span>Hot takes</span>}</a><nav className="nav">{navItems.map(([id,i,label])=><button key={id} aria-current={page===id?'page':undefined} className={page===id?'active':''} onClick={()=>navigate(id)}><Icon name={i}/>{tr(label)}</button>)}</nav><button className="primary" onClick={create}><Icon name="plus"/>{tr("Post a take")}</button><button className="me" onClick={()=>navigate('profile')}><Avatar person={state.user||{id:'guest',name:'Guest'}}/><div><strong>{state.user?.name||'Guest'}</strong><p className="muted">{state.user?'@'+state.user.handle:'Sign in'}</p></div></button></aside><main><div className="account-bar"><button aria-label="People" onClick={()=>navigate('people')}><Icon name="user"/><span>People</span></button><button aria-label="Challenges" onClick={()=>navigate('challenges')}><Icon name="chat"/><span>Challenges</span></button><button aria-label={'Activity'+(state.notifications.some(n=>!n.seen)?', unread':'')} onClick={()=>navigate('activity')}><Icon name="heart"/>{state.notifications.some(n=>!n.seen)&&<span className="count-badge">{Math.min(99,state.notifications.filter(n=>!n.seen).length)}</span>}<span>Activity</span></button>{state.user?.role==='admin'&&<button onClick={()=>navigate('moderation')}>Review</button>}<button onClick={()=>state.user?navigate('settings'):setModal({type:'login'})}>{state.user?.handle||'Sign in'}</button></div>{page==='feed'&&freshFeed===viewKey&&<button className="new-takes" disabled={fetching} onClick={()=>{window.scrollTo(0,0);window.dispatchEvent(new Event('ht:refresh'))}}><Icon name="refresh"/>New takes</button>}{feedError&&<div className="retry-row" role="alert"><p>{feedError}</p><button className="secondary" onClick={()=>void fetchPage(true)}>Try again</button></div>}{fetching&&page!=='chats'&&<span className="content-updating" role="status" aria-label="Updating content"><Icon name="refresh"/></span>}{page==='detail'?detail?<TakeDetail key={detail.id} take={detail}/>:fetching||renderedViewKey.current!==viewKey?null:<div className="empty">Take unavailable.<button className="secondary clear-feed" onClick={goBack}>Go back</button></div>:page==='chats'?<Chats key={state.user?.id||'guest'}/>:page==='profile'?<Profile/>:['activity','challenges','moderation','people','settings'].includes(page)?<SocialPages/>:<Feed/>}</main><aside className="rail">{page!=='explore'&&<label className="search"><Icon name="search"/><input aria-label="Search takes" placeholder="Search takes" maxLength={100} value={query} onChange={e=>{if(page!=='feed')remember();setPage('feed');setSelected('');setCategory('All takes');setQuery(e.target.value)}}/></label>}
 {closeDebates.length>0&&<section className="rail-panel">
  <div className="rail-title"><h3>Close debates</h3><Icon name="trend"/></div>
  {closeDebates.map(({post,pct,total})=><button key={post.id} className="rail-debate" onClick={()=>openTake(post.id)}>
   <strong>{post.text}</strong><span><b>{pct}%</b> / <b>{100-pct}%</b> <small>{count(total)} votes{post.sample?' · Sample':''}</small></span>
  </button>)}
 </section>}
 {suggestions.length>0&&<section className="rail-panel"><div className="rail-title"><h3>People to discover</h3></div>{suggestions.map(p=><button key={p.id} className="trend" onClick={()=>openProfile(p.handle)}><Avatar person={p}/><div><strong>{p.name}</strong><p>@{p.handle}{p.sample?' · Sample':''}</p></div><span><Icon name="chevron"/></span></button>)}</section>}
 <nav className="policy-links" aria-label="Policies"><a href="/community">Guidelines</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></nav></aside></div><GlassNav page={page} navigate={navigate} create={create}/>{modal&&<AppModal/>}<div id="toast" className={message?'show':''} role="status">{message}</div></div></AppContext.Provider>;
}
