import type {Take} from './types';
type Signal={id:string;topic:string;at:number;kind:'read'|'vote'|'save'|'reply'|'hide'};
const day=86400000;
const key=(user:string)=>'hottakes:discover:'+user;
export function historyFor(user:string,now=Date.now()):Signal[]{
 try{
  const items=JSON.parse(localStorage.getItem(key(user))||'[]') as Signal[];
  return items.filter(x=>x&&typeof x.id==='string'&&typeof x.topic==='string'&&['read','vote','save','reply','hide'].includes(x.kind)&&Number.isFinite(x.at)&&x.at<=now&&now-x.at<day*(x.kind==='read'?3:14)).slice(-240);
 }catch{return []}
}
export function signal(user:string,p:Take,kind:Signal['kind'],enabled=true){
 try{
  const rows=historyFor(user).filter(x=>x.id!==p.id||x.kind!==kind);
  if(enabled)rows.push({id:p.id,topic:p.category,kind,at:Date.now()});
  localStorage.setItem(key(user),JSON.stringify(rows.slice(-240)));
 }catch{}
}
export function rankPage(posts:Take[],rows:Signal[],now=Date.now()){
 const topics=new Map<string,number>(),seen=new Map<string,number>();
 const hidden=new Set(rows.filter(x=>x.kind==='hide').map(x=>x.id));
 for(const x of rows){
  const age=Math.max(0,(now-x.at)/day);
  if(hidden.has(x.id)&&x.kind!=='hide')continue;
  const weight={read:0,vote:1,save:3,reply:4,hide:-5}[x.kind];
  topics.set(x.topic,(topics.get(x.topic)||0)+weight*Math.exp(-age/4));
  if(x.kind!=='hide')seen.set(x.id,Math.max(seen.get(x.id)||0,Math.exp(-age)));
 }
 // Keep the server's base rank. Boost related takes without promoting the exact
 // post just saved or answered. A fresh interaction fades over the next day.
 const pool=posts.filter(p=>!hidden.has(p.id)).map((p,i)=>{
  const affinity=Math.max(-6,Math.min(6,topics.get(p.category)||0));
  const recent=seen.get(p.id)||0;
  return {p,score:-i+affinity*(1-recent)-24*recent};
 });
 const result:Take[]=[];
 while(pool.length){
  const last=result.at(-1);
  const score=({p,score}:typeof pool[number])=>score-(p.handle===last?.handle?6:0)-(p.category===last?.category?3:0);
  let best=0;
  for(let j=1;j<Math.min(40,pool.length);j++)if(score(pool[j])>score(pool[best]))best=j;
  result.push(pool.splice(best,1)[0].p);
 }
 return result;
}
