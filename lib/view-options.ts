import type {FeedTab,PageCursor} from './types';
export interface ViewOptions {scope?:'feed'|'explore'|'saved'|'profile'|'detail';sort?:FeedTab;category?:string;query?:string;handle?:string;postId?:string;profileMode?:'takes'|'reposts';limit?:number;cursor?:PageCursor|null}
export function pageCursor(value:unknown):PageCursor|null{
 if(value==null)return null;if(typeof value!=='object'||Array.isArray(value))throw Error('Invalid page cursor.');
 const c=value as Record<string,unknown>;
 if(typeof c.score!=='number'||!Number.isFinite(c.score)||typeof c.time!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(c.time)||!Number.isFinite(Date.parse(c.time))||typeof c.id!=='string'||c.id.length>100)throw Error('Invalid page cursor.');
 return {score:c.score,time:c.time,id:c.id};
}
export function viewOptions(value:unknown):ViewOptions{
 if(value===undefined||value===null)return {};if(typeof value!=='object'||Array.isArray(value))throw Error('Invalid view.');
 const v=value as Record<string,unknown>,out:ViewOptions={};
 if(v.scope!==undefined){if(!['feed','explore','saved','profile','detail'].includes(String(v.scope)))throw Error('Invalid view.');out.scope=v.scope as ViewOptions['scope']}
 if(v.sort!==undefined){if(!['For you','Following','Trending','Newest'].includes(String(v.sort)))throw Error('Invalid sort.');out.sort=v.sort as FeedTab}
 for(const key of ['category','query','handle','postId']as const)if(v[key]!==undefined){if(typeof v[key]!=='string'||v[key].length>100)throw Error('Search or profile is too long.');out[key]=v[key]as string}
 if(v.profileMode!==undefined){if(v.profileMode!=='takes'&&v.profileMode!=='reposts')throw Error('Invalid profile tab.');out.profileMode=v.profileMode}
 if(v.limit!==undefined){if(!Number.isInteger(v.limit)||Number(v.limit)<1||Number(v.limit)>40)throw Error('Use a page size from 1 to 40.');out.limit=Number(v.limit)}
 if(v.cursor!==undefined)out.cursor=pageCursor(v.cursor);return out;
}
