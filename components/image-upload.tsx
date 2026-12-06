'use client';
import {useEffect,useRef,useState} from 'react';
import {mediaUrl} from '@/lib/media';
import {MAX_UPLOAD_BYTES,MAX_UPLOAD_MB} from '@/lib/media-limits';
async function discard(path:string){try{await fetch('/api/media',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({path})})}catch{}}
export default function ImageUpload({value,onChange,onBusy,label,retainOnUnmount=false}:{value:string;onChange:(path:string)=>void;onBusy:(busy:boolean)=>void;label:string;retainOnUnmount?:boolean}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');const mounted=useRef(true),uploaded=useRef('');
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;if(uploaded.current&&!retainOnUnmount)void discard(uploaded.current)}},[retainOnUnmount]);
 return <div className="image-upload">{value&&<img src={mediaUrl(value)} alt={label+' preview'}/>}<label className="secondary upload-label">{busy?'Uploading…':value?'Change '+label.toLowerCase():'Add '+label.toLowerCase()}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={async e=>{
  const file=e.target.files?.[0];e.target.value='';if(!file)return;if(file.size>MAX_UPLOAD_BYTES){setError('Choose an image under '+MAX_UPLOAD_MB+' MB.');return}
  setBusy(true);onBusy(true);setError('');try{const form=new FormData();form.set('image',file);const response=await fetch('/api/media',{method:'POST',body:form,signal:AbortSignal.timeout(30000)});let data;try{data=await response.json()}catch{throw Error(response.status===413?'Choose an image under '+MAX_UPLOAD_MB+' MB.':'Upload failed. Please try again.')}if(!response.ok)throw Error(data.error||'Upload failed.');if(!mounted.current){void discard(data.path);return}if(uploaded.current)void discard(uploaded.current);uploaded.current=data.path;onChange(data.path)}catch(e){if(mounted.current)setError((e as Error).name==='TimeoutError'?'Upload timed out. Check your connection and try again.':(e as Error).message)}finally{if(mounted.current){setBusy(false);onBusy(false)}}
 }}/></label><p className="upload-hint">JPG, PNG or WebP · Up to {MAX_UPLOAD_MB} MB · Public</p>{value&&<button type="button" className="auth-switch" disabled={busy} onClick={()=>{onChange('');if(uploaded.current)void discard(uploaded.current);uploaded.current=''}}>Remove image</button>}{error&&<p className="form-error" role="alert">{error}</p>}</div>;
}
