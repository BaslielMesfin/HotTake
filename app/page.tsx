import HotTakes from '@/components/hot-takes';

// Start the same private, uncached request while the client bundle downloads.
// Only static view settings enter the HTML. The response stays in this document.
const url='/api/state?view='+encodeURIComponent(JSON.stringify({scope:'feed',sort:'For you',category:'All takes',query:''}));
const bootstrap=`(()=>{if(location.hash)return;const url=${JSON.stringify(url)};window.hotTakesFirst={url,response:fetch(url,{cache:"no-store",signal:AbortSignal.timeout(15000)}).catch(()=>null)}})()`;
export default function Home(){
 return <><script dangerouslySetInnerHTML={{__html:bootstrap}}/><HotTakes/></>
}
