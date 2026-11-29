import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server';
export const dynamic='force-dynamic';
export async function GET(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)return NextResponse.json({status:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}});
 try{const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(4000)})}});const {data,error}=await db.rpc('app_release_status');if(error||data?.version!=='2026-11-28-phase4'||data?.socialVersion!=='2026-11-30'||!data.rls||!data.privateDataProtected||!data.mutationPermissions||!data.mediaBucket||!data.isServiceRole)throw Error('Not ready');return NextResponse.json({status:'ok'},{headers:{'Cache-Control':'no-store'}})}catch{return NextResponse.json({status:'unavailable'},{status:503,headers:{'Cache-Control':'no-store'}})}
}
