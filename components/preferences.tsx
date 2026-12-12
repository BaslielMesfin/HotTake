'use client';
import {useEffect,useState} from 'react';
import {useApp} from './app-context';
import {categories,categoryIcons} from '@/lib/model';
import type {Preferences} from '@/lib/types';
import {Icon} from './icons';

export const defaults:Preferences={interests:[],muted:[],quiet:[]};
const topics=categories.slice(1);
const alerts=[['follow','New followers'],['reply','Arguments'],['challenge','Challenges'],['challenge_result','Challenge answers'],['mind_changed','Minds changed'],['featured','Featured takes']];
const toggle=(list:string[],item:string)=>list.includes(item)?list.filter(x=>x!==item):[...list,item];

export function Interests({values,onChange}:{values:string[];onChange:(topics:string[])=>void}){
 return <fieldset className="interests"><legend>Interests · optional</legend>
 <div>{topics.map(t=><button key={t} type="button" className="chip" aria-pressed={values.includes(t)} onClick={()=>onChange(toggle(values,t))}><Icon name={categoryIcons[t]}/>{t}</button>)}</div></fieldset>
}

export function PreferencesPanel(){
 const {state,act,busy,toast}=useApp();
 const [prefs,setPrefs]=useState(state.preferences||defaults);
 const [dirty,setDirty]=useState(false);
 function update(change:Partial<Preferences>){setPrefs(prev=>({...prev,...change}));setDirty(true)}
 async function save(){if(await act({type:'preferences',...prefs})){setDirty(false);toast('Preferences saved.')}}
 return <section className="preferences">
 <h2>Feed & notifications</h2>
 <p>Follow topics to see more in For you. Muted topics stay out of your feeds. You can still search for them.</p>
 {topics.map(topic=><label className="pref-row" key={topic}><Icon name={categoryIcons[topic]}/>{topic}
 <select aria-label={topic+' preference'} disabled={busy} value={prefs.muted.includes(topic)?'Mute':prefs.interests.includes(topic)?'Follow':'Default'} onChange={e=>update({
  interests:[...prefs.interests.filter(t=>t!==topic),...(e.target.value==='Follow'?[topic]:[])],
  muted:[...prefs.muted.filter(t=>t!==topic),...(e.target.value==='Mute'?[topic]:[])]
 })}>{['Default','Follow','Mute'].map(option=><option key={option}>{option}</option>)}</select></label>)}
 <details><summary>Activity alerts</summary>
 {alerts.map(([kind,label])=><label className="pref-row" key={kind}>{label}<input type="checkbox" checked={!prefs.quiet.includes(kind)} disabled={busy} onChange={()=>update({quiet:toggle(prefs.quiet,kind)})}/></label>)}
 </details>
 {dirty&&<button className="primary" disabled={busy} onClick={()=>void save()}>Save preferences</button>}
 <PushControl/>
 </section>
}

async function device(op:string,subscription?:PushSubscription){
 const response=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({op,...subscription?.toJSON()}),signal:AbortSignal.timeout(12000)});
 if(!response.ok)throw Error();
 return response.json();
}
function PushControl(){
 const [enabled,setEnabled]=useState(false),[busy,setBusy]=useState(true),[hint,setHint]=useState('');
 const supported=typeof navigator!=='undefined'&&'serviceWorker'in navigator&&'PushManager'in window&&'Notification'in window;
 useEffect(()=>{
  if(!supported)return;
  let current=true;
  void (async()=>{
   const sw=await navigator.serviceWorker.getRegistration('/push-sw.js');
   const sub=await sw?.pushManager.getSubscription();
   if(sub){const status=await device('status',sub);if(current)setEnabled(status.enabled)}
  })().catch(()=>{if(current)setHint('Could not check this device.')}).finally(()=>{if(current)setBusy(false)});
  return()=>{current=false}
 },[supported]);
 async function change(){
  setBusy(true);setHint('');
  try{
   if(!enabled&&await Notification.requestPermission()!=='granted'){setHint('Allow notifications in browser settings to enable alerts.');return}
   await navigator.serviceWorker.register('/push-sw.js');
   const sw=await navigator.serviceWorker.ready;
   let sub=await sw.pushManager.getSubscription();
   if(enabled){if(sub){await device('disable',sub);await sub.unsubscribe()}setEnabled(false)}
   else{
    if(!sub){const {key}=await device('key');sub=await sw.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key})}
    await device('enable',sub);setEnabled(true);
   }
  }catch{setHint('Could not change notifications. Try again.')}
  finally{setBusy(false)}
 }
 return <div className="push-choice"><div className="pref-row">Push on this device
 {supported&&<button className="secondary" aria-pressed={enabled} disabled={busy} onClick={()=>void change()}>{enabled?'Turn off':'Enable'}</button>}</div>
 <p role="status">{supported?hint||'Private alerts without names or message text.':'Use a supported browser or install to your home screen.'}</p></div>
}
