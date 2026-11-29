import { createServerClient } from '@supabase/ssr';
import {cookies} from 'next/headers';
import {configuredSiteOrigin} from './site-origin.mjs';
export async function supabaseServer(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
 if(!url||!key)throw new Error('Supabase is not configured. Run npm run db:start and npm run db:env.');
 const jar=await cookies();return createServerClient(url,key,{cookieOptions:{secure:!!configuredSiteOrigin(),sameSite:'lax',path:'/'},cookies:{getAll:()=>jar.getAll(),setAll:values=>{for(const {name,value,options}of values)jar.set(name,value,options)}}});
}
