export function readDraft<T>(key:string,fallback:T):T{try{return JSON.parse(sessionStorage.getItem('hottakes:draft:'+key)||'null')??fallback}catch{return fallback}}
export function writeDraft(key:string,value:unknown){try{sessionStorage.setItem('hottakes:draft:'+key,JSON.stringify(value))}catch{}}
export function removeDraft(key:string){try{sessionStorage.removeItem('hottakes:draft:'+key)}catch{}}
export function clearDrafts(){try{Object.keys(sessionStorage).filter(k=>k.startsWith('hottakes:draft:')).forEach(k=>sessionStorage.removeItem(k))}catch{}}
