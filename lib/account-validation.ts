export function emailAddress(value:unknown){
 const email=String(value||'').trim().toLowerCase();
 if(email.length>254||!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||isLegacyEmail(email))throw Error('Enter a valid email address.');
 return email;
}
export function isLegacyEmail(email:string){return email.toLowerCase().endsWith('@accounts.hottakes.test')}
export function accountPassword(value:unknown){const password=String(value||'');if(password.length<10||password.length>128)throw Error('Use a password with 10–128 characters.');return password}
export function accountCode(value:unknown){const code=String(value||'').trim();if(!/^\d{6}$/.test(code))throw Error('Enter the six-digit code from your email.');return code}
export function signupProfile(body:Record<string,unknown>){
 const handle=String(body.handle||'').trim().toLowerCase(),name=String(body.name||'').trim();
 if(!/^[a-z][a-z0-9_]{2,23}$/.test(handle)||/^(admin|system|sample)/.test(handle))throw Error('Use a 3–24 character username starting with a letter.');
 if(name.length<1||name.length>40)throw Error('Use a display name with 1–40 characters.');
 return {handle,name};
}
