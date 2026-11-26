import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {safeReturnTo} from '@/lib/auth-redirect';
import {authOrigin} from '@/lib/auth-origin';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const origin=authOrigin(req);
 const failure=(error:string)=>NextResponse.redirect(new URL('/?auth_error='+error,origin));
 if(req.nextUrl.searchParams.has('error'))return failure('google_cancelled');
 const code=req.nextUrl.searchParams.get('code');if(!code)return failure('google_failed');
 try{const db=await supabaseServer();
 const flowId=req.nextUrl.searchParams.get('sb_flow_id');
 const {error}=await db.auth.exchangeCodeForSession(code,flowId?{flowId}:undefined);if(error)return failure('google_failed');
 const {data:{user},error:identityError}=await db.auth.getUser();if(identityError||!user)return failure('google_failed');
 const {error:profileError}=await db.rpc('app_state');
 if(profileError){await db.auth.signOut({scope:'local'});return failure(profileError.message==='Account suspended.'?'account_suspended':'google_failed')}
 return NextResponse.redirect(new URL(safeReturnTo(req.nextUrl.searchParams.get('next')),origin));
 }catch{return failure('google_failed')}
}
