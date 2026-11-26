import type {AppState,Take,Side,FeedTab} from './types';
export const categories=['All takes','Dating','Food','Culture','Tech','Life','Music'];
export const categoryIcons:Record<string,string>={Dating:'heart',Food:'food',Culture:'culture',Tech:'tech',Life:'life',Music:'music'};
export const count=(n:number)=>n>=1000?`${(n/1000).toFixed(1)}k`:String(n);
export function counts(p:Take,votes:AppState['votes']){const a=p.a+Number(votes[p.id]==='agree'),d=p.d+Number(votes[p.id]==='disagree');return {a,d,total:a+d,pct:a+d?Math.round(a/(a+d)*100):0}}
export function bestReply(p:Take,side:Side,likes:string[]){return p.replies.filter(r=>r.side===side).sort((a,b)=>(b.likes+Number(likes.includes(b.id)))-(a.likes+Number(likes.includes(a.id))))[0]}
export function filterTakes(state:AppState,tab:FeedTab,category:string,query:string,followingOnly=true){const rows=state.posts.filter(p=>!state.blocked.includes(p.handle)&&(category==='All takes'||p.category===category)&&`${p.text} ${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()));if(tab==='Following'&&followingOnly)return rows.filter(p=>state.following.includes(p.handle));if(tab==='Newest')return rows;const score=(p:Take)=>{const c=counts(p,state.votes);return c.total*(.5+(c.total?Math.min(c.a,c.d)/c.total:0))+p.replies.length*40+(tab==='For you'&&p.category==='Dating'?1500:0)};return rows.sort((a,b)=>score(b)-score(a))}
