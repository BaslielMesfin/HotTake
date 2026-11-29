import {createClient} from '@supabase/supabase-js';
// Import from server routes only. This client never persists a user session.
export function supabaseAdmin(){
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;
 if(!url||!key)throw Error('Account administration is not configured.');
 return createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
}
