export function safeReturnTo(value:string|null|undefined){
 if(!value||!value.startsWith('/')||value.startsWith('//')||/[\\\u0000-\u001f]/.test(value))return '/';
 try{const url=new URL(value,'https://hottakes.test');return url.origin==='https://hottakes.test'?url.pathname+url.search+url.hash:'/'}catch{return '/'}
}
export const authMessages:Record<string,string>={google_unavailable:'Google sign-in is not available yet. Please use your email or username and password.',google_failed:'Google sign-in could not be completed. Please try again.',google_cancelled:'Google sign-in was cancelled. You can try again.',account_suspended:'This account is suspended.'};
