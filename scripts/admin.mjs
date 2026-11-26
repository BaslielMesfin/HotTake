import fs from 'node:fs';
import {createClient} from '@supabase/supabase-js';
if(fs.existsSync('.env.local'))process.loadEnvFile('.env.local');
const [handle,role='admin']=process.argv.slice(2);if(!handle||!['admin','user'].includes(role)){console.error('Usage: npm run admin -- <registered-username> [admin|user]');process.exit(1)}
const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.SUPABASE_SERVICE_ROLE_KEY;if(!url||!key){console.error('Missing server-only Supabase administration configuration. Run npm run db:env.');process.exit(1)}
const db=createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});const{data,error}=await db.from('profiles').update({role}).eq('handle',handle.toLowerCase()).eq('sample',false).select('id');if(error||!data?.length){console.error(error?.message||'Registered account not found.');process.exit(1)}console.log('Role updated. Refresh the app.');
