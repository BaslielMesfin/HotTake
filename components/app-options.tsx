'use client';
import {createContext,useContext,useEffect,useState,type ReactNode} from 'react';
type InstallEvent=Event&{prompt:()=>Promise<void>};
const am:Record<string,string>={
 Home:'ዋና ገጽ',Chats:'ውይይቶች',Explore:'ይፈልጉ',Profile:'መገለጫ',Agree:'እስማማለሁ',Disagree:'አልስማማም',
 'For you':'ለእርስዎ',Following:'የሚከተሏቸው',Trending:'ተወዳጅ',Newest:'አዳዲስ',
 'All takes':'ሁሉም',Dating:'ፍቅር',Food:'ምግብ',Culture:'ባህል',Tech:'ቴክኖሎጂ',Life:'ሕይወት',Music:'ሙዚቃ',
 'Daily debate':'የዕለቱ ክርክር','Join debate':'ይሳተፉ','Add your argument':'ሐሳብዎን ያክሉ','Post a take':'ሐሳብ ያጋሩ',
 'Predict the Split':'ውጤቱን ይገምቱ',Activity:'እንቅስቃሴ',People:'ሰዎች',Account:'መለያ',Challenges:'ፈተናዎች','Saved takes':'የተቀመጡ ሐሳቦች'
};
const options=createContext({lang:'en',change:(_lang:string)=>{},install:null as InstallEvent|null,standalone:false});
export function useLabels(){
 const {lang}=useContext(options);
 return (label:string)=>lang==='am'?am[label]||label:label;
}
export function AppOptions({children}:{children:ReactNode}){
 const [lang,set]=useState('en'),[install,capture]=useState<InstallEvent|null>(null),[standalone,installed]=useState(false);
 function change(value:string){
  set(value);try{localStorage.setItem('hottakes:language',value)}catch{}
 }
 useEffect(()=>{
  try{if(localStorage.getItem('hottakes:language')==='am')set('am')}catch{}
  const ready=(e:Event)=>{e.preventDefault();capture(e as InstallEvent)};
  const done=()=>{capture(null);installed(true)};
  installed(matchMedia('(display-mode: standalone)').matches||!!(navigator as Navigator&{standalone?:boolean}).standalone);
  window.addEventListener('beforeinstallprompt',ready);
  window.addEventListener('appinstalled',done);
  const register=()=>{if(process.env.NODE_ENV==='production'&&'serviceWorker'in navigator&&window.isSecureContext)
    void navigator.serviceWorker.register('/push-sw.js',{updateViaCache:'none'}).catch(()=>{})};
  if(document.readyState==='complete')register();else window.addEventListener('load',register);
  return()=>{window.removeEventListener('load',register);window.removeEventListener('beforeinstallprompt',ready);window.removeEventListener('appinstalled',done)};
 },[]);
 return <options.Provider value={{lang,change,install,standalone}}>{children}</options.Provider>
}
export function DeviceSettings(){
 const {lang,change,install,standalone}=useContext(options);
 const [guide,show]=useState(false),[used,mark]=useState<InstallEvent|null>(null);
 return <section className="device-options">
  <label className="growth-line">Core controls<select aria-label="Language for core controls" value={lang} onChange={e=>change(e.target.value)}>
   <option value="en">English</option><option value="am">አማርኛ · Beta</option>
  </select></label>
  {!standalone&&<button className="club-link" onClick={async()=>{
   if(!install||install===used){show(!guide);return}
   mark(install);try{await install.prompt()}catch{show(true)}
  }}>Install HotTakes</button>}
  {guide&&!standalone&&<p>On iPhone, open Safari and choose Share → Add to Home Screen. On Android, open the browser menu and choose Install app or Add to Home screen.</p>}
 </section>
}
