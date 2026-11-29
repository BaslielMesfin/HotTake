import {cache} from 'react';
import {createClient} from '@supabase/supabase-js';

export interface PublicTake {id:string;text:string;category:string;background:string|null;updated_at:string;author:{name:string;handle:string;sample:boolean}}
// Public previews deliberately use the anonymous role, never a viewer session or admin key.
export const publicTake=cache(async(id:string):Promise<PublicTake|null>=>{
 if(!id||id.length>100)return null;
 const db=createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!,process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,cache:'no-store',signal:AbortSignal.timeout(8000)})}});
 const {data,error}=await db.from('posts').select('id,text,category,background,updated_at,user_id').eq('id',id).eq('status','visible').maybeSingle();
 if(error)throw Error('Take preview unavailable.');if(!data)return null;
 const author=await db.from('profiles').select('name,handle,sample').eq('id',data.user_id).maybeSingle();
 if(author.error)throw Error('Take preview unavailable.');if(!author.data)return null;
 return {...data,author:author.data};
});
