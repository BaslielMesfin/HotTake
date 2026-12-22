'use client';
import {DeviceSettings} from './app-options';
import dynamic from 'next/dynamic';
const Growth=dynamic(()=>import('./growth'));
import {useEffect,useState} from 'react';
import {useApp} from './app-context';
import {Avatar} from './take-card';
import {Icon} from './icons';
import AccountShortcuts from './account-shortcuts';
import {accountRequest,type AccountDetails} from '@/lib/account-client';

export default function AccountSettings(){
 const {state,modal,setModal,logout,navigate}=useApp();const [details,setDetails]=useState<AccountDetails|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;accountRequest<AccountDetails>('details').then(d=>{if(active){setDetails(d);setError('')}}).catch(e=>{if(active)setError(e.message)});return()=>{active=false}},[modal,retry]);
 return <section className="card account-settings"><header className="settings-identity"><Avatar person={state.user!}/><div><h2>{state.user!.name}</h2><p className="muted">@{state.user!.handle}</p></div></header><AccountShortcuts/><DeviceSettings/>{state.user?.role==='admin'&&<Growth/>}<div className="account-detail-slot">
  {details?<>{details.legacy?<form onSubmit={async e=>{e.preventDefault();setBusy(true);setError('');const body=Object.fromEntries(new FormData(e.currentTarget).entries());try{await accountRequest('attach-email',body);setModal({type:'verify-email',email:String(body.email)})}catch(e){setError((e as Error).message)}finally{setBusy(false)}}}><h3>Add a recovery email</h3><p className="account-note">Keep your account and posts. Verify an email to enable password recovery.</p><label htmlFor="recovery-email">Email</label><input id="recovery-email" name="email" type="email" required autoComplete="email" defaultValue={details.pendingEmail}/><label htmlFor="recovery-password">Current password</label><input id="recovery-password" name="password" type="password" required minLength={10} maxLength={128} autoComplete="current-password"/><button className="secondary" disabled={busy}>{busy?'Sending…':'Send verification code'}</button></form>:<><p className="account-note">{details.email}</p><button className="secondary" onClick={()=>setModal({type:'recover',email:details.email})}><Icon name="lock"/>Reset password</button></>}</>:!error&&<span role="status" aria-label="Loading account details"/>}
  </div>{error&&<p className="form-error" role="alert">{error}</p>}{!details&&error&&<button className="secondary" onClick={()=>setRetry(n=>n+1)}>Try again</button>}
  <div className="account-actions"><button className="secondary" onClick={()=>setModal({type:'edit'})}><Icon name="edit"/>Edit profile</button><button className="secondary" onClick={()=>void logout()}><Icon name="logout"/>Sign out</button><button className="danger-link" onClick={()=>setModal({type:'delete-account'})}><Icon name="trash"/>Delete account</button></div>
 </section>;
}
