import {NextRequest,NextResponse} from 'next/server';
import {supabaseServer} from '@/lib/supabase-server';
import {safeReturnTo} from '@/lib/auth-redirect';
import {authOrigin} from '@/lib/auth-origin';
import {configuredSiteOrigin} from '@/lib/site-origin.mjs';
export const dynamic='force-dynamic';
export async function GET(req:NextRequest){
 const origin=authOrigin(req);
 if(configuredSiteOrigin()&&req.headers.get('host')!==new URL(origin).host)return NextResponse.redirect(new URL('/auth/google'+req.nextUrl.search,origin));
 const failure=(error:string)=>NextResponse.redirect(new URL('/?auth_error='+error,origin));
 try{
 const db=await supabaseServer();
 const response=await fetch(process.env.NEXT_PUBLIC_SUPABASE_URL+'/auth/v1/settings',{headers:{apikey:process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY||''},cache:'no-store'});
 const settings=await response.json();
 if(!response.ok||settings.external?.google!==true)return failure('google_unavailable');
 const callback=new URL('/auth/callback',origin);callback.searchParams.set('next',safeReturnTo(req.nextUrl.searchParams.get('next')));
 const {data,error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:callback.href,scopes:'openid email profile',queryParams:{prompt:'select_account'},skipBrowserRedirect:true}});
 if(error||!data.url)return failure('google_failed');
 return NextResponse.redirect(data.url);
 }catch{return failure('google_unavailable')}
}
