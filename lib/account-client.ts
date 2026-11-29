export async function accountRequest<T=Record<string,unknown>>(operation:string,body:Record<string,unknown>={}):Promise<T>{
 const response=await fetch('/api/account/'+operation,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body),cache:'no-store'});
 let data;try{data=await response.json()}catch{throw Error('Account service unavailable. Please try again.')}
 if(!response.ok)throw Error(data.error||'Request failed.');return data as T;
}
export interface AccountDetails {email:string;legacy:boolean;pendingEmail:string}
