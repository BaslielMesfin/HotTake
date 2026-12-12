'use client';
import {useEffect,useState} from 'react';
import {useApp} from './app-context';
import {Icon} from './icons';
import {Interests} from './preferences';
import GoogleSignIn from './google-sign-in';
import {POLICY_VERSION} from '@/lib/policies';
import {accountRequest,type AccountDetails} from '@/lib/account-client';

export default function AccountForm(){
 const {modal,setModal,authenticate,logout,state,toast,finishAuthentication}=useApp();
 const [interests,setInterests]=useState<string[]>([]);
 const [email,setEmail]=useState(modal?.email||''),[error,setError]=useState(modal?.error||''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[details,setDetails]=useState<AccountDetails|null>(null);
 const type=modal!.type,signup=type==='signup',login=type==='login',deleting=type==='delete-account',verifying=type==='verify-email';
 useEffect(()=>{if(!deleting)return;let active=true;accountRequest<AccountDetails>('details').then(d=>{if(active)setDetails(d)}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[deleting]);
 const titles:Record<string,string>={signup:'Join HotTakes',login:'Welcome back',recover:'Reset password',reset:'Choose a new password','verify-email':'Verify recovery email','delete-account':'Delete account'};
 async function sendCode(){setBusy(true);setError('');try{const result=await accountRequest<{message:string}>(deleting?'delete-code':'recover',{email});setNotice(result.message)}catch(e){setError((e as Error).message)}finally{setBusy(false)}}
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();setBusy(true);setError('');setNotice('');const body=Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string,string>;
  try{
   if((signup||type==='reset')&&body.password!==body.passwordConfirm)throw Error('The passwords do not match.');
   if(login){await authenticate('login',body);return}
   const op=deleting?'delete':type;
   await accountRequest(op,signup?{...body,acceptPolicies:body.acceptPolicies==='on',policyVersion:POLICY_VERSION}:body);
   if(signup){
    const saved=!interests.length||await fetch('/api/action',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({type:'preferences',interests,muted:[],quiet:[]})}).then(r=>r.ok).catch(()=>false);
    await finishAuthentication();toast(saved?'Welcome to HotTakes.':'Account created. Choose interests again in Account.');return
   }
   if(type==='recover'){setModal({type:'reset',email});return}
   if(type==='reset'){await logout();setModal({type:'login'});toast('Password updated. Sign in again.');return}
   if(deleting){await logout();setModal(null);toast('Account deleted.');return}
   await finishAuthentication();toast('Recovery email verified.');
  }catch(e){setError((e as Error).message)}finally{setBusy(false)}
 }
 return <form onSubmit={submit} className="account-form"><div className="modal-header"><h2>{titles[type]}</h2><button type="button" className="circle" aria-label="Close" disabled={busy} onClick={()=>setModal(null)}><Icon name="cross"/></button></div>
  {(signup||login)&&<GoogleSignIn/>}
  {signup&&<><label htmlFor="auth-name">Display name</label><input id="auth-name" name="name" maxLength={40} required autoComplete="name"/><label htmlFor="auth-handle">Username</label><input id="auth-handle" name="handle" required minLength={3} maxLength={24} pattern="[a-zA-Z][a-zA-Z0-9_]{2,23}" autoComplete="username"/></>}
  {login?<><label htmlFor="auth-identifier">Email or username</label><input id="auth-identifier" name="identifier" required autoComplete="username" autoCapitalize="none" spellCheck={false}/></>:!deleting&&<><label htmlFor="auth-email">Email</label><input id="auth-email" name="email" type="email" autoComplete="email" autoCapitalize="none" spellCheck={false} maxLength={254} required value={email} onChange={e=>setEmail(e.target.value)}/></>}
  {deleting&&<><p className="account-note">Permanently removes your profile, takes, replies and activity. Replies on your takes are also removed. This cannot be undone.</p>{details&&!details.legacy&&<p className="account-note">Confirm with the code sent to {details.email}.</p>}<label htmlFor="delete-confirmation">Type {state.user?.handle} to confirm</label><input id="delete-confirmation" name="confirmation" required autoComplete="off" spellCheck={false}/></>}
  {(login||signup||type==='reset'||(deleting&&details?.legacy))&&<><label htmlFor="auth-password">{type==='reset'?'New password':deleting?'Current password':'Password'}</label><input id="auth-password" name="password" type="password" minLength={10} maxLength={128} required autoComplete={signup||type==='reset'?'new-password':'current-password'}/></>}
  {(signup||type==='reset')&&<><label htmlFor="auth-password-confirm">Confirm password</label><input id="auth-password-confirm" name="passwordConfirm" type="password" minLength={10} maxLength={128} required autoComplete="new-password"/></>}
  {(verifying||type==='reset'||(deleting&&details&&!details.legacy))&&<><label htmlFor="auth-code">Email code</label><input id="auth-code" name="code" inputMode="numeric" pattern="[0-9]{6}" minLength={6} maxLength={6} autoComplete="one-time-code" required/><p className="account-note">Codes expire after 10 minutes.</p></>}
  {signup&&<Interests values={interests} onChange={setInterests}/>}
  {signup&&<label className="check-label"><input type="checkbox" name="acceptPolicies" required/><span>I meet the minimum age and agree to the <a href="/terms" target="_blank" rel="noreferrer">pilot terms</a> and <a href="/community" target="_blank" rel="noreferrer">community guidelines</a>. <a href="/privacy" target="_blank" rel="noreferrer">Privacy notice</a></span></label>}
  {notice&&<p className="account-note" role="status">{notice}</p>}{error&&<p className="form-error" role="alert">{error}</p>}
  <button className={'primary '+(deleting?'danger':'')} disabled={busy||(deleting&&!details)}>{busy?'Please wait…':login?'Sign in':signup?'Create account':type==='recover'?'Send reset code':type==='reset'?'Update password':deleting?'Delete permanently':'Verify email'}</button>
  {login&&<button type="button" className="auth-switch" disabled={busy} onClick={()=>setModal({type:'recover'})}>Forgot password?</button>}
  {(signup||login)&&<button type="button" className="auth-switch" disabled={busy} onClick={()=>setModal({type:signup?'login':'signup'})}>{signup?'Already have an account? Sign in':'New here? Create an account'}</button>}
  {(type==='reset'||(deleting&&details&&!details.legacy))&&<button type="button" className="auth-switch" disabled={busy} onClick={()=>void sendCode()}>{deleting?'Send confirmation code':'Send a new code'}</button>}
  {type==='verify-email'&&<p className="account-note">To request another code, close this form and add the email again in settings.</p>}
  {(type==='reset'||type==='recover')&&<button type="button" className="auth-switch" disabled={busy} onClick={()=>setModal({type:'login'})}>Back to sign in</button>}
 </form>;
}
